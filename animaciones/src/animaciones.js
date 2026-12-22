/* Scroll progress, reveal, count-up, card spotlight and marquee pause. Respects reduced motion. */
(() => {
  const counting = new WeakSet(); // shared, so two mounts never animate the same number
  function mount(root = document) {
    const html = document.documentElement, view = root.querySelector('.ax-progress');
    const still = () => html.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onScroll = () => {
      const room = html.scrollHeight - innerHeight;
      view.style.transform = `scaleX(${room > 0 ? Math.min(1, scrollY / room) : 0})`;
    };
    if (view) { addEventListener('scroll', onScroll, { passive: true }); onScroll(); }

    const onMove = e => {
      const card = e.target.closest?.('.ax-spotlight');
      if (!card || still()) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left).toFixed(1) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top).toFixed(1) + 'px');
    };
    root.addEventListener('pointermove', onMove);

    // The marquee never stops by itself, so it always comes with its button.
    const icon = d => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="${d}"/></svg>`;
    const strips = [...root.querySelectorAll('.ax-marquee:not(.is-live)')].map(strip => {
      const button = document.createElement('button');
      const paint = () => {
        const paused = strip.classList.contains('is-paused');
        button.innerHTML = paused ? icon('M8 5v14l11-7z') : icon('M7 5h3.5v14H7zM13.5 5H17v14h-3.5z');
        button.setAttribute('aria-label', paused ? 'Reanudar la cinta' : 'Pausar la cinta');
      };
      button.type = 'button';
      button.className = 'ds-btn ds-btn--ghost ds-btn--icon ax-marquee-pause';
      button.addEventListener('click', () => { strip.classList.toggle('is-paused'); paint(); });
      paint();
      strip.classList.add('is-live');
      strip.after(button);
      return () => { button.remove(); strip.classList.remove('is-live', 'is-paused'); };
    });

    // The final text stays in the HTML; data-ax-count only holds the number.
    const running = new Map();
    const finish = el => {
      const { final, frame } = running.get(el);
      cancelAnimationFrame(frame);
      el.textContent = final;
      running.delete(el);
      counting.delete(el);
    };
    const count = el => {
      if (counting.has(el)) return;
      counting.add(el);
      const final = el.textContent, target = Number(el.dataset.axCount), start = performance.now();
      const digits = (el.dataset.axCount.split('.')[1] || '').length;
      const step = now => {
        const p = Math.min(1, (now - start) / 650);
        if (p === 1 || still()) { finish(el); return; }
        const value = (target * (1 - (1 - p) ** 3)).toLocaleString('es-CL', { minimumFractionDigits: digits, maximumFractionDigits: digits });
        el.textContent = final.replace(/\d[\d.,]*/, value); // keeps $, % and units
        running.get(el).frame = requestAnimationFrame(step);
      };
      running.set(el, { final, frame: requestAnimationFrame(step) });
    };
    const show = el => {
      if (el.matches('.ax-reveal')) el.classList.add('is-in');
      if (el.hasAttribute('data-ax-count') && !still()) count(el);
    };
    const items = [...root.querySelectorAll('.ax-reveal')];
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { observer.unobserve(entry.target); show(entry.target); }
    }), { threshold: 0.01 });
    root.querySelectorAll('.ax-reveal, .ax-reveal [data-ax-count]').forEach(el => observer.observe(el));
    html.classList.add('ax-js'); // last: if anything above fails, nothing stays hidden
    return () => {
      observer.disconnect();
      [...running.keys()].forEach(finish);
      removeEventListener('scroll', onScroll);
      root.removeEventListener('pointermove', onMove);
      items.forEach(el => el.classList.add('is-in'));
      strips.forEach(remove => remove());
    };
  }
  globalThis.AX = { mount };
})();
