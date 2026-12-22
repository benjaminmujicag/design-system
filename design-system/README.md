# Design System (bandeja/design-system)

Estándar único para web y dashboards del área. HTML nativo + `ds-*` + tokens `--ds-*`. Sin Node ni CDNs en runtime.

## Presupuesto del núcleo

Edita `src/js/ds.js` con nombres claros y formato legible. El tamaño de la fuente y de la copia de depuración `dist/ds.js` queda libre. Para publicar usa `dist/ds.min.js`. El proceso `inline` también usa esa variante al encontrar una referencia a `ds.js`.

El build de Python elimina sangrías, líneas vacías y comentarios de línea completa del núcleo. Conserva identificadores y saltos entre instrucciones. Usa literales de una sola línea. El núcleo admite plantillas simples con interpolaciones de nombres o propiedades. Se rechazan plantillas anidadas y expresiones complejas. No añade dependencias ni optimiza módulos opcionales.

| Medida | Política |
|---|---|
| UTF-8 minificado | Aviso desde 12.000 B (80 %). Máximo inclusivo de 15.000 B. Si se supera, falla el build. |
| Gzip nivel 9 | Objetivo de 5.000 B. Superarlo genera un aviso. El tamaño real depende del servidor. |

Antes de ampliar el límite, registra en `CHANGELOG.md` los tamaños antes y después, la necesidad funcional y por qué la función debe pertenecer al núcleo. Actualiza la política y las pruebas de frontera en el mismo cambio.

## Filtros de selección múltiple

Carga `dist/ds-filters.js` después de `dist/ds.min.js`. Llama a `DS.mount(document)` una vez. Cada elemento de `options` es un texto único. El botón «Solo este» aparece al pasar el puntero o enfocar la fila. En pantalla táctil se muestra directamente.

```js
const centers = DSFilters.checklist({
  key: 'center', label: 'Centro', options: ['Parque', 'Lago'], search: true
});
reset.before(centers.chip);
centers.chip.addEventListener('change', () => render(centers.values()));
```

Usa `feminine: true` para «Solo esta» y `selected` para elegir el conjunto inicial. Las llamadas programáticas `set(valores)`, `replace(opciones, selección)` y `reset()` actualizan el control sin emitir eventos. Tras sincronizar filtros, renderiza una sola vez. Escucha los cambios de los usuarios en el chip y agrupa las notificaciones de una misma acción si el cálculo es costoso.

## HTML para GAS

`inline` resuelve los estilos y scripts clásicos del DS por su nombre en `dist/`, incluso con comillas simples o versión en la URL. Empaqueta antes las dependencias locales externas al DS, incluidos ECharts, ChartKit y datos. No admite dos referencias al núcleo, scripts remotos, módulos ni carga diferida. Verifica aparte imágenes, fuentes y solicitudes de la aplicación.

## Comandos

| Quiero | Comando |
|---|---|
| Regenerar dist/ | `python scripts/build.py --strict` |
| Buscar / ver componente | `python scripts/ds.py find <txt>` / `show <nombre>` |
| Empezar un tablero | `python scripts/ds.py new tablero.html` |
| Empezar una lista con formularios | `python scripts/ds.py new app.html --lista` |
| Validar una página | `python scripts/ds.py lint pagina.html` |
| Ver solo lo que agregó un cambio | `python scripts/ds.py lint ahora.html --base antes.html` |
| Llevar el DS a una app | `python scripts/build.py kit carpeta [--ds]` |
| Revisar en Chrome y sacar capturas | `node scripts/check.mjs pagina.html carpeta` |
| Gráficos, filtros y tablero inicial | `node tests/test_bi.mjs` |
| HTML único para GAS | `python scripts/build.py inline in.html out.html` |
| Contraste AA | `python scripts/test_contrast.py` |
| Builds/Vue/GAS | `python tests/test_builds.py` |
| Catálogo, escala de letra y muestra al día | `python tests/test_catalog.py` |

Responsable: Benjamín. Aprueba todo cambio visible, componente nuevo y versión; las IAs (Claude, Codex, Antigravity) proponen y ejecutan. Para IAs: leer solo `AI.md`.
Tokens: editar solo `tokens/tokens.json` y regenerar. Componentes y ejemplos: editar solo `catalog.json`; `showcase/index.html` se genera desde ahí (el marco está en `showcase/template.html`), así que muestra lo mismo que lee la IA. Marcas: `data-brand`. Solo modo claro; `data-theme="dark"` queda reservado para apps que ya lo tenían.

Gráficos: el DS no trae ninguno. Entrega los colores y el tema (`DSCharts`: ejes, tooltip, etiquetas y `polish`). Los gráficos, su demo y ECharts viven en `bandeja/graficos/`, con versión propia.

## Reglas de cambio

| Cambio | Versión |
|---|---|
| Corregir sin cambiar clases, tokens ni aspecto | `1.0.x` |
| Agregar algo, o ajustar el aspecto sin romper apps | `1.x.0` |
| Quitar o renombrar una clase, un token o una función | `x.0.0` |

- **Agregar un componente:** lo aprueba Benjamín, no existe otro que lo resuelva, usa solo tokens, trae `use`, `avoid`, `states` y `a11y` en `catalog.json`, tiene su ejemplo con textos neutros en `catalog.json` y pasa las pruebas.
- **Retirar un componente:** marcarlo `"status": "legacy"` con su reemplazo en `instead`. El validador avisa a quien lo usa. Se borra recién en la siguiente versión mayor.
- **Publicar:** actualizar `version` en `tokens/tokens.json`, anotar el cambio en `CHANGELOG.md`, regenerar `dist/` y correr todas las pruebas de la tabla de arriba.

## Escala de letra

Ocho tamaños: `--ds-font-size-xs` 12, `sm` 13, `md` 14, `lg` 16, `xl` 20, `2xl` 26, `3xl` 34 y `4xl` 48 px. Están en `rem`. Ningún texto de la interfaz baja de 12 px; solo las cifras sobre los puntos de un gráfico denso (`DSCharts.label`) usan 10 u 11.

## Ritmo del movimiento

| Token | Uso | Equilibrado (defecto) | Expresivo |
|---|---|---|---|
| `--ds-dur-fast` | Respuesta al pasar o pulsar | 150 ms | 240 ms |
| `--ds-dur-base` | Abrir ventanas, paneles y filtros | 260 ms | 480 ms |
| `--ds-dur-slow` | Entrada de contenido y cambio de datos | 420 ms | 800 ms |
| `--ds-stagger`, `--ds-move` | Desfase y distancia de entrada | 60 ms, 12 px | 130 ms, 28 px |

Expresivo se activa con `data-motion="expressive"` en `<html>` o en un contenedor, y tiene un pequeño rebote; `data-motion="balanced"` vuelve al normal dentro de una página expresiva. Las barras, el subrayado de pestañas y los paneles laterales usan `--ds-ease-flat` y no rebotan en ningún ritmo; una tarjeta puede rebotar al entrar, pero nunca la medida que muestra. Los efectos decorativos viven en `bandeja/animaciones/`.

## Identidad y cambios de paleta

- `light.primary`: principal; vincula `navy`, `heading`, `cover`, `fill` y marca base. `light.accent`: foco, estado activo, segunda portada y tono informativo. `light.red`: sello editorial. Los roles dark se definen según su contraste.
- `cat-1..8` es la única paleta categórica (tonos de IBM Carbon). `cat-1` sigue al principal y `cat-1` con `cat-2` forman el par para comparar dos series. `DSCharts.theme().color` las devuelve en ese orden, que no cambia con el tema ni la filial. `theme().brand` está disponible para gráficos que representan explícitamente una marca.
- Los tokens semánticos de éxito, atención y peligro conservan su significado. No hay una segunda marca base independiente. Las filiales mantienen sus colores propios.
- Tras cambiar la identidad, ejecutar `build.py --strict`, `test_contrast.py`, `test_builds.py` y QA visual. Actualizar la versión distribuida de `dist/` y regenerar los HTML embebidos de los artefactos consumidores.

