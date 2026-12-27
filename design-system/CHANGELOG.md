# Cambios

Formato: lo más nuevo arriba. Qué versión corresponde a cada cambio: ver "Reglas de cambio" en `README.md`.

## 1.8.0 (2026-12-27)

Aprobada por Benjamín el 27-12-2026.

- **Un solo ancho.** `ds-page`, `ds-topbar` y `ds-shell-inner` comparten bordes: contenido de hasta 1288 px. Antes eran tres medidas. Las páginas con `ds-page` solo ganan 32 px y las que usan `ds-topbar`, 72; las recetas no cambian.
- **Barra de desplazamiento delgada** en `ds-table-wrap`, como ya tenían las pestañas y los filtros.
- **Fila completa.** En la receta `--lista`, un clic en cualquier parte de la fila abre el detalle; el botón «Ver» sigue para el teclado. `ds-table--nav` pone el cursor de mano.
- **Estados normales como texto.** La receta `--lista` ya no pone etiqueta a «Abierta» ni a «Cerrada»; `ds-badge` queda para excepciones, y así lo dicen ahora `AI.md` y el catálogo.
- **Textos.** `AI.md` suma una regla corta sobre títulos, botones y emojis.

## 1.7.0 (2026-12-22)

- **Curva más suave.** Todas las líneas pasan de 0,22 a 0,45, sin pasarse de los datos. La aprobó Benjamín.
- **Qué preguntar.** `AI.md` dice qué preguntar antes de empezar: máximo 3 preguntas con alternativas, y solo si la respuesta cambia el resultado.
- **Cuándo animar.** `AI.md` dice cuándo agregar movimiento y cuándo no, según la pantalla; antes solo estaba en la guía de animaciones. `ds.py lint` detiene los efectos de portada (`ax-*`) en una página con filtros.
- **Movimiento útil.** Al filtrar, las cifras de `ChartKit.kpis` avanzan hasta la nueva junto con los gráficos. `DS.saved(fila)` marca un momento lo recién guardado; la plantilla de lista ya lo usa.
- **KPI sin etiquetas.** Fuera «Atención» y «Crítico». La cifra es siempre neutra; al lado va una flecha con la variación contra el período anterior, verde si mejoró y roja si empeoró. Si hay meta, debajo dice a cuánto está; si no, no va nada. Lo calcula `ChartKit.kpis`. `ds-kpi-status` se sigue viendo en apps que lo usan, pero el validador pide cambiarla. En celular, si la cantidad es impar, el último KPI usa todo el ancho.
- **Barras de alerta.** `alert` en `ranking` y `columnas` pinta en rojo las barras que pasan un límite y escribe la regla sobre el gráfico. Sin regla escrita, da error.
- **Filtros en celular.** Ya no queda una línea vacía reservada para «Restablecer».
- **Gráficos apilados.** `barras-apiladas` (por grupo) y `columnas-apiladas` (por período), en cantidad o al 100 % con `share`. Las partes van en tonos del color principal; `categories` usa los colores de categoría.
- **`build.py kit <carpeta> [--ds]`** escribe en la app las piezas que necesita, desde las fuentes. Antes había que copiarlas de `dist/`, y a un agente se le puede tener bloqueada esa carpeta.
- **`check.mjs --palette`** lista los colores pintados que este DS no tiene, con dónde están. `MIGRATION.md` suma la sección 6, para pasar una app completa.
- **Celular.** `check.mjs` no veía cuando una página se salía por la derecha (el navegador agranda la medida que usaba); ahora lo avisa y dice qué lo causa. `ds-segmented` baja a dos filas si no cabe. `ds.py new app.html --lista` crea una app de lista con formulario, detalle y confirmación. `DSFilters.bar` devuelve `reset()`. En pantallas angostas, los nombres de una `cascada` se inclinan (y ahora dice su unidad) y las cifras bajo un `cuadrantes` se espacian. `mapa-areas` dice que se puede abrir. En celular, `ds-table--list` muestra una lista larga en dos líneas por registro (la usa la receta `--lista`, y `check.mjs` avisa si una lista de tarjetas pasa de 12), y las pestañas de la página quedan en una sola fila. Una tabla dentro de un `div` sin clase de un panel ya no suma su borde al del panel. Una `dona` no rotula las partes en cero. Una cifra que se redondea a cero ya no lleva signo. Las pestañas con `data-ds-tabs` cambian de panel sin JS propio, y `check.mjs` avisa si dos paneles quedan pegados. En celular, una celda de dos líneas de `ds-table--cards` ya no se abre a lo ancho. `check.mjs` captura la ventana abierta y avisa si los períodos de un gráfico van desordenados o se saltan alguno. En las matrices el nombre ya no se monta sobre la primera cifra y queda fijo al desplazarse.
- **`check.mjs`** también avisa paneles con mucho espacio en blanco, líneas aplastadas por otras mayores, y `--click` acepta un selector.
- **Mapa de áreas.** Con una parte dominante ya no crece hasta 850 px: junta las que no se leen en «Otros», que se abre con un clic.
- **Pruebas con agentes sin contexto (21-12-2026).** Opción `title` en todos los gráficos, para paneles con más de uno; `limit` en `ranking`, para dos rankings con la misma escala. `find` avisa lo que el catálogo no tiene (medidor, radar, dos ejes) y qué usar.
- **Datos difíciles.** Con muchos períodos quedan solo los puntos con cifra. Una línea plana va al centro y escribe su cifra una vez. Los ejes no repiten números ni omiten el primer período. Las burbujas y los nombres del borde no se cortan. Las matrices angostas se desplazan en vez de partir cifras. Las barras negativas llevan la cifra debajo. La dona no repite la unidad. `data: []` muestra el estado vacío.
- **Modo oscuro en apps sin colores del DS.** El kit lee el fondo real detrás del gráfico; antes suponía blanco y las barras quedaban invisibles.
- **Guía de paneles con varios gráficos.** `MIGRATION.md` dice cuándo ocupan todo el ancho; la receta de Vue, cómo importar el kit con un alias.
- **Celular.** En `varias-lineas`, si los nombres ocupan más del 30 % del ancho, pasan arriba como leyenda.
- **`check.mjs --dark`** usa el botón de tema de la app y avisa si la página sigue clara; antes revisaba en claro sin decirlo.
- **`check.mjs`** avisa textos cortados arriba o abajo y paneles con varios gráficos sin nombre. `build.py` ya no compila con un argumento desconocido.

- **Líneas con contexto.** `una-linea` y `varias-lineas` admiten `target` (una meta dada), `breaks` (dónde empieza un año) y `notes` (la variación, al pasar el cursor). Lo pidió la migración de una app real.
- **Barras con contexto.** `columnas`, `columnas-agrupadas` y `ranking` admiten `target` y `notes`; `ranking` además `keepOrder`. Sin ellas, una app real dejaba sus barras antiguas.
- Los nombres al final de las líneas ya no chocan con el último período.
- Con más de 12 períodos, si las cifras no caben, `una-linea` marca máximo, mínimo y último en vez de agregar una tabla.

- **Colores que se invierten.** `invert: true` en `matriz-variaciones`, `mapa-areas` y `cascada`, para cuando subir es malo (rotación, ausentismo, costos).
- **Lo que pidió un tablero de personas.** `names`, `highlight`, `notes` y `onSelect` en `dispersion`, `burbujas` y `cuadrantes`; `refs` (marca de referencia por barra) en `ranking`; `totals` en `matriz-magnitudes`. Todas opcionales.
- **Pirámide.** `piramide` muestra cuántas personas hay en cada nivel, en su orden, con la cantidad y el porcentaje al lado. Son 18 gráficos.
- **Una sola forma en los tableros.** Con filtros en la cabecera, los botones, avisos y estados vacíos son rectos sin pedirlo. Las portadas conservan los redondos.
- **Imprimir.** Los paneles no se parten entre hojas y los gráficos se ajustan al ancho del papel.
- Los nombres de las series conservan su tono, más oscuro si hace falta para leerse. `ranking` ya no repite la escala. Los títulos chicos usan espaciado normal. Los porcentajes llevan siempre un espacio.
- El catálogo de gráficos muestra la escala de color y qué mide cada eje.

- **Guía para pasar los gráficos de una app.** `MIGRATION.md`, sección 5: qué gráfico reemplaza a cuál, qué conservar y qué queda en la app. La receta de Vue ya no pide conservar los antiguos.

## 1.6.0 (2026-12-21)

- **Un solo camino para tableros.** `ds.py new` entrega una página que ya funciona. `ChartKit.mount` dibuja los 17 gráficos aprobados y rechaza opciones de diseño. `DSFilters.bar` arma la barra completa, con filtros dependientes. `dist/ds-bi.*` carga todo; `dist/ds-kit.*` lleva solo los gráficos a apps que conservan su DS. En Vue, `vue/DsChart.js`.
- **El control mira lo que antes no veía.** `ds.py lint` detiene gráficos y filtros hechos a mano y estados sin una regla citada; `--base` muestra solo lo nuevo en apps existentes. `check.mjs` abre la página en Chrome y avisa de desbordes, textos encimados y gráficos vacíos.
- **Ejemplos neutros.** `kpi-strip` y el tablero inicial ya no traen metas ni alertas de relleno. `recipes/tablero.html` reemplaza a `dashboard-kpi-tabla.html`.
- `AI.md` queda en una página; el detalle pasa a `REFERENCE.md`.
- **Datos reales.** Un dato que falta queda fuera y se avisa, nunca se dibuja como cero. Los gráficos se actualizan aunque estén en una pestaña oculta y siguen cualquier modo oscuro de la app.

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
