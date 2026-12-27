# AI.md — Design System v1.8.0

Lee solo este archivo, salvo que te mande a otro. El diseño ya está decidido: tú eliges **qué** mostrar y con qué datos, no cómo se ve.
`<DS>` es la carpeta de este archivo. Todo se consulta con `python <DS>/scripts/ds.py`. Corre cada comando solo y con la ruta completa escrita, sin `cd`, `&&` ni variables: así no se bloquea por permisos.

## Antes de empezar: qué preguntar

Lee el pedido, los datos y la app. Pregunta solo lo que siga abierto, cambie el resultado y la persona sepa mejor que tú. Lo normal es **no preguntar nada**.

| Pregunta | Solo si | Opciones (la primera es la recomendada) |
|---|---|---|
| ¿Para qué la vas a usar? | El pedido no deja ver si es trabajo diario, portada o presentación | Trabajo diario, sin animaciones extra · Portada o portal, con una entrada animada · Presentar o contar una historia |
| ¿Cuándo algo anda mal? | Pide alertas, semáforos o «que se note lo malo» y no dio la regla | Cuando empeora contra el período anterior: flecha roja, sin límite inventado · Cuando pasa un límite que me das |
| ¿Qué cambio? | La app ya existe y no se sabe si quiere una parte o toda | Solo la parte que mencionó · Toda la app |

- Todas juntas, una sola vez, **máximo 3**, antes de escribir código. Usa el recuadro de alternativas si tu herramienta lo tiene (en Claude Code, `AskUserQuestion`); si no, una lista numerada corta en el chat, y espera.
- En palabras simples y sin citar esta guía: sin nombres de clases, tiempos ni componentes. Marca la recomendada y di en pocas palabras qué cambia con cada una.
- No preguntes por colores, tipo de gráfico, tamaños, filtros ni si quiere animaciones: el DS ya lo decide. Si responde portada, elige tú el efecto.
- Si pidió que no le preguntes, o nadie puede responder, usa la recomendada y dilo al entregar, como supuesto tuyo y no como regla de la persona.

## Tablero o página nueva

**¿Lista con formularios** (solicitudes, préstamos, inventario) y sin gráficos? `ds.py new app.html --lista` trae búsqueda, filtros, detalle, formulario con errores, confirmación, aviso y estado vacío; no carga ECharts. Sigue los pasos 2, 4 y 6. Si además lleva gráficos, parte de `ds.py new` y copia de ahí el detalle y el formulario, en otra pestaña.

1. `ds.py new tablero.html` crea una página de ejemplo que ya funciona: cabecera, filtros, cifras, gráficos y tabla. Conserva su estructura y sus cuatro pasos; reescribe los datos y `render`.
2. Los datos van dentro de la página: `fetch` no lee un archivo al abrirla desde el disco. Un CSV va en `<script type="text/csv" id="datos">`. Cambia los datos, los títulos y las piezas según lo pedido. Borra lo que sobre.
3. Para cada gráfico: `ds.py find "la pregunta"` y luego `ds.py show <gráfico>`: trae cuándo usarlo, todas sus opciones y el llamado. Cópialo y cambia los datos.
4. Si agregas una vista a una página que ya existe, usa pestañas (`ds.py show tabs`): los filtros que mandan en todas van arriba y los de una sola, dentro de su panel. Para otra pieza (pestañas, tarjeta, ventana, tabla): `ds.py find <palabra>` y `ds.py show <pieza>`.
5. Una categoría conserva su color en toda la página: pásala en el mismo orden en `names` de cada gráfico. Dos gráficos lado a lado con la misma unidad comparten escala, y se emparejan los de alto parecido: el alto de un `ranking` o de `barras-apiladas` depende de sus filas.
6. Revisa (abajo). Para enviarlo o publicarlo en un solo archivo: `python <DS>/scripts/build.py inline tablero.html salida.html` (incluye ECharts; sin internet solo cambia la letra, por la del sistema).

**Cuatro llamados y nada más:**

| Necesitas | Usa | No hagas |
|---|---|---|
| Un gráfico | `ChartKit.mount(el, 'columnas', { ... })` y `.update({ ... })` al filtrar | `echarts.init`, `setOption`, SVG o barras con `div` |
| Filtros (`ds.py show filter-bar`) | `DSFilters.bar(el, campos, pintar)`: `pintar` recibe `{ clave: lista }`, o un texto si el campo es `single` | Armar los botones o las listas a mano |
| Los KPI de arriba (`ds.py show kpi-strip`) | `ChartKit.kpis(el, [{ label, value, format, previous, better }])` | Etiquetas de «Atención», cifras de color, notas de relleno |
| Cifras con formato | `ChartKit.format({ prefix, suffix, decimals, scale })`. `scale` multiplica: `100` para una razón, `1e-6` para millones | `toFixed` o separadores a mano |

Color, ejes, curva, animación, etiquetas, tabla de respaldo, vacío y teclado ya vienen dentro. Si `mount` rechaza una opción, esa opción no está permitida: no la rodees. Si ningún gráfico sirve, dilo y propone; no lo inventes.

## Animación: cuándo sí y cuándo no

Los gráficos, las cifras de `ChartKit.kpis`, botones, pestañas, ventanas y avisos ya traen su movimiento. Lo normal es **no agregar nada**. Solo hay un llamado tuyo: tras guardar en una lista, `DS.saved(fila)` marca un momento la fila. Decide según la pantalla:

| Pantalla | Qué agregas |
|---|---|
| Se usa para trabajar: tablero, lista, formulario, reporte con filtros | Nada, aunque pidan algo «moderno» o «con vida»: eso lo dan los gráficos y las respuestas que ya vienen |
| Se visita de vez en cuando: portada, portal, demo | Una entrada, y un solo efecto más si ayuda. Elige en `<DS>/../animaciones/README.md` (solo en este caso) |
| Se lee de arriba abajo: relato con datos | `ax-reveal` por sección y, si acaso, conteo en la cifra principal |

En cualquiera: si no puedes decir en una frase para qué sirve, no va. Nada se mueve sin parar al lado de texto o datos, nada retrasa leer una cifra o hacer clic, y lo que responde a un clic dura menos de 300 ms. Todo se entiende igual con movimiento reducido. Si la persona pide un efecto específico en un tablero, hazlo, cítalo (`<meta name="ds-rule" content="Animación: conteo en ventas (lo pidió Benjamín)">`) y di qué costo tiene.

## Lo que no decides tú

- **Metas, umbrales, semáforos y alertas.** Solo si los dio el usuario o ya estaban en el producto; si los pide sin dar la regla, pregúntala. Sin eso, las cifras van neutras y las barras de un solo color. Con regla, `alert` pinta en rojo las barras que la incumplen (`ranking` y `columnas`). Cítala: `<meta name="ds-rule" content="Rotación: meta 4 % (la dio Benjamín)">`.
- **Interacciones.** Los gráficos informan al pasar el cursor. Un clic no filtra salvo que lo pidan o la app ya lo hiciera (`onSelect`).
- **Filtros, cifras y secciones que nadie pidió.** Propónlos aparte.
- **Datos.** Un dato que falta es `null`, no cero. Ordena los períodos como fecha, no como texto (`2025-2` queda después de `2025-10`: usa `2025-02`), y no saltes ninguno. Compara períodos equivalentes: si el año va en noviembre, contra enero a noviembre, y dilo. La variación de un KPI va contra el **período anterior** del mismo largo que el filtrado: mes contra mes, trimestre contra trimestre, año contra año; un mes a medias, contra los mismos días del anterior. En un negocio estacional, contra el mismo período del año anterior. Escribe en la cabecera cuál es («Variación contra mayo 2026») y cámbialo con el filtro. Si no hay uno comparable, `previous` es `null` y no hay flecha. Una razón agregada divide las sumas (personas ÷ plazas), no promedia porcentajes. Los textos y números de los ejemplos son de relleno.
- **Textos.** El título nombra la cosa («Turnos»), sin bajada ni frase de venta. El botón dice la acción («Crear período», no «OK») y hay uno solo principal por vista o ventana. Sin emojis ni destellos ✨ como íconos.
- **Etiquetas (`ds-badge`)** solo para excepciones: en listas y tablas, un estado normal («Abierta», «Listo») va como texto.
- **Botones y opciones rectos** en tableros y apps de trabajo: `ds-btn--rect` y `ds-segmented--rect`.
- **Estilo.** Solo clases `ds-*` y `var(--ds-*)`: sin colores, tamaños ni sombras propias. Lo que no exista va en `@layer app` con prefijo `x-`. Páginas nuevas solo en modo claro, salvo que la persona pida modo oscuro (`ds.py find "modo oscuro"`). Sin logos ni datos internos.

## App que ya existe

**¿Te piden pasar la app completa al DS?** Haz solo el paso 1 de aquí y sigue la sección 6 de `MIGRATION.md`.

Si piden una pieza o un cambio, manda la app: conserva su aspecto, sus cálculos, filtros, atajos y la versión del DS que trae.

1. **Antes de tocar:** guarda una copia de la app ya compilada (`antes.html`), porque tu build la sobrescribe, y captúrala con `check.mjs`. Ubica el código de lo pedido.
2. **Cambia solo lo pedido.** No conviertas lo demás al DS «de paso».
3. **Pieza nueva:** usa las clases del DS que la app ya carga. **Filtro nuevo:** igual a los que ya tiene la app.
4. **Gráfico nuevo:** `python <DS>/scripts/build.py kit <carpeta de la app>/kit` deja ahí todo lo que la app necesita. Carga estas tres piezas y usa `ChartKit.mount`. `ds-kit` es solo para apps que ya existen; un tablero de `ds.py new` usa `ds-bi`, que lo trae todo. Traen sus colores y medidas, siguen el modo oscuro de la app y no cambian su DS ni sus gráficos.
   ```html
   <link rel="stylesheet" href="kit/ds-kit.css">
   <script src="kit/echarts.min.js"></script>
   <script src="kit/ds-kit.js"></script>
   ```
   No leas ni copies `dist/`, y no transcribas `src/`: el comando escribe las piezas desde sus fuentes. Para actualizarlas, repítelo.
   App en un solo archivo: ponlas en `fuente.html`, antes del script de la app, y ejecuta `build.py inline fuente.html app.html`, que las incrusta por su nombre, sin importar la ruta (suma 1,1 MB). Si la app ya carga ECharts 5, no lo repitas. App que arma su HTML con un script propio: incrusta las tres piezas en `<style data-ds>` y `<script data-ds>`; sin esa marca el lint las revisa como si fueran de la app. **Vue: sigue `recipes/vue-mount.md`**, que trae la configuración completa. Si la app ya tiene su `DSCharts` o su `ChartKit`, el kit los respeta. Dentro de una tarjeta usa la clase de tarjeta de la app.
5. **Gráfico que ya existe:** si piden otra cosa, no lo toques. Si piden pasar los gráficos al DS, no basta con agregar nuevos ni con cambiar colores: **lee antes la sección 5 de `MIGRATION.md`** («Pasar los gráficos») y reemplázalos con `ChartKit.mount`.
6. **Pasar la app completa al DS actual** (colores, botones, tarjetas y gráficos), solo si lo piden: sección 6 de `MIGRATION.md`, vista por vista.
7. **Dibujo propio** (organigrama, red de nodos, árbol, mapa): no está en el catálogo y se queda. Conserva su geometría y movimiento; cambia sus colores y letras por las `var(--ds-*)` que la app ya trae. Si su DS es antiguo, el tono puede diferir del actual: no lo mezcles, dilo.

Compara: `ds.py lint ahora.html --base antes.html` muestra solo lo que agregaste. El aviso de baja adopción es normal en una app existente. Contrasta también las cifras con los mismos filtros.

## Revisar antes de entregar

1. `ds.py lint pagina.html` debe dar 0 (en una app existente, 0 nuevas con `--base`).
2. `node <DS>/scripts/check.mjs pagina.html capturas` abre la página en Chrome a 1440 y 375 px y avisa de errores, desbordes, textos encimados y gráficos vacíos. También usa cada filtro y Restablecer. Acepta `pagina.html?demo=1#/vista`, `--click "Dashboard"` para llegar a otra vista o cerrar una guía (con pestañas, corre `check.mjs` una vez por pestaña), y `--dark`: úsalo si la app tiene modo oscuro.
3. **Mira las dos capturas.** Los pasos 1 y 2 no ven si el gráfico responde la pregunta.
4. Prueba los filtros que no sean de `DSFilters.bar` y contrasta algunas cifras contra los datos, con y sin filtros. Si las lees con un script, espera un segundo después de filtrar: la cifra avanza hasta la nueva.
5. Informa qué cambiaste, qué probaste y qué quedó sin probar.

No quites una regla del lint para pasar. Los cambios al DS los aprueba Benjamín. Detalle de componentes, movimiento y Vue: `REFERENCE.md`.
