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
