(() => {
const mounts = new WeakMap();
const timers = new WeakMap();
const option = '[data-ds-option]';
const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function tone(val, spec) {
if (val == null || Number.isNaN(val) || !spec || spec.enabled === false) return null;
const low = spec.polarity === 'lower-better' || spec.polarity === 'lower';
if (low) return val < spec.green ? 'success' : val < spec.amber ? 'warning' : 'danger';
return val >= spec.green ? 'success' : val >= spec.amber ? 'warning' : 'danger';
}
function syncCount(combo) {
const badge = combo?.querySelector('[data-ds-count]');
if (!badge) return;
const n = combo.querySelectorAll(option + ' input[type=checkbox]:checked').length;
badge.textContent = n;
badge.hidden = !n;
}
function toast(text, root = document) {
let box = root.querySelector('.ds-toast');
if (!box) {
box = document.createElement('div');
box.className = 'ds-toast';
(root.body || root).append(box);
}
box.setAttribute('role', 'status');
box.setAttribute('aria-live', 'polite');
box.hidden = false;
box.textContent = text;
clearTimeout(timers.get(box));
timers.set(box, setTimeout(() => { box.textContent = ''; }, 4000));
}
function saved(el) {
if (!el) return; // a filter may have left it out
clearTimeout(timers.get(el));
el.classList.remove('is-saved');
void el.offsetWidth;
el.classList.add('is-saved');
timers.set(el, setTimeout(() => el.classList.remove('is-saved'), 3400)); // longer than the slowest rhythm
}
function destroy(root = document) {
mounts.get(root)?.destroy();
}
function mount(root = document) {
if (mounts.has(root)) return mounts.get(root);
const ctrl = new AbortController();
const { signal } = ctrl;
const opened = new Set();
const on = (event, handler) => root.addEventListener(event, handler, { signal });
root.querySelectorAll('.ds-combo').forEach(syncCount);
on('click', ev => {
const group = ev.target.closest('.ds-segmented');
if (group) requestAnimationFrame(() => {
if (!signal.aborted && root.contains(group)) positionIndicator(group);
});
const chip = ev.detail && ev.target.matches('.ds-combo--chip input[type=radio]')
&& ev.target.closest('.ds-combo--chip');
if (chip) chip.open = false;
const activePop = ev.target.closest('.ds-combo--pop');
for (const pop of root.querySelectorAll('.ds-combo--pop[open]')) {
if (pop !== activePop) pop.open = false;
}
const btn = ev.target.closest('[data-ds-open],[data-ds-close],[data-ds-only]');
if (!btn) return;
if (btn.hasAttribute('data-ds-open')) {
const dlg = root.querySelector('#' + CSS.escape(btn.dataset.dsOpen));
if (!dlg || dlg.open) return;
dlg.showModal();
opened.add(dlg);
dlg.addEventListener('close', () => { opened.delete(dlg); btn.focus(); }, { once: true, signal });
} else if (btn.hasAttribute('data-ds-close')) {
btn.closest('dialog')?.close();
} else {
const combo = btn.closest('.ds-combo');
const sel = btn.closest(option)?.querySelector('input[type=checkbox]');
if (!combo || !sel || sel.disabled) return;
const changed = [];
for (const el of combo.querySelectorAll(option + ' input[type=checkbox]:enabled')) {
if (el.checked !== (el === sel)) { el.checked = el === sel; changed.push(el); }
}
for (const el of changed) el.dispatchEvent(new Event('change', { bubbles: true }));
syncCount(combo);
}
});
root.addEventListener('toggle', ({ target }) => {
if (!target.matches?.('.ds-combo--chip[open]')) return;
const panel = target.querySelector('.ds-combo-panel'), list = target.querySelector('.ds-options');
if (target.dataset.dsSide === 'auto') { target.classList.remove('ds-combo--end'); delete target.dataset.dsSide; }
if (!target.matches('.ds-combo--end') && panel.getBoundingClientRect().right > document.documentElement.clientWidth) {
target.classList.add('ds-combo--end');
target.dataset.dsSide = 'auto';
}
const row = list?.querySelector('input[type=radio]:checked')?.closest(option);
if (row) list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top - (list.clientHeight - row.offsetHeight) / 2;
}, { capture: true, signal });
on('change', ({ target }) => {
if (target.matches('.ds-combo input[type=checkbox]')) syncCount(target.closest('.ds-combo'));
});
on('input', ({ target }) => {
if (!target.matches('.ds-combo input[type=search]')) return;
const combo = target.closest('.ds-combo');
const q = fold(target.value.trim());
let n = 0;
for (const row of combo.querySelectorAll(option)) {
row.hidden = !fold((row.querySelector('label') || row).textContent).includes(q);
if (!row.hidden) n++;
}
const empty = combo.querySelector('.ds-empty');
if (empty) empty.hidden = !!n;
});
on('keydown', ev => {
const combo = ev.target.closest('.ds-combo');
if (!combo) return;
const search = combo.querySelector('input[type=search]');
if (ev.key === 'Escape') {
if (search?.value) {
ev.preventDefault();
search.value = '';
search.dispatchEvent(new Event('input', { bubbles: true }));
search.focus();
} else if (combo.matches('.ds-combo--pop[open]')) {
ev.preventDefault();
combo.open = false;
combo.querySelector('summary')?.focus();
}
return;
}
if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
const list = [...combo.querySelectorAll(option + ':not([hidden]) input[type=checkbox]:enabled')];
if (!list.length) return;
ev.preventDefault();
const i = list.indexOf(ev.target);
if (ev.key === 'ArrowDown') list[(i + 1) % list.length].focus();
else if (i <= 0) search?.focus();
else list[i - 1].focus();
});
function showTab(list, tab) {
const box = list.getBoundingClientRect(), at = tab.getBoundingClientRect();
if (at.left < box.left) list.scrollLeft -= box.left - at.left + 16;
else if (at.right > box.right) list.scrollLeft += at.right - box.right + 16;
}
for (const tab of root.querySelectorAll('[data-ds-tabs] [aria-selected=true]')) showTab(tab.closest('[data-ds-tabs]'), tab);
function openTab(list, tab) {
for (const t of list.querySelectorAll('[role=tab]')) {
t.setAttribute('aria-selected', String(t === tab));
t.tabIndex = t === tab ? 0 : -1;
const panel = document.getElementById(t.getAttribute('aria-controls'));
if (panel) panel.hidden = t !== tab;
}
showTab(list, tab);
list.dispatchEvent(new CustomEvent('ds-tab', { bubbles: true, detail: tab.getAttribute('aria-controls') }));
}
root.addEventListener('click', ev => {
const tab = ev.target.closest?.('[data-ds-tabs] [role=tab]:not([aria-disabled=true])');
if (tab) openTab(tab.closest('[data-ds-tabs]'), tab);
}, { signal });
root.addEventListener('keydown', ev => {
const tab = ev.target.closest?.('[data-ds-tabs] [role=tab]');
if (!tab || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
const list = tab.closest('[data-ds-tabs]'), tabs = [...list.querySelectorAll('[role=tab]:not(:disabled,[aria-disabled=true])')], i = tabs.indexOf(tab);
const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[ev.key];
if (to === undefined) return;
ev.preventDefault();
const next = tabs[(to + tabs.length) % tabs.length];
next.focus();
openTab(list, next);
}, { signal });
function clearIndicator(group) {
group.classList.remove('is-sliding');
group.querySelector('[data-ds-pill]')?.remove();
}
function positionIndicator(group) {
const active = group.querySelector('.active,[aria-pressed=true],[aria-selected=true]');
if (!active) return clearIndicator(group);
let indicator = group.querySelector('[data-ds-pill]');
if (!indicator) {
indicator = document.createElement('span');
indicator.dataset.dsPill = 'true';
indicator.ariaHidden = 'true';
group.prepend(indicator);
}
group.classList.add('is-sliding');
indicator.style.width = `${active.offsetWidth}px`;
indicator.style.height = `${active.offsetHeight}px`;
indicator.style.transform = `translate(${active.offsetLeft}px,${active.offsetTop}px)`;
}
function refresh() {
if (!signal.aborted) root.querySelectorAll('.ds-segmented').forEach(positionIndicator);
}
refresh();
addEventListener('resize', refresh, { signal });
document.fonts?.ready.then(refresh);
document.fonts?.addEventListener('loadingdone', refresh, { signal });
const api = {
refresh,
destroy() {
if (signal.aborted) return;
ctrl.abort();
root.querySelectorAll('.ds-segmented.is-sliding').forEach(clearIndicator);
for (const dlg of opened) dlg.close();
opened.clear();
mounts.delete(root);
}
};
mounts.set(root, api);
return api;
}
globalThis.DS = { mount, destroy, toast, saved, tone };
})();

// Multi-select adapter for the standard DS chip. Requires DS.mount(root).
(() => {
  // Options are text, as in any checkbox: a year given as a number comes back as '2026'.
  function checklist({ key, label, options, selected, search = false, feminine = false }) {
    selected = selected?.map(String);
    const chip = document.createElement('details');
    chip.className = 'ds-combo ds-combo--pop ds-combo--chip';
    chip.innerHTML = '<summary><span class="ds-chip-key"></span><strong></strong></summary>' +
      '<div class="ds-combo-panel"><div class="ds-options"></div>' +
      '<div class="ds-empty" hidden>Sin coincidencias</div>' +
      '<button class="ds-combo-clear" type="button"></button></div>';
    chip.querySelector('.ds-chip-key').textContent = label;
    const list = chip.querySelector('.ds-options');
    const all = chip.querySelector('.ds-combo-clear');
    const summary = chip.querySelector('strong');
    const every = feminine ? 'Todas' : 'Todos';
    all.textContent = 'Seleccionar ' + every.toLowerCase();
    let query;
    if (search) {
      query = document.createElement('input');
      query.type = 'search';
      query.placeholder = 'Buscar ' + label.toLowerCase();
      query.setAttribute('aria-label', query.placeholder);
      list.before(query);
    }
    const inputs = () => Array.from(list.querySelectorAll('input'));
    const values = () => inputs().filter(i => i.checked).map(i => i.value);
    function sync() {
      const items = inputs(), on = items.filter(i => i.checked);
      summary.textContent = !on.length ? 'Sin elegir' : on.length === items.length && items.length > 1
        ? every : on.length === 1 ? on[0].value : on.length + ' de ' + items.length;
      chip.classList.toggle('is-filtered', items.some(i => i.checked !== i.defaultChecked));
    }
    function clearSearch() {
      if (!query) return;
      query.value = '';
      list.querySelectorAll('[data-ds-option]').forEach(row => row.hidden = false);
      chip.querySelector('.ds-empty').hidden = true;
    }
    function set(next) {
      const chosen = new Set(Array.from(next, String));
      for (const input of inputs()) input.checked = chosen.has(input.value);
      sync();
    }
    function replace(items, chosen = items) {
      items = items.map(String);
      list.replaceChildren();
      for (const value of items) {
        const row = document.createElement('div');
        row.setAttribute('data-ds-option', '');
        row.innerHTML = '<label><input type="checkbox"></label><button type="button" data-ds-only></button>';
        const input = row.querySelector('input'), only = row.querySelector('button');
        input.name = key;
        input.value = value;
        input.defaultChecked = !selected || selected.includes(value);
        input.parentElement.append(' ' + value);
        only.textContent = feminine ? 'Solo esta' : 'Solo este';
        only.setAttribute('aria-label', only.textContent + ' · ' + value);
        list.append(row);
      }
      clearSearch();
      set(chosen);
    }
    chip.addEventListener('change', sync);
    chip.addEventListener('toggle', () => { if (!chip.open) clearSearch(); });
    all.addEventListener('click', () => {
      clearSearch();
      set(inputs().map(i => i.value));
      chip.dispatchEvent(new Event('change', { bubbles: true }));
    });
    replace(options, selected);
    return { chip, values, set, replace, reset() {
      clearSearch();
      set(inputs().filter(i => i.defaultChecked).map(i => i.value));
    }};
  }
  // Exclusive choice in the same chip: a closing month, a unit.
  function choice({ key, label, options, selected = options[0] }) {
    selected = String(selected);
    const chip = document.createElement('details');
    chip.className = 'ds-combo ds-combo--pop ds-combo--chip';
    chip.innerHTML = '<summary><span class="ds-chip-key"></span><strong></strong></summary><div class="ds-combo-panel"><div class="ds-options"></div></div>';
    chip.querySelector('.ds-chip-key').textContent = label;
    const list = chip.querySelector('.ds-options');
    const inputs = () => Array.from(list.querySelectorAll('input'));
    const values = () => inputs().filter(i => i.checked).map(i => i.value);
    function sync() {
      chip.querySelector('strong').textContent = values()[0] ?? 'Sin elegir';
      chip.classList.toggle('is-filtered', inputs().some(i => i.checked !== i.defaultChecked));
    }
    function replace(items, chosen = [items.includes(selected) ? selected : items[0]]) {
      list.replaceChildren(...items.map(value => {
        const row = document.createElement('div');
        row.setAttribute('data-ds-option', '');
        row.innerHTML = '<label><input type="radio"></label>';
        const input = row.querySelector('input');
        Object.assign(input, { name: key, value, defaultChecked: value === (items.includes(selected) ? selected : items[0]) });
        input.parentElement.append(' ' + value);
        return row;
      }));
      for (const input of inputs()) input.checked = input.value === chosen[0];
      sync();
    }
    chip.addEventListener('change', sync);
    replace(options);
    return { chip, values, replace, reset() { for (const i of inputs()) i.checked = i.defaultChecked; sync(); } };
  }

  // The whole filter bar in one call. fields: { key, label, options, single, search, feminine, selected }.
  // options can be a function of the values chosen so far: a dependent filter keeps what is still valid.
  function bar(el, fields, onChange) {
    const allowed = ['key', 'label', 'options', 'single', 'search', 'feminine', 'selected'];
    for (const f of fields) {
      const extra = Object.keys(f).filter(k => !allowed.includes(k));
      if (extra.length) throw new TypeError('Filtro ' + f.key + ' no admite ' + extra.join(', ') + '. Opciones: ' + allowed.join(', '));
    }
    const state = {};
    const listed = f => (typeof f.options === 'function' ? f.options({ ...state }) : f.options).map(String);
    const read = (f, control) => { state[f.key] = f.single ? control.values()[0] : control.values(); };
    el.classList.add('ds-filter-bar');
    el.setAttribute('role', 'group');
    if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', 'Filtros');
    const controls = fields.map(f => {
      const options = listed(f);
      const control = f.single ? choice({ ...f, options }) : checklist({ search: options.length > 8, ...f, options });
      control.options = options;
      read(f, control);
      return control;
    });
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'ds-btn ds-btn--ghost ds-btn--sm ds-btn--rect ds-btn--reset';
    reset.textContent = 'Restablecer';
    el.replaceChildren(...controls.map(c => c.chip), reset);
    const sync = () => { reset.disabled = !controls.some(c => c.chip.classList.contains('is-filtered')); };
    // Dependent filters follow the ones before them.
    function cascade() {
      fields.forEach((f, i) => {
        const control = controls[i];
        if (typeof f.options === 'function') {
          const next = listed(f), before = control.values(), all = before.length === control.options.length;
          if (next.join('\n') !== control.options.join('\n')) {
            const kept = before.filter(v => next.includes(v)), lost = !all && before.length && !kept.length;
            control.options = next;
            if (f.single) control.replace(next, kept.length ? kept : undefined);
            else control.replace(next, all || lost ? next : kept);
            if (lost) globalThis.DS?.toast(f.label + ' volvió a su valor inicial: la selección no existe en el filtro nuevo.');
          }
        }
        read(f, control);
      });
      sync();
    }
    // «Solo este» changes several boxes in one click: report them once.
    let queued = false;
    el.addEventListener('change', () => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => { queued = false; cascade(); onChange?.({ ...state }); });
    });
    reset.addEventListener('click', () => {
      if (document.activeElement === reset) controls[0]?.chip.querySelector('summary').focus();
      controls.forEach((c, i) => { c.reset(); read(fields[i], c); });
      cascade();
      controls.forEach((c, i) => { if (typeof fields[i].options === 'function') { c.reset(); read(fields[i], c); } });
      sync();
      onChange?.({ ...state });
    });
    sync();
    return { values: () => ({ ...state }), reset: () => reset.click() };
  }
  globalThis.DSFilters = { checklist, bar };
})();

(() => {
  const instances = new WeakMap();
  function mount(bar, onChange) {
    if (instances.has(bar)) return instances.get(bar);
    const controller = new AbortController();
    const { signal } = controller;
    const page = document.documentElement;
    const previous = page.style.getPropertyValue('--ds-nav-height');
    let anchor = 0, away = false, frame = 0;
    function update(reveal = false) {
      const y = Math.max(0, window.scrollY);
      const height = bar.offsetHeight;
      if (reveal || bar.dataset.dsNav !== 'smart' || y <= height ||
          bar.matches(':has(:focus-visible, details[open])')) {
        away = false;
        anchor = y;
      } else if ((away ? anchor - y : y - anchor) >= 12) {
        away = !away;
        anchor = y;
      } else {
        anchor = away ? Math.max(y, anchor) : Math.min(y, anchor);
      }
      bar.toggleAttribute('data-away', away);
      bar.toggleAttribute('data-raised', y > 0);
      onChange?.(height, away);
    }
    function resize() {
      page.style.setProperty('--ds-nav-height', bar.offsetHeight + 'px');
      update(true);
    }
    const reveal = () => update(true);
    const observer = new ResizeObserver(resize);
    observer.observe(bar);
    resize();
    bar.addEventListener('focusin', reveal, { signal });
    window.addEventListener('hashchange', reveal, { signal });
    window.addEventListener('scroll', () => {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; update(); });
    }, { signal, passive: true });
    signal.addEventListener('abort', () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      bar.removeAttribute('data-away');
      bar.removeAttribute('data-raised');
      if (previous) page.style.setProperty('--ds-nav-height', previous);
      else page.style.removeProperty('--ds-nav-height');
    }, { once: true });
    const api = { reveal, destroy() {
      controller.abort();
      instances.delete(bar);
    }};
    instances.set(bar, api);
    return api;
  }
  globalThis.DSNav = { mount };
})();

/* ds tokens (generated). Fallback for charts without DOM. */
globalThis.DS_TOKENS={
 "version": "1.7.0",
 "static": {
  "font": "\"Inter\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif",
  "font-head": "\"Inter Tight\", \"Inter\", system-ui, sans-serif",
  "font-size-xs": ".75rem",
  "font-size-sm": ".8125rem",
  "font-size-md": ".875rem",
  "font-size-lg": "1rem",
  "font-size-xl": "1.25rem",
  "font-size-2xl": "1.625rem",
  "font-size-3xl": "2.125rem",
  "font-size-4xl": "3rem",
  "radius": "20px",
  "radius-sm": "12px",
  "radius-pill": "999px",
  "ease": "cubic-bezier(.16, 1, .3, 1)",
  "ease-flat": "cubic-bezier(.16, 1, .3, 1)",
  "spring": "cubic-bezier(.2, 0, 0, 1)",
  "dur-fast": "150ms",
  "dur-base": "260ms",
  "dur-slow": "420ms",
  "stagger": "60ms",
  "move": "12px",
  "space-1": "4px",
  "space-2": "8px",
  "space-3": "12px",
  "space-4": "16px",
  "space-5": "24px",
  "space-6": "32px",
  "lvl-1": "var(--ds-accent)",
  "lvl-2": "color-mix(in srgb, var(--ds-accent) 78%, var(--ds-elevated))",
  "lvl-3": "color-mix(in srgb, var(--ds-accent) 58%, var(--ds-elevated))",
  "lvl-4": "color-mix(in srgb, var(--ds-accent) 40%, var(--ds-elevated))",
  "lvl-5": "color-mix(in srgb, var(--ds-accent) 22%, var(--ds-elevated))"
 },
 "light": {
  "primary": "#072C56",
  "navy": "#072C56",
  "navy-2": "#0C3467",
  "on-navy": "#FFFFFF",
  "heading": "#072C56",
  "accent": "#245AB5",
  "on-accent": "#FFFFFF",
  "red": "#D20A11",
  "bg": "#F2F4F7",
  "elevated": "#FFFFFF",
  "text": "#1E2430",
  "text-secondary": "#4B5563",
  "text-tertiary": "#667080",
  "fill": "rgba(7, 44, 86, 0.07)",
  "stroke": "#DDE3EA",
  "stroke-tertiary": "#E8ECF1",
  "control-bg": "#FFFFFF",
  "control-stroke": "#7C8798",
  "success": "#087257",
  "success-bg": "#E5F6EE",
  "warning": "#895D06",
  "warning-bg": "#FCF3E0",
  "danger": "#B42C46",
  "on-danger": "#FFFFFF",
  "danger-bg": "#FBE7E8",
  "info-bg": "rgba(36, 90, 181, 0.1)",
  "off": "#5B6472",
  "off-bg": "#EEF0F3",
  "cover": "#072C56",
  "cover-2": "#245AB5",
  "on-cover": "#FFFFFF",
  "scrim": "rgba(15, 20, 30, 0.50)",
  "shadow": "0 1px 2px rgba(30, 36, 48, .04), 0 8px 24px rgba(30, 36, 48, .06)",
  "shadow-lg": "0 2px 4px rgba(30, 36, 48, .04), 0 24px 60px rgba(30, 36, 48, .14)",
  "cat-1": "#072C56",
  "cat-2": "#167997",
  "cat-3": "#9F1853",
  "cat-4": "#1192E8",
  "cat-5": "#FA4D56",
  "cat-6": "#570408",
  "cat-7": "#005D5D",
  "cat-8": "#002D9C"
 },
 "dark": {
  "primary": "#9CC0FF",
  "navy": "#9CC0FF",
  "navy-2": "#173863",
  "on-navy": "#07213F",
  "heading": "#E8EEF7",
  "accent": "#5B9BFF",
  "on-accent": "#07213F",
  "red": "#FF6B73",
  "bg": "#0B1624",
  "elevated": "#121F31",
  "text": "#E6EBF2",
  "text-secondary": "#B3BFCF",
  "text-tertiary": "#8E9DB2",
  "fill": "rgba(156, 192, 255, 0.1)",
  "stroke": "rgba(255, 255, 255, 0.16)",
  "stroke-tertiary": "rgba(255, 255, 255, 0.08)",
  "control-bg": "#182841",
  "control-stroke": "#6B7C95",
  "success": "#3FB97A",
  "success-bg": "rgba(63, 185, 122, 0.15)",
  "warning": "#E8B04A",
  "warning-bg": "rgba(232, 176, 74, 0.15)",
  "danger": "#FF6B73",
  "on-danger": "#1E070A",
  "danger-bg": "rgba(255, 107, 115, 0.15)",
  "info-bg": "rgba(91, 155, 255, 0.16)",
  "off": "#8E9DB2",
  "off-bg": "rgba(142, 157, 178, 0.15)",
  "cover": "#0B2747",
  "cover-2": "#1A5CD6",
  "on-cover": "#FFFFFF",
  "scrim": "rgba(0, 0, 0, 0.62)",
  "shadow": "0 1px 2px rgba(0, 0, 0, .3), 0 10px 28px rgba(0, 0, 0, .35)",
  "shadow-lg": "0 2px 4px rgba(0, 0, 0, .3), 0 24px 60px rgba(0, 0, 0, .5)",
  "cat-1": "#9CC0FF",
  "cat-2": "#1FA3B5",
  "cat-3": "#FF7EB6",
  "cat-4": "#4589FF",
  "cat-5": "#FA4D56",
  "cat-6": "#F1D5D6",
  "cat-7": "#6FDC8C",
  "cat-8": "#A56EFF"
 },
 "brands": {
  "base": {
   "color": "#072C56",
   "on": "#FFFFFF",
   "text": "#072C56"
  },
  "pronto": {
   "color": "#E30613",
   "on": "#FFFFFF",
   "text": "#C40510"
  },
  "sbarro": {
   "color": "#1F6B35",
   "on": "#FFFFFF",
   "text": "#1F6B35"
  },
  "streat": {
   "color": "#F8A020",
   "on": "#1E2430",
   "text": "#9E5C00"
  },
  "jv": {
   "color": "#B5082A",
   "on": "#FFFFFF",
   "text": "#B5082A"
  }
 }
};

(() => {
  function theme(root = globalThis.document?.documentElement, mode = 'light', brand) {
    const tokens = globalThis.DS_TOKENS;
    const css = root && getComputedStyle(root);
    if (!css && !tokens) throw Error('Load tokens.js before rendering without a DOM');
    const read = key => css?.getPropertyValue('--ds-' + key).trim() || tokens?.[mode]?.[key] || tokens?.static?.[key];
    const color = [1, 2, 3, 4, 5, 6, 7, 8].map(i => read('cat-' + i)).filter(Boolean);
    if (!color.length) color.push(...['accent', 'navy', 'warning'].map(read));
    const primary = read('primary') || read('navy');
    const brandColor = read('brand') || (brand === 'base' ? primary : tokens?.brands[brand]?.color) || primary;
    const text = read('text');
    const axis = read('text-secondary') || text;
    const stroke = read('stroke');
    const split = read('stroke-tertiary') || stroke;
    const elevated = read('elevated');
    const tones = {
      accent: read('accent'),
      success: read('success'),
      warning: read('warning'),
      danger: read('danger'),
      neutral: axis
    };
    return {
      color,
      tones,
      primary,
      brand: brandColor,
      heading: read('heading'),
      backgroundColor: elevated,
      textStyle: { color: text, fontFamily: read('font'), fontSize: 12 },
      tooltip: {
        confine: true,
        backgroundColor: elevated,
        borderColor: stroke,
        borderWidth: 1,
        borderRadius: 8,
        padding: [10, 12],
        extraCssText: 'box-shadow:var(--ds-shadow)',
        textStyle: { color: text, fontFamily: read('font'), fontSize: 12 }
      },
      categoryAxis: {
        axisLabel: { color: axis },
        axisLine: { lineStyle: { color: stroke } },
        axisTick: { show: false }
      },
      valueAxis: {
        axisLabel: { color: axis },
        splitLine: { lineStyle: { color: split } }
      },
      chartJs: { color: text, borderColor: stroke, backgroundColor: color[0] }
    };
  }

  // Any CSS color: an app may write #fff, a name or hsl().
  function plain(color) {
    if (/^(#[0-9a-f]{6}$|rgba?\()/i.test(color) || !globalThis.document) return color;
    const pen = document.createElement('canvas').getContext('2d');
    pen.fillStyle = '#000000';
    pen.fillStyle = color;
    return pen.fillStyle;
  }
  const channels = color => {
    const hex = /^#([0-9a-f]{6})$/i.exec(color = plain(color));
    return hex ? hex[1].match(/../g).map(part => parseInt(part, 16)) : color.match(/[\d.]+/g).slice(0, 3).map(Number);
  };
  const luminance = color => channels(color).reduce((sum, value, i) => {
    const part = value / 255;
    return sum + [.2126, .7152, .0722][i] * (part <= .04045 ? part / 12.92 : ((part + .055) / 1.055) ** 2.4);
  }, 0);
  function contrast(a, b) {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + .05) / (low + .05);
  }

  // Opaque blend over the surface. The base of every intensity scale.
  function mix(color, ratio, base = theme().backgroundColor) {
    const back = channels(base);
    return 'rgb(' + channels(color).map((part, i) => Math.round(part * ratio + back[i] * (1 - ratio))).join(',') + ')';
  }

  // Readable text over a filled cell.
  function ink(background, th = theme()) {
    return [th.heading, '#FFFFFF', '#000000'].find(color => contrast(color, background) >= 4.5);
  }

  // Series color for text. A color too light to read keeps its hue and gets the contrast it lacks.
  function textColor(color, th = theme()) {
    const surface = th.backgroundColor;
    const end = contrast('#000000', surface) > contrast('#ffffff', surface) ? '#000000' : '#ffffff';
    for (let part = 1; part > .3; part -= .05) {
      const text = part === 1 ? color : mix(color, part, end);
      if (contrast(text, surface) >= 4.5) return text;
    }
    return th.heading;
  }

  const escape = value => String(value).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // One tooltip body for ECharts formatters and for own SVG (inside .ds-chart-tip).
  function tip({ title, rows = [], note }) {
    const dots = rows.some(row => row.color);
    return '<div class="ds-chart-tip-body">' + (title ? '<strong>' + escape(title) + '</strong>' : '') +
      rows.map(row => '<div' + (row.active ? ' class="is-active"' : '') + '>' +
        (dots ? '<i style="background:' + escape(row.color || 'transparent') + '"></i>' : '') +
        '<span>' + escape(row.name) + '</span><b>' + escape(row.value) + '</b></div>').join('') +
      (note ? '<small>' + escape(note) + '</small>' : '') + '</div>';
  }

  // Shared ECharts tooltip. Give it `title(params)` and `format(value)` when the defaults are not enough.
  // The same detail for charts drawn without ECharts. box must be positioned.
  // bind(target, content, { on, off }): beside the cursor, centered on the target with the keyboard, on tap with touch.
  function floatingTip(box) {
    const el = document.createElement('div');
    el.className = 'ds-chart-tip';
    el.hidden = true;
    el.setAttribute('role', 'tooltip');
    box.append(el);
    const hide = () => { el.hidden = true; };
    const show = (content, target, event) => {
      el.innerHTML = tip(content);
      el.hidden = false;
      const area = box.getBoundingClientRect(), place = target.getBoundingClientRect(), gap = 14;
      const pointed = event?.clientX || event?.clientY;
      const x = (pointed ? event.clientX : place.left + place.width / 2) - area.left - box.clientLeft;
      const y = (pointed ? event.clientY : place.top + place.height / 2) - area.top - box.clientTop;
      // Inside the box and the visible part of the page.
      const fit = (at, size, length, start, screen) => {
        const low = Math.max(0, -start), high = Math.min(length, screen - start);
        return Math.max(low, Math.min(at + gap + size > high ? at - gap - size : at + gap, high - size));
      };
      el.style.left = fit(x, el.offsetWidth, box.clientWidth, area.left + box.clientLeft, document.documentElement.clientWidth) + 'px';
      el.style.top = fit(y, el.offsetHeight, box.clientHeight, area.top + box.clientTop, document.documentElement.clientHeight) + 'px';
    };
    const bind = (target, content, { on, off } = {}) => {
      const open = event => { on?.(); show(content, target, event); };
      const close = () => { off?.(); hide(); };
      target.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') open(event); });
      target.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') close(); });
      target.addEventListener('focus', () => { if (target.matches(':focus-visible')) open(); });
      target.addEventListener('click', open);
      target.addEventListener('blur', close);
      target.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
    };
    return { el, show, hide, bind };
  }
  function tooltip(options = {}, th = theme()) {
    const { title, format = String, ...rest } = options;
    return { ...th.tooltip, ...rest, formatter: params => {
      const items = [].concat(params);
      if (!items.length) return '';
      const axis = Array.isArray(params);
      return tip({ title: title ? title(params) : axis ? items[0].axisValueLabel ?? items[0].name : items[0].seriesName,
        rows: items.map(item => ({ name: axis ? item.seriesName : item.name, color: item.color,
          value: item.value == null || item.value === '-' ? 'Sin dato' : format(item.value) })) });
    } };
  }

  function toneColor(tone, th = theme()) {
    return th.tones?.[tone] || th.tones?.accent || th.color[0];
  }

  function categoryAxis(data, options = {}, th = theme()) {
    const { maxLabels = 6, axisLabel = {}, ...rest } = options;
    const step = Math.max(1, Math.ceil((data.length - 1) / Math.max(1, maxLabels - 1)));
    const interval = index => index === 0 || index === data.length - 1 ||
      (index % step === 0 && data.length - 1 - index >= step * .8);
    return {
      type: 'category', data, boundaryGap: false,
      ...rest,
      axisLine: { ...th.categoryAxis.axisLine, show: false, ...rest.axisLine },
      axisTick: { show: false, ...rest.axisTick },
      axisLabel: { ...th.categoryAxis.axisLabel, fontSize: 12, rotate: 0, margin: 10,
        hideOverlap: true, interval, ...axisLabel }
    };
  }

  function valueAxis(options = {}, th = theme()) {
    const { axisLabel = {}, splitLine = {}, ...rest } = options;
    return {
      type: 'value', splitNumber: 4, ...rest,
      axisLine: { show: false, ...rest.axisLine }, axisTick: { show: false, ...rest.axisTick },
      axisLabel: { ...th.valueAxis.axisLabel, fontSize: 12, ...axisLabel },
      splitLine: { ...th.valueAxis.splitLine, ...splitLine,
        lineStyle: { ...th.valueAxis.splitLine.lineStyle, ...splitLine.lineStyle } }
    };
  }

  // Apply visual foundations to an existing ECharts option without changing data or formatters.
  // `labels: true` keeps the point labels and markers the chart asks for, as in a "Valores" control.
  function polish(option, th = theme(), { labels = false } = {}) {
    if (!option) return option;
    const map = (value, apply) => Array.isArray(value) ? value.map(apply) : value && apply(value);
    const axes = axis => ['value', 'log'].includes(axis.type) ? valueAxis(axis, th) : {
      ...axis,
      axisLine: { show: false, ...axis.axisLine }, axisTick: { show: false, ...axis.axisTick },
      axisLabel: { ...th.categoryAxis.axisLabel, fontSize: 12, hideOverlap: true, ...axis.axisLabel }
    };
    const series = Array.isArray(option.series) ? option.series : option.series ? [option.series] : [];
    const multiple = series.filter(item => item.type === 'line').length > 1;
    const styled = map(option.series, item => {
      if (item.type !== 'line') return item;
      const dense = !labels && multiple && Array.isArray(item.data) && item.data.length > 8;
      return { ...item, lineStyle: { width: 2.25, cap: 'round', join: 'round', ...item.lineStyle },
        ...(dense ? { showSymbol: false, label: { ...item.label, show: false } } : {}) };
    });
    return { ...option, textStyle: { ...th.textStyle, ...option.textStyle },
      ...(option.tooltip ? { tooltip: { ...th.tooltip, ...option.tooltip } } : {}),
      ...(option.xAxis ? { xAxis: map(option.xAxis, axes) } : {}),
      ...(option.yAxis ? { yAxis: map(option.yAxis, axes) } : {}),
      ...(option.series ? { series: styled } : {}) };
  }

  function label(valueColor, opts = {}) {
    const th = opts.theme || theme();
    const clean = { textBorderWidth: 0, textBorderColor: 'transparent' };
    const size = opts.fontSize || 11;
    const deltaSize = opts.deltaSize || 10;
    return {
      show: true,
      position: opts.position || 'top',
      distance: opts.distance ?? 8,
      color: valueColor || th.tones.accent,
      fontSize: size,
      fontWeight: 600,
      ...clean,
      rich: {
        val: { color: valueColor || th.tones.accent, fontSize: size, fontWeight: 600, lineHeight: 14, ...clean },
        up: { color: opts.deltaUp || th.tones.success, fontSize: deltaSize, lineHeight: 13, ...clean },
        down: { color: opts.deltaDown || th.tones.danger, fontSize: deltaSize, lineHeight: 13, ...clean }
      }
    };
  }

  function motion(kind = 'bar', root = globalThis.document?.documentElement) {
    const reduced = root?.dataset?.motion === 'reduced' || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return { animation: false };
    return {
      animation: true,
      animationDuration: kind === 'line' ? 700 : 600,
      animationDurationUpdate: 450,
      animationEasing: 'cubicOut',
      animationEasingUpdate: 'cubicOut'
    };
  }

  function watch(root, apply) {
    const own = ['data-brand', 'data-theme', 'data-motion'], look = () => JSON.stringify(theme(root));
    let last;
    const update = () => { apply(theme(root)); last = look(); };
    // Apps switch to dark in their own way: any other change counts only if the colors changed.
    const compare = () => { if (look() !== last) update(); };
    const observer = new MutationObserver(list => list.some(m => own.includes(m.attributeName)) ? update() : compare());
    for (let el = root; el; el = el.parentElement) {
      observer.observe(el, { attributeFilter: [...own, 'class', 'style'] });
    }
    const preference = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'), scheme = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
    preference?.addEventListener('change', update);
    scheme?.addEventListener('change', compare);
    update();
    return () => {
      preference?.removeEventListener('change', update);
      scheme?.removeEventListener('change', compare);
      observer.disconnect();
    };
  }
  globalThis.DSCharts = { theme, motion, mix, ink, textColor, tip, floatingTip, tooltip, toneColor, label, categoryAxis, valueAxis, polish, watch };
})();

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

// One call per approved chart: ChartKit.mount(el, id, spec) -> { update(changes), destroy() }.
// It owns theme, size, motion, figures, fallback table, empty state and accessible name.
(() => {
  const { ChartKit, DSCharts } = globalThis;
  const isNumber = v => v != null && Number.isFinite(v);
  const node = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

  // Declarative figures, always written the Chilean way: { prefix, suffix, decimals, scale, sign }.
  function formatter(f = {}) {
    if (typeof f === 'function') return v => f(v);  // map() would pass its index as a second argument
    const { prefix = '', suffix = '', decimals = 0, scale = 1, sign = false } = f;
    return v => {
      if (!isNumber(v)) return 'Sin dato';
      const n = v * scale, text = Math.abs(n).toLocaleString('es-CL', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
      const zero = !/[1-9]/.test(text);  // what rounds to zero has no sign
      return (zero ? '' : n < 0 ? '−' : sign ? '+' : '') + prefix + text + suffix;
    };
  }

  // Round limits shared by every axis. Bars start at zero; lines fit their data.
  function limits(values, zero = false) {
    const real = values.filter(isNumber), whole = real.every(Number.isInteger);
    let min = Math.min(...real), max = Math.max(...real);
    if (zero) { min = Math.min(0, min); max = Math.max(0, max); }
    else if (min === max) { const pad = Math.abs(max) * .1 || 1; min = min ? min - pad : 0; max += pad; } // a flat line goes in the middle, not on the floor
    const span = max - min || Math.abs(max) * .1 || 1, unit = 10 ** Math.floor(Math.log10(span / 4));
    let interval = unit * ([1, 2, 2.5, 5, 10].find(n => n * unit >= span / 4 - 1e-12) || 10);
    if (whole) interval = Math.max(1, Math.ceil(interval));
    const clean = n => Number(n.toFixed(10));
    const low = Math.floor(min / interval + 1e-9), high = Math.ceil(max / interval - 1e-9);
    return { min: clean(low * interval), max: clean(Math.max(high, low + 1) * interval), interval: clean(interval) };
  }
  const wide = (texts, th) => Math.ceil(Math.max(0, ...texts.map(t => ChartKit.figureWidth(String(t), th))));
  // The first figure sits over the axis: keep the tick labels clear of it.
  const beside = (data, format, th) => Math.max(15, Math.ceil(ChartKit.figureWidth(format(data[0]), th) / 2) + 8);
  const ticks = ({ min, max, interval }) => Array.from({ length: Math.round((max - min) / interval) + 1 }, (_, i) => min + i * interval);

  // Axis ticks only carry the decimals they need: 5 %, not 5,0 %.
  function trim(axis, format) {
    if (!axis?.interval) return;
    if (typeof format === 'function') { // its own text: drop the decimals only if every tick has them in zero
      const zeros = /,0+(?!\d)/;
      if (ticks(axis).every(v => zeros.test(format(v)))) axis.axisLabel = { ...axis.axisLabel, formatter: v => String(format(v)).replace(zeros, '') };
      return;
    }
    const values = ticks(axis).map(v => v * (format?.scale ?? 1));
    let decimals = 0; // as many as the steps need, even if the figures use fewer: never the same number twice
    while (decimals < 6 && values.some(v => Math.abs(v - Number(v.toFixed(decimals))) > 1e-6)) decimals++;
    axis.axisLabel = { ...axis.axisLabel, formatter: formatter({ ...format, decimals }) };
  }

  // Space for long ticks and names, instead of cutting them.
  function room(option, { axis, format, names = [], th }) {
    if (axis) option.grid.left = Math.max(option.grid.left, wide(ticks(axis).map(format), th) + 20);
    if (names.length) option.grid.right = Math.max(option.grid.right, wide(names, th) + 20);
  }
  // Names at the end of close lines must not overlap.
  function spread(series, axis, height, grid) {
    const pixels = v => (axis.max - v) / (axis.max - axis.min) * (height - grid.top - grid.bottom);
    const ends = series.filter(s => s.endLabel?.show).map(s => ({ s, y: pixels(s.data.map(p => p?.value ?? p).filter(isNumber).at(-1)) }))
      .filter(e => isNumber(e.y)).sort((a, b) => a.y - b.y);
    let last = -Infinity, floor = height - grid.top - grid.bottom;
    const placed = ends.map(e => (last = Math.max(e.y, last + 15)));
    // Nor touch the last period under the axis: move up only the names that need it.
    for (let i = placed.length - 1; i >= 0; i--) { placed[i] = Math.min(placed[i], floor); floor = placed[i] - 15; }
    ends.forEach((e, i) => { e.s.endLabel.offset = [0, placed[i] - e.y]; });
  }
  function spots(rows, axis, { width, height, format, grid, stacked }, th) {
    const w = width - grid.left - grid.right, h = height - grid.top - grid.bottom;
    const points = rows.map(row => row.map((v, i) => isNumber(v) ? [grid.left + w * (row.length < 2 ? .5 : i / (row.length - 1)), grid.top + h * (axis.max - v) / (axis.max - axis.min)] : null));
    return ChartKit.valueLabels({ rows, points, format, stacked, snug: true, bounds: { top: 0, bottom: height - grid.bottom } }, th);
  }
  const table = (names, columns, cells, format, width, corner = ['Serie', 'Período']) => ChartKit.valuesTable({ corner, rows: names, columns, cells, format }, width);
  const key = (names, colors) => names.map((name, i) => {
    const item = node('span'), dot = node('i'); dot.style.background = colors[i]; item.append(dot, name); return item;
  });
  const summary = (names, columns, cells, format) => names.map((name, i) => name + ': ' + columns.map((c, j) => c + ' ' + format(cells[i][j])).join(', ')).join('. ');

  function bars(c, names, rows) {
    const { spec, th, width, format } = c, axis = limits(spec.target ? [...rows.flat(), spec.target.value] : rows.flat(), true);
    const make = names.length > 1 ? ChartKit.groupedColumns : ChartKit.columns;
    const option = make({ labels: spec.labels, width, format, axis, show: spec.values !== false,
      ...(names.length > 1 ? { names, data: rows } : { name: names[0], data: rows[0] }) }, th);
    room(option, { axis, format, th });
    // Below zero the figure goes under its bar, with room over the names of the axis.
    if (option.series[0].label.show && axis.min < 0) {
      const lowest = Math.min(...rows.flat().filter(isNumber)), tall = c.height - option.grid.top - option.grid.bottom;
      if ((lowest - axis.min) / (axis.max - axis.min) * tall < 22) option.yAxis.min = axis.min = Number((axis.min - axis.interval).toFixed(10));
      for (const s of option.series) s.data = s.data.map(v => isNumber(v) && v < 0 ? { value: v, label: { position: 'bottom' } } : v);
    }
    const band = (width - option.grid.left - option.grid.right) / spec.labels.length;
    if (wide(spec.labels, th) + 8 > band) {
      const every = Math.ceil((wide(spec.labels, th) + 8) / band);
      option.xAxis.axisLabel.interval = i => i % every === 0;
    }
    if (spec.notes) option.tooltip.formatter = list => DSCharts.tip({ title: list[0].name, rows: names.map((name, i) => ({ name, color: names.length > 1 ? th.color[i] : undefined,
      value: noted(format(rows[i][list[0].dataIndex]), notesOf(spec, i)?.[list[0].dataIndex]) })) });
    return { option, meta: [context(option, spec, th)], table: spec.values !== false && !option.series[0].label.show && table(names, spec.labels, rows, format, width),
      text: summary(names, spec.labels, rows, format) };
  }
  // Bars that break a given rule, with the rule written over the chart: color alone never explains itself.
  const broken = ({ above, below }, v) => isNumber(v) && (v > above || v < below);
  function alarm(made, { alert }, { th }, values) {
    if (!alert) return made;
    const bars = made.option.series[0], at = values.map(v => broken(alert, v)), count = at.filter(Boolean).length;
    bars.data = bars.data.map((d, i) => at[i] ? { ...(isNumber(d) ? { value: d } : d), itemStyle: { color: th.tones.danger } } : d);
    return { ...made, key: key([alert.rule], [th.tones.danger]), text: made.text + '. ' + alert.rule + ': ' + count + ' de ' + values.filter(isNumber).length };
  }
  // Parts of a whole, for groups (rows) or periods (columns).
  function parts(rows) {
    return c => {
      const { spec, th, width, height, format } = c, { names, labels, share } = spec;
      if (names.length > 6) throw new RangeError('Un gráfico apilado admite hasta 6 partes. Junta las menores en «Otros».');
      if (spec.data.flat().some(v => v < 0)) throw new RangeError('Un gráfico apilado no admite negativos. Usa columnas-agrupadas.');
      const colors = spec.categories ? th.color : ChartKit.partColors(names.length, th), sum = i => spec.data.reduce((s, row) => s + (row[i] ?? 0), 0);
      // The largest total first, like ranking. With share every bar is as long: the given order stays.
      const order = labels.map((_, i) => i);
      if (rows && !share && !spec.keepOrder) order.sort((a, b) => sum(b) - sum(a));
      const data = spec.data.map(row => order.map(i => row[i])), shown = order.map(i => labels[i]);
      const axis = limits([0, ...order.map(sum)], true), pct = decimals => formatter({ scale: 100, decimals, suffix: '\u00a0%' });
      const left = Math.max(82, Math.min(Math.round(width * .4), Math.ceil(wide(labels, th) * 13 / 12) + 20));
      const { sums, ...option } = ChartKit.stacked({ labels: shown, names, data, colors, format, pct: pct(0), share, rows, values: spec.values !== false, width, height, left, axis, interactive: !!spec.onSelect }, th);
      if (rows) option.yAxis.axisLabel = { ...option.yAxis.axisLabel, width: left - 16, overflow: 'break', lineHeight: 15 };
      else {
        room(option, share ? { th } : { axis, format, th });
        const band = (width - option.grid.left - option.grid.right) / labels.length, every = Math.ceil((wide(labels, th) + 8) / band);
        if (every > 1) option.xAxis.axisLabel.interval = i => i % every === 0;
      }
      option.tooltip.formatter = list => {
        const i = list[0].dataIndex, of = pct(1);
        return DSCharts.tip({ title: shown[i] + ' · ' + format(sums[i]), rows: names.map((name, j) => ({ name, color: colors[j],
          value: isNumber(data[j][i]) ? noted(format(data[j][i]) + (sums[i] ? ' · ' + of(data[j][i] / sums[i]) : ''), notesOf(spec, j)?.[order[i]]) : 'sin dato' })) });
      };
      const lost = spec.data.flat().filter(v => !isNumber(v)).length;
      return { option, own: share, key: key(names, colors), meta: [lost ? lost + ' sin dato' : ''], text: summary(names, shown, data, format) };
    };
  }
  // A point needs every figure: a missing one is left out, never drawn as zero.
  const complete = spec => spec.data.filter(d => d.slice(1).every(isNumber));
  function points(kind, make) {
    return c => {
      const { spec, th, width } = c, xf = formatter(spec.xFormat), yf = formatter(spec.yFormat), sf = formatter(spec.sizeFormat);
      const data = complete(spec), noteOf = new Map(spec.data.map((d, i) => [d, spec.notes?.[i]])), lost = spec.data.length - data.length, xs = data.map(d => d[1]), ys = data.map(d => d[2]);
      const quad = kind === 'cuadrantes', bubble = kind === 'burbujas';
      const x = limits(quad ? [...xs, spec.xRef] : xs), y = limits(quad ? [...ys, spec.yRef] : ys);
      // Circles and names at the edge need air: grow the axis only when they would be cut.
      const largest = bubble ? Math.max(...data.map(d => d[3])) : 1, radius = d => bubble ? Math.sqrt(d[3] / largest) * (width < 600 ? 11 : 22) : 6;
      const tall = c.height - (quad ? 166 : 82), broad = width - 65;
      const airy = (axis, i, size, before, after) => {
        const px = size / (axis.max - axis.min);
        if (data.some(d => (d[i] - axis.min) * px < radius(d) - before)) axis.min = Number((axis.min - axis.interval).toFixed(10));
        if (data.some(d => (axis.max - d[i]) * px < radius(d) + (i === 2 && spec.names ? 18 : 0) - after)) axis.max = Number((axis.max + axis.interval).toFixed(10));
      };
      airy(x, 1, broad, 20, 20); airy(y, 2, tall, 20, quad ? 4 : 18);
      let trend;
      if (spec.trend && data.length > 1) {
        const mean = a => a.reduce((s, v) => s + v, 0) / a.length, mx = mean(xs), my = mean(ys);
        const spread2 = xs.reduce((s, v) => s + (v - mx) ** 2, 0);
        const slope = xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0) / spread2;
        if (spread2) trend = [Math.min(...xs), Math.max(...xs)].map(v => ({ coord: [v, my + slope * (v - mx)] }));
      }
      const option = make({ data, width, trend, names: !!spec.names, interactive: !!spec.onSelect, selected: data.findIndex(d => spec.highlight?.includes(d[0])), target: spec.xRef, rate: spec.yRef, horizontal: spec.xNames, vertical: spec.yNames,
        sizeBase: bubble ? Math.max(...data.map(d => d[3])) : 100, xTitle: spec.xTitle,
        xAxis: { ...x, axisLabel: { formatter: xf } }, yAxis: { ...y, axisLabel: { formatter: yf } },
        tip: d => { const [name, a, b, s] = d; return DSCharts.tip({ title: name, note: noteOf.get(d), rows: [{ name: spec.xTitle, value: xf(a) }, { name: spec.yTitle, value: yf(b) }, ...(bubble ? [{ name: spec.sizeTitle, value: sf(s) }] : [])] }); } }, th);
      trim(option.xAxis, spec.xFormat); trim(option.yAxis, spec.yFormat);
      room(option, { axis: y, format: yf, th });
      // Figures under the plot: as many as fit, with room for half of the last one.
      const write = option.xAxis.axisLabel.formatter, ticks = Math.round((x.max - x.min) / x.interval), each = wide([write(x.min), write(x.max)], th) + 10;
      option.grid.right = Math.max(option.grid.right ?? 0, Math.ceil(each / 2));
      const every = Math.ceil(each * ticks / (width - option.grid.left - option.grid.right));
      if (every > 1) option.xAxis.axisLabel = { ...option.xAxis.axisLabel, formatter: v => Math.round((v - x.min) / x.interval) % every ? '' : write(v) };
      return { option, meta: [spec.yTitle, bubble ? 'El área de cada círculo representa ' + spec.sizeTitle.toLowerCase() : quad ? spec.refText : trend ? 'Línea punteada: tendencia lineal' : '', lost ? lost + ' sin dato' : ''],
        text: spec.yTitle + ' según ' + spec.xTitle + '. ' + data.length + (data.length === 1 ? ' caso.' : ' casos.') };
    };
  }
  const pick = c => c.chart.on('click', p => { if (p.componentType === 'series') c.spec.onSelect?.(p.name); });
  function heat(k) {
    return c => {
      const { spec, th, host, format } = c, values = spec.cells.flat().filter(isNumber);
      const top = Math.max(...values.map(Math.abs)) || 1, limit = spec.limit ?? limits([0, top], true).max;
      host.className = 'gx-heatmap';
      host.replaceChildren();
      const body = node('div', 'body'), el = node('table');
      const steps = k ? [-limit, -limit / 2, 0, limit / 2, limit] : [0, .25, .5, .75, 1].map(n => n * limit);
      body.append(legend(steps.map(v => [ChartKit.heatColor(v, k, th, limit, !!spec.invert), format(v)]), spec.name), el);
      host.append(body);
      el.setAttribute('aria-label', spec.label ?? spec.name);
      const tip = DSCharts.floatingTip(body);
      const paint = write => (k ? ChartKit.variations : ChartKit.magnitudes)(el, { names: spec.names, days: spec.columns, cells: spec.cells, corner: spec.corner ?? '', limit, format: write,
        invert: !!spec.invert,
        tip, details: (i, j) => [[spec.name, format(spec.cells[i][j])]] }, th);
      paint(format);
      // In narrow cells the unit stays in the scale above; the figure keeps one line.
      const cell = el.querySelector('td');
      if (cell && typeof spec.format === 'object' && wide(values.map(format), th) * parseFloat(getComputedStyle(cell).fontSize) / 12 > cell.clientWidth - 2) paint(formatter({ ...spec.format, prefix: '', suffix: '' }));
      // Long names take the room they need, up to a third of the table.
      const first = Math.min(host.clientWidth * .3, wide([...spec.names, spec.corner ?? ''], th) * 13 / 12 + 14);
      if (host.clientWidth > 520 && first > 100) el.tHead.rows[0].cells[0].style.width = first + 'px';
      const sum = list => format(list.filter(isNumber).reduce((a, b) => a + b, 0));
      if (spec.totals) {
        const foot = el.createTFoot().insertRow();
        const add = (row, text, scope) => { const th = node('th', 'gx-total', text); th.scope = scope; row.append(th); };
        add(el.tHead.rows[0], 'Total', 'col');
        spec.cells.forEach((row, i) => add(el.tBodies[0].rows[i], sum(row), 'row'));
        add(foot, 'Total', 'row');
        spec.columns.forEach((_, j) => add(foot, sum(spec.cells.map(row => row[j])), 'col'));
        add(foot, sum(spec.cells.flat()), 'col');
      }
      // Figures that still do not fit keep one line: the matrix scrolls sideways instead of breaking them.
      const shown = el.querySelector('td'), size = shown ? parseFloat(getComputedStyle(shown).fontSize) / 12 : 1;
      const need = wide([...[...el.tBodies[0].querySelectorAll('td')].map(d => d.textContent), ...(spec.totals ? [...el.tFoot.querySelectorAll('.gx-total')].slice(1, -1).map(d => d.textContent) : [])], th) * size + 4;
      // A name breaks between words, never over the first figure.
      const corner = el.tHead.rows[0].cells[0], label = el.tBodies[0].rows[0]?.cells[0];
      if (label) {
        const side = Math.ceil(wide([spec.corner ?? '', ...spec.names].flatMap(n => String(n).split(/\s+/)), th) * parseFloat(getComputedStyle(label).fontSize) / 12 + 10);
        if (side > corner.offsetWidth) corner.style.width = side + 'px';
      }
      if (shown && need > shown.clientWidth) {
        el.classList.add('is-wide');
        const side = corner.offsetWidth, last = spec.totals ? wide([sum(spec.cells.flat())], th) * size + 8 : 0;
        el.style.minWidth = Math.ceil(side + last + spec.columns.length * (need + 4) + 8) + 'px';
        body.style.overflowX = 'auto';
      }
    };
  }
  function legend(steps, name) {
    const row = node('div', 'legend', name), scale = node('div', 'key');
    for (const [color, text] of steps) { const item = node('span'), dot = node('i'); dot.style.background = color; item.append(dot, text); scale.append(item); }
    row.append(scale);
    return row;
  }

  const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'], MONTHS = 'Ene Feb Mar Abr May Jun Jul Ago Sep Oct Nov Dic'.split(' ');
  // Months sorted as text or skipped draw a believable chart that lies: say it so check.mjs can report it.
  function slip(labels) {
    const at = labels.map(label => {
      const text = String(label).trim().toLowerCase(), iso = text.match(/^(\d{4})-(\d{2})(-\d{2})?$/), named = text.match(/^([a-zé]{3,10})\.?(?:[\s\-/]*(?:de\s+)?'?(\d{4}|\d{2}))?$/), part = text.match(/^[qt]([1-4])[\s\-/]*(\d{4}|\d{2})$/), full = y => y.length === 2 ? 2000 + +y : +y;
      if (iso && +iso[2] > 12) return null; // a week, not a month
      if (iso) return iso[3] ? { day: Date.parse(text) } : { month: iso[1] * 12 + +iso[2] };
      if (part) return { month: full(part[2]) * 12 + part[1] * 3 };
      const m = named ? NAMES.findIndex(n => n.test(named[1])) : -1;
      return m < 0 ? null : named[2] ? { month: full(named[2]) * 12 + m } : { loose: m };
    });
    if (at.length < 3 || at.includes(null)) return '';
    const kind = Object.keys(at[0])[0], tail = labels.map(l => String(l).match(/\D(\d{2})$/)?.[1]);
    if (kind === 'month' && !/^\d/.test(labels[0]) && tail.every((n, i) => n && +n <= 31 && n !== tail[i - 1])) return ''; // «Mar 22, Mar 29» are days
    if (at.some(p => !(kind in p))) return '';
    const steps = at.slice(1).map((p, i) => kind === 'loose' ? (p.loose - at[i].loose + 11) % 12 + 1 : p[kind] - at[i][kind]);
    const pair = i => '«' + labels[i] + '» y después «' + labels[i + 1] + '»', back = kind === 'loose' ? (steps.some(s => s !== steps[0]) && steps.reduce((a, b) => a + b, 0) > 11 ? steps.indexOf(Math.max(...steps)) : -1) : steps.findIndex(s => s <= 0);
    if (back >= 0) return 'los períodos no van en orden: ' + pair(back);
    const usual = Math.min(...steps), gap = kind === 'day' ? -1 : steps.findIndex(s => s !== usual);
    return gap < 0 ? '' : 'faltan períodos entre medio: ' + pair(gap) + '. Agrégalos con null';
  }
  const NAMES = ['ene(ro)?|jan(uary)?', 'feb(rero|ruary)?', 'mar(zo|ch)?', 'abr(il)?|apr(il)?', 'mayo?', 'jun(io|e)?', 'jul(io|y)?', 'ago(sto)?|aug(ust)?', 'sept?|set|sep?tiembre|september', 'oct(ubre|ober)?', 'nov(iembre|ember)?', 'dic(iembre)?|dec(ember)?'].map(n => RegExp('^(?:' + n + ')$'));
  // What a time line may carry: a given target, the start of a period and the change behind each figure.
  function reach(values, spec) {
    const axis = limits(spec.target ? [...values, spec.target.value] : values);
    if (spec.target && axis.min && spec.target.value === axis.min) axis.min = Number((axis.min - axis.interval).toFixed(10)); // a goal line is not the floor
    // The name of the period sits over the plot: keep the highest figure below it.
    if (spec.breaks && Math.max(...values.filter(isNumber)) > axis.max - axis.interval * .35) axis.max = Number((axis.max + axis.interval).toFixed(10));
    return axis;
  }
  // A long history whose turns do not fit: highest, lowest and last, instead of a table of many rows.
  function extremes(data, axis, { width, height, format, left }, th) {
    const real = data.map((v, i) => ({ v, i })).filter(p => isNumber(p.v)), last = real.at(-1);
    const high = real.reduce((a, b) => b.v > a.v ? b : a), low = real.reduce((a, b) => b.v < a.v ? b : a);
    const step = (width - left - 48) / (data.length - 1), tall = (height - 64) / (axis.max - axis.min), before = real.at(-2)?.v ?? last.v;
    const far = p => Math.abs(p.i - last.i) * step > ChartKit.figureWidth(format(p.v), th) + 6 || Math.abs(p.v - last.v) * tall > 30;
    // The last figure goes away from the line: a steep turn just before it may cross the usual side.
    const reachBack = (ChartKit.figureWidth(format(last.v), th) / 2 + 4) / step;
    const crossed = side => { for (let d = .1; d <= reachBack; d += .1) {
      const x = last.i - d, a = data[Math.floor(x)], b = data[Math.ceil(x)];
      if (!isNumber(a) || !isNumber(b)) continue;
      const up = (a + (b - a) * (x - Math.floor(x)) - last.v) * tall; // px over the last point
      if (side === 'top' ? up > 4 && up < 24 : up < -4 && up > -24) return true;
    } return false; };
    const usual = last.v < before ? 'bottom' : 'top', other = usual === 'top' ? 'bottom' : 'top';
    const beyond = ChartKit.figureWidth(format(last.v), th) < 34 ? 'right' : usual; // 48 px free after the last point
    const spots = new Map([[last.i, !crossed(usual) ? usual : crossed(other) ? beyond : other]]);
    if (far(high)) spots.set(high.i, 'top');
    if (low.v !== high.v && far(low)) spots.set(low.i, 'bottom');
    return spots;
  }
  function context(option, spec, th, along = 'yAxis') {
    const { target, breaks = {} } = spec, dash = { width: 1.5, type: [6, 4], color: th.tones.neutral }, data = [];
    // The figures stay readable where the line crosses them.
    for (const s of option.series) if (s.type === 'bar') Object.assign(s, { z: target ? 6 : 2, label: { ...s.label, textBorderColor: th.backgroundColor, textBorderWidth: target ? 4 : 0 } });
    if (target) data.push({ [along]: target.value, lineStyle: dash, label: { show: false } });
    for (const [label, text] of Object.entries(breaks)) {
      const at = spec.labels.indexOf(label);
      if (at > 0) data.push({ xAxis: at, lineStyle: { ...dash, width: 1, opacity: .5 }, label: { show: true, formatter: text, position: 'end', color: th.tones.neutral, fontSize: 11 } });
    }
    // Always set: an update without a target has to take the previous line away.
    option.series[0].markLine = { silent: true, symbol: 'none', animation: false, data };
    return target ? 'Línea punteada: ' + target.label : '';
  }
  // One list per series; with a single series, a plain list too.
  const notesOf = ({ notes, names = [] }, i) => Array.isArray(notes?.[i]) ? notes[i] : names.length > 1 ? undefined : notes;
  const noted = (value, note) => note ? value + ' · ' + note : value;

  // needs: required keys. may: optional keys. Anything else is rejected.
  const TYPES = {
    'una-linea': { needs: 'name labels data', may: 'highlight target breaks notes', height: 300, rows: s => [s.data], draw(c) {
      const { spec, th, width, height, format } = c, axis = reach(spec.data, spec);
      const gap = beside(spec.data, format, th), left = Math.max(48, wide(ticks(axis).map(format), th) + gap + 5);
      const make = figures => ChartKit.trend({ name: spec.name, labels: spec.labels, data: spec.data, width, height, format, axis: { ...axis, axisLabel: { margin: gap } }, left, snug: true,
        selected: (spec.highlight ?? []).map(l => spec.labels.indexOf(l)), figures }, th);
      const isShown = o => o.series[0].data.some(p => p?.label?.show);
      const known = spec.data.filter(isNumber), flat = known.length > 12 && Math.min(...known) === Math.max(...known);
      const dense = known.length > 12 && width / spec.labels.length < 18, roomBelow = () => { if (Math.min(...known) >= axis.min + axis.interval * .35 || axis.min === 0) return false; axis.min = Number((axis.min - axis.interval).toFixed(10)); return true; };
      if (dense && spec.values !== false) roomBelow();
      // The same figure in every period is written once, at the end.
      let option = make(spec.values === false ? new Map() : flat ? new Map([[spec.data.findLastIndex(isNumber), 'top']]) : dense ? extremes(spec.data, axis, { width, height, format, left }, th) : undefined);
      if (spec.values !== false && !isShown(option)) {
        // Room for the lowest figure over the axis names, then try again.
        if (roomBelow()) option = make();
        if (!isShown(option) && spec.labels.length > 12) option = make(extremes(spec.data, axis, { width, height, format, left }, th));
      }
      const shown = isShown(option);
      if (spec.notes) option.tooltip.formatter = ([p]) => DSCharts.tip({ title: p.name, rows: [{ name: spec.name, value: noted(format(spec.data[p.dataIndex]), spec.notes[p.dataIndex]) }] });
      const meta = [context(option, spec, th)];
      return { option, meta, table: spec.values !== false && !shown && table([spec.name], spec.labels, [spec.data], format, width), text: summary([spec.name], spec.labels, [spec.data], format) };
    } },
    'dos-lineas': { needs: 'labels current previous', may: 'categories highlight', height: 300, rows: s => [s.current.data, s.previous.data], draw(c) {
      const { spec, th, width, height, format } = c, rows = [spec.current.data, spec.previous.data], names = [spec.current.name, spec.previous.name];
      const whole = rows.flat().filter(isNumber).every(Number.isInteger);
      const build = marks => ChartKit.compareTrends({ labels: spec.labels, current: spec.current, previous: spec.previous, width, format, minStep: whole ? 1 : 0, peer: !!spec.categories, spots: marks }, th);
      let option = build();
      const fit = () => { room(option, { axis: option.yAxis, format, names, th }); spread(option.series.slice(0, 2), option.yAxis, height, option.grid); };
      fit();
      let chosen;
      if (spec.values === true) { chosen = spots(rows, option.yAxis, { width, height, format, grid: option.grid }, th); option = build(chosen.spots); fit(); }
      return { option, table: chosen?.mode === 'table' && table(names, spec.labels, rows, format, width), text: summary(names, spec.labels, rows, format) };
    } },
    'varias-lineas': { needs: 'labels names data', may: 'highlight target breaks notes', height: 300, rows: s => s.data, draw(c) {
      const { spec, th, width, height, format, state } = c;
      if (spec.names.length > 8) throw new RangeError('varias-lineas admite hasta 8 categorías. Con más, usa matriz-magnitudes.');
      const axis = reach(spec.data.flat(), spec), zone = spec.names.indexOf(state.name);
      // A line that moves but looks flat next to larger ones: check.mjs reports it.
      const flat = spec.names.filter((_, i) => { const row = spec.data[i].filter(isNumber), swing = Math.max(...row) - Math.min(...row); return row.length > 2 && swing > .3 * Math.abs(row.reduce((a, b) => a + b, 0) / row.length) && swing < .08 * (axis.max - axis.min); });
      if (flat.length) c.host.dataset.dsFlat = flat.join(' · '); else delete c.host.dataset.dsFlat;
      const grid = { left: Math.max(48, wide(ticks(axis).map(format), th) + 20), right: Math.max(80, wide(spec.names, th) + 20), top: 28, bottom: 36 };
      const tight = grid.right > width * .3; // on a phone the names go above, or they take the plot
      if (tight) grid.right = 24;
      const shown = zone < 0 ? spec.data : [spec.data[zone]];
      const chosen = spec.values === true || zone >= 0 ? spots(shown, axis, { width, height, format, grid, stacked: zone < 0 }, th) : undefined;
      const option = ChartKit.multiTrend({ labels: spec.labels, names: spec.names, values: spec.data, width, height, zone, chosen, interactive: true,
        axis: { ...axis, axisLabel: { formatter: format, margin: 15 } } }, th);
      option.yAxis.axisLabel.formatter = format;
      for (const s of option.series) if (s.label) s.label.formatter = p => format(p.value);
      option.tooltip.formatter = rows => DSCharts.tip({ title: rows[0].name, rows: spec.names.map((name, i) => ({ name, value: noted(format(spec.data[i][rows[0].dataIndex]), notesOf(spec, i)?.[rows[0].dataIndex]), color: th.color[i], active: zone === i })) });
      option.grid = grid;
      const dashed = context(option, spec, th);
      if (tight) for (const s of option.series) if (s.endLabel) s.endLabel.show = false;
      spread(option.series, axis, height, grid);
      if (spec.names.length > 1) c.plot.setAttribute('aria-description', 'Pulsa una línea o usa las flechas para destacarla. Escape muestra todas.');
      return { option, meta: [dashed, zone >= 0 ? spec.names[zone] : spec.names.length > 1 ? 'Pulsa una línea para destacarla' : ''], key: tight ? key(spec.names, th.color) : undefined, table: chosen?.mode === 'table' && spec.values === true && table(spec.names, spec.labels, spec.data, format, width),
        text: summary(spec.names, spec.labels, spec.data, format) };
    }, wire(c, redraw) {
      const n = () => c.spec.names.length, now = () => c.spec.names.indexOf(c.state.name), go = zone => { c.state.name = c.spec.names[zone]; redraw(); };
      c.chart.on('click', e => { if (e.componentType === 'series') go(now() === e.seriesIndex ? -1 : e.seriesIndex); });
      c.plot.tabIndex = 0;
      c.plot.setAttribute('role', 'group');
      c.plot.addEventListener('keydown', e => {
        const at = now(), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (e.key === 'Escape') go(-1);
        else if (step) { e.preventDefault(); go(at < 0 ? (step > 0 ? 0 : n() - 1) : (at + step + n()) % n()); }
      });
    } },
    'columnas': { needs: 'name labels data', may: 'highlight target notes alert', height: 290, rows: s => [s.data], draw: c => alarm(bars(c, [c.spec.name], [c.spec.data]), c.spec, c, c.spec.data) },
    'columnas-agrupadas': { needs: 'labels names data', may: 'highlight target notes', height: 290, rows: s => s.data, draw(c) {
      if (c.spec.names.length > 4) throw new RangeError('columnas-agrupadas admite de 2 a 4 categorías. Con más, usa matriz-magnitudes.');
      return { ...bars(c, c.spec.names, c.spec.data), key: key(c.spec.names, c.th.color) };
    } },
    'barras-apiladas': { needs: 'labels names data', may: 'share categories keepOrder highlight notes onSelect', height: s => s.labels.length * 42 + 16, wire: pick, rows: s => s.data, draw: parts(true) },
    'columnas-apiladas': { needs: 'labels names data', may: 'share categories highlight notes', height: 300, rows: s => s.data, draw: parts(false) },
    'ranking': { needs: 'name names data', may: 'highlight target notes keepOrder refs limit onSelect alert', height: s => s.names.length * 45 + 16, wire: pick, rows: s => [s.data], draw(c) {
      const { spec, th, width, format } = c, axis = limits([...spec.data, ...(spec.target ? [spec.target.value] : []), ...(spec.refs?.data ?? []), ...(spec.limit ? [spec.limit] : [])], true);
      const option = ChartKit.ranking({ names: spec.names, data: spec.data, name: spec.name, title: spec.name, format, keepOrder: !!spec.keepOrder, axis: { ...axis, axisLabel: { formatter: format } } }, th);
      if (spec.onSelect) option.series[0].cursor = 'pointer';
      const from = option.series[0].data.map(d => d.zone);
      option.series[0].data = option.series[0].data.map(({ value }) => ({ value }));
      if (spec.notes) option.tooltip.formatter = p => DSCharts.tip({ title: p.name, rows: [{ name: spec.name, value: noted(format(p.value), spec.notes[from[p.dataIndex]]) }] });
      const longest = Math.min(Math.round(width * .4), Math.ceil(wide(spec.names, th) * 13 / 12) + 20);
      option.grid.left = Math.max(82, longest);
      option.yAxis.axisLabel = { ...option.yAxis.axisLabel, width: option.grid.left - 16, overflow: 'break', lineHeight: 15 };
      const lost = spec.data.filter(v => !isNumber(v)).length, meta = [context(option, spec, th, 'xAxis')];
      const scale = (width - option.grid.left - option.grid.right) / (axis.max - axis.min);
      if (spec.target && !spec.refs) { // the line never crosses a figure
        const bars = option.series[0];
        bars.data = bars.data.map(d => { const gap = (spec.target.value - d.value) * scale; return isNumber(d.value) && d.value >= 0 && gap > 2 && gap < ChartKit.figureWidth(format(d.value), th) + 14 ? { ...d, label: { distance: gap + 8 } } : d; });
      }
      if (spec.refs) {
        const bars = option.series[0], refs = from.map(i => spec.refs.data[i]);
        // The figure steps past its mark when the two would touch.
        bars.data = bars.data.map((d, i) => { const gap = (refs[i] - d.value) * scale; return gap > -4 && gap < ChartKit.figureWidth(format(d.value), th) + 20 ? { ...d, label: { distance: gap + 10 } } : d; });
        option.series.push({ type: 'scatter', silent: true, symbol: 'rect', symbolSize: [6, 34], z: 7, animation: false, tooltip: { show: false },
          itemStyle: { color: th.heading, borderColor: th.backgroundColor, borderWidth: 1.5 }, data: refs.map((v, i) => [v, i]).filter(d => isNumber(d[0])) });
        meta.splice(meta[0] ? 1 : 0, 1, 'Marca vertical: ' + spec.refs.label);
      }
      if (lost) meta.push(lost + ' sin dato');
      return alarm({ option, meta, text: summary([spec.name], spec.names, [spec.data], format) + (spec.refs ? '. ' + summary([spec.refs.label], spec.names, [spec.refs.data], format) : '') }, spec, c, from.map(i => spec.data[i]));
    } },
    'piramide': { needs: 'name names data', height: s => s.names.length * 47 + 16, rows: s => [s.data], draw(c) {
      const { spec, th, width, format } = c;
      return { option: ChartKit.pyramid({ names: spec.names, data: spec.data, name: spec.name, format, pct: formatter({ scale: 100, decimals: 1, suffix: '\u00a0%' }), values: spec.values !== false, width }, th),
        text: summary([spec.name], spec.names, [spec.data], format) };
    } },
    'histograma': { needs: 'name measure data step max', may: 'unit', height: 290, rows: s => [s.data], draw(c) {
      const { spec, th, width } = c;
      const { option, table: html, description, max } = ChartKit.histogram({ data: spec.data.filter(isNumber), width, step: spec.step, maximum: spec.max, values: spec.values !== false, name: spec.name, measure: spec.measure, unit: spec.unit ?? '' }, th);
      Object.assign(option.yAxis, limits([0, max], true));
      return { option, table: html, text: description };
    } },
    'dispersion': { needs: 'data xTitle yTitle', may: 'trend xFormat yFormat names highlight notes onSelect', height: 310, wire: pick, rows: s => complete(s).map(d => d.slice(1)), draw: points('dispersion', (o, th) => ChartKit.scatter(o, th)) },
    'burbujas': { needs: 'data xTitle yTitle sizeTitle', may: 'xFormat yFormat sizeFormat names highlight notes onSelect', height: 310, wire: pick, rows: s => complete(s).map(d => d.slice(1)), draw: points('burbujas', (o, th) => ChartKit.bubbles(o, th)) },
    'cuadrantes': { needs: 'data xTitle yTitle xRef yRef refText xNames yNames', may: 'xFormat yFormat names highlight notes onSelect', height: 380, wire: pick, rows: s => complete(s).map(d => d.slice(1)), draw: points('cuadrantes', (o, th) => ChartKit.quadrants(o, th)) },
    'dona': { needs: 'measure names data unit', height: 328, rows: s => [s.data], draw(c) {
      const { spec, th, width, format, plot } = c, total = spec.data.reduce((a, b) => a + b, 0);
      let ring = plot.parentElement.querySelector('.x-center');
      if (!ring) { ring = node('canvas', 'x-center'); ring.setAttribute('aria-hidden', 'true'); plot.after(ring); }
      const rows = spec.names.map((name, i) => ({ name, i, value: spec.data[i] })).sort((a, b) => b.value - a.value);
      const pct = n => formatter({ decimals: 1, suffix: '\u00a0%' })(n);
      // The unit already goes under the total: do not write it twice.
      const tail = v => String(format(v)).trimEnd(), repeats = spec.unit && spec.data.filter(isNumber).every(v => tail(v).endsWith(spec.unit));
      const bare = repeats ? v => tail(v).slice(0, -spec.unit.length).trimEnd() : format;
      const option = ChartKit.donut({ rows, width, amount: ring, unit: spec.unit, number: bare, money: format, measure: spec.measure, pct }, th), pie = option.series[0];
      // Long names use more lines instead of losing letters or the figure.
      const free = width / 2 - pie.radius[1] - pie.labelLine.length - pie.labelLine.length2 - 2;
      const size = text => wide([text], th) * pie.label.fontSize / 12;
      const wrap = name => name.split(' ').reduce((lines, word) => { const next = (lines.at(-1) + ' ' + word).trim(); if (size(next) <= free) lines[lines.length - 1] = next; else lines.push(word); return lines; }, ['']).filter(Boolean).join('\n');
      if (rows.some(r => size(r.name + ' · ' + bare(r.value)) > free)) pie.label.formatter = p => wrap(p.name) + '\n' + bare(p.value);
      Object.assign(pie.label, { overflow: 'none', lineHeight: Math.round(pie.label.fontSize * 1.3) });
      return { option,
        text: spec.measure + ' ' + format(total) + '. ' + rows.map(r => r.name + ' ' + format(r.value)).join(', ') };
    } },
    'cascada': { dom: true, needs: 'measure labels periods previous current', may: 'signIsGood invert', rows: s => [s.labels.map((_, i) => isNumber(s.previous[i]) && isNumber(s.current[i]) ? 1 : null)], draw(c) {
      const { spec, th, host, format } = c, known = spec.labels.map((_, i) => i).filter(i => isNumber(spec.previous[i]) && isNumber(spec.current[i]));
      const pick = list => known.map(i => list[i]), lost = spec.labels.filter((_, i) => !known.includes(i));
      host.className = 'gx-waterfall';
      host.innerHTML = '<figure><svg role="group"></svg><div class="x-table" hidden></div><output></output></figure>';
      const svg = host.querySelector('svg'), bare = typeof spec.format === 'object' && spec.format ? { ...spec.format, prefix: '', suffix: '' } : null;
      // The figures go bare to fit over the bars: their unit is said once, above.
      const unit = bare && [spec.format.prefix, spec.format.suffix].map(t => (t ?? '').trim()).filter(Boolean).join(' ');
      if (unit) host.prepend(node('div', 'gx-meta', spec.measure + ', en ' + unit));
      svg.setAttribute('aria-label', spec.label ?? spec.measure);
      ChartKit.waterfall({ charts: [svg], previous: pick(spec.previous), current: pick(spec.current), labels: pick(spec.labels), years: spec.periods, measure: spec.measure, money: format, number: bare ? formatter(bare) : format, axis: bare && (step => { const n = step * (bare.scale ?? 1); return formatter({ ...bare, decimals: [0, 1, 2, 3].find(d => Math.abs(n * 10 ** d - Math.round(n * 10 ** d)) < 1e-6) ?? 2 }); }), bySign: !!(spec.signIsGood || spec.invert), invert: !!spec.invert }, th);
      if (lost.length) host.querySelector('output').append(' Fuera de la comparación por falta de datos: ' + lost.join(', ') + '.');
    } },
    'sankey': { dom: true, needs: 'sources applications interviews hires', rows: s => [s.applications.some(Boolean) ? s.applications : []], draw(c) {
      const { spec, host } = c;
      if (spec.sources.length !== 3) throw new RangeError('sankey admite exactamente 3 canales.');
      host.className = 'gx-sankey';
      host.innerHTML = '<div class="body"><div class="keys" role="group" aria-label="Destacar canal"></div><svg role="group"></svg><div class="detail" aria-live="polite"></div></div>';
      const [keys, svg, detail] = host.firstElementChild.children;
      svg.setAttribute('aria-label', spec.label ?? 'Flujo de postulaciones, entrevistas y contrataciones');
      return { clean: ChartKit.sankey({ svg, detail, keys, sources: spec.sources, applications: spec.applications, interviews: spec.interviews, hires: spec.hires }) };
    } },
    'matriz-magnitudes': { dom: true, needs: 'name names columns cells', may: 'corner limit totals', rows: s => s.cells, draw: heat(0) },
    'matriz-variaciones': { dom: true, needs: 'name names columns cells', may: 'corner limit invert', rows: s => s.cells, draw: heat(1) },
    'calendario': { dom: true, needs: 'name measure year data', may: 'limit', rows: s => [s.data], draw(c) {
      const { spec, th, host, format } = c, top = Math.max(...spec.data.filter(isNumber)) || 1, whole = spec.data.filter(isNumber).every(Number.isInteger), round = limits([0, top], true).max;
      const limit = spec.limit ?? (whole ? Math.ceil(round / 5) * 5 : round); // five steps: whole counts get whole steps
      host.className = 'gx-heatmap';
      host.replaceChildren();
      const body = node('div', 'body'), grid = node('div', 'gx-year');
      body.append(legend([0, 1, 2, 3, 4].map(n => [ChartKit.heatColor((n + .5) * limit / 5, 2, th, limit), format(n * limit / 5) + (n === 4 ? ' o más' : '')]), spec.measure), grid);
      host.append(body);
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', spec.label ?? spec.measure + ' por día, ' + spec.year);
      ChartKit.calendar(grid, { data: spec.data, name: spec.name, year: spec.year, days: DAYS, months: MONTHS, tip: DSCharts.floatingTip(body), format, measure: spec.measure, limit }, th);
    } },
    'mapa-areas': { dom: true, needs: 'measure items', may: 'compared invert', rows: s => [s.items.filter(i => i.value > 0).map(i => i.value)], draw(c, redraw) {
      const { spec, th, host, format, state } = c;
      if (!spec.items.some(i => i.value > 0 && state.rest?.includes(i.name))) state.rest = null; // the filter took them away
      const rest = state.rest && { name: 'Otros', children: spec.items.filter(i => state.rest.includes(i.name)) }, group = rest || spec.items.find(i => i.name === state.open && i.children), items = (group?.children ?? spec.items).filter(i => i.value > 0);
      const varies = items.every(i => isNumber(i.delta)), total = items.reduce((s, i) => s + i.value, 0);
      const signed = v => varies ? formatter({ decimals: 1, suffix: '\u00a0%', sign: true })(v) : '';
      const pct = v => formatter({ decimals: 1, suffix: '\u00a0%' })(100 * v / total);
      host.className = 'gx-composition';
      host.replaceChildren();
      const map = node('div', 'x-map'), info = node('p', 'x-info', 'Área: ' + spec.measure.toLowerCase() + (varies ? '. Color: variación' + (spec.compared ? ' frente a ' + spec.compared : '') + '.' : '.') + (items.some(i => i.children) ? ' Pulsa un área para ver qué incluye.' : ''));
      if (group) {
        const back = node('button', 'ds-btn ds-btn--sm ds-btn--rect', '← ' + group.name);
        back.type = 'button'; back.setAttribute('aria-label', 'Volver al resumen'); back.style.marginBottom = 'var(--ds-space-3)';
        back.onclick = () => { state.open = state.rest = null; redraw(); host.querySelector('.x-tile')?.focus(); };
        host.append(back);
      }
      host.append(map, info);
      const rows = i => [...(i.rest ? [['Incluye', i.rest.slice(0, 6).join(', ') + (i.rest.length > 6 ? ' y ' + (i.rest.length - 6) + ' más' : '')]] : []), [spec.measure, format(i.value)], ['Del total', pct(i.value)], ...(varies ? [['Variación', signed(i.delta)]] : [])];
      ChartKit.treemap(map, { items: items.map(i => varies ? i : { ...i, delta: 0 }), limit: Math.max(...items.map(i => Math.abs(i.delta ?? 0))) || 1, invert: !!spec.invert, signed, money: format,
        describe: i => i.name + ' · ' + rows(i).map(r => r.join(' ')).join(' · '), content: i => ({ title: i.name, rows: rows(i).map(([name, value]) => ({ name, value })) }),
        nested: !!group, open: i => { state.open = i.name; state.rest = i.rest ?? null; redraw(); host.querySelector('button')?.focus(); } }, th);
    } }
  };
  const COMMON = ['title', 'format', 'label', 'height', 'values', 'empty'];

  function check(id, spec) {
    const type = TYPES[id];
    if (!type) throw new TypeError('Gráfico desconocido: ' + id + '. Usa ' + Object.keys(TYPES).join(', '));
    const needs = type.needs.split(' '), known = [...needs, ...(type.may ?? '').split(' '), ...COMMON];
    const missing = needs.filter(k => spec[k] === undefined), extra = Object.keys(spec).filter(k => !known.includes(k));
    if (missing.length) throw new TypeError(id + ': falta ' + missing.join(', '));
    if (extra.length) throw new TypeError(id + ' no admite ' + extra.join(', ') + '. Opciones: ' + known.filter(Boolean).join(', '));
    if (spec.target != null && !(isNumber(spec.target.value) && typeof spec.target.label === 'string')) throw new TypeError(id + ": target es { value: número, label: 'Meta 4 %' }");
    if (spec.alert != null && !((isNumber(spec.alert.above) || isNumber(spec.alert.below)) && typeof spec.alert.rule === 'string' && spec.alert.rule.trim())) throw new TypeError(id + ": alert es { above: número o below: número, rule: 'Más de 48 h, fuera de norma' }");
    const columns = spec.labels ?? spec.columns ?? (['ranking', 'piramide', 'dona'].includes(id) ? spec.names : null);
    if (columns && type.rows(spec).some(row => row.length && row.length !== columns.length)) throw new RangeError(id + ': ' + (spec.names && spec.labels ? 'data va por nombre, data[nombre][etiqueta]: ' + spec.names.length + ' filas de ' + columns.length + ' valores' : 'cada serie necesita un valor por etiqueta') + '. Un dato faltante es null.');
    const series = ['varias-lineas', 'columnas-agrupadas', 'barras-apiladas', 'columnas-apiladas'].includes(id) ? spec.data : id.startsWith('matriz') ? spec.cells : null;
    if (series?.length && series.length !== spec.names.length) throw new RangeError(id + ': hay ' + spec.names.length + ' nombres y ' + series.length + ' series.');
    return type;
  }

  // As many periods as fit with their real width: first and last always, none touching the last.
  function thin(option, labels, width, th) {
    const last = labels.length - 1, need = Math.max(48, wide(labels, th) + 12), each = (width - option.grid.left - option.grid.right) / Math.max(1, last), step = Math.max(1, Math.ceil(need / each));
    option.xAxis.axisLabel = { ...option.xAxis.axisLabel, interval: i => i === 0 || i === last || (i % step === 0 && (last - i) * each >= need) };
  }
  // Highlighted periods or categories, in bold on their axis.
  function mark(option, spec, th) {
    const axis = [option.xAxis, option.yAxis].find(a => a?.data);
    if (!spec.highlight?.length || !axis) return;
    axis.data = axis.data.map(v => spec.highlight.includes(v) ? { value: v, textStyle: { fontWeight: 700, color: th.primary } } : v);
  }
  // Follow the surface of the app, not its attributes: every app switches to dark in its own way.
  const isDark = th => { try { return DSCharts.textColor('#000000', th) !== '#000000'; } catch { return false; } };

  // An app without the DS colors: read what is really painted behind the chart. Returns how to stop following it.
  function borrow(el) {
    if (getComputedStyle(el.parentElement ?? el).getPropertyValue('--ds-elevated').trim()) return;
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const read = () => {
      const layers = [];
      for (let e = el.parentElement; e; e = e.parentElement) layers.unshift(getComputedStyle(e).backgroundColor);
      for (const color of ['#fff', ...layers]) { pen.fillStyle = color; pen.fillRect(0, 0, 1, 1); }
      const color = '#' + [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');
      if (el.style.getPropertyValue('--ds-elevated') !== color) el.style.setProperty('--ds-elevated', color); // watch() redraws
    };
    // An older DS without that surface keeps its own text colors.
    el.toggleAttribute('data-ds-bare', !getComputedStyle(el.parentElement ?? el).getPropertyValue('--ds-text').trim());
    const faded = e => { if (e.target.contains(el)) read(); }; // not every button on the page
    read();
    const observer = new MutationObserver(read), scheme = matchMedia('(prefers-color-scheme: dark)');
    for (let e = el.parentElement; e; e = e.parentElement) observer.observe(e, { attributes: true });
    scheme.addEventListener('change', read);
    document.addEventListener('transitionend', faded); // the background may fade to its new color
    return () => { observer.disconnect(); scheme.removeEventListener('change', read); document.removeEventListener('transitionend', faded); el.removeAttribute('data-ds-bare'); el.style.removeProperty('--ds-elevated'); };
  }

  // Paper is narrower than the screen: charts scale to it instead of being cut.
  const paper = [];
  let printing = false;

  function mount(el, id, spec) {
    let type, view, stop, sizer, unborrow, dead = false, clean, th, lastWidth = 0;
    const c = { state: {} };
    const fail = error => { el.replaceChildren(node('div', 'ds-error', '✕ ' + error.message)); return error; };
    try { type = check(id, spec); } catch (error) { throw fail(error); }
    el.dataset.dsChart = id;
    el.classList.add('gx-mount');

    function frame() {
      el.replaceChildren();
      view = { title: node('h4', 'gx-title'), meta: node('div', 'gx-meta'), key: node('div', 'gx-key'), box: node('div', 'gx-plot'), table: node('div', 'gx-fallback') };
      c.host = c.plot = node('div');
      view.box.append(c.host);
      el.append(view.title, view.meta, view.key, view.box, view.table);
      for (const part of [view.meta, view.key, view.table]) part.hidden = true;
      if (type.dom) return;
      if (!globalThis.echarts) throw Error('Carga graficos/vendor/echarts.min.js antes de montar gráficos');
      if (id === 'dona') { view.box.classList.add('gx-composition', 'x-ring'); }
      c.plot.style.height = height() + 'px';
      c.plot.setAttribute('role', 'img');
      c.chart = globalThis.echarts.init(c.plot, null, { renderer: 'svg', width: el.clientWidth, height: height() });
      type.wire?.(c, draw);
    }
    const height = () => spec.height ?? (typeof type.height === 'function' ? type.height(spec) : type.height);
    function close() { clean?.(); clean = null; c.chart?.dispose(); c.chart = null; view = null; }

    function draw() {
      if (printing) { if (!paper.includes(draw)) paper.push(draw); return; } // keep the size being printed
      if (!el.clientWidth) lastWidth = 0; // hidden tab: draw when it shows again
      if (dead || !th || !el.clientWidth) return;
      lastWidth = el.clientWidth;
      if (!type.rows(spec).flat().some(isNumber)) {
        close();
        el.replaceChildren(node('div', 'ds-empty', spec.empty ?? 'Sin datos para los filtros elegidos.'));
        return;
      }
      try {
        if (!view) frame();
        view.title.textContent = spec.title ?? '';
        view.title.hidden = !spec.title;
        Object.assign(c, { spec, th, format: formatter(spec.format) });
        const wrong = /linea|columnas|magnitudes/.test(id) ? slip(spec.labels ?? spec.columns ?? []) : '';
        if (wrong) el.dataset.dsTime = wrong; else delete el.dataset.dsTime;
        if (type.dom) { clean?.(); clean = type.draw(c, draw)?.clean; return; }
        c.plot.style.height = height() + 'px';
        if (c.chart.getWidth() !== c.plot.clientWidth || c.chart.getHeight() !== height()) c.chart.resize({ width: c.plot.clientWidth, height: height() });
        const made = type.draw({ ...c, width: c.plot.clientWidth, height: height() });
        if (!type.needs.includes('xTitle') && !made.own) for (const axis of [made.option.xAxis, made.option.yAxis]) trim(axis, spec.format);
        if (id !== 'una-linea') mark(made.option, spec, th);
        if (id.includes('linea')) thin(made.option, spec.labels, c.plot.clientWidth, th);
        made.option.series.forEach((s, i) => { s.id ??= id + '-' + i; });
        c.chart.setOption(made.option, { replaceMerge: ['series'] });
        c.plot.setAttribute('aria-label', spec.label ? spec.label + '. ' + made.text : made.text);
        view.table.hidden = !made.table;
        view.table.innerHTML = made.table || '';
        view.key.hidden = !made.key;
        view.key.replaceChildren(...(made.key ?? []));
        view.meta.hidden = !made.meta?.some(Boolean);
        const meta = [...(made.meta ?? [])];
        while (meta.length && !meta.at(-1)) meta.pop();
        view.meta.replaceChildren(...meta.map(text => node('span', '', text)));
      } catch (error) { close(); throw fail(error); }
    }
    // Real fonts first: figures are measured, and a second drawing would cut the entry animation.
    const fonts = document.fonts?.ready ?? Promise.resolve();
    Promise.race([fonts, new Promise(done => setTimeout(done, 800))]).then(() => {
      if (dead) return;
      unborrow = borrow(el);
      stop = DSCharts.watch(el, next => {
        const dark = isDark(next);
        if (dark !== el.hasAttribute('data-ds-dark')) { el.toggleAttribute('data-ds-dark', dark); next = DSCharts.theme(el); }
        th = next;
        draw();
      });
      sizer = new ResizeObserver(() => { if (el.clientWidth && el.clientWidth !== lastWidth) draw(); });
      sizer.observe(el);
    });
    return {
      update(changes) { const next = { ...spec, ...changes }; try { check(id, next); } catch (error) { close(); throw fail(error); } spec = next; draw(); },
      destroy() { dead = true; stop?.(); unborrow?.(); sizer?.disconnect(); close(); el.replaceChildren(); delete el.dataset.dsChart; delete el.dataset.dsTime; el.removeAttribute('data-ds-dark'); el.classList.remove('gx-mount'); }
    };
  }
  addEventListener('beforeprint', () => {
    printing = true;
    for (const svg of document.querySelectorAll('[data-ds-chart] svg:not([viewBox])')) {
      const { width, height } = svg.getBoundingClientRect();
      if (!width) continue;
      svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
      paper.push(() => svg.removeAttribute('viewBox'));
    }
    for (const tile of document.querySelectorAll('[data-ds-chart] .x-tile')) {
      const { left, width } = tile.style, all = tile.parentElement.clientWidth / 100;
      Object.assign(tile.style, { left: parseFloat(left) / all + '%', width: parseFloat(width) / all + '%' });
      paper.push(() => Object.assign(tile.style, { left, width }));
    }
  });
  addEventListener('afterprint', () => { printing = false; while (paper.length) paper.pop()(); });
  // A strip of figures. The figure never carries color: the change does, and the distance to a target if there is one.
  // Each item: { label, value, format, previous, better: 'up' | 'down', target, note }. Without previous or target, nothing takes their place.
  // When a filter changes, each figure moves from the one on screen to the new one, at the pace of the charts.
  const strips = new WeakMap();
  function glide(figure, from, item, write, whole, live) {
    const ms = DSCharts.motion('bar').animationDurationUpdate;
    if (!ms || document.hidden) return;
    const final = figure.textContent, start = performance.now();
    const put = at => { item.at = at; figure.textContent = at === item.value ? final : write(at); };
    const step = now => {
      const p = Math.min(1, Math.max(0, (now - start) / ms));
      if (!live() || item.at === item.value) return;
      const at = from + (item.value - from) * (1 - (1 - p) ** 3);
      put(p === 1 ? item.value : whole ? Math.round(at) : at);
      if (p < 1) requestAnimationFrame(step);
    };
    put(from);
    requestAnimationFrame(step);
    setTimeout(() => put(item.value), ms + 100); // a tab in the background gets no frames
  }
  function kpis(el, items) {
    const before = strips.get(el) ?? {}, seen = {};
    el.classList.add('ds-kpi-strip');
    el.replaceChildren(...items.map(item => {
      const { label, value, format, previous, better, target, note } = item;
      const extra = Object.keys(item).filter(k => !['label', 'value', 'format', 'previous', 'better', 'target', 'note'].includes(k));
      if (extra.length) throw new TypeError('kpis no admite ' + extra.join(', ') + '. Opciones: label, value, format, previous, better, target, note');
      if (better != null && !['up', 'down'].includes(better)) throw new TypeError("kpis: better es 'up' si subir es bueno o 'down' si es malo. Si no está claro, omítelo");
      if (target != null && !(isNumber(target) && better)) throw new TypeError("kpis: target es un número y necesita better ('up' o 'down')");
      const write = formatter(format), rate = isNumber(value) && String(write(value)).includes('%'); // the text decides: format may be a function
      const points = typeof format === 'function' ? n => String(write(n)).replace(/\s*%/, '\u00a0pts').replace(/^\+/, '') : formatter({ ...format, sign: false, suffix: '\u00a0pts' });
      const box = node('article', 'ds-kpi-item'), heading = node('div', 'ds-kpi-heading'), row = node('div', 'ds-kpi-row');
      heading.append(node('span', 'ds-kpi-label', label));
      const figure = node('strong', 'ds-kpi-value', isNumber(value) ? write(value) : '–'), last = before[label];
      row.append(figure);
      box.append(heading, row);
      if (isNumber(value)) {
        seen[label] = { value, at: value, text: figure.textContent };
        // Same figure in the same unit: from pesos to a rate there is no path to draw.
        if (last && last.at !== value && write(last.value) === last.text) glide(figure, last.at, seen[label], write, typeof format === 'function' && Number.isInteger(last.value) && Number.isInteger(value), () => strips.get(el) === seen);
      }
      if (isNumber(value) && isNumber(previous)) {
        // Percentages change in points; amounts, in percent, unless there is no base to divide by.
        const gap = value - previous, size = Math.abs(gap);
        const change = rate ? points(size) : previous > 0 ? formatter({ scale: 100, decimals: 1, suffix: '\u00a0%' })(size / previous) : write(size);
        const flat = !gap || !/[1-9]/.test(change), delta = node('span', 'ds-kpi-delta' + (flat || !better ? '' : gap > 0 === (better === 'up') ? ' is-good' : ' is-bad'));
        if (flat) delta.textContent = 'Sin cambio';
        else {
          const arrow = node('span', '', gap > 0 ? '↑' : '↓');
          arrow.setAttribute('aria-hidden', 'true');
          delta.append(arrow, node('span', 'ds-sr-only', gap > 0 ? 'Subió' : 'Bajó'), ' ' + change);
        }
        row.append(delta);
      }
      if (isNumber(value) && target != null) {
        const line = node('span', 'ds-kpi-note'), out = better === 'up' ? value < target : value > target, far = Math.abs(value - target), apart = rate ? points(far) : write(far), goal = write(target).replace(/,0+(?!\d)/, '');
        if (out && !/[1-9]/.test(apart)) line.textContent = 'Justo en la meta de ' + goal; // never «0,0 pts over»
        else if (out) line.append(node('span', 'ds-kpi-gap', apart), (better === 'up' ? ' bajo' : ' sobre') + ' la meta de ' + goal);
        else line.textContent = 'Cumple la meta de ' + goal;
        box.append(line);
      } else if (note) box.append(node('span', 'ds-kpi-note', note));
      return box;
    }));
    strips.set(el, seen);
  }
  Object.assign(ChartKit, { mount, kpis, format: formatter, types: Object.keys(TYPES) });
})();
