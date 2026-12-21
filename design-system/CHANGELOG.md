# Cambios

Formato: lo más nuevo arriba. Qué versión corresponde a cada cambio: ver "Reglas de cambio" en `README.md`.

## Sin publicar

- Seleccionar todos/todas queda incluido en los checklists. Las columnas simples conservan el color primario. La comparación interanual sin relleno comparte una escala dinámica. El uso de metas y filtros por clic requiere una regla explícita.

- Multiselección opcional con `DSFilters.checklist`, búsqueda y «Solo este/esta». Una línea de evolución se construye con `ChartKit.trend` según el estudio aprobado. `ChartKit.observeSize` evita interrumpir la entrada al recibir la primera medición. Las líneas usan suavizado monótono de 0,22 en X por defecto.

- Ampliamos el máximo de 8.000 a 15.000 B minificados y el objetivo gzip de 3.000 a 5.000 B. El aviso del 80 % pasa a 12.000 B. El núcleo ya alcanzaba el aviso anterior y queremos dejar margen para accesibilidad y mantenimiento de controles compartidos. El código distribuido permanece en 6.439 B (2.211 B gzip). Navegación, gráficos y animaciones siguen separados.

## 1.5.0 (2026-12-19)

- El lint revisa todas las rutas. El build valida el núcleo y las cadenas GAS antes de escribir. El empaquetado rechaza dependencias locales pendientes de JS/CSS y núcleos duplicados.
- El indicador se sincroniza después del clic y de la carga de fuentes, se retira al desmontar o perder selección y se actualiza desde Vue con `refresh()`.
- La muestra recupera el foco tras acciones temporales. Los gráficos responden a cambios de movimiento reducido, mantienen identificadores de serie y ajustan las etiquetas al ancho disponible.

- El presupuesto pasa de 6.500 B sobre código legible a 8.000 B sobre `dist/ds.min.js`, con aviso al 80 % y objetivo gzip de 3.000 B. El límite anterior incentivaba compactar a mano el montaje y la limpieza de controles compartidos. El núcleo pasa de 6.490 B a 6.439 B distribuidos, sin mover funcionalidades opcionales al DS. Se conserva `dist/ds.js` para depuración.

- La muestra permite probar la carga con bloqueo nativo y la confirmación de copia. El spinner oculto queda fuera del flujo.
- El indicador se ajusta al redimensionar. Usa `DS.mount(root).refresh()` tras cambios programáticos.
- Los chevrons de controles usan el token de texto secundario o el selector nativo del navegador.

- **Botones (`.ds-btn`):** feedback táctil `scale(0.97)` al presionar, carga sin salto de ancho (`aria-busy="true"` con `.ds-btn-label` + `.ds-btn-spin`) y confirmación rápida Copy → ✓ (`.is-done` con `.ds-btn-ic`).
- **Enlaces (`.ds-link`):** el chevron SVG avanza 3 px al pasar el cursor (`-3 px` en `.ds-link--back`).
- **Segmented (`.ds-segmented`):** indicador deslizante montado automáticamente por `DS.mount(root)`.
- **Gráficos (`DSCharts.motion`):** configuración estándar de animaciones ECharts (barras desde 0 en 600 ms, líneas 700 ms, actualización al filtrar 450 ms, sin rebote y apagado con movimiento reducido).

## 1.4.0 (2026-12-19)

- Barra fija o inteligente en app-shell y topbar mediante data-ds-nav. Con el módulo opcional ds-nav.js, DSNav.mount(bar).reveal() permite volver a mostrar la barra tras un salto de sección.
- Enlaces ds-link, ds-link--inline y ds-link--back. Numeración editorial ds-number.
- Catálogos funcionales con app-shell y portada expresiva con hero.
- Regla para agregar componentes: los aprueba Benjamín, en vez de exigir dos apps.

## 1.3.0 (2026-12-19)

- **Filtros (`filter-bar`):** botones siempre blancos; un valor distinto del inicial se marca con negrita, sin color. Listas compactas, con visto en las de una opción.
- **Restablecer:** `.ds-btn--reset` va junto al último filtro y con `disabled` se oculta sin mover la fila. `.ds-combo-clear` restablece desde la lista de un filtro.
- **Selector `--rect`:** fondo blanco y contorno en la opción elegida, en vez de fondo gris y azul lleno. **Al actualizar cambia en las apps que lo usan.**
- **`DS.mount`:** las listas de filtro abren hacia el lado con espacio, muestran la opción elegida y se cierran al elegirla con el mouse.
- **Sin duplicados:** todo filtro usa `filter-bar` y `<select>` queda para formularios. `--compact` se conserva solo para páginas que ya lo usan.

## 1.2.0 (2026-12-19)

- **Detalle flotante fuera de ECharts:** `DSCharts.floatingTip(box)` crea el mismo detalle para SVG o HTML propio. Sigue al cursor, no se sale de `box` y responde a teclado y toque.
- **Foco:** las figuras SVG ya no muestran el borde del navegador al hacer clic; el contorno queda para el teclado.
- **Buscadores:** la X para borrar queda visible mientras hay texto y muestra el cursor de clic.

## 1.1.0 (2026-12-19)

- **Paleta de categorías:** una sola, `cat-1..8`, con los tonos Carbon del catálogo de gráficos. `cat-1` sigue al principal y `cat-2` es el cian `#167997`. **Al actualizar cambian los colores de las apps que usan `cat-*` o `DSCharts.theme().color`.**
- **Detalle flotante común:** `DSCharts.tooltip` para ECharts y `DSCharts.tip` con `.ds-chart-tip` para SVG propio.
- **Color:** `DSCharts.mix`, `ink` y `textColor` para escalas y texto legible.
- **`polish`:** con `{labels: true}` conserva las cifras y los marcadores en gráficos de varias líneas. Sin la opción funciona igual que antes.
- **Estados:** éxito `#087257`, atención `#895D06` y crítico `#B42C46`.

## 1.0.0 (2026-12-18)

Primera versión estable. Respecto del estado aprobado con la Opción B:

- **Letra:** escala de 8 tamaños (`--ds-font-size-*`) en vez de 23 valores sueltos. Los textos de 10,5 a 11,5 px suben a 12; el título de portada baja de un máximo de 58 a 48 px.
- **Campos:** borde propio (`--ds-control-stroke`) con contraste de al menos 3 a 1.
- **Contraste:** `--ds-text-tertiary` claro llega a 4,5 a 1 también sobre el fondo gris.
- **Catálogo:** los 40 componentes indican cuándo usarlos y cuándo no; ejemplos de `input`, `tabs`, `segmented`, `vbars` y `stepper` corregidos.
- **Eliminadas:** la tarjeta `ds-kpi--hero` (usar `ds-kpi`) y `ds-flow-step`, que ninguna app usaba.
- **Gráficos:** salen todos del DS, que entrega solo colores y tema. `ds-hbar`, `ds-vbars`, `ds-stack`, `ds-heatmap` y `ds-sparkline` pasan a `bandeja/graficos/` con prefijo `gx-`; `ds-bars` se elimina. Ejes a 12 px.
- **Tema:** solo modo claro; ya no sigue al modo oscuro del sistema. `data-theme="dark"` queda reservado para apps que ya lo tenían.
- **Listas:** `<select class="ds-input">` abre con la lista del DS en Chrome y Edge; otros navegadores muestran la del sistema.
- **Tablas:** al pasar el cursor se destaca la fila completa; las tablas con celdas de color tienen separador de columnas.
- **Movimiento:** dos ritmos, Equilibrado (por defecto) y Expresivo (`data-motion="expressive"`). Tres duraciones en vez de valores sueltos. Los filtros desplegables ahora entran con una animación breve.
- **Retirados antes de publicar:** `ds-btn--shine`, `ds-hero-glow`, `ds-grad-accent`, `ds-split`, `ds-arr`, `ds-fx-lift`, `ds-progress` y `ds-reveal` (con su conteo de cifras) pasan a `bandeja/animaciones/` con prefijo `ax-`. `ds-fx.css` queda solo con `ds-fx-enter`.
- **Muestra:** se genera desde `catalog.json`, el mismo archivo que lee la IA, con ejemplos neutros y el código de cada componente.
