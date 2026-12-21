# AI.md — Design System v1.5.0

Estándar único para web/dashboards del área. HTML nativo + clases `ds-*` + tokens `--ds-*`. Sin Node, sin CDNs JS.

## Qué puede decidir la IA

- **Diseño aprobado.** Usa el patrón completo del catálogo. Conserva geometría, series, color, movimiento y comportamiento. Que un color exista como token no autoriza a cambiar el significado de una barra.
- **Composición.** Organiza el contenido y elige los patrones que resuelvan el encargo. Ajusta textos, orden y espacio disponible respetando los componentes existentes.
- **Reglas de negocio e interacciones.** Aplica las reglas del producto o las que indique el usuario. Sin fundamento explícito, omite metas, umbrales, alertas, cambios de color semánticos y acciones de filtrado por clic. Respeta los comportamientos existentes al editar. Si falta una decisión imprescindible, pregunta. Presenta las mejoras opcionales por separado y espera aprobación antes de incorporarlas al producto o al patrón compartido.

## Elige el modo según el encargo

| Modo | Cuándo aplica | Alcance |
|---|---|---|
| Crear | Producto nuevo | Parte del catálogo y de la página mínima. |
| Editar | Corrección o ajuste puntual | Cambia lo solicitado y conserva el resto. |
| Extender | Función nueva en un producto existente | Reutiliza la arquitectura, los componentes y los patrones del producto. |
| Migrar | Adopción del DS o cambio de versión solicitado | Lee `MIGRATION.md`, delimita las vistas afectadas y verifica cada etapa. |

### Si el producto ya existe

1. **Antes.** Abre la vista, reproduce el flujo y revisa el código que lo controla. Identifica la versión del DS que carga realmente, los estilos locales y las fuentes de datos. Registra la referencia visual y funcional con los mismos datos, filtros y tamaño de pantalla que usarás al validar.
2. **Durante.** En edición y extensión conserva la versión instalada. Mantén el diseño aprobado, la densidad, las animaciones, los estados y los atajos. Protege los cálculos, filtros, conexiones y contratos de datos salvo que el encargo los cambie. Evita refactorizaciones ajenas y cambios globales para resolver un caso local. Si falta una API, busca primero una alternativa compatible. Si es imprescindible migrar, explica el impacto y pide autorización antes de ampliar el alcance.
3. **Después.** Repite el flujo y compara el antes y el después. Para cambios visuales revisa capturas equivalentes a 375 y 1440 px. Prueba el teclado y los controles relacionados. En BI contrasta cifras y totales con los mismos filtros. En gráficos comprueba visualmente los extremos de las series y los cruces entre etiquetas y ejes. Revisa el diff y comunica qué cambió, qué comprobaste y qué quedó sin verificar.

**Filtros dependientes.** Respeta la regla de negocio existente. Si no se especifica otra, conserva cada selección válida. Al cambiar Región, mantén Mes y Centro si son compatibles. Si el centro queda fuera, vuelve solo ese filtro a «Todos», avisa del cambio y excluye opciones incompatibles. Volver a «Todas» amplía el conjunto de regiones y conserva los otros filtros. Restablecer recupera los valores iniciales.

**Prueba de equivalencia.** Con el filtro nuevo en «Todas», repite casos de la versión anterior con otros filtros activos. Compara filas, totales, porcentajes y series completas. Prueba también una combinación compatible, una incompatible y el reinicio. Para una razón agregada como cobertura, divide la suma de personas por la suma de plazas y respeta la regla del producto para denominadores cero.

## Consulta y validación

Aplica las reglas de diseño a las piezas nuevas o migradas. En una edición o extensión, respeta los patrones existentes fuera del cambio. Consulta el catálogo de la versión instalada. El ejemplo de página orienta la composición. Para estados, teclado y comportamiento consulta la ficha del control concreto, por ejemplo `show filter-bar` para Restablecer.

1. `python <DS>/scripts/ds.py find <palabra>` → componentes (alias en español: tabla, filtro, kpi, modal, base…).
2. `python <DS>/scripts/ds.py show <nombre>` → cuándo usarlo (`use`) y cuándo no (`avoid`), HTML listo, variantes, estados, a11y, JS (`show base` explica qué resetea `dist/ds.css`).
3. Para una pieza nueva adapta el ejemplo a la app. En una pieza existente conserva los identificadores, eventos y enlaces de datos. Usa clases y tokens disponibles en esa versión.
4. Ejecuta `python <DS>/scripts/ds.py lint tu.html` en los archivos afectados. En productos nuevos exige salida 0. En productos existentes compara con el resultado previo, corrige las incidencias introducidas y reporta por separado las anteriores.
5. GAS: empaqueta primero ECharts, ChartKit, datos y recursos locales de la app. Usa scripts clásicos sin defer ni async y una sola referencia al núcleo. Ejecuta `python <DS>/scripts/build.py inline in.html out.html` (incrusta `dist/` con `data-ds`). Si tu pipeline usa marcadores propios (`/*__DS__*/`), envuélvelo en `<style data-ds>/*__DS__*/</style>`.

## Cascada y página mínima para productos nuevos
`dist/ds.css` está 100% en capas en este orden: `@layer reset, tokens, base, components, dataviz, utilities, app;`.
```html
<html lang="es" data-theme="light" data-brand="base"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Inter+Tight:wght@500;600;700&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
<link rel="stylesheet" href="dist/ds.css"></head>
<body>...componentes...
<script src="dist/ds.min.js"></script><script>DS.mount(document)</script></body></html>
```
Para publicar carga una sola copia del núcleo (`dist/ds.min.js`). Reserva `dist/ds.js` para depurar. El presupuesto se mide en el build, nunca en la fuente. Consulta `README.md` antes de modificarlo.

Opcionales: `dist/ds-nav.js` para `DSNav.mount(bar)`, `dist/ds-fx.css` (efectos), `dist/tokens.js` + `dist/ds-charts.js` (gráficos).

## Qué cargar según la tarea

- **Interfaz y BI.** Usa `design-system/catalog.json` mediante `ds.py show`. Comprueba el resultado en `showcase/index.html`. La plantilla y el catálogo generan esa página. Si difieren, vuelve a generar y verifica antes de copiar.
- **Gráficos.** Elige el patrón en `graficos/catalog.json`. ChartKit construye series y DSCharts define su presentación. Al llamar a `setOption`, combina `{ ...option, ...DSCharts.motion('line') }` o usa `'bar'` para barras. Entrada de 700 o 600 ms respectivamente, actualización de 450 ms. Conserva la instancia al filtrar. Usa identificadores de serie estables por función y `chart.setOption(option, { replaceMerge: ['series'] })` al cambiar el conjunto. Una serie nueva usa el tiempo de entrada. Para `targetColumns` pasa `width: chart.getWidth()` y recalcula tras redimensionar.
- **Portadas y demos.** Consulta `animaciones/README.md` antes de cargar `decorativos.css`. Reserva `ax-cta` para una acción principal. Para spotlight, progreso, reveal o conteo, carga también `animaciones.js` y guarda la función de limpieza que devuelve `AX.mount()`. Evita loops decorativos y `ax-reveal` en BI. El contenido esencial debe estar disponible sin animación.

## Patrones BI que se deben reutilizar

Cada una de las 17 entradas de `graficos/catalog.json` indica su función en `helper`. Invócala con los datos de la app y consulta `graficos/README.md` para cargar el módulo adecuado. No reconstruyas el gráfico a partir de una miniatura. Para validar, compara el resultado con `study` usando los mismos datos y tamaño. Comprueba el modo normal y el reducido, incluidos cruces, huecos y etiquetas. Si el patrón no admite el caso, describe la limitación antes de crear una variante.

- Para seleccionar conjuntos de meses, regiones o centros usa el checklist de `show filter-bar`. Carga `dist/ds-filters.js` con `ds.min.js` y monta el DS una vez. Ejemplo: `const region = DSFilters.checklist({key:'region', label:'Región', options:regiones, feminine:true})`. Inserta `region.chip` antes de Restablecer. Lee `region.values()` al cambiar. Usa `search:true` para centros. Comprueba «Solo este/esta», búsqueda, selección parcial, vacía y total. Reserva radio para opciones mutuamente excluyentes. En una selección temporal distingue flujos de saldos y explicita el corte.
- Para una línea de evolución usa `ChartKit.trend` y `ChartKit.observeSize` según `graficos/README.md`. No inventes tamaños de puntos para resaltar el corte. Contrasta el trazo con `line-study.html#one`. Verifica la animación durante la carga y al filtrar, además de los valores finales.

- Para barras simples usa `ChartKit.columns` con un solo color y sin meta. Si las cifras no caben, usa `ChartKit.valuesTable`. Reserva `targetColumns` para una meta explícita con dirección de cumplimiento conocida.
- Para comparar años usa `ChartKit.compareTrends` con nombres al final, año anterior discontinuo, franja que cambia en cada cruce y eje compartido ajustado. Usa `yearCompare` cuando se pida área de magnitud desde cero. En ambos casos verifica con datos cercanos que las series se distinguen y que alternar la vista conserva los filtros.
- En checklists incluye «Seleccionar todos/todas» para el filtro actual, además de «Solo este/esta». Restablecer devuelve toda la barra a su estado inicial.

## Interacciones

- **Carga.** Conserva los dos spans de `show button`. Antes del primer `await`, bloquea la reentrada, activa `disabled` y `aria-busy="true"`. En `finally`, restaura el estado previo. ARIA solo comunica el estado. En carga y copia devuelve el foco si lo tenía el control y la persona no lo movió. Si desaparece Restablecer, enfoca el primer filtro.
- **Copia.** Espera el éxito de la operación para aplicar `.is-done` temporalmente. Anuncia el resultado con `DS.toast` o `role="status"`. Ante un error, muestra el fallo y permite reintentar.
- **Enlaces.** Copia el SVG de `show link` para que el chevron avance 3 px o retroceda en `.ds-link--back`. En texto corrido usa `.ds-link--inline`.
- **Segmentados.** La app actualiza `aria-pressed` y el DS mueve el indicador. Guarda `const ui = DS.mount(root)`. Tras insertar opciones, mostrar un panel oculto o cambiar la selección por código, llama a `ui.refresh()` después de renderizar (en Vue, tras `nextTick()`). Al desmontar llama a `ui.destroy()`.
- **Verificación.** Prueba a 375 y 1440 px, con Tab, Enter y Espacio y con movimiento reducido del sistema o `data-motion="reduced"` en HTML. Comprueba el foco, ancho estable, una sola ejecución y estado final visible sin esperar animaciones. Los cambios instantáneos de estado pueden mantenerse.

## Reglas duras
- El catálogo es una caja de herramientas, no una lista por cumplir: parte de lo que la persona necesita hacer y usa solo las piezas que lo resuelven. Los textos y cifras de los ejemplos son de relleno; nunca los copies.
- Identidad: `--ds-primary` (principal; `navy`, `heading` claro y `cover` claro son roles vinculados), `--ds-accent` (interacción) y `--ds-red` (sello editorial). Base `--ds-brand` deriva del principal; filiales conservan su token propio. Colores semánticos y categóricos independientes. Editar solo `tokens/tokens.json` y regenerar/recompilar consumidores.
- Colores/espacios/radios solo con `var(--ds-*)`; cero hex sueltos en la app. El núcleo puede usar máscaras alfa y blanco/negro para calcular contraste. `--ds-accent` es solo para foco, estado activo y acentos de datos/gráficos — no para texto de links, botones secundarios ni nombres clicables en tablas/listas (usa `--ds-heading` / `--ds-text-secondary` + chevron SVG o `.ds-btn--sm`).
- Letra: solo `var(--ds-font-size-xs|sm|md|lg|xl|2xl|3xl|4xl)` = 12, 13, 14, 16, 20, 26, 34, 48 px. Nada bajo 12. Borde de campos: `--ds-control-stroke`; líneas y contenedores: `--ds-stroke`.
- Elección frecuente: KPI de dashboard → `kpi-strip` (cifra suelta → `kpi`); contenedor BI → `panel` (editorial → `card`). Para piezas nuevas o migradas usa el reemplazo compatible de `[legacy]`. La marca por sí sola no justifica reemplazar una pieza existente.
- Movimiento: Equilibrado por defecto (vistas donde se trabaja); `data-motion="expressive"` en el contenedor de vistas que se exploran (inicio o catálogo de un portal) y `data-motion="balanced"` para volver al normal dentro de ella. Tiempos solo con `--ds-dur-fast|base|slow`. Lo que representa un valor (barras, líneas) usa `--ds-ease-flat`: nunca rebota; la tarjeta que lo contiene sí puede. Respeta `data-motion="reduced"`.
- Cambios al DS: los aprueba Benjamín; ver "Reglas de cambio" en `README.md`.
- Tema: solo modo claro. No agregar interruptor de tema ni diseñar en oscuro. `data-theme="dark"` queda reservado para apps que ya lo tenían. Marca/filial: `data-brand=base|pronto|sbarro|streat|jv`.
- Estado nunca solo por color: icono + texto (`✓ Activo`, `⚠`, `✕`).
- Todo componente de datos define carga (`skeleton`), vacío (`empty`) y error (`error`).
- Cabecera. Usar app-shell para BI y catálogos funcionales. Barra fija para trabajo frecuente e inteligente para exploración extensa. Reservar topbar con hero para portadas expresivas y topbar con toolbar para editores. Conservar la identidad y una sola barra global.
- Antes de crear un control local revisar link para navegación, button para acciones y filter-bar para Restablecer. Usar un acento editorial por encabezado, punto en masthead, palabra en hero o number en secciones delimitadas.
- Apertura BI desktop claro: Opción B, `ds.py show app-shell`: barra institucional 48px + masthead 34px con punto `--ds-red` + filtros integrados. Usar `.ds-filter-bar` y `.ds-combo--chip` (Campo · Valor, 32px), `.ds-kpi-strip` plana con divisores 1px, encabezado `.ds-kpi-heading`, cifra siempre `--ds-heading`, estado fuera de meta solo en etiqueta `.ds-kpi-status` (tarjeta sin fondo de alerta ni línea superior), `.ds-panel` plano 12px y controles `--rect` 8px.
- Tablas: `--compact` (+ `.ds-table-wrap--scroll`) para matrices BI densas en desktop, `--sticky-col` para comparar cifras, `--cards` para registros (`data-label`); `.ds-num` en cifras; `.ds-cell--success|warning|danger` y `.ds-tone--*` con símbolo (`✓`/`⚠`/`✕`/`▲`/`▼`). En matriz `.ds-table--exceptions`: en meta, cifra neutra sin símbolo; solo atención/crítico con tinte y signo inequívoco o símbolo, más contexto de meta.
- Filtros: poner solo los que la persona necesita; todo filtro, con una o varias opciones, usa `filter-bar` (`.ds-combo--chip`, siempre blanco; la negrita marca un cambio); en diseños nuevos, prefiere `.ds-segmented--rect` para 2 a 4 opciones cortas. Al extender una barra existente, prioriza el control que ya usa para filtros equivalentes si sigue siendo accesible. Elegir un dato en un formulario: `<select class="ds-input">`. Avisar si un gráfico no sigue un filtro de la página; si hay un acumulado, preguntar si se suma, promedia o toma el último valor. En series temporales con filtro de Mes, mantener el eje temporal completo resaltando los meses filtrados y avisándolo.
- Gráficos: elegir desde `bandeja/graficos/catalog.json` (`question`, `use`, `fits`, `mistake`/`fix`) y tomar el `study` (`bandeja/*-study.html`) como referencia visual y de interacción. ECharts ya está local en `bandeja/graficos/vendor/echarts.min.js`. Tema obligatorio con `DSCharts.watch` + `DSCharts.label` (`{val|…}`) o `DSCharts.polish(option, th)`; `th.color` tiene 8 categorías estables (no ciclar). Libertad controlada: con >8 series usar foco + contexto neutro (si piden ver todas juntas, permitirlo con aviso de legibilidad); si piden gráfico estático o filtros propios, respetar el pedido y mantener la identidad del DS. Utilidades opcionales (`valueLabels`, `barValuesFit`, `valuesTable`) en `ChartKit` (`bandeja/graficos/README.md`).
- Prohibido: pastilla *eyebrow* con punto pulsante, `<kbd>/</kbd>` visible en buscadores, `//` dentro de strings JS (GAS), logos o datos internos.
- Fuentes: mantener Google Fonts `Inter`/`Inter Tight` en modo non-blocking (`media="print" onload="this.media='all'"`) con fallback sistema.

## Componentes custom y migración de apps existentes
- **App nueva:** lo que no existe en el catálogo va en `@layer app { ... }` usando solo `var(--ds-*)` y prefijo `x-` (p.ej. `.x-arbol`). Si parece reutilizable, se le propone a Benjamín para el catálogo; él decide si entra. Efectos pesados (partículas) van aparte, opt-in, solo `transform`/`opacity` y respetando `prefers-reduced-motion`.
- **Migración de app existente:** leer `MIGRATION.md`. Conservar prefijos locales **solo** para componentes propios del producto que no existen en el DS. **Prohibido volcar CSS legacy de componentes genéricos** (botones, inputs, cards, KPIs, tablas, alertas, modales, drawers, toast, tabs) dentro de `@layer app`: deja la clase vieja solo como gancho JS y suma la del DS al lado (`class="nav-btn ds-btn"`), borrando los estilos visuales viejos.

## Vue 3 / Vite
`import "…/dist/ds.css"` y usa las mismas clases (`vue/` tiene wrappers finos). Un solo dueño del estado por control. Con el wrapper, usa `const { root, refresh } = useDs()` y `<div ref="root">`. Tras un cambio programático ejecuta `await nextTick()` y `refresh()`. El wrapper gestiona montaje y limpieza.

Componentes: base section-title media-card stepper tag-box search app-shell link number topbar filter-bar kpi-strip panel hero button tabs segmented breadcrumb card accordion timeline badge alert empty error skeleton field input switch combo dialog drawer toast tooltip popover semaphore kpi table charts fx layout
