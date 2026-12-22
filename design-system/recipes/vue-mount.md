# Vue 3 / Vite

```js
// main.js
import "../dist/ds.css";
import "../dist/ds.min.js";   // define globalThis.DS
```
```vue
<script setup>
import { nextTick } from "vue";
import { useDs } from "../vue/useDs.js";
const { root, refresh } = useDs();

async function afterSelectionChange() {
  await nextTick();
  refresh();
}
</script>
<template><div ref="root"><button class="ds-btn ds-btn--primary">Ok</button></div></template>
```
Reglas: mismas clases `ds-*`; un solo dueño del estado por control (si Vue maneja el checkbox, no uses `data-ds-only`).

## Gráficos

`python <DS>/scripts/build.py kit src/ds-kit` (o la carpeta donde la app guarda su DS) escribe `ds-kit.js`, `ds-kit.css` y `DsChart.js`. Todo queda dentro de la app: ninguna ruta a este computador. También deja `echarts.min.js`; bórralo si la app ya instala `echarts`. El kit funciona con cualquier versión del DS: conserva la de la app, su `DSCharts` y sus gráficos.

```js
// ds-kit-setup.js, importado en main.js antes de montar la app
import * as echarts from "echarts/core";
import { BarChart, CustomChart, LineChart, PieChart, ScatterChart } from "echarts/charts";
import { GraphicComponent, GridComponent, MarkLineComponent, MarkPointComponent, TooltipComponent } from "echarts/components";
import { LabelLayout } from "echarts/features";
import { SVGRenderer } from "echarts/renderers";
import "./ds-kit/ds-kit.css";
import "./ds-kit/ds-kit.js";
echarts.use([BarChart, CustomChart, LineChart, PieChart, ScatterChart, GraphicComponent, GridComponent, MarkLineComponent, MarkPointComponent, TooltipComponent, LabelLayout, SVGRenderer]);
globalThis.echarts = echarts;
```
Las rutas suponen que el archivo está en `src/`; desde `src/views/` es `../ds-kit/DsChart.js`.

```vue
<script setup>
import { computed } from "vue";
import DsChart from "./ds-kit/DsChart.js";
const spec = computed(() => ({ name: "Personas", labels: months, data: byMonth.value }));
</script>
<template><DsChart type="una-linea" :spec="spec" /></template>
```
`ds.py show <gráfico>` da el tipo y las claves de `spec`. Si `vite.config.js` inyecta el DS en `<style data-ds>`, suma ahí el contenido de `ds-kit.css` (`fs.readFileSync(rutaDelKit, "utf8")` en el mismo plugin) en vez de importarlo: así el lint lo reconoce. Si solo agregas un gráfico, no toques los `VChart` que ya existen. Si te piden pasarlos al DS, sigue «Pasar los gráficos» en `MIGRATION.md`. `DsChart` trae su propio alto: no lo metas en un contenedor de alto fijo.
