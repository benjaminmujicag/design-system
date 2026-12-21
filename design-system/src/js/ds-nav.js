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
