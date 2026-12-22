// Minimal Chrome driver over CDP, without dependencies.
import { spawn } from 'node:child_process'; import { mkdtemp, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join, resolve } from 'node:path'; import { pathToFileURL } from 'node:url';
// A local file may carry a query and a hash: page.html?demo=1#/view
export const address = target => /^(https?|file):/.test(target) ? target : pathToFileURL(resolve(target.replace(/[?#].*$/, ''))).href + (/[?#].*$/.exec(target)?.[0] ?? '');
export async function open() {
  const chrome = spawn(process.env.CHROME_BIN || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--remote-debugging-port=0', '--user-data-dir=' + await mkdtemp(join(tmpdir(), 'ds-check-')), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise(done => chrome.stderr.on('data', t => { const f = /127\.0\.0\.1:(\d+)/.exec(t); if (f) done(f[1]); }));
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(done => { ws.onopen = done; });
  let id = 0; const waiting = new Map(), errors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 200));
    waiting.get(m.id)?.(m.result); waiting.delete(m.id);
  };
  const send = (method, params = {}) => new Promise(done => { waiting.set(++id, done); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  const size = (width, height = 900) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 800 });
  return {
    errors, send, size,
    wait: ms => new Promise(done => setTimeout(done, ms)),
    async go(target, width = 1440) {
      errors.length = 0;
      await size(width);
      await send('Page.navigate', { url: 'about:blank' });
      const { errorText } = await send('Page.navigate', { url: address(target) });
      if (errorText) errors.push('no se pudo abrir ' + target + ' (' + errorText + ')');
    },
    async run(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    // Grow the window to the whole page, so sideways-scrolling tables are painted too.
    async shot(file, width, screen = false) {
      const { cssContentSize } = await send('Page.getLayoutMetrics');
      await size(width, screen ? 900 : Math.min(12000, Math.ceil(cssContentSize.height)));
      await new Promise(done => setTimeout(done, 500));
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      await writeFile(file, Buffer.from(data, 'base64'));
    },
    close() { ws.close(); chrome.kill(); }
  };
}
