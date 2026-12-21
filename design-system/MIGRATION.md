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
- **Solo modo claro:** sin `data-theme`, el DS siempre es claro, aunque el sistema esté en oscuro. Si la app ya tenía modo oscuro, `data-theme="dark"` sigue funcionando; no lo agregues en apps nuevas.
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
- **`vue-echarts`:** Vue ECharts inyecta `.echarts { height: 100% }` **fuera** de `@layer`, ganándole a cualquier `height`/`min-height` declarado en `@layer app` sobre el propio `<VChart>` (lo que con un padre de alto `auto` dispara un loop de `ResizeObserver` o colapsa a `0px`). **Envuelve siempre `<VChart>` en un `<div>` contenedor con `height` explícito** (p.ej. `height: 320px`, o `220px` en grillas 2×2 compactas). Conecta la paleta con `DSCharts.watch()` (`th.color` trae ocho categorías estables; `th.primary` para líneas focales, `th.brand` si la serie representa una filial; usa `th.tones` para semáforos y `DSCharts.label()` para etiquetas `{val|…}`).
- **Gráficos existentes:** pasar la opción final por `DSCharts.polish(option, th)` en el punto donde se entrega a `<VChart>`; unifica ejes, fuente, tooltip y trazo sin tocar datos, formatters ni colores de serie. Los patrones (línea única, comparación anual, columnas por meta) viven en `bandeja/graficos/`.
- **Linter en fuentes Vue:** cuando Vite empaqueta plantillas `.vue` en `base64url` dentro del HTML final, corre también `python scripts/ds.py lint <carpeta-src>` (soporta `.vue`, `.css` y `.html`) antes del build.
