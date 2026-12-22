// Captures each approved chart from its study: node scripts/shots.mjs <studies-folder> [chart-id ...]
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const OUT = join(ROOT, 'thumbs');
const CHROME = process.env.CHROME_BIN || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
// Viewport width per size. Small keeps the text readable inside a card.
const SIZES = { small: 440, large: 1300 };
const WIDER = { 'mapa-areas': 620, sankey: 620 };

const [folder, ...only] = process.argv.slice(2);
const STUDIES = resolve(folder || join(ROOT, '..'));
const { charts } = JSON.parse(await readFile(join(ROOT, 'catalog.json'), 'utf8'));
const ids = only.length ? only : Object.keys(charts);
const wait = ms => new Promise(done => setTimeout(done, ms));
await mkdir(OUT, { recursive: true });

const profile = await mkdtemp(join(tmpdir(), 'shots-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--force-prefers-reduced-motion', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const port = await new Promise(done => chrome.stderr.on('data', text => { const found = /127\.0\.0\.1:(\d+)/.exec(text); if (found) done(found[1]); }));
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(target => target.type === 'page');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(done => { socket.onopen = done; });
let last = 0;
const pending = new Map();
socket.onmessage = event => { const message = JSON.parse(event.data); pending.get(message.id)?.(message); pending.delete(message.id); };
const send = (method, params = {}) => new Promise((done, fail) => {
  pending.set(++last, message => message.error ? fail(Error(method + ': ' + message.error.message)) : done(message.result));
  socket.send(JSON.stringify({ id: last, method, params }));
});
const run = async expression => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
};

try {
  // The full capture has no scrollbar: measuring with one would shift the crop.
  await send('Emulation.setScrollbarsHidden', { hidden: true });
  for (const id of ids) {
    const { study, shot } = charts[id];
    for (const [size, base] of Object.entries(SIZES)) {
      const width = size === 'small' ? WIDER[id] || base : base;
      await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 2, mobile: false });
      await send('Page.navigate', { url: 'about:blank' });
      await send('Page.navigate', { url: pathToFileURL(join(STUDIES, study.split('#')[0])).href });
      await wait(1200);
      // Small shots go without figures so the shape reads first.
      if (size === 'small') await run(`document.querySelectorAll('.ds-btn[aria-pressed=true]').forEach(b => b.textContent.trim() === 'Valores' && b.click())`);
      await wait(700);
      // The large shot includes the line above the chart: its scale, or what the vertical axis and the size mean.
      const box = await run(`(() => {
        const chart = document.querySelector(${JSON.stringify(shot)}), r = chart.getBoundingClientRect(), above = chart.previousElementSibling;
        const top = ${size === 'large'} && above?.matches('.meta, .legend, .x-info') ? above.getBoundingClientRect().top - 3 : r.top + 3;
        return { x: r.x + scrollX, y: top + scrollY, width: r.width, height: r.bottom - top };
      })()`);
      const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 88, captureBeyondViewport: true, clip: { ...box, scale: 1 } });
      await writeFile(join(OUT, `${id}-${size}.webp`), Buffer.from(data, 'base64'));
      console.log(id, size, Math.round(box.width) + 'x' + Math.round(box.height));
    }
  }
} finally {
  await send('Browser.close').catch(() => {});
  if (chrome.exitCode === null) await Promise.race([new Promise(done => chrome.once('exit', done)), wait(5000)]);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
}
