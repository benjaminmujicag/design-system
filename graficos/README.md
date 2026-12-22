# ChartKit (`bandeja/graficos`)

Los gráficos aprobados del Design System (`src/`, versión `0.4.0`). **Para usar uno en una página, `ChartKit.mount` es el único llamado:**

```js
const chart = ChartKit.mount(el, 'columnas', { name: 'Personas', labels, data });
chart.update({ data: otra });   // al filtrar: misma instancia, con transición
chart.destroy();
```

`python ../design-system/scripts/ds.py show columnas` da el llamado listo de cada tipo; los ejemplos están en `examples.json`. Claves comunes: `format` (`{ prefix, suffix, decimals, scale, sign }` o función), `label` (texto accesible), `height`, `values` y `empty`. Una clave desconocida da error. Carga ECharts y `design-system/dist/ds-bi.*`, o `ds-kit.*` si la app conserva su DS.

Lo que sigue documenta las piezas internas, para mantener el catálogo y los estudios. Las páginas no las llaman.

**Para elegir qué gráfico usar:** la fuente única es `catalog.json` (genera `../chart-catalog.html`), junto con los estudios aprobados (`../*-study.html`) y `../catalogo-graficos-inventario.md`. Este archivo documenta solo las utilidades reutilizables de `ChartKit`.

**Regla de separación:** el DS define cómo se ve un gráfico (colores, ejes, tooltip, etiquetas). `ChartKit` nunca declara colores propios y recibe `th` desde `DSCharts.watch`.

## Utilidades en `src/charts.js`

### Helpers de cálculo y legibilidad

- **`ChartKit.valueLabels({rows, points, bounds, format, stacked}, th)`** — aplica la regla de cifras en líneas: todas si caben, si no los picos con inicio y final (mínimo tres picos por serie), y si tampoco, usar `valuesTable`. Recalcular al cambiar el ancho. Con dos líneas, la etiqueta lleva borde del color del fondo; `stacked` es para más de dos líneas.
- **`ChartKit.barValuesFit({series, width, format, gap}, th)`** — indica si caben todas las cifras en columnas (en histogramas, `gap: 2`). Si no caben, ocultarlas todas y mostrarlas en tabla.
- **`ChartKit.valuesTable({corner, rows, columns, cells, format}, width)`** — genera la tabla de respaldo cuando las cifras no caben en el gráfico.
- **`ChartKit.markedTurns(data)`** y **`ChartKit.figureWidth(text, th)`** — detección de picos/valles y ancho estimado de cifras para evitar colisiones.
- **`ChartKit.followCursor(chart, apply)`** — escucha el puntero en ECharts, entrega `null` al salir y devuelve la función para desconectarlo.

### Piezas base y constructores ECharts

Devuelven objetos de opción ECharts listos para usar o extender:

- **`ChartKit.lineSeries(series, th, color)`**, **`ChartKit.areaSeries(series, th, color)`**, **`ChartKit.barSeries(series, th, color, horizontal)`** — series individuales con el tema del DS.
- **`ChartKit.singleLine(series, th, {labels, markers})`** — línea única (`labels`/`markers` aceptan `'none'` o `'last'`; por defecto destaca mínimo, máximo y último).
- **`ChartKit.yearCompare({labels, current, previous, format, axis}, th)`** — comparación contra año anterior.
- **`ChartKit.targetColumns({labels, name, data, target, width, better, misses, targetLabel, format, axis}, th)`** — columnas contra meta (`better: 'lower' | 'higher'`).

### Patrones HTML de apoyo (`src/charts.css`)

Clases auxiliares `.gx-*` usadas por los estudios (`gx-bars`, `gx-heatmap` con `--ds-intensity`, `gx-vbars`, `gx-vlabels`, `gx-metrics`, `gx-sparkline`). Ver la demo en `index.html`.

## Cargar

1. Del DS: `ds.css`, `tokens.js`, `ds-charts.js`.
2. De aquí: `vendor/echarts.min.js`, `src/charts.js` y, si usas los patrones HTML, `src/charts.css`.

```js
DSCharts.watch(document.documentElement, th =>
  chart.setOption({
    ...ChartKit.yearCompare({ labels, current, previous, format }, th),
    ...DSCharts.motion('line')
  }, { replaceMerge: ['series'] }));
```

Usa `DSCharts.motion('bar')` para columnas. En `targetColumns` pasa `width: chart.getWidth()` tras `chart.resize()` y en la carga inicial. Sin ancho suficiente se omiten las etiquetas sobre las barras. Conserva el acceso a cada valor mediante tooltip o tabla. Mantén los identificadores de serie estables para actualizar las series existentes. `replaceMerge` retira las que desaparecen. Al filtrar, actualiza la instancia existente para conservar la transición. El helper consulta la preferencia de movimiento en cada llamada.

## Elección del patrón

- `ChartKit.columns({ labels, data, name, format, width: chart.getWidth() }, th)` usa columnas uniformes del color primario, ancho del 53 % y máximo de 85 px. Si `option.series[0].label.show` es falso, muestra las cifras debajo con `ChartKit.valuesTable`. Para valores positivos conserva el origen en cero.
- `ChartKit.stacked({ labels, names, data, colors, format, pct, share, rows, width, height }, th)` apila partes de un total, por grupo (`rows: true`) o por período. `ChartKit.partColors(n, th)` da los tonos: parten del color principal y se aclaran con pasos parejos. La cifra va dentro solo si cabe en la mayoría; el total va al final.
- `ChartKit.pyramid({ names, data, name, format, pct, width }, th)` centra una barra por nivel, en el orden recibido, con cantidad y porcentaje en una columna a la derecha. No reordena ni admite negativos.
- `ChartKit.compareTrends({ labels, current, previous, width: chart.getWidth(), minStep: 1 }, th)` compara dos años sin área con el mismo eje ajustado a ambas series. Cada serie recibe `{ name, data }`. Para magnitudes continuas omite el paso mínimo de 1. Reserva `yearCompare` para el área con origen en cero.
- Los dos patrones ya incluyen movimiento. Los gráficos informan al pasar el puntero. No conectes clics a filtros por iniciativa propia. Una meta exige fuente, valor y criterio de cumplimiento. En ausencia de esos datos usa columnas simples.

## Reglas de trazado

- Para una evolución usa `ChartKit.trend({ name, labels, data, width: chart.getWidth(), height: chart.getHeight(), selected: [5] }, th)`. Devuelve la opción completa del estudio de una línea, con suavizado 0,45 monótono en X, trazo de 3 px, marcadores de 5 u 8 px y etiquetas adaptativas. `selected` contiene índices de meses para destacar en el eje. El suavizado no agrega observaciones. Conserva los nulos.
- Llama una vez a `chart.setOption` por actualización. Conecta `const stop = ChartKit.observeSize(chart, render)` para recalcular solo al cambiar de tamaño y ejecuta `stop()` antes de desmontar. La primera notificación de tamaño sin cambios interrumpe el trazado si llamas directamente a `resize()`. Comprueba en pantalla que el trazo avance durante 700 ms y que no haya animación con movimiento reducido.
- Con relleno, el eje parte en cero (`yearCompare` y `targetColumns` ya lo hacen).
- La meta es una línea punteada con nombre. No usar franjas de fondo.
- Caer justo en la meta cuenta como cumplida. Si la app es más estricta, pasar su regla en `misses` y el texto en `targetLabel`.
- Un dato faltante es `null`, nunca `0`.
- Sumar una utilidad a `ChartKit` solo cuando una app real repita un problema difícil.

## Pruebas

`python tests/test_charts.py` (necesita Node y Chrome).

## Catálogo navegable

`catalog.json` + `catalog-template.html` generan `bandeja/chart-catalog.html`: desde `bandeja`, `python graficos/scripts/build_catalog.py`. Las miniaturas (`thumbs/*.webp`) no van en git; se regeneran desde los estudios con `node graficos/scripts/shots.mjs .` (desde `bandeja`).
