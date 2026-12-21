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
  globalThis.DS = { mount, destroy, toast, tone };
})();
