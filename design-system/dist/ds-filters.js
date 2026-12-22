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
