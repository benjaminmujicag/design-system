// Multi-select adapter for the standard DS chip. Requires DS.mount(root).
(() => {
  function checklist({ key, label, options, selected, search = false, feminine = false }) {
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
      const chosen = new Set(next);
      for (const input of inputs()) input.checked = chosen.has(input.value);
      sync();
    }
    function replace(items, chosen = items) {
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
  globalThis.DSFilters = { checklist };
})();
