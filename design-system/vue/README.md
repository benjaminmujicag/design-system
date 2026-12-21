# vue/
Wrappers finos: no reimplementan estilos. `main.js`: `import "../dist/ds.css"; import "../dist/ds.min.js";` y usa `useDs()` en el componente raíz (`<div ref="root">`). Extrae `refresh` de `useDs()` y llámalo después de `await nextTick()` si cambias la selección, las opciones o la visibilidad. Receta completa: `recipes/vue-mount.md`.
