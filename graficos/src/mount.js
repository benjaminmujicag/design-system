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
