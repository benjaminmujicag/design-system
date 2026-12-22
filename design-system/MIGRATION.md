# MIGRATION.md — Guía para migrar apps existentes al Design System

Lee este archivo **solo** cuando migres una herramienta existente (no hace falta en apps nuevas).

## 1. Regla clave: no volcar CSS legacy a `@layer app`
- Cabecera. Usar app-shell para BI y catálogos funcionales. Barra fija para trabajo frecuente e inteligente para exploración extensa. Reservar topbar con hero para portadas expresivas y topbar con toolbar para editores. Conservar la identidad y una sola barra global.
- **Componentes propios del producto** que no existen en el DS (p.ej. árbol SVG, libro animado, calendario propio): conserva sus clases locales dentro de `@layer app { ... }` usando solo `var(--ds-*)` (no renombres cientos de selectores JS a `x-`).
- **Componentes genéricos** (botones, inputs, buscadores, cards, KPIs, tablas, tabs, alertas, badges, modales, drawers, toast): **no copies su CSS viejo a `@layer app`**. Si el JS los busca por una clase vieja (p.ej. `querySelector('.nav-btn')`), deja la clase vieja vacía como gancho JS y suma la del DS al lado:
  - Antes: `<button class="nav-btn">Guardar</button>` + 40 líneas CSS de `.nav-btn`
  - Ahora: `<button class="nav-btn ds-btn ds-btn--primary">Guardar</button>` y borra los estilos visuales de `.nav-btn`.
- **Cuidado con `display: block`:** no agregues `.ds-input` a botones disparadores `flex` (p.ej. `.combo-btn` con texto + flecha `▼`); usa `.ds-btn` o mantén `display: flex`.
- **Si tu `ds.css` viejo incluía clases propias del producto** (p.ej. `org-*`, `.page`, `.nav-drawer`): rescata solo esas reglas específicas dentro de `@layer app` usando `var(--ds-*)`.
- **Atributos reservados del DS (revisar colisiones antes de agregar a `<html>`):** `data-brand`, `data-theme`, `data-motion` y `data-ds` pertenecen al DS. Si el JS de la app ya selecciona alguno (p.ej. `querySelectorAll('[data-brand]')` para inyectar texto de marca), renombra el atributo de la app (p.ej. `data-app-brand`) antes de poner `data-brand="base"` en `<html>` o podrías sobrescribir el DOM.
- **Solo modo claro:** sin `data-theme`, el DS siempre es claro, aunque el sistema esté en oscuro. Si la app ya tenía modo oscuro, `data-theme="dark"` sigue funcionando; no lo agregues en apps nuevas, salvo que la persona lo pida.
- **Etiquetas de estado en KPI:** `ds-kpi-status` con `is-warn` o `is-danger` se retira. Usa `ChartKit.kpis`, o las clases `ds-kpi-row`, `ds-kpi-delta` y `ds-kpi-gap`. La meta y la regla se conservan: ahora se lee a cuánto está.
- **Efectos:** `ds-arr`, `ds-fx-lift`, `ds-progress` y `ds-reveal` ahora son `ax-arrow`, `ax-lift`, `ax-progress` y `ax-reveal`, en `bandeja/animaciones/`. `ds-kpi--hero` ya no existe: queda la tarjeta `ds-kpi` normal.
- **Gráficos HTML:** `ds-hbar`, `ds-bars`, `ds-vbars`, `ds-stack`, `ds-heatmap` y `ds-sparkline` ya no están en el DS. Carga `bandeja/graficos/src/charts.css` y usa `gx-bars` (con `gx-bar`, `gx-track` y `gx-fill`; el HTML está en `bandeja/graficos/demo.js`), `gx-vbars`, `gx-stack`, `gx-heatmap` y `gx-sparkline`.
- **Acordeones y canvas:** `.ds-accordion summary::after` ya dibuja la flecha circular (borra la flecha HTML/SVG vieja para no duplicarla). En `<canvas>` o JS que necesite colores/espacios resueltos, léelos con `getComputedStyle(document.documentElement).getPropertyValue('--ds-accent').trim()` (y `getComputedStyle(el).columnGap` para carruseles).
- **Preservar densidad BI, popovers anclados y banners del producto:** no infles una matriz KPI densa de 1 línea por celda apilando valores en 2 líneas, ni conviertas un popover compacto anclado al KPI en un `<dialog>` gigante, ni borres banners corporativos del producto sin permiso. Usa clases `ds-*` donde calzan limpiamente (`topbar`, `tabs`, `segmented`, `btn`, `input`, `badge`, `drawer`), y conserva la geometría compacta propia en `@layer app` con `var(--ds-*)`.
- **No anides `.ds-combo` alrededor de un menú desplegable propio:** `.ds-combo` estiliza un combo autocontenido (`input` + `.ds-options`); si tu framework ya maneja su propio panel flotante, usa `.ds-input` + `.ds-options` dentro del menú o reemplázalo por completo — nunca metas un panel con borde dentro de otro.

## 2. Equivalencia rápida de tokens (DS v1 / Nodo → `--ds-*`)
| Anterior | Nuevo (`--ds-*`) |
|---|---|
| `--navy`, `--heading` | `--ds-navy`, `--ds-heading` (roles vinculados al `--ds-primary` en claro) |
| `--blue`, `--accent` | `--ds-accent` solo en foco/activo/gráficos (`--ds-on-accent`, `--ds-on-navy`); en `color:` de textos/links/hovers migrar a `--ds-heading` o `--ds-text-secondary` |
| `--red`, `--danger`, `--danger-bg` | `--ds-red`, `--ds-danger`, `--ds-danger-bg` |
| `--bg`, `--surface`, `--elevated` | `--ds-bg`, `--ds-elevated` |
| `--ink`, `--text`, `--control-text` | `--ds-text` |
| `--muted`, `--text-secondary`, `--text-tertiary` | `--ds-text-secondary`, `--ds-text-tertiary` |
| `--fill-tertiary` | `--ds-elevated` |
| `--line`, `--stroke`, `--stroke-tertiary` | `--ds-stroke`, `--ds-stroke-tertiary` |
| `--ok`, `--success`, `--success-fill` | `--ds-success`, `--ds-success-bg` |
| `--warn`, `--warning`, `--warning-fill` | `--ds-warning`, `--ds-warning-bg` |
| `--danger-fill` | `--ds-danger-bg` |
| `--off`, `--off-bg` | `--ds-off`, `--ds-off-bg` |
| `--gap-sm` (8px), `--gap` (12px) | `--ds-space-2` (8px), `--ds-space-3` (12px), `--ds-space-4` (16px) |
| `--radius`, `--radius-sm` | `--ds-radius` (20px), `--ds-radius-sm` (12px), `--ds-radius-pill` |
| `--font`, `--font-head` | `--ds-font`, `--ds-font-head` |
| `--lvl-1..5` (también si el JS lee `getComputedStyle`) | `--ds-lvl-1..5` |
| Portadas oscuras en ambos temas | `--ds-cover`, `--ds-cover-2`, `--ds-on-cover` |
| Velos de fondo / overlays (`::backdrop`) | `--ds-scrim` |
| `.sema-cell.sema-success\|warning\|danger`, `.value.sema-*` | `.ds-cell--success\|warning\|danger` (celda), `.ds-tone--*` (texto) + `DS.tone(val, spec)` |
| `.combo` + `.combo-btn` + `.combo-panel` | `<details class="ds-combo ds-combo--pop"><summary>…</summary><div class="ds-combo-panel">…</div></details>` |
| `.page`, `.stack`, `.panel-head`, `.charts`, `.info-tip` | `.ds-page`, `.ds-col`, `.ds-card-head`, `.ds-grid-2`, `.ds-popover` |
| `chartLabelStyle()` / `semaphoreChartColor()` | `DSCharts.label(color, opts)` / `DSCharts.toneColor(tone, th)` |

## 3. Pipelines GAS con marcadores (`/*__DS__*/`)
- Copia `dist/ds.css` (y opcionalmente `dist/ds-fx.css`) sin leerlo a tu fuente de build y envuélvelo en `<style data-ds>/*__DS__*/</style>` para que `ds.py lint` sepa qué bloque pertenece al DS.
- Mantén Google Fonts con `media="print" onload="this.media='all'"` (no bloquea render ni falla offline).
- `ds.py lint` ignora `<script type="application/json">` (datos embebidos como `org-data`), así que no necesitas vaciar el JSON para correr el linter.

## 4. Apps Vue 3 + Vite (`vite-plugin-singlefile`) + ECharts
- **Separar `<style data-ds>` en builds singlefile:** mantén `dist/ds.css` inyectado o marcado en `<style data-ds>` (no mezclado con los `<style>` de tus componentes) para que `@layer` y `ds.py lint` distingan el DS del CSS propio de la app.
- **Gráficos nuevos:** `vue/DsChart.js` con `dist/ds-kit.*` (`recipes/vue-mount.md`). Para reemplazar los `VChart`, sección 5.
- **`vue-echarts` (solo para los `VChart` que se queden; `DsChart` trae su alto):** Vue ECharts inyecta `.echarts { height: 100% }` **fuera** de `@layer`, ganándole a cualquier `height`/`min-height` declarado en `@layer app` sobre el propio `<VChart>` (lo que con un padre de alto `auto` dispara un loop de `ResizeObserver` o colapsa a `0px`). **Envuelve siempre `<VChart>` en un `<div>` contenedor con `height` explícito** (p.ej. `height: 320px`, o `220px` en grillas 2×2 compactas). Conecta la paleta con `DSCharts.watch()` (`th.color` trae ocho categorías estables; `th.primary` para líneas focales, `th.brand` si la serie representa una filial; usa `th.tones` para semáforos y `DSCharts.label()` para etiquetas `{val|…}`).
- **Gráficos existentes:** sección 5.
- **Linter en fuentes Vue:** cuando Vite empaqueta plantillas `.vue` en `base64url` dentro del HTML final, corre también `python scripts/ds.py lint <carpeta-src>` (soporta `.vue`, `.css` y `.html`) antes del build.

## 5. Pasar los gráficos

Meta: que ningún gráfico que el catálogo cubre siga armado a mano, sin perder nada de lo que hoy informa.

1. **Inventario.** Busca cada lugar que arma un gráfico (`echarts.init`, `VChart`, `type: "line"`, `type: "bar"`, SVG propio). Anota vista, pregunta, datos, y lo que lleva encima: meta, marca de período, variación, avisos. Incluye las vistas que la demo no muestra y, si la app arma el mismo gráfico desde dos fuentes (datos completos y agregados), los dos caminos.
2. **Cambia la fuente, no cada caso.** Si varios gráficos salen de una misma función, haz que esa función entregue el tipo y el `spec`. Si la app rehace su HTML en cada filtro, guarda lo que devuelve `ChartKit.mount` y llama a `destroy()` antes de montar de nuevo.
3. **Elige por la pregunta**, con `ds.py find` y `ds.py show`, no por la forma que tenía.

| Hoy | Pasa a |
|---|---|
| Una medida en el tiempo | `una-linea` |
| La misma medida en dos años o dos grupos | `dos-lineas`; `varias-lineas` si lleva meta, cambio de año o variación |
| De 3 a 8 grupos con la misma unidad | `varias-lineas` |
| Barras por categoría | `ranking`; `columnas` si son períodos o tramos. Si partían por la peor, `keepOrder` |
| Barras apiladas por grupo, también al 100 % | `barras-apiladas`; con `share: true` si iban al 100 % |
| Columnas apiladas por período | `columnas-apiladas`. Las partes van en tonos del color principal; `categories: true` solo si esas partes ya tienen color en una dona o en `varias-lineas` de la misma página; dos apilados ya comparten tonos |
| Barras por nivel o familia de cargo, en su orden | `piramide`: trae la cantidad y el porcentaje |
| Cifra con otro dato al lado («22 · 28,9 %») | `format` con una función. Lo que se leía sin pasar el cursor se sigue leyendo así (en líneas y columnas no hay texto por punto: va en `notes`, y se dice al entregar); `notes` es solo para lo que ya estaba en el tooltip |
| Clic en una barra que filtraba o abría un detalle | `onSelect` en `ranking` |
| Meta, cambio de año, variación o detalle del tooltip | `target` y `notes` en líneas y barras; `breaks` solo en `una-linea` y `varias-lineas` |

   **Un panel con varias medidas.** Misma unidad: un solo `varias-lineas`, aunque cada medida tenga su meta: dibuja la compartida o la principal con `target` y deja las otras en `notes`. Si la meta es de una sola, su `label` lo dice: «meta 30 % de antigüedad». Unidades distintas (personas, horas, días, pesos, %, aunque compartan formato; una razón como horas por persona es otra unidad): un gráfico por unidad, no uno por medida, cada uno con `title`. El título del grupo va arriba. Una medida que cambia pero quedaría plana al fondo, al lado de otras mucho mayores (venta total y ticket promedio), va en su propio gráfico: `check.mjs` la detecta. Si la app tiene los paneles en dos columnas, uno con 2 o más gráficos pasa a todo el ancho, con sus gráficos de a dos por fila (hijos directos de `ds-grid-2`: si son impares, el último ocupa la fila completa solo), y uno con un solo gráfico sigue en media columna. Si cada gráfico queda con menos de 320 px, van uno bajo otro. Si un panel queda solo en su fila, súbelo junto a otro de media columna cambiando el orden en el código, no con CSS, y dilo al entregar: es el único cambio de orden permitido. Si pasa de 4, dilo al entregar.
4. **Conserva** datos, orden, filtros, formatos, metas, textos y la grilla de la app. Si al partir un panel otro queda solo en su fila, ese también va a todo el ancho. Pasa un gráfico suelto a todo el ancho solo si en su columna aparece una tabla debajo o se enciman los textos. Un dato que falta sigue siendo `null`.
5. **Lo que no calza** (semáforo por punto, varios colores por barra): si el color marcaba las barras que pasan un límite, usa `alert`; si solo destacaba algunas, `highlight`. El resto no lo fuerces ni le quites información. Déjalo en la app, y si tiene líneas dales la misma curva: `smooth: 0.45, smoothMonotone: "x"`, trazo 3 y puntos de 8 como máximo. Al entregar, di cuáles quedaron, por qué y qué propones.
6. **Comprueba cada vista** con `check.mjs --click`: informa cuántos gráficos son de ChartKit y cuántos siguen propios. Mira las capturas, cambia los filtros y contrasta cifras contra la versión anterior. Si la demo no muestra una vista, pruébala con datos ficticios; si no puedes, dilo.

## 6. Pasar una app completa al DS actual

Si piden esto, manda esta sección y no «conserva su aspecto» de `AI.md`.

Meta: que no se note dónde termina lo viejo. La app conserva su información, su orden, sus flujos y sus piezas propias; cambia cómo se ven. Se hace vista por vista, con todas, incluidos menús, ventanas y estados.

1. **Antes:** captura cada vista con `check.mjs --click --palette`. La lista de colores que no son del DS, los elementos en azul vivo y los botones en píldora son tu punto de partida. Repítelo después de cambiar el CSS: algunos aparecen recién ahí. Busca también en el CSS de la app copias propias de piezas del DS (`panel`, `kpi-strip`, botones, campos).
2. **Trae el DS actual:** `python <DS>/scripts/build.py kit <carpeta> --ds` escribe `ds.css`, `ds.min.js` y las piezas de gráficos. Una app de un solo HTML incrusta `ds.css`, `ds-kit.css`, `echarts.min.js` y `ds-kit.js`; `ds.min.js` y `ds-filters.js` solo si usa sus controles. El comando no toca los archivos de la app: copia cada uno encima del que ella lee hoy (`ux/ds.css`, por ejemplo) y borra la copia vieja; no mezcles las dos versiones. Si el JS de la app usa algo que ya no está, sección 1.
3. **Un solo color principal.** Datos, barras (también las chicas dentro de una tabla), selección y botón principal van en `--ds-primary`. `--ds-accent` queda para el foco del teclado, enlaces y fondos suaves. Un azul vivo junto al navy delata lo que no se migró. Un fondo suave (un lienzo, la fila elegida) usa `--ds-info-bg` u otra mezcla de `--ds-accent`: mezclado con el navy se ve gris. Rojo, verde y ámbar solo si la app ya los usaba como estado.
4. **Una sola forma.** Las apps BI usan las variantes rectas: `ds-btn--rect`, `ds-segmented--rect`, `ds-panel` con `ds-panel-head` y cifras en `ds-kpi-strip`. Todos los botones, selectores y tarjetas de la app cambian juntos: uno redondo entre rectos se ve como un error. Un solo botón relleno por ventana: rechazar o borrar junto al principal va como secundario, y `ds-btn--danger` queda para la ventana que lo confirma. Cabecera y contenido comparten el mismo ancho en todas las vistas. `ds-card` con sombra y píldoras quedan fuera, salvo insignias.
5. **Borra el CSS viejo** de lo que ahora trae el DS. Lo propio del producto (un árbol, un calendario, una guía) conserva su estructura y sus efectos, con `var(--ds-*)`.
6. **Gráficos:** sección 5.
7. **Termina cuando** `check.mjs --palette` no lista colores en ninguna vista y revisaste cada `ojo` (no cambian el código de salida: un ícono en azul vivo puede estar bien) (con cada ventana y menú abierto: `--click` acepta también un selector, `--click "#filtros"`), las capturas de todas las vistas parecen de la misma app, y a 375 px nada se corta, aunque antes se cortara, y las cifras son las de antes. Si dejas un color a propósito, dilo al entregar con su motivo.
