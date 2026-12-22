// Chart patterns on top of the Design System theme. Load after tokens.js and ds-charts.js.
(() => {
  const DSCharts = globalThis.DSCharts;
  if (!DSCharts?.mix) throw Error('Load design-system dist/ds-charts.js (v1.1) before charts.js');

  const channels = color => /^#[0-9a-f]{6}$/i.test(color) ? color.slice(1).match(/.{2}/g).map(part => parseInt(part, 16)) : null;
  const alpha = (color, value) => channels(color) ? `rgba(${channels(color).join(',')},${value})` : color;

  function lineSeries(series, th = DSCharts.theme(), color = th.primary) {
    return {
      type: 'line', smooth: 0.45, smoothMonotone: 'x', connectNulls: false, showSymbol: false,
      symbol: 'circle', symbolSize: 5, ...series,
      lineStyle: { width: 3, cap: 'round', join: 'round', ...series.lineStyle, color },
      itemStyle: { ...series.itemStyle, color }
    };
  }

  // Navy line over an accent wash; the axis must start at zero.
  function areaSeries(series, th = DSCharts.theme(), color = th.primary) {
    const fill = alpha(th.tones.accent, .26);
    return lineSeries({ ...series, areaStyle: {
      color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: fill }, { offset: 1, color: alpha(th.tones.accent, 0) }] },
      ...series.areaStyle } }, th, color);
  }

  function barSeries(series, th = DSCharts.theme(), color = th.primary, horizontal = false) {
    const radius = horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0];
    return { type: 'bar', barMaxWidth: 34, ...series,
      itemStyle: { color, borderRadius: series.stack ? 0 : radius, ...series.itemStyle } };
  }

  // One scalar time series. Keep the caller's data, tooltip, and annotations.
  function singleLine(series, th = DSCharts.theme(), choices = {}) {
    const points = series.data.map((value, index) => ({ value, index }))
      .filter(point => point.value != null && Number.isFinite(Number(point.value)));
    const min = points.reduce((best, p) => !best || Number(p.value) < Number(best.value) ? p : best, null);
    const max = points.reduce((best, p) => !best || Number(p.value) > Number(best.value) ? p : best, null);
    const last = points.at(-1)?.index;
    const extremes = [min?.index, max?.index, last];
    const indexes = choice => choice === 'none' ? [] : choice === 'last' ? [last] : extremes;
    const selected = new Set(indexes(choices.labels));
    const markers = new Set(indexes(choices.markers));
    const format = series.label?.formatter;
    const color = th.primary || th.heading;
    return {
      ...lineSeries(series, th, color),
      showSymbol: series.showSymbol ?? true,
      showAllSymbol: true,
      symbolSize: (_value, point) => markers.has(point.dataIndex) ? 7 : choices.markers ? 0 : 3,
      label: {
        ...DSCharts.label(color, { theme: th }),
        show: series.label?.show ?? true,
        formatter: point => selected.has(point.dataIndex)
          ? String(typeof format === 'function' ? format(point) : point.value).split('\n')[0] : '',
        backgroundColor: th.backgroundColor,
        padding: [2, 3]
      },
      labelLayout: { ...series.labelLayout, hideOverlap: true }
    };
  }

  // Use the approved one-line study without a second setOption during entry.
  function trend({ labels, data, name, width, height, format = String, selected = [], id = 'trend', axis = {}, figures:manual, tooltip = {}, left = 48, snug = false }, th = DSCharts.theme()) {
    const real = data.filter(isNumber);
    const low = real.length ? Math.min(...real) : 0;
    const high = real.length ? Math.max(...real) : 1;
    const step = axis.interval ?? Math.max(1, Math.ceil((high - low) / 4));
    const min = axis.min ?? Math.floor(low / step) * step;
    const max = axis.max ?? Math.max(min + step, Math.ceil(high / step) * step);
    const grid = { left, right: 48, top: 28, bottom: 36 };
    const plotWidth = width - grid.left - grid.right;
    const plotHeight = height - grid.top - grid.bottom;
    const points = data.map((v, i) => isNumber(v) ? [
      grid.left + plotWidth * (data.length===1 ? .5 : i / (data.length-1)),
      grid.top + plotHeight * (max - v) / (max - min)
    ] : null);
    const { spots: [spots] } = valueLabels({ rows: [data], points: [points], format, snug,
      bounds: { top: 0, bottom: height - grid.bottom } }, th);
    const line = featured(lineSeries({id,name,data,cursor:'default',endLabel:{show:false}},th,th.primary), manual ?? spots, width, th);
    line.label.formatter = p=>format(p.value);
    line.emphasis = {scale:false};
    const axisLabels = labels.map((value, i) => selected.includes(i)
      ? { value, textStyle: { fontWeight: 700, color: th.primary } } : value);
    return { ...DSCharts.motion('line'), grid, textStyle: th.textStyle,
      tooltip: DSCharts.tooltip({ trigger:'axis', format, ...tooltip },th),
      xAxis: DSCharts.categoryAxis(axisLabels, { maxLabels: Math.min(labels.length,Math.max(3,Math.floor(width/48))) }, th),
      yAxis: DSCharts.valueAxis({ min, max, interval: step, ...axis, axisLabel: { margin:15,formatter: format, ...axis.axisLabel } }, th),
      series: [line] };
  }

  function featured(s,spots,width,th){
   s.smooth=0.45;
   s.smoothMonotone='x';
   s.lineStyle.width=3;
   s.showSymbol=true;
   s.showAllSymbol=true;
   const raw=s.data,tight=width<600;
   // With many periods the dots would touch and hide the line: only the ones with a figure, or alone, stay.
   const crowded=width/raw.length<18,alone=i=>raw[i-1]==null&&raw[i+1]==null;
   s.symbolSize=8;
   s.data=raw.map((value,i)=>value==null?null:({value,symbolSize:spots.has(i)?8:crowded&&!alone(i)?0:tight?5:8,
    itemStyle:(tight||crowded)&&!spots.has(i)?{}:{borderColor:th.backgroundColor,borderWidth:1.5},label:{show:spots.has(i),position:spots.get(i)||'top'}}));
   s.label={distance:5,color:th.primary,fontWeight:600};
   return s;
  }
  // Place figures independently of the fixed series names.
  function figures(series,th,low,high,height){
   for(const s of series){
    s.showSymbol=true;
    s.showAllSymbol=true;
    s.symbolSize=5;
    s.label={show:true,color:DSCharts.textColor(s.lineStyle.color,th),fontWeight:600,backgroundColor:th.backgroundColor,padding:[1,2]};
    s.labelLayout=({dataIndex:i})=>{
     if(i==null)return {};
     const ranked=[...series].sort((a,b)=>b.data[i]-a.data[i]);
     const rank=ranked.indexOf(s);
     const y=ranked.map(row=>(high-row.data[i])*(height-28-36)/(high-low));
     const offsets=y.map((v,j)=>v+(j<ranked.length/2?-13:13));
     for(let j=1;j<offsets.length;j++)offsets[j]=Math.max(offsets[j],offsets[j-1]+17);
     return {dy:offsets[rank]-y[rank],verticalAlign:'middle'};
    };
    s.label.position='inside';
   }
  }
  function multiTrend({labels,names,values,width,height=300,zone=-1,chosen,axis={},tooltip={},interactive=false},th=DSCharts.theme()){
   const low=axis.min??Math.min(...values.flat().filter(isNumber)),high=axis.max??Math.max(...values.flat().filter(isNumber));
   const palette=th.color,spots=chosen?.spots||[new Map()],textColor=c=>DSCharts.textColor(c,th);
   const series=names.map((name,i)=>{
    const active=zone===i;
    const color=active||zone<0?palette[i]:th.tones.neutral;
    const s=lineSeries({name,data:values[i],endLabel:{show:true,formatter:name,color:textColor(color),fontWeight:600}},th,color);
    s.smooth=0.45;
    s.smoothMonotone='x';
    s.triggerLineEvent=interactive;
    s.cursor=interactive?'pointer':'default';
    s.lineStyle.opacity=active||zone<0?1:0.38;
    s.lineStyle.width=zone<0?2.5:2;
    s.z=active?5:2;
    s.emphasis={lineStyle:{width:4}};
    if(!active)return s;
    featured(s,spots[0],width,th);
    s.label={...s.label,textBorderColor:th.backgroundColor,textBorderWidth:3};
    // Reset the offsets left by the figures of all zones.
    s.labelLayout=()=>({dx:0,dy:0});
    return s;
   });
   if(zone<0 && chosen?.mode==='all')figures(series,th,low,high,height);
   return {...DSCharts.motion('line'),textStyle:th.textStyle,grid:{left:48,right:80,top:28,bottom:36},
    tooltip:{...th.tooltip,trigger:'axis',...tooltip},xAxis:DSCharts.categoryAxis(labels,{maxLabels:Math.min(labels.length,Math.max(3,Math.floor(width/48)))},th),
    yAxis:DSCharts.valueAxis({...axis,axisLabel:{margin:15}},th),series};
  }

  // The first ResizeObserver notification must not cancel the entry animation.
  function observeSize(chart, redraw) {
    const observer = new ResizeObserver(() => {
      const el = chart.getDom();
      if (!el.clientWidth || !el.clientHeight ||
          (chart.getWidth() === el.clientWidth && chart.getHeight() === el.clientHeight)) return;
      chart.resize();
      redraw();
    });
    observer.observe(chart.getDom());
    return () => observer.disconnect();
  }

  const frame = (th, format, pointer) => ({
    textStyle: th.textStyle,
    grid: { left: 62, right: 76, top: 30, bottom: 36 },
    tooltip: { ...th.tooltip, trigger: 'axis', axisPointer: pointer, valueFormatter: value => value == null ? 'Sin dato' : format(value) }
  });
  const endName = (text, color) => ({ show: true, formatter: text, color, fontSize: 12, fontWeight: 600 });

  const lastIndex = data => data.reduce((found, value, i) => value == null ? found : i, -1);
  // A value between two gaps has no line segment: show it as a dot.
  function isolatedDots(data) {
    const alone = new Set(data.map((value, i) => value != null && data[i - 1] == null && data[i + 1] == null ? i : -1).filter(i => i >= 0));
    return alone.size ? { showSymbol: true, showAllSymbol: true, symbolSize: (_value, point) => alone.has(point.dataIndex) ? 6 : 0 } : {};
  }
  // Name a series at its last real value, even when the data ends in nulls.
  function nameAtEnd(name, data, color, label, size) {
    const last = lastIndex(data);
    return last < 0 ? {} : { markPoint: { silent: true, symbol: 'circle', symbolSize: size, itemStyle: color,
      label: { ...endName(name, label.color), ...label }, data: [{ coord: [last, data[last]] }] } };
  }

  // Limit the tangent at a turning point to preserve each monthly peak.
  function sample(data,i,t){
   const a=data[i],b=data[i+1],d=b-a;
   const slope=x=>x*d>0?Math.sign(d)*Math.min(Math.abs(d),Math.abs(x)):0;
   const left=i?slope(a-data[i-1]):d;
   const right=i+2<data.length?slope(data[i+2]-b):d;
   return a+d*t*t*(3-2*t)+t*(1-t)*((1-t)*left-t*right);
  }
  function geometry(first,other){
   const curves=[[],[]],bands=[];
   let side,top=[],bottom=[];
   function finish(){if(top.length>1)bands.push({side,points:top.concat(bottom.reverse())});}
   for(let k=0;k<=(first.length-1)*32;k++){
    const x=k/32,i=Math.min(first.length-2,Math.floor(x));
    const [a,b]=[first,other].map(row=>sample(row,i,x-i));
    const next=a>=b?0:1;
    if(k&&side!==next){
     const u=curves[0].at(-1),v=curves[1].at(-1);
     const t=(u[1]-v[1])/(u[1]-v[1]-a+b);
     const cross=[u[0]+t/32,u[1]+t*(a-u[1])];
     top.push(cross);finish();top=[cross];bottom=[];
    }
    side=next;
    top.push([x,a]);bottom.push([x,b]);
    curves[0].push([x,a]);curves[1].push([x,b]);
   }
   finish();
   return {curves,bands};
  }

  // Keep each curve continuous only where its observations exist.
  function pairedSegments(data) {
   const segments=[];
   for (let i=0; i<data[0].length-1;) {
    const mask=k=>data.map(row=>isNumber(row[k])&&isNumber(row[k+1]));
    const present=mask(i);
    let end=i+1;
    while(end<data[0].length-1&&mask(end).every((v,j)=>v===present[j]))end++;
    const indices=[0,1].filter(j=>present[j]);
    if(indices.length){
     const a=data[indices[0]].slice(i,end+1),b=data[indices[1]]?.slice(i,end+1);
     const {curves,bands}=geometry(a,b||a);
     const shift=points=>points.map(([x,y])=>[x+i,y]);
     segments.push({indices,curves:curves.slice(0,indices.length).map(shift),
       bands:b?bands.map(band=>({...band,points:shift(band.points)})):[]});
    }
    i=end;
   }
   return segments;
  }

  function compareTrends({labels,current,previous,format=String,width=640,minStep=0,
      peer:mode=false,spots=[new Map(),new Map()],tooltip={}},th=DSCharts.theme()){
   const data=[current.data,previous.data],names=[current.name,previous.name],colors=th.color;
   if(data.some(row=>row.length!==labels.length))throw new RangeError('One value per period required');
   const real=data.flat().filter(isNumber);
   const min=real.length?Math.min(...real):0,max=real.length?Math.max(...real):1;
   const span=max-min||Math.abs(max)*.1||1,unit=10**Math.floor(Math.log10(span/4));
   const interval=Math.max(minStep,unit*([1,2,2.5,5,10].find(n=>n*unit>=span/4)||10));
   const low=Math.floor(min/interval-.3)*interval,high=Math.ceil(max/interval+.2)*interval;
   const segments=pairedSegments(data);
   const anchors=data.map((row,j)=>({
    type:'line',id:'comparison-'+j,name:names[j],cursor:'default',data:row.map((value,i)=>({value,symbolSize:spots[j].has(i)||isNumber(value)&&!isNumber(row[i-1])&&!isNumber(row[i+1])?6:0,label:{show:spots[j].has(i),position:spots[j].get(i)||'top'}})),
    symbol:'circle',showSymbol:true,showAllSymbol:true,lineStyle:{opacity:0},itemStyle:{color:colors[j]},
    label:{color:colors[j],fontWeight:600,distance:5,textBorderColor:th.backgroundColor,textBorderWidth:3},
    endLabel:{show:true,formatter:names[j],color:colors[j],fontWeight:600,distance:10},
    emphasis:{disabled:true},z:4
   }));
   const layer={type:'custom',id:'comparison-band',silent:true,animation:false,data:[0],tooltip:{show:false},renderItem:(params,api)=>{
    const left=api.coord([0,low])[0],step=api.coord([1,low])[0]-left;
    const project=([x,y])=>[left+step*x,api.coord([0,y])[1]];
    // Without this, ECharts keeps the old lines when the new data has no segment to draw.
    return {type:'group',$mergeChildren:false,children:[
     ...segments.flatMap(({bands,curves,indices})=>[
     ...bands.map(b=>({type:'polygon',shape:{points:b.points.map(project)},style:{fill:colors[b.side],opacity:b.side ? 0.24 : 0.16}})),
     ...curves.map((curve,index)=>({type:'polyline',shape:{points:curve.map(project)},style:{fill:null,stroke:colors[indices[index]],lineWidth:!mode&&indices[index]?2.5:3,lineDash:!mode&&indices[index]?[7,5]:null,lineJoin:'round'}}))
    ])]};
   }};
   return {...DSCharts.motion('line'),textStyle:th.textStyle,grid:{left:45,right:82,top:32,bottom:36},
   tooltip:DSCharts.tooltip({trigger:'axis',format,...tooltip},th),
   xAxis:DSCharts.categoryAxis(labels,{maxLabels:Math.min(labels.length,Math.max(3,Math.floor(width/48)))},th),
   yAxis:DSCharts.valueAxis({min:low,max:high,interval,axisLabel:{margin:15,formatter:format}},th),series:[...anchors,layer]};
  }

  function ranking({names,data,month=0,name='',format=String,axis={},title,interactive=false,keepOrder=false},th=DSCharts.theme()){
   const rows=names.map((name,i)=>({name,i,value:Array.isArray(data[i])?data[i][month]:data[i]})).sort((a,b)=>keepOrder?0:b.value-a.value);
   const labels=rows.map(r=>r.name);
   const room=Math.max(...rows.map(r=>ChartKit.figureWidth(format(r.value),th)))*13/12;
   const series=ChartKit.barSeries({name:name,barWidth:'53%',cursor:interactive?'pointer':'default',
    data:rows.map(r=>({value:r.value,zone:r.i})),
    label:{show:true,formatter:p=>format(p.value),position:'right',distance:9,color:th.heading,fontWeight:600,fontSize:13},
    emphasis:{disabled:true}},th,th.primary,true);
   return {...DSCharts.motion('bar'),textStyle:th.textStyle,grid:{left:82,right:Math.max(55,Math.ceil(room)+14),top:8,bottom:8},
    tooltip:DSCharts.tooltip({trigger:'item',title:()=>title??name},th),// Every bar carries its figure: a scale would repeat it.
    xAxis:DSCharts.valueAxis({min:0,...axis,show:false,splitLine:{show:false}},th),
    yAxis:DSCharts.categoryAxis(labels,{inverse:true,boundaryGap:true,axisLabel:{interval:0,fontSize:13,color:th.heading,margin:12}},th),series:[series]};
  }
  // Levels from top to bottom, one centered bar each: the shape is read in the bars, the amount in the right column.
  function pyramid({names,data,name='',format=String,pct=String,values=true,width=640},th=DSCharts.theme()){
   if(data.some(v=>v<0))throw new RangeError('Una pirámide no admite valores negativos');
   const total=data.reduce((a,b)=>a+(b??0),0)||1,max=Math.max(...data.map(v=>v??0))||1,small=width<460;
   const figure=i=>format(data[i]),part=i=>data[i]==null?'':pct(data[i]/total);
   const room=list=>Math.ceil(Math.max(...list.map(t=>ChartKit.figureWidth(t,th)))*13/12)+2;
   const amount=room(data.map((_,i)=>figure(i))),share=room(data.map((_,i)=>part(i)))+(small?8:20);
   const left=Math.min(Math.round(width*.4),room(names)+16);
   const bar=ChartKit.barSeries({name,stack:'pyramid',data,barWidth:'68%',barMaxWidth:null,cursor:'default',emphasis:{disabled:true}},th,th.primary,true);
   bar.itemStyle={...bar.itemStyle,borderRadius:3};
   return {...DSCharts.motion('bar'),textStyle:th.textStyle,grid:{left,right:values?amount+share+18:8,top:8,bottom:8},
    tooltip:{...th.tooltip,trigger:'item',confine:true,formatter:p=>DSCharts.tip({title:names[p.dataIndex],rows:[{name,value:figure(p.dataIndex)},{name:'Del total',value:part(p.dataIndex)}]})},
    xAxis:DSCharts.valueAxis({min:0,max,show:false,splitLine:{show:false}},th),
    yAxis:[DSCharts.categoryAxis(names,{inverse:true,boundaryGap:true,axisLabel:{interval:0,fontSize:13,color:th.heading,margin:12,width:left-14,overflow:'break',lineHeight:15}},th),
     DSCharts.categoryAxis(names,{inverse:true,boundaryGap:true,position:'right',axisLabel:{show:values,interval:0,align:'left',
      formatter:(_,i)=>'{n|'+figure(i)+'}{p|'+part(i)+'}',
      rich:{n:{width:amount,align:'right',fontWeight:600,fontSize:13,color:th.heading},p:{width:share,align:'right',fontSize:12,color:th.textStyle.color}}}},th)],
    series:[{type:'bar',stack:'pyramid',silent:true,barWidth:'68%',itemStyle:{color:'transparent'},tooltip:{show:false},data:data.map(v=>(max-(v??0))/2)},bar]};
  }
  // Parts of one whole share a hue: from the main color to a pale tone, so neighbors differ and the page keeps one palette.
  // Even steps in OKLCH; the main color of the brand gives the hue.
  function partColors(count,th=DSCharts.theme()){
   const line=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,gamma=v=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;
   const [r,g,b]=DSCharts.mix(th.primary,1,th.backgroundColor).match(/[\d.]+/g).map(v=>line(v/255));
   const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
   const L=.2104542553*l+.793617785*m-.0040720468*s,A=1.9779984951*l-2.428592205*m+.4505937099*s,B=.0259040371*l+.7827717662*m-.808675766*s;
   const chroma=Math.hypot(A,B),hue=Math.atan2(B,A),strong=Math.min(1,chroma/.06),[br,bg,bb]=DSCharts.mix(th.backgroundColor,1,th.backgroundColor).match(/[\d.]+/g).map(Number),night=br+bg+bb<380;
   const stops=night?[[L,chroma],[.66,.12*strong],[.53,.11*strong],[.42,.085*strong],[.34,.06*strong]]:[[L,chroma],[Math.max(.45,L+.1),.13*strong],[.71,.11*strong],[.835,.065*strong],[.92,.03*strong]];
   const at=count===2?[0,2]:count===3?[0,2,3.4]:count===4?[0,1,2.2,3.5]:Array.from({length:count},(_,i)=>count<2?0:4*i/(count-1));
   return at.map(p=>{
    const i=Math.min(3,Math.floor(p)),mid=k=>stops[i][k]+(stops[i+1][k]-stops[i][k])*(p-i),light=mid(0),a=mid(1)*Math.cos(hue),z=mid(1)*Math.sin(hue);
    const x=(light+.3963377774*a+.2158037573*z)**3,y=(light-.1055613458*a-.0638541728*z)**3,w=(light-.0894841775*a-1.291485548*z)**3;
    return '#'+[4.0767416621*x-3.3077115913*y+.2309699292*w,-1.2684380046*x+2.6097574011*y-.3413193965*w,-.0041960863*x-.7034186147*y+1.707614701*w]
     .map(v=>Math.round(255*Math.max(0,Math.min(1,gamma(Math.max(0,v))))).toString(16).padStart(2,'0')).join('');
   });
  }
  // Parts end to end. rows: one bar per label, for groups. Otherwise one column per period. share: every bar is 100 %.
  function stacked({labels,names,data,colors,format=String,pct=String,share=false,rows=false,values=true,width=640,height=300,left=82,max,axis={},interactive=false},th=DSCharts.theme()){
   const sums=labels.map((_,i)=>data.reduce((sum,row)=>sum+(row[i]??0),0)),size=(j,i)=>share?(data[j][i]??0)/(sums[i]||1):data[j][i]??0;
   const top=share?1:max??(Math.max(...sums)||1),figure=(j,i)=>share?pct(size(j,i)):format(data[j][i]);
   const wide=text=>ChartKit.figureWidth(text,th),total=values&&!share,room=total?Math.ceil(Math.max(...sums.map(v=>wide(format(v))))*13/12)+16:8;
   const grid=rows?{left,right:room,top:8,bottom:8}:{left:44,right:18,top:total?28:12,bottom:36};
   const long=rows?width-grid.left-grid.right:height-grid.top-grid.bottom,band=(rows?height-grid.top-grid.bottom:width-grid.left-grid.right)/labels.length;
   const thick=Math.min(rows?34:64,band*(rows?.56:.62)),end=labels.map((_,i)=>data.findLastIndex(row=>row[i]>0));
   // Inside figures: all that matter or none. In narrow columns of 100 % the axis already says the unit.
   const drawn=names.flatMap((_,j)=>labels.map((_,i)=>[j,i])).filter(([j,i])=>data[j][i]>0),plain=share&&!rows&&drawn.some(([j,i])=>thick<=wide(figure(j,i))+4);
   const text=(j,i)=>plain?figure(j,i).replace(/\s*%$/,''):figure(j,i),alone=i=>total&&data.filter(row=>row[i]>0).length===1;
   const fits=(j,i)=>data[j][i]>0&&(rows?size(j,i)/top*long>wide(text(j,i))+8:size(j,i)/top*long>19&&thick>wide(text(j,i))+4);
   const inside=values&&(rows||drawn.filter(([j,i])=>fits(j,i)).length>=drawn.length*.6);
   const series=names.map((name,j)=>({type:'bar',stack:'parts',name,barWidth:thick,cursor:interactive?'pointer':'default',emphasis:{disabled:true},
    data:labels.map((_,i)=>{
     const px=size(j,i)/top*long;
     return {value:size(j,i),itemStyle:{color:colors[j],borderColor:th.backgroundColor,borderWidth:px>5?1.5:0,borderRadius:end[i]===j?(rows?[0,4,4,0]:[4,4,0,0]):0},
      label:{show:inside&&fits(j,i)&&!alone(i),formatter:()=>text(j,i),color:DSCharts.ink(colors[j],th),fontWeight:600,fontSize:12}};
    })}));
   if(total)series.push({type:'bar',stack:'parts',name:'Total',silent:true,barWidth:thick,itemStyle:{color:'transparent'},tooltip:{show:false},
    data:sums.map(v=>({value:0,label:{show:rows||band>wide(format(v))+4,position:rows?'right':'top',distance:rows?9:6,formatter:()=>format(v),color:th.heading,fontWeight:600,fontSize:13}}))});
   const part=v=>pct(v),category=DSCharts.categoryAxis(labels,rows?{inverse:true,boundaryGap:true,axisLabel:{interval:0,fontSize:13,color:th.heading,margin:12}}:{boundaryGap:true,axisLabel:{interval:0}},th);
   const value=rows?DSCharts.valueAxis({min:0,max:top,show:false,splitLine:{show:false}},th):DSCharts.valueAxis({min:0,...(share?{max:1,interval:.25}:axis),axisLabel:{formatter:share?part:format}},th);
   return {...DSCharts.motion('bar'),textStyle:th.textStyle,grid,xAxis:rows?value:category,yAxis:rows?category:value,series,sums,
    tooltip:{...th.tooltip,trigger:'axis',confine:true,axisPointer:{type:'shadow',shadowStyle:{color:th.primary,opacity:.055}}}};
  }
  function barOptions({labels:months,names,data,ids,format=String,width=640,axis={},title=x=>x,show=true,grouped=false,fit=true},th){
   const state={zone:ids[0],partner:ids[1],singleValues:show,pairValues:show,fourValues:show};
    function quartet(width){
     const config=columns(true,width);
     config.series=ids.map(j=>ChartKit.barSeries({
      name:names[j],data:data[j],barWidth:'17%',barMaxWidth:40,barGap:'12%',cursor:'default',
      label:{show:state.fourValues,formatter:p=>format(p.value),position:'top',distance:5,fontSize:width<720?11:12,fontWeight:600,color:th.heading},
      emphasis:{disabled:true}
     },th,th.color[j]));
     return config;
    }
    function columns(pair,width){
     const compact=pair&&width<460;
     const ids=pair?[state.zone,state.partner]:[state.zone];
     const series=ids.map((i,j)=>ChartKit.barSeries({name:names[i],data:data[i],barWidth:pair?(compact?'35%':'30%'):'53%',barMaxWidth:pair?52:85,barGap:compact?'20%':'12%',cursor:'default',
      label:{show:pair?state.pairValues:state.singleValues,formatter:p=>format(p.value),position:'top',distance:7,fontSize:compact?11:13,fontWeight:600,color:DSCharts.textColor(pair?th.color[i]:th.primary,th)},
      emphasis:{disabled:true}},th,pair?th.color[i]:th.primary));
     return {...DSCharts.motion('bar'),textStyle:th.textStyle,grid:{left:44,right:18,top:26,bottom:36},
      tooltip:DSCharts.tooltip({trigger:'axis',title:rows=>title(rows[0].name),format,axisPointer:{type:'shadow',shadowStyle:{color:th.primary,opacity:0.055}}},th),
      xAxis:DSCharts.categoryAxis(months,{boundaryGap:true,axisLabel:{interval:0}},th),
      yAxis:DSCharts.valueAxis({min:0,axisLabel:{formatter:format},...axis},th),series};
    }
   const option=ids.length>2?quartet(width):columns(grouped,width);
   if(fit&&show&&!barValuesFit({series:option.series,width:width-62,format},th))
    option.series.forEach(s=>s.label.show=false);
   return option;
  }
  function columns({labels,data,name,...opts},th=DSCharts.theme()){
   return barOptions({...opts,labels,names:[name],data:[data],ids:[0]},th);
  }
  function groupedColumns({names,data,ids=data.map((_,i)=>i),...opts},th=DSCharts.theme()){
   if(ids.length<2||ids.length>4)throw new RangeError('Expected 2 to 4 groups');
   return barOptions({...opts,names,data,ids,grouped:true},th);
  }

  // Same months, two years: current period as the lead, previous one as a named gray reference.
  function yearCompare({ labels, current, previous, format = String, axis = {} }, th = DSCharts.theme()) {
    const grey = DSCharts.mix(th.tones.neutral, .6, th.backgroundColor);
    return {
      ...frame(th, format, { type: 'line', lineStyle: { color: th.tones.accent, width: 1.5, type: 'solid' } }),
      xAxis: DSCharts.categoryAxis(labels, { maxLabels: labels.length }, th),
      yAxis: DSCharts.valueAxis({ min: 0, ...axis, axisLabel: { formatter: format, ...axis.axisLabel } }, th),
      series: [
        { ...lineSeries({ id: 'previous', name: previous.name, data: previous.data, lineStyle: { width: 2 }, ...isolatedDots(previous.data) }, th, grey),
          ...nameAtEnd(previous.name, previous.data, { color: grey }, { color: th.tones.neutral, position: 'right', distance: 8 }, 4) },
        { ...areaSeries({ id: 'current', name: current.name, data: current.data, symbolSize: 9, lineStyle: { width: 3 }, ...isolatedDots(current.data) }, th),
          ...nameAtEnd(current.name, current.data, { color: th.primary, borderColor: th.backgroundColor, borderWidth: 2 },
            { color: th.heading, position: 'top', distance: 8 }, 11) }
      ]
    };
  }

  // One rate against one target: only the periods that miss it carry color.
  // Landing exactly on the target counts as met; pass `misses` when the app's rule is stricter.
  function targetColumns({ labels, name, data, target, width = 0, better = 'lower', misses, targetLabel, format = String, axis = {} }, th = DSCharts.theme()) {
    if (!Number.isFinite(target)) throw new TypeError('targetColumns requires an explicit numeric target');
    const layout = frame(th, format, { type: 'shadow', shadowStyle: { color: alpha(th.tones.accent, .07) } });
    const plotWidth = width - layout.grid.left - layout.grid.right;
    const missed = misses || (value => better === 'lower' ? value > target : value < target);
    const met = DSCharts.mix(th.tones.neutral, .26, th.backgroundColor);
    return {
      ...layout,
      xAxis: DSCharts.categoryAxis(labels, { boundaryGap: true, maxLabels: 12 }, th),
      // The target must stay in view even when every period is below it.
      yAxis: DSCharts.valueAxis({ min: 0, max: extent => extent.max < target * 1.1 ? target * 1.25 : null, ...axis, axisLabel: { formatter: format, ...axis.axisLabel } }, th),
      series: [{
        ...barSeries({ id: 'target', name, data: data.map(value => value == null ? null : { value, itemStyle: { color: missed(value) ? th.tones.accent : met } }) }, th),
        label: { ...DSCharts.label(th.heading, { theme: th, distance: 5 }), show: labels.length <= 12 && barValuesFit({ series: [{ data }], width: plotWidth, format }, th), formatter: point => point.value == null ? '' : format(point.value) },
        markLine: { silent: true, symbol: 'none', data: [{ yAxis: target }],
          lineStyle: { color: th.tones.neutral, width: 1.5, type: [6, 4] },
          label: { ...endName(targetLabel || 'Meta ' + format(target), th.tones.neutral), position: 'end' } }
      }]
    };
  }

  // Figures on a line: all of them when they fit, marked turns plus both ends when they do not, else a table.
  const FIGURE = { height: 12, gap: 3, away: 9 };
  let ruler;
  function figureWidth(text, th) {
    ruler ??= globalThis.document?.createElement('canvas').getContext('2d');
    if (!ruler) return text.length * 7.5;
    ruler.font = '600 12px ' + th.textStyle.fontFamily;
    return ruler.measureText(text).width;
  }
  const isNumber = value => value != null && Number.isFinite(value);

  // Turns that stand out from the usual step between observations.
  function markedTurns(data) {
    const real = data.map((value, index) => ({ value, index })).filter(point => isNumber(point.value));
    const values = real.map(point => point.value);
    if (values.length < 3) return [];
    const sorted = list => [...list].sort((a, b) => a - b);
    const usual = sorted(values.slice(1).map((value, i) => Math.abs(value - values[i])))[Math.floor((values.length - 1) / 2)];
    const need = Math.max(usual * 2.5, (Math.max(...values) - Math.min(...values)) * .25);
    if (!need) return [];
    const middle = sorted(values)[Math.floor(values.length / 2)];
    const height = (row, i) => {
      const drop = step => {
        let low = row[i];
        for (let j = i + step; j >= 0 && j < row.length && row[j] <= row[i]; j += step) low = Math.min(low, row[j]);
        return row[i] - low;
      };
      return Math.min(drop(-1), drop(1));
    };
    const flipped = values.map(value => -value);
    return real.filter((point, i) => i && i < real.length - 1 && Math.abs(point.value - middle) >= need / 2 &&
      Math.max(height(values, i), height(flipped, i)) >= need).map(point => point.index);
  }

  // rows: values per series. points: their [x, y] pixels. bounds: { top, bottom } in pixels.
  // stacked: the caller spreads the figures of each column, so only the width matters.
  // Returns { mode: 'all' | 'turns' | 'table', spots }, with one Map(index -> 'top' | 'bottom') per series.
  function valueLabels({ rows, points, bounds, format = String, stacked = false, snug = false }, th = DSCharts.theme()) {
    const real = rows.map(row => row.map((value, i) => isNumber(value) ? i : -1).filter(i => i >= 0));
    const empty = { mode: 'table', spots: rows.map(() => new Map()) };
    if (stacked) {
      const widest = Math.max(0, ...rows.flat().filter(isNumber).map(value => figureWidth(format(value), th)));
      const xs = [...new Set(points.flat().filter(Boolean).map(point => point[0]))].sort((a, b) => a - b);
      const fits = xs.slice(1).every((x, i) => x - xs[i] >= widest + FIGURE.gap * 2);
      return fits ? { mode: 'all', spots: real.map(list => new Map(list.map(i => [i, 'top']))) } : empty;
    }
    // One line: a figure never touches it. Several: the halo of the label covers a crossing, if there is
    // room around each figure, and the side always follows the order of the lines.
    const several = rows.length > 1;
    const widest = Math.max(0, ...rows.flat().filter(isNumber).map(value => figureWidth(format(value), th)));
    const step = Math.min(...points.flatMap(list => list.slice(1).map((point, i) => point && list[i] ? point[0] - list[i][0] : Infinity)));
    const halo = several && step >= widest * 2;
    const traces = rows.map(() => []);
    rows.forEach((row, j) => row.forEach((value, i) => {
      if (!i || !isNumber(value) || !isNumber(row[i - 1])) return;
      const [[px, py], [x, y]] = [points[j][i - 1], points[j][i]], n = Math.ceil(Math.hypot(x - px, y - py) / 2);
      for (let k = 0; k <= n; k++) traces[j].push([px + (x - px) * k / n, py + (y - py) * k / n]);
    }));
    const place = (wanted, partial, clear = FIGURE.gap) => {
      const taken = [];
      const spots = wanted.map((list, j) => new Map(list.map(i => {
        const row = rows[j], [x, y] = points[j][i], half = figureWidth(format(row[i]), th) / 2;
        const others = rows.filter((other, k) => k !== j && isNumber(other[i])).map(other => other[i]);
        const valley = partial && row[i] < (row[i - 1] ?? Infinity) && row[i] < (row[i + 1] ?? Infinity);
        const below = others.length ? others.some(value => value > row[i]) : valley;
        const side = (below ? ['bottom', 'top'] : ['top', 'bottom']).slice(0, others.length ? 1 : 2).find(option => {
          const y0 = option === 'top' ? y - FIGURE.away - FIGURE.height : y + FIGURE.away;
          const box = { x0: x - half, x1: x + half, y0, y1: y0 + FIGURE.height }, gap = FIGURE.gap;
          if (box.y0 < bounds.top || box.y1 > bounds.bottom) return false;
          if (taken.some(t => box.x0 - gap < t.x1 && box.x1 + gap > t.x0 && box.y0 - gap < t.y1 && box.y1 + gap > t.y0)) return false;
          if (!halo && traces[j].some(([tx, ty]) => tx > box.x0 - clear && tx < box.x1 + clear && ty > box.y0 - clear && ty < box.y1 + clear)) return false;
          taken.push(box);
          return true;
        });
        return [i, side];
      })));
      return spots.every(map => [...map.values()].every(Boolean)) ? spots : null;
    };
    // snug: in small panels a figure may come close to its line, never over it.
    const all = place(real, false) ?? (snug ? place(real, false, 0) : null);
    if (all) return { mode: 'all', spots: all };
    const turns = rows.map(markedTurns);
    const some = turns.every(list => list.length >= 3) &&
      place(turns.map((list, j) => [...new Set([...list, real[j][0], real[j].at(-1)])]), true);
    return some ? { mode: 'turns', spots: some } : empty;
  }

  // Vertical bars show every figure or none: hiding a few would read as missing data.
  // series: ECharts bar series with barWidth and barGap in %. width: pixels between both ends of the axis.
  // gap: free pixels around each figure. A histogram, with its figures centered on touching bars, needs less.
  function barValuesFit({ series, width, format = String, gap = series.length > 1 ? 2 : 6 }, th = DSCharts.theme()) {
    const count = series[0]?.data.length;
    if (!count) return true;
    const band = width / count, many = series.length > 1;
    const bar = Math.min(band * parseFloat(series[0].barWidth) / 100, series[0].barMaxWidth ?? Infinity);
    const slot = many ? bar * (1 + parseFloat(series[0].barGap) / 100) : band;
    const widest = Math.max(0, ...series.flatMap(item => item.data.map(point => point?.value === undefined ? point : point.value)
      .filter(isNumber).map(value => figureWidth(format(value), th) * (item.label?.fontSize ?? 12) / 12)));
    return widest + gap <= slot && widest + 2 <= band - slot * (series.length - 1);
  }

  const escape = value => String(value).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // The figures as a compact table. Turns sideways when the columns do not fit. format(value, index in rows).
  function valuesTable({ corner, rows, columns, cells, format = String }, width) {
    const text = (value, row) => isNumber(value) ? format(value, row) : '–';
    const size = list => Math.max(...list.map(item => String(item).length)) * 8;
    const wide = size(rows) + 24 + columns.length * (Math.max(size(columns), size(cells.flatMap((list, row) => list.map(value => text(value, row))))) + 8) <= width;
    const [heads, sides] = wide ? [columns, rows] : [rows, columns];
    const at = (i, j) => wide ? cells[i][j] : cells[j][i];
    return `<div class="ds-table-wrap gx-values"><table class="ds-table ds-table--compact"><thead><tr>${
      [corner[wide ? 0 : 1], ...heads].map(head => `<th scope="col">${escape(head)}</th>`).join('')}</tr></thead><tbody>${
      sides.map((side, i) => `<tr><th scope="row">${escape(side)}</th>${heads.map((_, j) => `<td>${escape(text(at(i, j), wide ? i : j))}</td>`).join('')}</tr>`).join('')
    }</tbody></table></div>`;
  }

  // Report the hovered category index, and null when the pointer leaves. Returns a cleanup function.
  function followCursor(chart, apply) {
    const move = event => { apply(event.axesInfo?.[0]?.value ?? null); };
    const leave = () => apply(null);
    chart.on('updateAxisPointer', move);
    chart.getZr().on('globalout', leave);
    return () => {
      chart.off('updateAxisPointer', move);
      chart.getZr()?.off('globalout', leave);
    };
  }

  globalThis.ChartKit = { version: '0.4.0', lineSeries, areaSeries, barSeries, singleLine, trend, observeSize, figureWidth, markedTurns, valueLabels, barValuesFit, valuesTable, compareTrends, multiTrend, ranking, pyramid, partColors, stacked, columns, groupedColumns, yearCompare, targetColumns, followCursor };
})();
