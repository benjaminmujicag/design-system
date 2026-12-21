// Real Chrome, real clicks and keys through CDP, on the file:// page the user will open.
import { spawn } from 'node:child_process'; import { mkdtemp, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
const [file, ...widths] = process.argv.slice(2), dir = tmpdir();
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=0','--user-data-dir=' + await mkdtemp(join(tmpdir(),'probe-')),'about:blank'], { stdio:['ignore','ignore','pipe'] });
const port = await new Promise(d => chrome.stderr.on('data', t => { const f = /127\.0\.0\.1:(\d+)/.exec(t); if (f) d(f[1]); }));
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(d => ws.onopen = d);
let n = 0; const p = new Map(), errors = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown' || (m.method === 'Log.entryAdded' && m.params.entry.level === 'error')) errors.push(JSON.stringify(m.params).slice(0, 300)); p.get(m.id)?.(m); p.delete(m.id); };
const send = (method, params = {}) => new Promise(d => { p.set(++n, m => { if (m.error) console.log(method, m.error); d(m.result); }); ws.send(JSON.stringify({ id: n, method, params })); });
const run = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception.description); return r.result.value; };
const wait = ms => new Promise(d => setTimeout(d, ms));
const click = async sel => { const b = await run(`(()=>{const e=${sel};e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); for (const type of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: b[0], y: b[1], button: 'left', clickCount: 1 }); };
const key = async (k, code = { Tab: 9, ArrowDown: 40, ArrowRight: 39, Enter: 13 }[k]) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: code, ...(k === 'Enter' ? { text: '\r' } : {}) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: code }); };
const top = `Math.round((document.getElementById('gallery').getBoundingClientRect().top+scrollY)*10)/10`;
const over = `document.documentElement.scrollWidth-innerWidth`;
// Text or controls that spill out of their own box.
const spill = `[...document.querySelectorAll('.x-intent,.x-card,.x-match,.x-fits a,.x-facts div,.ds-btn')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1).map(e=>e.className+':'+e.textContent.slice(0,30))`;
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
for (const w of widths.map(Number)) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: w < 800 ? 812 : 900, deviceScaleFactor: 1, mobile: w < 800 });
  await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: pathToFileURL(file).href }); await wait(1200);
  const tops = new Set([await run(top)]), bad = [], seen = []; let scrolls = 0;
  const check = async name => { tops.add(await run(top)); const o = await run(over), s = await run(spill); if (o > 0) bad.push(name + ' overflow ' + o); if (s.length) bad.push(name + ' ' + s); };
  const steady = async (sel, name) => { await run(`${sel}.scrollIntoView({block:'nearest'})`); const y = await run('scrollY'); await click(sel); if (await run('scrollY') !== y) scrolls++; await check(name); };
  for (let q = 0; q < 7; q++) {
    await steady(`document.querySelectorAll('[data-intent]')[${q}]`, 'q' + q);
    const links = await run(`[...document.querySelectorAll('#choices .is-on a')].map(a => a.hash.slice(2))`);
    const expected = await run(`questions[${q}].answers.map(a => a.chart)`);
    if (links.join() !== expected.join()) bad.push('intent ' + q);
    seen.push(links);
  }
  if (w === 375 || w === 320) { await run('scrollTo(0,0)'); await send('Page.captureScreenshot', { format: 'png' }).then(r => writeFile(join(dir, `home-${w}.png`), Buffer.from(r.data, 'base64'))); }
  await steady(`document.getElementById('tab-data')`, 'data');
  const count = () => run(`document.querySelectorAll('#fits li').length`);
  const path = [await count()];
  for (const field of ['time', 'measures', 'groups']) {
    await steady(`document.querySelector('[data-field=${field}] button[value="${field === 'measures' ? 1 : 0}"]')`, field);
    path.push(await count());
  }
  if (path.join() !== '17,9,6,1') bad.push('progression ' + path);
  for (const time of [0,1]) for (const measures of [1,2,3]) for (const groups of [0,1,2]) {
    await steady(`document.getElementById('reset')`, 'reset');
    for (const [field,value] of Object.entries({time,measures,groups}))
      await steady(`document.querySelector('[data-field=${field}] button[value="${value}"]')`, field);
    if (!await count()) bad.push('empty ' + time + measures + groups);
  }
  const ids = await run('Object.keys(charts)');
  for (const id of ids) { await run(`location.hash='#/${id}'`); await wait(40); const o = await run(over), s = await run(spill), img = await run(`Promise.all([...document.querySelectorAll('#chart img')].map(i=>i.decode().then(()=>1,()=>0))).then(a=>a.every(Boolean))`); if (o > 0 || s.length || !img) bad.push(id + ' ' + o + s + img); }
  // Back returns to the same place and choice.
  await run(`location.hash='#/'`); await wait(60); await click(`document.querySelector('#gallery a[href="#/sankey"]')`); await wait(80); const y0 = await run('homeTop'), title = await run('document.title'); await run('history.back()'); await wait(200); const back0 = [await run('scrollY'), y0]; const back = Math.abs(back0[0]-back0[1])<1 && await run(`document.activeElement.getAttribute('href')`) === '#/sankey';
  await click(`document.querySelector('.ds-area-bar nav a:nth-child(2)')`); await wait(100); const all = await run(`Math.round(document.getElementById('all').getBoundingClientRect().top)+' bar '+Math.round(document.querySelector('.ds-area-bar').getBoundingClientRect().bottom)+' '+document.querySelector('.ds-area-bar [aria-current]').textContent`);
  await click(`document.querySelector('.ds-area-bar nav a')`); await wait(100); const up = await run('scrollY'); const edge = await run(`[document.querySelector('.ds-area-signature').getBoundingClientRect().left, document.querySelector('#home .ds-panel').getBoundingClientRect().left].map(Math.round).join('/')`);
  console.log(JSON.stringify({ all, up, edge, w, galleryTops: [...tops], scrollJumps: scrolls, bad, finals: w === +widths[0] ? seen : undefined, title, back }));
}
// Keyboard only, from a fresh page.
await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: pathToFileURL(file).href }); await wait(1000);
const steps = []; const now = () => run(`(document.activeElement.closest('label')||document.activeElement).textContent.trim().slice(0,40)`);
const press = async k => { await key(k); steps.push(await now()); };
for (let i = 0; i < 3; i++) await press('Tab');
await press('ArrowRight');
await press('Tab');
await press('Enter');
steps.push(await run('document.getElementById("total").textContent'));
await press('Enter');
steps.push(await run('document.getElementById("total").textContent'));
console.log('keyboard', steps.join(' > ')); console.log('errors', errors.length, errors.slice(0, 3)); await Promise.race([send('Browser.close'), wait(1000)]); process.exit();
