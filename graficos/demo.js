// Live examples of every pattern over the invented data.
(() => {
  const params = new URLSearchParams(location.search);
  const root = document.documentElement;
  if (params.get('theme') === 'dark') root.dataset.theme = 'dark';
  const $ = id => document.getElementById(id);
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
  const { periods, total, business } = fixture;
  const count = value => Math.round(value).toLocaleString('es-CL');
  const percent = value => value.toLocaleString('es-CL', { maximumFractionDigits: 1 }) + '%';
  const points = value => percent(value).replace('%', ' pp');
  const month = period => MONTHS[Number(period.slice(5)) - 1] + ' ' + period.slice(2, 4);
  const yearBefore = period => `${period.slice(0, 4) - 1}${period.slice(4)}`;
  const read = (source, key, period, factor = 1) => source[period]?.[key] == null ? null : Number((source[period][key] * factor).toFixed(2));

  const METRICS = [
    { label: 'Dotación activa', key: 'dotacion_activa_mes', factor: 1, format: count, gap: count, axis: { max: 10000, interval: 2500 } },
    { label: 'Rotación', key: 'pct_rotacion_mes', factor: 100, format: percent, gap: points, axis: { max: 16, interval: 4 }, target: 4 },
    { label: 'Ausentismo', key: 'pct_tasa_ausentismo', factor: 100, format: percent, gap: points, axis: { max: 12, interval: 3 } }
  ];
  const latest = periods.at(-1);
  const lastYear = periods.slice(-12);
  const calendar = MONTHS.map((_, i) => String(i + 1).padStart(2, '0'));
  const value = (metric, period) => read(total, metric.key, period, metric.factor);
  let active = Math.min(2, Math.max(0, Math.trunc(Number(params.get('m'))) || 0));
  let stopFollowing;

  function figure(metric, period) {
    const now = value(metric, period);
    const before = value(metric, yearBefore(period));
    const change = before == null || now == null ? null : now - before;
    const text = change == null ? '' : metric.gap(Math.abs(change)) === metric.gap(0) ? ` · igual que en ${month(yearBefore(period))}`
      : ` · ${change > 0 ? '+' : '−'}${metric.gap(Math.abs(change))} vs ${month(yearBefore(period))}`;
    return `${metric.label}<strong>${now == null ? '–' : metric.format(now)}</strong>${month(period)}${text}`;
  }

  const charts = Object.fromEntries(['main', 'single'].map(id => [id, echarts.init($(id), null, { renderer: 'svg' })]));


  function drawMain(th) {
    const metric = METRICS[active];
    const shown = metric.target ? lastYear : calendar.map(mm => periods.includes('2026-' + mm) ? '2026-' + mm : '2025-' + mm);
    METRICS.forEach((item, index) => {
      const button = $('metrics').children[index] || $('metrics').appendChild(document.createElement('button'));
      button.type = 'button';
      button.setAttribute('aria-pressed', String(index === active));
      button.innerHTML = figure(item, latest);
    });
    $('note').textContent = metric.target ? `Últimos 12 meses. En azul, los meses sobre la meta de ${percent(metric.target)}` : '2026 comparado con el mismo mes de 2025';
    $('main').setAttribute('aria-label', `${metric.label}. ${$('note').textContent}`);
    const option = metric.target
      ? ChartKit.targetColumns({ width: charts.main.getWidth(), labels: shown.map(month), name: metric.label, data: shown.map(period => value(metric, period)), target: metric.target, format: metric.format, axis: metric.axis }, th)
      : ChartKit.compareTrends({ labels: MONTHS, width: charts.main.getWidth(), format: metric.format,
        current: { name: '2026', data: calendar.map(mm => value(metric, '2026-' + mm)) },
        previous: { name: '2025', data: calendar.map(mm => value(metric, '2025-' + mm)) } }, th);
    option.tooltip.showContent = false; // the figures above follow the cursor instead
    charts.main.setOption({ ...option, ...DSCharts.motion(metric.target ? 'bar' : 'line') }, { replaceMerge: ['series', 'xAxis', 'yAxis'] });
    stopFollowing?.();
    stopFollowing = ChartKit.followCursor(charts.main, at =>
      [...$('metrics').children].forEach((button, i) => { button.innerHTML = figure(METRICS[i], at == null ? latest : shown[at]); }));
  }

  function drawStatic(th) {
    const names = Object.keys(business);
    const sources = Object.values(business);
    const now = sources.map(source => read(source, 'dotacion_activa_mes', latest));
    const top = Math.max(...now);
    $('bars').innerHTML = names.map((name, i) => {
      const change = now[i] - read(sources[i], 'dotacion_activa_mes', periods.at(-2));
      return `<div class="gx-bar"><div><span>${name}</span><span><strong>${count(now[i])}</strong><small>${change > 0 ? '+' : '−'}${count(Math.abs(change))} en el mes</small></span></div>
        <div class="gx-track"><div class="gx-fill" style="width:${now[i] / top * 100}%"></div></div></div>`;
    }).join('');
    const rows = sources.map(source => lastYear.map(period => read(source, 'pct_tasa_ausentismo', period, 100)));
    const peak = Math.max(...rows.flat());
    $('heat').innerHTML = `<thead><tr><td></td>${lastYear.map(period => `<th scope="col">${MONTHS[period.slice(5) - 1]}</th>`).join('')}</tr></thead><tbody>${rows.map((row, i) =>
      `<tr><th scope="row">${names[i]}</th>${row.map(cell => `<td style="--ds-intensity:${cell == null ? 0 : cell / peak * 100}%">${cell?.toLocaleString('es-CL') ?? '–'}</td>`).join('')}</tr>`).join('')}</tbody>`;
    drawSingle(th);
  }

  function drawSingle(th) {
    const chart = charts.single;
    chart.setOption(ChartKit.trend({
      width: chart.getWidth(), height: chart.getHeight(),
      labels: periods.map(month), name: 'Dotación activa', format: count,
      data: periods.map(period => value(METRICS[0], period)),
      axis: { min: 4000, max: 9000, interval: 1000 }
    }, th), { replaceMerge: ['series'] });
  }

  let theme;
  $('toggleTheme').setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
  $('version').textContent = 'v' + ChartKit.version;
  $('metrics').addEventListener('click', event => {
    const at = [...$('metrics').children].indexOf(event.target.closest('button'));
    if (at < 0) return;
    active = at;
    drawMain(theme);
    $('metrics').children[at].focus();
  });
  $('toggleTheme').addEventListener('click', event => {
    const dark = root.dataset.theme !== 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    event.currentTarget.setAttribute('aria-pressed', String(dark));
  });
  ChartKit.observeSize(charts.main, () => drawMain(theme));
  ChartKit.observeSize(charts.single, () => drawSingle(theme));
  DSCharts.watch(root, th => { theme = th; drawMain(th); drawStatic(th); });
})();
