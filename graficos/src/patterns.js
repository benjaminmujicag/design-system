// Load after charts.js. The host owns the data, dimensions, filters and lifecycle.
(() => {
  const { ChartKit, DSCharts } = globalThis;
  const escape = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function histogram({data:stores,width,step,maximum,values=true,name='Frecuencia',measure='valor',unit='',columnTitle=unit},th=DSCharts.theme()){
   if(!(step>0&&maximum>0&&Number.isFinite(maximum/step)))throw new RangeError('Invalid histogram scale');
   const count=Math.ceil(maximum/step);
   if(stores.some(v=>!Number.isFinite(v)||v<0||v>maximum))throw new RangeError('Value outside histogram scale');
   const bins=Array.from({length:count},()=>0);
   for(const v of stores)bins[Math.min(Math.floor(v/step),bins.length-1)]++;
   const max=Math.max(...bins),lo=bins.indexOf(max)*step;
   const range=i=>i*step+' ≤ '+measure+' '+(i===bins.length-1?'≤':'<')+' '+(i+1)*step+' '+unit;
   const tick=width<350?20:width<660?10:step;
   const series=ChartKit.barSeries({name:name,data:bins,barWidth:'100%',barMaxWidth:null,cursor:'default',
    itemStyle:{borderColor:th.backgroundColor,borderWidth:0.6},
    label:{show:values,position:'top',distance:7,fontSize:width<720?11:13,fontWeight:600,color:th.primary},
    emphasis:{disabled:true}},th);
   const fits=ChartKit.barValuesFit({series:[{...series,barMaxWidth:undefined}],width:width-44-18,gap:2},th);
   series.label.show=values&&fits;
 
   const table=!values||fits?'':ChartKit.valuesTable({corner:[columnTitle,columnTitle],rows:[name],columns:bins.map((_,i)=>i*step+' a '+(i+1)*step),cells:[bins]},width);
   const option={animation:false,textStyle:th.textStyle,grid:{left:44,right:18,top:26,bottom:36},
    tooltip:{...th.tooltip,trigger:'item',confine:true,formatter:p=>DSCharts.tip({title:range(p.dataIndex),rows:[{name:name,value:p.value}]})},
    xAxis:[DSCharts.categoryAxis(bins.map((_,i)=>range(i)),{boundaryGap:true,show:false},th),
     DSCharts.categoryAxis(Array.from({length:bins.length+1},(_,i)=>i*step),{position:'bottom',axisLabel:{interval:i=>i*step%tick===0}},th)],
    yAxis:DSCharts.valueAxis({min:0,max:Math.ceil(max/5)*5,interval:5},th),series:[series]};
   const description=bins.map((n,i)=>range(i)+' · '+n +' '+name.toLowerCase()).join(', ');
   return {option,table,description,max,lo};
  }
  function relationship(k,{data:stores,width,selected=-1,interactive=false,names=false,trend,target,rate,xAxis={},yAxis={},xTitle='',sizeBase=100,
   horizontal=['X inferior','X superior'],vertical=['Y superior','Y inferior'],
   tip=([name,x,y,s])=>DSCharts.tip({title:name,rows:[{name:'X',value:x},{name:'Y',value:y},...(k===1?[{name:'Tamaño',value:s}]:[])]})},th=DSCharts.theme()){
   if(k===2&&![target,rate].every(Number.isFinite))throw new RangeError('Two explicit quadrant references required');
   const compact=width<600,narrow=width<290;
   const diameter=s=>Math.sqrt(s/sizeBase)*(compact?22:44);
    const quad=k===2;
    const corners=horizontal.flatMap((name,i)=>vertical.map((level,j)=>({
     type:'text',silent:true,...(i?{right:22}:{left:43}),...(j?{bottom:43}:{top:8}),
     style:{text:name+'\n'+(narrow?level.replace('Conversión','Conv.'):level),fill:th.tones.neutral,fontFamily:th.textStyle.fontFamily,fontSize:compact?11:12,lineHeight:18,align:i?'right':'left'}
    })));
    const marks={silent:true,symbol:'none',label:{show:false},lineStyle:{type:'dashed',width:quad?1.6:2,color:th.tones.accent},data:quad?[{xAxis:target},{yAxis:rate}]:[trend]};
    const data=stores.map(([name,x,y,s],i)=>({name,value:[x,y,s],symbolSize:k===1?diameter(s):compact?9:12,
     itemStyle:{color:i===selected?th.tones.accent:th.primary,opacity:selected<0?.78:i===selected?1:.24,
      borderWidth:i===selected?2:0,borderColor:th.primary}}));
    return {animation:false,textStyle:th.textStyle,grid:{left:43,right:22,top:quad?52:20,bottom:quad?114:62},
     graphic:quad?corners:[],tooltip:{...th.tooltip,trigger:'item',confine:true,formatter:p=>tip(stores[p.dataIndex])},
     xAxis:DSCharts.valueAxis({...xAxis,name:xTitle,nameLocation:'middle',nameGap:quad?94:34,nameTextStyle:{color:th.heading}},th),
     yAxis:DSCharts.valueAxis({...yAxis},th),
     series:[{type:'scatter',cursor:interactive?'pointer':'default',
      label:{show:names,formatter:p=>p.name,position:'top',distance:5,fontSize:12,fontWeight:600,color:th.heading,textBorderColor:th.backgroundColor,textBorderWidth:3,opacity:1},z:6,labelLayout:{hideOverlap:true},markLine:quad||k===0&&trend?marks:undefined,data,encode:{x:0,y:1},emphasis:{disabled:true}}]};
  }
  const scatter=(opts,th)=>relationship(0,opts,th);
  const bubbles=(opts,th)=>relationship(1,opts,th);
  const quadrants=(opts,th)=>relationship(2,opts,th);
  const ringRadius=width=>Math.min(132,Math.max(64,(width-295)/2));
  function donut({rows,width,amount,unit='',number=String,money=number,prefix='',measure='Valor',pct=n=>n.toFixed(1)+'%'},th=DSCharts.theme()){
   const palette=th.color;
   const total=rows.reduce((sum,r)=>sum+r.value,0);
   if(amount)centerText(amount,width,amount.parentElement.clientHeight,total,number,prefix,unit,th);
   const small=width<550;
   const radius=ringRadius(width);
   return {animation:false,textStyle:th.textStyle,tooltip:{...th.tooltip,trigger:'item',formatter:p=>DSCharts.tip({title:p.name,rows:[{name:measure,value:money(p.value)},{name:'Del total',value:pct(rows[p.dataIndex].share??100*p.value/total)}]})},
     series:[{type:'pie',radius:[radius*.66,radius],startAngle:90,clockwise:true,avoidLabelOverlap:true,
      itemStyle:{borderColor:th.backgroundColor,borderWidth:2},emphasis:{disabled:true},
      labelLine:{length:small?9:17,length2:small?5:15,lineStyle:{color:th.tones.neutral}},
      label:{color:th.heading,fontSize:small?11:14,fontWeight:600,formatter:p=>p.name+(small?'\n':' · ')+prefix+number(p.value)},
      data:rows.map((r,i)=>({name:r.name,value:r.value,itemStyle:{color:palette[r.i??i]},...(r.value===0&&total>0?{label:{show:false},labelLine:{show:false}}:{})}))}]};  // an empty part has no slice to point at
   }
  // Center the combined ink bounds of the amount and unit, not their baselines.
  function centerText(canvas,width,height,total,number,prefix,unit,th){
   const scale=window.devicePixelRatio||1;
   canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
   const ctx=canvas.getContext('2d');
   ctx.scale(scale,scale);
   const small=width<550, gap=small?5:8;
   const amount=prefix+number(total);
   // A long total shrinks to stay inside the hole.
   ctx.font='700 100px Inter, sans-serif';
   const largest=ringRadius(width)*.66*2*.82*100/ctx.measureText(amount).width;
   const lines=[[amount,Math.min(small?22:34,largest),700,th.heading],[unit,small?11:14,500,th.tones.neutral]].map(([text,size,weight,color])=>{
    const font=weight+' '+size+'px Inter, sans-serif';
    ctx.font=font;
    const b=ctx.measureText(text);
    return {font,text,color,b,h:b.actualBoundingBoxAscent+b.actualBoundingBoxDescent};
   });
   let top=(height-lines[0].h-gap-lines[1].h)/2+2; // Optical adjustment for the heavier first line.
   for(const {font,text,color,b,h} of lines){
    ctx.font=font;ctx.fillStyle=color;
    ctx.fillText(text,(width+b.actualBoundingBoxLeft-b.actualBoundingBoxRight)/2,top+b.actualBoundingBoxAscent);
    top+=h+gap;
   }
  }
  // Divide along the longer side, preserving proportional area inside each portfolio.
  function layout(items,w,h,x=0,y=0){
   if(items.length===1)return [{item:items[0],x,y,w,h}];
   const sum=items.reduce((s,r)=>s+r.value,0);
   let i=1,a=items[0].value;
   while(i<items.length-1&&Math.abs(a+items[i].value-sum/2)<Math.abs(a-sum/2))a+=items[i++].value;
   const dx=w>=h?w*a/sum:w,dy=w>=h?h:h*a/sum;
   return layout(items.slice(0,i),dx,dy,x,y).concat(layout(items.slice(i),w>=h?w-dx:w,w>=h?h:h-dy,w>=h?x+dx:x,w>=h?y:y+dy));
  }
  function shade(delta,limit,th,invert){
   const sign=invert?-delta:delta,tone=sign>0?th.tones.success:sign<0?th.tones.danger:th.tones.neutral;
   const ratio=.06+.26*Math.min(1,Math.abs(delta)/limit);
   return [ratio,ratio+.07].map(part=>DSCharts.mix(tone,part,th.backgroundColor));
  }
  function bySize(items){
   return [...items].sort((a,b)=>b.value-a.value);
  }
  // Parts too small to read go together in one box, instead of making the whole map taller.
  function gather(items,count){
   const sorted=bySize(items),tail=sorted.slice(-count),value=tail.reduce((s,i)=>s+i.value,0),before=tail.reduce((s,i)=>s+i.value/(1+(i.delta||0)/100),0);
   return [...sorted.slice(0,-count),{name:'Otros ('+count+')',value,delta:Number.isFinite(before)&&before?100*(value/before-1):0,rest:tail.map(i=>i.name),children:tail}];
  }
  function treemap(panel,{items,limit,invert=false,nested=false,describe,content,open,signed=String,money=String},th=DSCharts.theme()){
   panel.replaceChildren();
   const width=panel.clientWidth;
   if(!width||!items.length)return;
   let height=panel.clientHeight;
   const base=height,sorted=bySize(items);
   let boxes=layout(sorted,width,height);
   const tiny=()=>boxes.some(b=>b.w<80||b.h<52);
   while(height<(nested?700:520)&&tiny()){
    height+=40;
    boxes=layout(sorted,width,height);
   }
   // The fewest parts that make every box readable; none is hidden, the box opens them.
   if(!nested&&items.length>2&&tiny()){
    height=base;
    for(let count=2;count<items.length&&tiny();count++)boxes=layout(bySize(gather(items,count)),width,height);
   }
   panel.style.height=height+'px';
   const tip=DSCharts.floatingTip(panel);
   for(const {item,x,y,w,h} of boxes){
    const tile=document.createElement(item.children&&open&&!(nested&&item.rest)?'button':'div');
    const [rest,active]=shade(item.delta,limit,th,invert);
    const mini=w<156||h<88;
    tile.className='x-tile'+(mini?' x-mini':'');
    Object.assign(tile.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px',color:th.heading});
    tile.style.setProperty('--tile',rest);tile.style.setProperty('--tile-active',active);
    const ref=describe(item);
    tile.setAttribute('aria-label',ref);
    for(const [tag,text] of [['span',item.name],['strong',signed(item.delta)],['small',money(item.value)]]){
     const label=document.createElement(tag);label.textContent=text;tile.append(label);
    }
    tip.bind(tile,content(item));
    if(tile.tagName==='BUTTON')tile.onclick=()=>open(item);
    else tile.tabIndex=0;
    panel.append(tile);
    // Keep the amount whenever the box has room for it.
    const amount=tile.lastElementChild,tall=[...tile.children].reduce((sum,part)=>sum+part.offsetHeight+4,0);
    if(amount.offsetWidth+14>w||tall+8>h)amount.remove();
   }
  }
  function heatColor(v,k,th,limit=k===1?20:25,invert=false){
  const mix=(color,ratio)=>DSCharts.mix(color,ratio,th.backgroundColor);
  const fill=(v,k)=>{const {accent,success,danger}=th.tones;return k===1?mix((v<0)!==invert?danger:success,Math.min(1,Math.abs(v)/limit)*.82):mix(accent,k===2?[.04,.24,.45,.7,1][Math.min(4,Math.max(0,Math.floor(5*v/limit)))]:Math.max(0,Math.min(1,v/limit)))};
  return fill(v,k);
  }
  function bind(tip,el,title,rows){
   el.setAttribute('aria-label',title+' · '+rows.map(([name,value])=>name+' '+value).join(' · '));
   tip.bind(el,{title,rows:rows.map(([name,value])=>({name,value}))});
  }
  function matrix(table,{names,days,cells,corner='Tienda',tip,limit,format,details,invert},k,th){
   table.innerHTML='<thead><tr><th>'+escape(corner)+'</th>'+days.map(d=>'<th>'+escape(d)+'</th>').join('')+'</tr></thead>';
   const body=table.createTBody();
   cells.forEach((row,i)=>{
    const tr=body.insertRow();tr.innerHTML='<th scope="row">'+escape(names[i])+'</th>';
    row.forEach((v,d)=>{
     const cell=tr.insertCell();
     if(!Number.isFinite(v)){cell.textContent='–';return}
     const bg=heatColor(v,k,th,limit,invert);
     cell.style.background=bg;cell.style.color=DSCharts.ink(bg,th);cell.tabIndex=0;
     cell.textContent=format?format(v):k===1?(v>0?'+':v<0?'−':'')+Math.abs(v)+'\u00a0%':v;
     if(tip)bind(tip,cell,names[i]+' · '+days[d],details?details(i,d):[['Valor',cell.textContent]]);
    });
   });
  }
  const magnitudes=(table,opts,th=DSCharts.theme())=>matrix(table,opts,0,th);
  const variations=(table,opts,th=DSCharts.theme())=>matrix(table,opts,1,th);
  function calendar(grid,{data,name,year,days,months,tip:dayTip,format=String,measure='Valor',limit=25,compact=matchMedia('(max-width:700px)').matches},th=DSCharts.theme()){
   const offset=(new Date(year,0,1).getDay()+6)%7;
   grid.replaceChildren();dayTip?.hide();

   function add(x,y,t){
    const el=document.createElement('div');el.style.gridColumn=x;el.style.gridRow=y;el.textContent=t;grid.append(el);return el;
   }
   const cols=compact?27:53;
   for(let r=0;r<(compact?2:1);r++)[0,2,4,6].forEach(d=>add(1,r*8+d+2,days[d]));
   data.forEach((v,j)=>{
    const date=new Date(year,0,j+1),m=months[date.getMonth()],week=Math.floor((j+offset)/7),x=2+week%cols,y=1+8*Math.floor(week/cols);
    if(date.getDate()===1)add(x,y,m);
    const el=add(x,y+1+(j+offset)%7,'');el.className='day';el.tabIndex=-1;if(v==null)el.style.boxShadow='inset 0 0 0 1px '+th.valueAxis.splitLine.lineStyle.color;else el.style.background=heatColor(v,2,th,limit);
    if(dayTip)bind(dayTip,el,name+' · '+date.getDate()+' '+m,[[measure,format(v)]]);
   });
  }
  // A round step that covers the highest level in four or five lines.
  function scale(max){
   const base=10**Math.floor(Math.log10(max));
   const step=[.1,.2,.25,.5,1,2,2.5,5].map(n=>n*base).find(n=>max/n<=4.5);
   return {step,high:Math.ceil(max/step)*step};
  }
  function waterfall({charts,tips=charts.map(s=>DSCharts.floatingTip(s.parentElement)),previous,current,labels,years,measure='Ventas',unit='mill.',bySign=false,invert=false,money:write,number:plain,axis:tickText},th=DSCharts.theme()){
   if(!previous.length||previous.length!==current.length||labels.length!==previous.length)throw new RangeError('Invalid waterfall periods');
   const total=a=>a.reduce((s,n)=>s+n,0);
   const number=plain??(n=>n.toLocaleString('es-CL'));
   const signed=n=>(n>0?'+':n<0?'−':'')+number(Math.abs(n));
   tips.forEach(tip=>tip.hide());

   const start=total(previous),end=total(current);
   const delta=current.map((v,i)=>v-previous[i]);
   const levels=[start];
   delta.forEach(v=>levels.push(levels.at(-1)+v));
   const change=start>0?' ('+(end>=start?'+':'−')+Math.abs(Math.round((end/start-1)*1000)/10).toLocaleString('es-CL')+' %)':'';
   const summary=write?'Variación total de '+(end>=start?'+':'−')+write(Math.abs(end-start))+change+'.':'Variación anual de '+signed(end-start)+' millones'+change+'.';
   const {step:tick,high}=scale(Math.max(1,...levels));
   charts.forEach((svg,k)=>{
    const w=svg.clientWidth,size=w<500?11/12:13/12;let left=Math.max(w<500?31:45,Math.ceil(ChartKit.figureWidth(number(high),th)*Math.min(1,size))+10),step=(w-left-8)/(labels.length+2),b=Math.min(100,step*.57);
    const y=v=>236-v*207/high;
    // All the figures, or a clean chart with the table below.
    const fits=[start,end].map(number).concat(delta.map(signed)).every(v=>ChartKit.figureWidth(v,th)*size+4<=step);
    const text=(x,h,t,c='',anchor='middle')=>`<text x="${x}" y="${h}" class="${c}" text-anchor="${anchor}">${t}</text>`;
    const line=(x,u,h,c)=>`<line x1="${x}" x2="${u}" y1="${h}" y2="${h}" class="${c}"/>`;
    // Names that do not fit side by side go tilted, and the drawing grows to hold them.
    const ruler=document.createElementNS('http://www.w3.org/2000/svg','text');svg.append(ruler);
    const wides=[years[0],...labels,years[1]].map(n=>{ruler.textContent=n;return ruler.getComputedTextLength()});ruler.remove();
    const tilt=wides.some((n,i)=>i&&(n+wides[i-1])/2+4>step),drop=tilt?Math.ceil(Math.max(...wides)*.64):0;
    svg.style.height=drop?275+drop+'px':'';
    if(tilt)for(let k=0;k<3;k++){left+=Math.max(0,...wides.map((n,i)=>n*.77-left-step*(i+.5)));step=(w-left-8)/(labels.length+2);b=Math.min(100,step*.57)}
    const ticks=tickText?.(tick)??number;
    let html='';
    for(let n=0;n<=high;n+=tick)html+=line(left,w-8,y(n),'grid')+text(left-7,y(n)+4,ticks(n),'','end');
    const details=[],money=write??(n=>'$'+number(n)+' '+unit),gap=write?n=>(n>0?'+':n<0?'−':'')+write(Math.abs(n)):n=>signed(n)+' '+unit;
    [years[0],...labels,years[1]].forEach((name,i)=>{
     const annual=i===0||i===labels.length+1,v=annual?(i?end:start):delta[i-1];
     const from=annual?0:levels[i-1],to=from+v,x=left+step*(i+.5);
     const top=y(Math.max(from,to)),bottom=y(Math.min(from,to));
     const tone=annual?'primary':!(bySign||k)?'accent':(v>=0)!==invert?'success':'danger';
     const desc=annual?name+' · '+measure+' '+money(v):name+' · '+years[0]+' '+money(previous[i-1])+' · '+years[1]+' '+money(current[i-1])+' · Diferencia '+gap(v);
     const row=(name,value)=>({name,value});
     details.push(annual?{title:measure+' · '+name,rows:[row('Total',money(v))]}:
      {title:name+' · '+measure,rows:[row(years[0],money(previous[i-1])),row(years[1],money(current[i-1])),row('Diferencia',gap(v))]});
     if(i<labels.length+1)html+=line(x+b/2,x+step-b/2,y(to),'join');
     html+=`<g tabindex="0" aria-label="${escape(desc)}"><rect x="${x-b/2}" y="${top}" width="${b}" height="${bottom-top}" rx="2" fill="var(--ds-${tone})"/>`+
      (fits?text(x,v<0?bottom+17:top-8,annual?number(v):signed(v),'value'):'')+(tilt?`<text x="${x+4}" y="252" text-anchor="end" transform="rotate(-40 ${x+4} 252)">${escape(name)}</text>`:text(x,258,escape(name)))+
      `<rect x="${x-step/2}" width="${step}" y="0" height="${270+drop}" fill="transparent"/></g>`;
    });
    svg.innerHTML=`<rect width="${step}" y="18" height="218" fill="var(--ds-primary)" opacity="0" pointer-events="none"/>`+html;
    const band=svg.firstElementChild,slot=svg.nextElementSibling;
    slot.hidden=fits;
    slot.innerHTML=fits?'':ChartKit.valuesTable({corner:[measure,'Período'],rows:[...years,'Diferencia'],columns:[...labels,'Año'],
     cells:[[...previous,start],[...current,end],[...delta,end-start]],format:(v,row)=>row===2?signed(v):number(v)},w);
    slot.nextElementSibling.textContent=summary;
    svg.querySelectorAll('g').forEach((g,i)=>tips[k].bind(g,details[i],{
     on(){band.setAttribute('x',left+step*i);band.setAttribute('opacity',.055)},
     off(){band.setAttribute('opacity',0)}
    }));
   });
  }
  // Three recruitment channels with two successive conversion stages.
  function sankey({svg,detail,keys,sources,applications,interviews,hires}){
   if([sources,applications,interviews,hires].some(a=>a.length!==3)||!applications.some(Boolean)||
     applications.some((n,i)=>![n,interviews[i],hires[i]].every(Number.isFinite)||n<interviews[i]||interviews[i]<hires[i]||hires[i]<0))
     throw new RangeError('Expected three channels with decreasing non-negative counts');
   keys.replaceChildren();
   const colors=sources.map((_,i)=>'var(--ds-cat-'+(i+1)+')');
  const diff=(a,b)=>a.map((n,i)=>n-b[i]),sum=a=>a.reduce((x,y)=>x+y,0);
  const rejected=diff(applications,interviews),lost=diff(interviews,hires);
  const percent=(v,t)=>!t?'–':(v/t*100).toLocaleString('es-CL',{maximumFractionDigits:1})+'\u00a0%';
  let chosen=-1,pinned=null;
  const number=n=>n.toLocaleString('es-CL');
  const tip=DSCharts.floatingTip(svg.parentElement);
  function inspect(p,e){
   const i=+p.dataset.source;
   highlight(chosen<0?i:chosen);
   const {stage,count,base,share,from}=p.dataset;
   tip.show({title:sources[i]+' · '+stage,rows:[{name:'Personas',value:number(+count)},{name:'De '+number(+base)+' '+from,value:share}]},p,e);
  }
  function clearTip(){
   tip.hide();highlight(chosen);
  }
  const ctrl=new AbortController();
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.flow'))clearTip()},{signal:ctrl.signal});

  function select(i){
   chosen=i;if(i<0)pinned=null;
   clearTip();
   [...keys.children].forEach((btn,k)=>btn.setAttribute('aria-pressed',String(k===i+1)));
   figures();
  }
  ['Todos',...sources].forEach((name,k)=>{
   const btn=document.createElement('button');btn.className='ds-btn ds-btn--rect ds-btn--sm';
   btn.innerHTML=(k?'<i style="background:'+colors[k-1]+'"></i>':'')+escape(name);
   btn.onclick=()=>{pinned=null;select(chosen===k-1?-1:k-1)};keys.append(btn);
  });
  function highlight(i){
   svg.querySelectorAll('.flow').forEach(p=>{
    p.classList.toggle('muted',i>=0&&+p.dataset.source!==i);
    p.classList.toggle('active',i>=0&&+p.dataset.source===i);
   });
   const count=a=>i<0?sum(a):a[i];
   // The line below follows the chosen channel; the tooltip holds each flow.
   i=chosen;
   detail.innerHTML='<strong>'+(i<0?'Todos los canales':escape(sources[i]))+'</strong><span>'+number(count(applications))+' postulaciones · '+number(count(interviews))+' entrevistas · '+number(count(hires))+' contrataciones</span><strong>'+percent(count(hires),count(applications))+' de contratación</strong>';
  }
  // Quantity and share on each flow of the chosen channel: inside the band where it fits whole, otherwise beside it.
  // If one does not fit, all four show only the share.
  function figures(short){
   svg.querySelectorAll('.figure').forEach(el=>el.remove());
   if(chosen<0)return;
   const th=DSCharts.theme(),tone=getComputedStyle(svg).getPropertyValue('--ds-cat-'+(chosen+1)).trim();
   const ink=DSCharts.ink(DSCharts.mix(tone,.82,th.backgroundColor),th);
   const taken=[...svg.querySelectorAll('text,rect')].map(el=>el.getBBox()),flows=[...svg.querySelectorAll('.flow[data-source="'+chosen+'"]')];
   const free=(a,width)=>a.x>=0&&a.x+a.width<=width&&!taken.some(b=>a.x<b.x+b.width+4&&a.x+a.width+4>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y);
   // Points around the digits, leaving out the empty space above and below them.
   const points=b=>[...Array(13).keys()].flatMap(n=>[.2,.5,.8].map(m=>new DOMPoint(b.x+b.width*n/12,b.y+b.height*m)));
   flows.forEach(p=>{
    const {x,y,u,v,h}=JSON.parse(p.dataset.place),c=(u-x)*.49,el=document.createElementNS(svg.namespaceURI,'text');
    el.setAttribute('class','figure');el.setAttribute('text-anchor','middle');
    el.textContent=(short?'':number(+p.dataset.count)+' · ')+p.dataset.share;
    svg.append(el);
    const place=(t,shift)=>{
     const s=1-t;
     el.setAttribute('x',s**3*x+3*s*s*t*(x+c)+3*s*t*t*(u-c)+t**3*u);
     el.setAttribute('y',y+(v-y)*(3*t*t-2*t**3)+h/2+4+shift);
     return el.getBBox();
    };
    const along=[...Array(45).keys()].map(n=>.5+(n%2?1:-1)*Math.ceil(n/2)*.02);
    const inside=along.some(t=>{const b=place(t,0);return free(b,svg.clientWidth)&&points(b).every(q=>p.isPointInFill(q))});
    if(inside){el.classList.add('inside');el.style.fill=ink}
    else if(![12,16,20,26,32].some(gap=>along.some(t=>[-1,1].some(side=>{
     const b=place(t,side*(h/2+gap));
     return b.y>=0&&free(b,svg.clientWidth)&&!points(b).some(q=>flows.some(f=>f.isPointInFill(q)));
    })))){el.remove();return}
    taken.push(el.getBBox());
   });
   if(!short&&svg.querySelectorAll('.figure').length<flows.length)figures(true);
  }
  function draw(){
   clearTip();
   const w=svg.clientWidth,small=w<650,bar=small?7:12,mid=(w-bar)/2,end=w-bar;
   const unit=(svg.clientHeight-178)/sum(applications),height=a=>sum(a)*unit;
   const top=68,sourceY=applications.map((v,i)=>top+sum(applications.slice(0,i))*unit+i*48);
   const out1=top+height(interviews)+96,out2=top+height(hires)+96;
   const text=(x,y,t,anchor='start',cls='label')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${t}</text>`;
   const rect=(x,y,h,c)=>`<rect x="${x}" y="${y}" width="${bar}" height="${h}" fill="${c}"/>`;
   let nodes='',flows='';
   function node(x,y,name,counts,align){
    const tx=x===0?0:x===end?w:w/2;
    nodes+=text(tx,y-27,name,align)+text(tx,y-10,number(sum(counts))+' · '+percent(sum(counts),sum(applications)),align,'sub');
    counts.forEach((v,i)=>{nodes+=rect(x,y,v*unit,colors[i]);y+=v*unit});
   }
   applications.forEach((v,i)=>{
    nodes+=text(0,sourceY[i]-27,escape(sources[i]))+text(0,sourceY[i]-10,number(v)+' · '+percent(v,sum(applications)),'start','sub')+rect(0,sourceY[i],v*unit,colors[i]);
   });
   node(mid,top,'Entrevistas',interviews,'middle');
   node(mid,out1,'Sin entrevista',rejected,'middle');
   node(end,top,small?'Contratos':'Contrataciones',hires,'end');
   node(end,out2,small?'Sin contrato':'Sin contratación',lost,'end');
   function link(i,x,y,u,v,n,stage,base){
    const h=n*unit,c=(u-x)*.49;
    const d=`M${x},${y} C${x+c},${y} ${u-c},${v} ${u},${v} v${h} C${u-c},${v+h} ${x+c},${y+h} ${x},${y+h}Z`;
    const from=x===bar?'postulaciones':'entrevistas',share=percent(n,base);
    const summary=number(n)+' de '+number(base)+' '+from+' del canal · '+share;
    flows+=`<path class="flow" data-place='${JSON.stringify({x,y,u,v,h})}' tabindex="0" role="button" data-source="${i}" data-stage="${stage}" data-count="${n}" data-base="${base}" data-share="${share}" data-from="${from}" aria-label="${escape(sources[i])} · ${stage} · ${summary}" d="${d}" fill="${colors[i]}"/>`;
   }
   const offset=(a,i)=>sum(a.slice(0,i))*unit;
   sources.forEach((_,i)=>{
    const y=top+offset(interviews,i);
    link(i,bar,sourceY[i],mid,y,interviews[i],'A entrevista',applications[i]);
    link(i,bar,sourceY[i]+interviews[i]*unit,mid,out1+offset(rejected,i),rejected[i],'Sin entrevista',applications[i]);
    link(i,mid+bar,y,end,top+offset(hires,i),hires[i],'Contratación',interviews[i]);
    link(i,mid+bar,y+hires[i]*unit,end,out2+offset(lost,i),lost[i],'Sin contratación',interviews[i]);
   });
   svg.innerHTML=flows+nodes;
   svg.querySelectorAll('.flow').forEach(p=>{
    const i=+p.dataset.source;
    p.onfocus=()=>{if(p.matches(':focus-visible'))inspect(p)};
    p.onpointermove=e=>{if(e.pointerType!=='touch')inspect(p,e)};
    p.onblur=clearTip;
    p.onpointerleave=e=>{if(e.pointerType!=='touch'&&!p.matches(':focus-visible'))clearTip()};
    // A click fixes the channel; the same flow again releases it.
    p.onclick=e=>{const again=pinned===p&&chosen===i;pinned=again?null:p;select(again?-1:i);if(!again)inspect(p,e)};
    p.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();p.onclick()}};
   });
   // Room for the longest summary, so choosing a channel moves nothing.
   const current=chosen;let tall=0;
   detail.style.minHeight='';
   for(chosen=-1;chosen<sources.length;chosen++){highlight(chosen);tall=Math.max(tall,detail.offsetHeight)}
   chosen=current;detail.style.minHeight=tall+'px';
   pinned=null;highlight(chosen);figures();
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape')select(-1)},{signal:ctrl.signal});
  select(-1);draw();
  document.fonts.ready.then(()=>{if(!ctrl.signal.aborted)draw()});
  const observer=new ResizeObserver(draw);observer.observe(svg);
  return ()=>{ctrl.abort();observer.disconnect();tip.hide();keys.replaceChildren();svg.replaceChildren()};
  }
  Object.assign(ChartKit, { histogram, scatter, bubbles, quadrants, donut, treemap, heatColor, calendar, magnitudes, variations, waterfall, sankey });
})();
