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
