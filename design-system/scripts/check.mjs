// Opens a page in real Chrome at 1440 and 375 px, saves full screenshots and reports what a lint cannot see.
//   node scripts/check.mjs <page.html[?query][#hash] | http url> [folder for screenshots] [--click "Button text"]... [--dark] [--palette]
// --click takes the text of a button or a selector (#id, .class, [attr]). It reaches a view that opens with a button or closes a welcome guide; repeat it in order.
// --palette lists the colors painted on the page that this DS does not have: what a migration left behind.
// It also uses every DSFilters.bar: each filter must change the page, survive an empty choice and come back with Restablecer.
// Exit 1: script errors, sideways overflow, empty charts, cut or overlapping figures, filters that do nothing.
import { mkdir, readFile } from 'node:fs/promises'; import { basename, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
import { open } from './chrome.mjs';
export const inspect = `(() => {
  const found = [], seen = e => e.checkVisibility?.({ visibilityProperty: true }) ?? e.offsetParent;
  // On a phone innerWidth grows with the content: only clientWidth keeps the size of the screen.
  const screen = document.documentElement.clientWidth, extra = document.documentElement.scrollWidth - screen, held = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
  if (extra > 0) {
    const wide = [...document.querySelectorAll('body *')].filter(e => seen(e) && e.getBoundingClientRect().right > screen + 1 && !held(e) && ![...e.children].some(c => c.getBoundingClientRect().right > screen + 1)).slice(0, 3);
    found.push('la página se desborda ' + extra + ' px hacia el lado' + (wide.length ? ' por ' + wide.map(e => e.tagName.toLowerCase() + (e.getAttribute('class') ? '.' + e.getAttribute('class').trim().split(/\\s+/)[0] : '')).join(', ') : ''));
  }
  // An existing app keeps its own charts: say so, it is not a problem. The lint stops new ones.
  const own = [...document.querySelectorAll('[_echarts_instance_]')].filter(e => seen(e) && !e.closest('[data-ds-chart]')).length;
  const charts = [...document.querySelectorAll('[data-ds-chart]')].filter(seen);
  for (const c of charts) {
    const label = c.dataset.dsChart + (c.id ? ' #' + c.id : '');
    if (extra <= 0 && c.getBoundingClientRect().right + scrollX > screen + 1 && getComputedStyle(document.body).overflowX !== 'visible' && !held(c)) found.push(label + ': se corta a la derecha de la pantalla');
    if (c.querySelector('.ds-error')) { found.push(label + ': ' + c.textContent.trim()); continue; }
    if (c.querySelector(':scope > .ds-empty')) continue;
    const flat = c.querySelector('[data-ds-flat]')?.dataset.dsFlat;
    if (c.dataset.dsTime) found.push(label + ': ' + c.dataset.dsTime);
    if (flat) found.push(label + ': «' + flat + '» cambia, pero al lado de las demás se ve plana: ponla en su propio gráfico');
    if (!c.querySelector('svg path, svg rect, td, .x-tile, .day')) found.push(label + ': no se dibujó');
    // Every text lost in the background: the chart took the wrong theme.
    const inks = [...c.querySelectorAll('svg text')].filter(seen).map(t => getComputedStyle(t).fill), back = [];
    for (let e = c; e; e = e.parentElement) back.unshift(getComputedStyle(e).backgroundColor);
    const light = colors => { const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); for (const color of ['#fff', ...colors]) { pen.fillStyle = color; pen.fillRect(0, 0, 1, 1); }
      const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b + .05; };
    if (inks.length && c.dataset.dsChart !== 'mapa-areas') { const base = light(back); if ([...new Set(inks)].every(ink => { const k = light([...back, ink]); return Math.max(k, base) / Math.min(k, base) < 1.8; })) found.push(label + ': sus textos no se leen sobre el fondo'); }
    const frame = c.getBoundingClientRect(), areas = new Map();
    const texts = [...c.querySelectorAll('svg text')].filter(t => t.textContent.trim() && seen(t)).map(t => ({ t: t.textContent, b: t.getBoundingClientRect(), svg: t.ownerSVGElement, tilt: t.getAttribute('transform')?.startsWith('rotate(') })).filter(x => x.b.width);
    for (const [i, x] of texts.entries()) {
      if (/(…|\\.\\.\\.)$/.test(x.t)) found.push(label + ': nombre cortado «' + x.t + '»');
      if (x.b.left < frame.left - 1 || x.b.right > frame.right + 1) found.push(label + ': texto cortado «' + x.t + '»');
      const area = areas.get(x.svg) ?? areas.set(x.svg, x.svg.getBoundingClientRect()).get(x.svg);
      if (x.b.top < area.top - 2 || x.b.bottom > area.bottom + 2) found.push(label + ': texto cortado arriba o abajo «' + x.t + '»');
      for (const y of texts.slice(i + 1)) {
        const w = Math.min(x.b.right, y.b.right) - Math.max(x.b.left, y.b.left), h = Math.min(x.b.bottom, y.b.bottom) - Math.max(x.b.top, y.b.top);
        // Tilted names share a box, not their ink: what matters is the distance between their lines.
        if (w > 3 && h > 5 && !(x.tilt && y.tilt && Math.abs(x.b.right - y.b.right) > 19)) found.push(label + ': se enciman «' + x.t + '» y «' + y.t + '»');
      }
    }
  }
  // Several charts under one heading: each has to say what it measures.
  const panels = new Set(charts.map(c => c.parentElement?.closest('section,article,.ds-panel,.ds-card,[class*=panel],[class*=card]')).filter(Boolean));
  for (const panel of panels) {
    // Side by side, the short panel stretches and leaves a hole.
    const floor = Math.max(...[...panel.querySelectorAll('*')].filter(e => !e.children.length && seen(e)).map(e => e.getBoundingClientRect().bottom)), hole = Math.round(panel.getBoundingClientRect().bottom - floor);
    if (hole > 160 && screen > 800) found.push('el panel «' + (panel.querySelector('h1,h2,h3,h4')?.textContent.trim() ?? '') + '» deja ' + hole + ' px en blanco: ponlo junto a otro de alto parecido');
    const inside = charts.filter(c => c.parentElement.closest('section,article,.ds-panel,.ds-card,[class*=panel],[class*=card]') === panel);
    if (inside.length < 2) continue;
    let named = false, mute = 0;
    for (const e of panel.querySelectorAll('h1,h2,h3,h4,h5,h6,figcaption,legend,[data-ds-chart]')) {
      if (!e.matches('[data-ds-chart]')) { if (!e.closest('[data-ds-chart]')) named = true; continue; }
      if (!inside.includes(e)) continue;
      if (!named && !e.querySelector('.gx-title:not([hidden])') || named && e === inside[0] && !e.querySelector('.gx-title:not([hidden])') && e.previousElementSibling?.matches('.ds-panel-head,.ds-card-head,header')) mute++;
      named = false;
    }
    if (mute) found.push('el panel «' + (panel.querySelector('h1,h2,h3,h4')?.textContent.trim() ?? '') + '» tiene ' + inside.length + ' gráficos y ' + mute + ' sin decir qué miden: usa title');
  }
  for (const panel of document.querySelectorAll('.ds-panel + .ds-panel, .ds-panel + .ds-grid-2, .ds-grid-2 + .ds-panel, .ds-grid-2 + .ds-grid-2')) {
    const a = panel.previousElementSibling.getBoundingClientRect(), b = panel.getBoundingClientRect();
    if (seen(panel) && a.height && b.top >= a.top + a.height / 2 && b.top - a.bottom < 4) { found.push('paneles pegados: «' + (panel.querySelector('h1,h2,h3,h4')?.textContent.trim() ?? '') + '» no deja espacio con el de arriba'); break; }
  }
  for (const table of document.querySelectorAll('.ds-table--cards')) if (seen(table) && getComputedStyle(table).display === 'block' && table.tBodies[0]?.rows.length > 12) {
    found.push('una lista de ' + table.tBodies[0].rows.length + ' tarjetas mide ' + Math.round(table.getBoundingClientRect().height) + ' px de alto: usa ds-table--list'); break;
  }
  for (const head of document.querySelectorAll('.gx-heatmap tbody th[scope=row]:first-child')) if (seen(head)) {
    const range = document.createRange(); range.selectNodeContents(head);
    if (range.getBoundingClientRect().right > head.getBoundingClientRect().right + 1) { found.push('matriz: «' + head.textContent + '» se monta sobre la primera cifra'); break; }
  }
  for (const cell of document.querySelectorAll('.gx-heatmap td')) if (seen(cell) && cell.textContent.trim()) {
    const range = document.createRange(); range.selectNodeContents(cell);
    if (new Set([...range.getClientRects()].map(r => Math.round(r.top))).size > 1) { found.push('matriz: una cifra ocupa dos líneas «' + cell.textContent + '»'); break; }
  }
  return { charts: charts.map(c => c.dataset.dsChart), own, found };
})()`;

// Runs in the page. Uses the real controls, like a person would.
const useFilters = `(async () => {
  const wait = ms => new Promise(d => setTimeout(d, ms)), found = [];
  const page = () => { const copy = document.body.cloneNode(true); copy.querySelectorAll('.ds-filter-bar,.ds-toast,script,style').forEach(e => e.remove()); return copy.textContent.replace(/\\s+/g, ' '); };
  const broken = () => document.querySelector('[data-ds-chart] > .ds-error')?.textContent;
  for (const bar of document.querySelectorAll('.ds-filter-bar')) {
    const reset = bar.querySelector('.ds-btn--reset'), chips = [...bar.querySelectorAll('.ds-combo--chip')];
    if (!reset || !chips.length) continue;
    const start = page();
    for (const chip of chips) {
      const name = chip.querySelector('.ds-chip-key')?.textContent.trim(), inputs = () => [...chip.querySelectorAll('input:is([type=checkbox],[type=radio])')];
      const only = chip.querySelector('[data-ds-only]'), other = inputs().find(i => !i.checked);
      if (inputs().length < 2) continue;
      (only ?? other)?.click(); await wait(700);
      if (page() === start) found.push('el filtro ' + name + ' no cambia nada en la página');
      if (broken()) found.push('el filtro ' + name + ' rompe un gráfico: ' + broken());
      if (only) {
        inputs().filter(i => i.checked).forEach(i => i.click()); await wait(700);
        if (broken()) found.push(name + ' sin nada elegido rompe un gráfico: ' + broken());
        if (/NaN|undefined|Infinity/.test(page())) found.push(name + ' sin nada elegido muestra NaN, undefined o Infinity');
      }
      reset.click(); await wait(700);
      if (page() !== start) found.push('Restablecer no vuelve al inicio después de usar ' + name);
    }
    found.used = (found.used ?? 0) + chips.length;
  }
  return { used: found.used ?? 0, found: [...found] };
})()`;

// Runs in the page. An app may ignore the system preference: use its own button, then the DS attribute.
const goDark = `(async () => {
  const dark = () => { const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); pen.fillStyle = '#fff'; pen.fillRect(0, 0, 1, 1);
    // The page may paint a container instead of the body: look behind a chart, or in the middle of the screen.
    const path = []; for (let e = document.querySelector('[data-ds-chart]')?.parentElement ?? document.elementFromPoint(innerWidth / 2, innerHeight / 2) ?? document.body; e; e = e.parentElement) path.unshift(e);
    for (const e of path) { pen.fillStyle = getComputedStyle(e).backgroundColor; pen.fillRect(0, 0, 1, 1); }
    const [r, g, b] = pen.getImageData(0, 0, 1, 1).data; return .2126 * r + .7152 * g + .0722 * b < 110; };
  const tries = [() => [...document.querySelectorAll('button,[role=switch]')].find(e => e.checkVisibility() && /\\b(?:modo|tema) (?:oscuro|noche|nocturno)\\b|\\bdark\\b|\\btema\\b|^\\s*oscuro\\b/i.test([e.ariaLabel, e.title, e.textContent].join(' ')))?.click(),
    () => { document.documentElement.dataset.theme = 'dark'; }];
  for (const go of tries) { if (dark()) return true; go(); await new Promise(d => setTimeout(d, 1200)); }
  return dark();
})()`;

// Runs in the page. A tint of a DS color over white or over the surface counts as DS.
const strays = palette => `(() => {
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), cache = new Map();
  const rgb = color => { if (!cache.has(color)) { pen.clearRect(0, 0, 1, 1); pen.fillStyle = color; pen.fillRect(0, 0, 1, 1); const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data; cache.set(color, a < 13 ? null : [r, g, b]); } return cache.get(color); };
  const known = ${JSON.stringify(palette)}.map(rgb).filter(Boolean), ends = [[255, 255, 255], [0, 0, 0], rgb(getComputedStyle(document.body).backgroundColor)].filter(Boolean);
  const near = c => known.some(k => ends.some((end, i) => { const d = end.map((v, n) => v - k[n]), size = d.reduce((s, v) => s + v * v, 0) || 1;
    const t = Math.max(0, Math.min(i === 1 ? .2 : 1, d.reduce((s, v, n) => s + v * (c[n] - k[n]), 0) / size)); return Math.hypot(...c.map((v, n) => v - k[n] - t * d[n])) < 9; }));
  const seen = new Map();
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('[data-ds-chart],script,style,defs') || !e.checkVisibility()) continue;
    const s = getComputedStyle(e), svg = e instanceof SVGElement, uses = [];
    if (svg) { if (e.matches('path,rect,circle,ellipse,line,polyline,polygon,text,tspan')) uses.push(['relleno', s.fill], ['trazo', s.stroke]); }
    else {
      uses.push(['fondo', s.backgroundColor]);
      if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) uses.push(['texto', s.color]);
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) if (parseFloat(s['border' + side + 'Width']) && s['border' + side + 'Style'] !== 'none') uses.push(['borde', s['border' + side + 'Color']]);
      for (const color of s.backgroundImage.startsWith('url') ? [] : s.backgroundImage.match(/(?:rgba?|color|oklch|hsla?)\\([^()]*\\)|#[0-9a-f]{3,8}/gi) ?? []) uses.push(['degradado', color]);
    }
    for (const [use, color] of uses) {
      const c = color && color !== 'none' && !color.startsWith('url') ? rgb(color) : null;
      if (!c || Math.max(...c) - Math.min(...c) < 22 || near(c)) continue;
      const key = '#' + c.map(v => v.toString(16).padStart(2, '0')).join('') + ' en ' + use, name = e.tagName.toLowerCase() + (e.getAttribute('class') ? '.' + e.getAttribute('class').trim().split(/\\s+/)[0] : '');
      const found = seen.get(key) ?? seen.set(key, { n: 0, where: new Set() }).get(key); found.n++; found.where.add(name);
    }
  }
  // Its colors may belong to the DS and still look like the old version: bright blue data and pill buttons.
  const accent = rgb(getComputedStyle(document.documentElement).getPropertyValue('--ds-accent').trim() || 'transparent')?.join(), main = rgb(getComputedStyle(document.documentElement).getPropertyValue('--ds-primary').trim() || 'transparent')?.join(), hints = [];
  const shown = [...document.querySelectorAll('body *')].filter(e => !e.closest('[data-ds-chart],script,style,defs') && e.checkVisibility()), name = e => e.tagName.toLowerCase() + (e.getAttribute('class') ? '.' + e.getAttribute('class').trim().split(/\\s+/)[0] : '');
  const bright = accent && accent !== main ? shown.filter(e => { const s = getComputedStyle(e), c = e instanceof SVGElement ? (e.matches('path,rect,circle,polygon') ? s.fill : '') : s.backgroundColor; return c && Math.max(e.getBoundingClientRect().width, e.getBoundingClientRect().height) > 24 && /^(rgb\\(|#|color\\()/.test(c) && rgb(c)?.join() === accent; }) : [];
  if (bright.length) hints.push('ojo: ' + bright.length + ' pintados con --ds-accent (' + [...new Set(bright.map(name))].slice(0, 3).join(', ') + '). Datos, barras y selección van en --ds-primary');
  const pills = shown.filter(e => e.matches('button,.ds-btn') && !e.matches('[class*=badge],[class*=chip],[class*=link]') && getComputedStyle(e).position !== 'fixed' && e.textContent.trim() && e.offsetWidth > e.offsetHeight * 1.4 && parseFloat(getComputedStyle(e).borderTopLeftRadius) >= e.offsetHeight / 2 - 1);
  if (pills.length) hints.push('ojo: ' + pills.length + ' botones en píldora (' + [...new Set(pills.map(name))].slice(0, 3).join(', ') + '). En una app BI van rectos: ds-btn--rect, ds-segmented--rect');
  return { hints, left: [...seen].sort((a, b) => b[1].n - a[1].n).map(([key, { n, where }]) => key + ' · ' + n + (n === 1 ? ' vez' : ' veces') + ' · ' + [...where].slice(0, 3).join(', ')) };
})()`;

export async function check(browser, target, folder, { clicks = [], dark = false, palette = false } = {}) {
  const name = basename(target.split(/[?#]/)[0]).replace(/\.\w+$/, '') || 'page';
  let bad = 0;
  const reached = new Set();
  if (folder) await mkdir(folder, { recursive: true });
  await browser.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
  for (const width of [1440, 375]) {
    await browser.go(target, width);
    await browser.wait(2600);
    const missing = [];
    for (const text of clicks) {
      // 'off' when what was asked for is there but disabled: another button with a similar name is not it.
      const hit = await browser.run(`(() => {
        const text = ${JSON.stringify(text)}, off = e => e.disabled || e.ariaDisabled === 'true', shown = q => [...document.querySelectorAll(q)].filter(e => e.checkVisibility());
        let found = []; if (/^[#.[]/.test(text)) try { found = shown(text); } catch {}
        if (!found.length) { const all = shown('button,a,summary,[role=button],[role=tab]'), same = all.filter(e => e.textContent.trim() === text); found = same.length ? same : all.filter(e => e.textContent.includes(text)); }
        const e = found.find(e => !off(e)); if (!e) return found.length ? 'off' : false;
        e.click ? e.click() : e.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; })()`);
      if (hit === true) reached.add(text);
      else if (!reached.has(text)) missing.push(hit ? `el botón «${text}» está deshabilitado` : `no encontré el botón «${text}»`); // a guide opens only once
      await browser.wait(1500);
    }
    if (dark && !await browser.run(goDark)) missing.push('la página sigue clara con --dark: no tiene modo oscuro o no lo encontré');
    const { charts, own, found } = await browser.run(inspect);
    const shot = folder && join(folder, `${name}-${width}.png`);
    // An open window is centered on the screen: taking the whole page would leave it out of sight.
    if (shot) await browser.shot(shot, width, await browser.run(`!!document.querySelector('dialog:modal')`));
    const filters = width === 1440 ? await browser.run(useFilters) : { used: 0, found: [] };
    if (!charts.length && !clicks.length && width === 1440 && await browser.run('!!window.echarts')) console.log('  ojo: en esta vista no hay gráficos de ChartKit. Si agregaste uno en otra vista, llega con --click "Nombre del botón".');
    if (width === 1440 && !/[\\/]recipes[\\/]/.test(target) && await browser.run(`document.querySelector('.ds-area-kicker')?.textContent.trim() === 'Área' || document.querySelector('.ds-area-sub')?.textContent.trim() === 'Equipo'`)) console.log('  ojo: la cabecera todavía trae el texto de ejemplo («Área» o «Equipo»)');
    const all = [...new Set([...browser.errors.map(e => 'error: ' + e), ...missing, ...found, ...filters.found])];
    bad += all.length;
    console.log(`${width} px · ${charts.length} gráficos (${charts.join(', ') || 'ninguno'})${own ? ` · ${own} propios de la app` : ''}${filters.used ? ` · ${filters.used} filtros usados` : ''} · ${all.length} problema(s)${shot ? ' · ' + shot : ''}`);
    for (const line of all) console.log('  ' + line);
    if (palette && width === 1440) {
      const { static: fixed, light, dark: night } = JSON.parse(await readFile(new URL('../tokens/tokens.json', import.meta.url), 'utf8'));
      const colors = [...new Set(JSON.stringify([fixed, dark ? night : light]).match(/#[0-9a-f]{6}\b/gi))], { left, hints } = await browser.run(strays(colors));
      bad += left.length;
      console.log(left.length ? `  ${left.length} colores que no son de este DS:` : '  paleta: todos los colores son de este DS');
      for (const line of left.slice(0, 30)) console.log('    ' + line);
      for (const line of hints) console.log('  ' + line);
    }
  }
  return bad;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), rest = [], clicks = [];
  let dark = false, palette = false;
  while (args.length) { const a = args.shift(); if (a === '--click') clicks.push(args.shift()); else if (a === '--dark') dark = true; else if (a === '--palette') palette = true; else rest.push(a); }
  const [target, folder = '.'] = rest;
  if (!target || target.startsWith('-')) { console.log('node scripts/check.mjs <page.html> [folder] [--click "text"] [--dark] [--palette]\nCada captura queda en folder como <page>-1440.png y <page>-375.png. --click usa el texto del botón o un selector ("#filtros", "[data-area]"); se repite en orden.'); process.exit(2); }
  const browser = await open();
  const bad = await check(browser, target, folder, { clicks, dark, palette });
  browser.close();
  process.exit(bad ? 1 : 0);
}
