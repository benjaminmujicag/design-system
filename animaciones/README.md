# Catálogo de animaciones (`bandeja/animaciones`)

Efectos expresivos y opcionales para portadas, portales y demos. Requiere `../design-system/dist/ds.css`.

**Regla de separación:**
- **Design System (`bandeja/design-system/`):** microinteracciones base y funcionales (feedback táctil `0.97` en `.ds-btn`, carga sin salto `aria-busy`, confirmación Copy → ✓ `.is-done`, chevron animado en `.ds-link`, indicador deslizante en `.ds-segmented`, `ds-nav.js`, `ds-toast`, `ds-shimmer`, `ds-fx-enter`, `ds-modal-in`, `ds-drawer-in`, `ds-carousel`).
- **Gráficos (`DSCharts.motion`):** entrada de barras (`600 ms`), trazado de línea (`700 ms`) y actualización al filtrar (`450 ms`), sin rebote.
- **Catálogo de animaciones (aquí):** efectos llamativos u opcionales. **Prohibido usar efectos continuos o `ax-reveal` en dashboards BI funcionales.**

Ver los efectos en vivo: abrir `index.html` en Chrome.

## Clases disponibles (`src/decorativos.css`)

| Clase | Uso | Cuándo usar / evitar |
|---|---|---|
| `ax-blur-in` | Portada `ds-hero` | Entrada desenfocada a nítida (`520 ms`). Usar en portadas; evitar en trabajo diario. |
| `ax-words` | Título `h1` | Entra palabra por palabra (`--i` por palabra). |
| `ax-flash` | Palabra roja | Un destello al abrir (`data-text` repite el texto). |
| `ax-glow` | Fondo `ds-hero` | Resplandor detrás de una portada: se desplaza 5 s y queda quieto. |
| `ax-shine` | Botón CTA | Brillo diagonal que cruza el botón una vez. **Máximo 1 CTA principal en portada.** |
| `ax-cta` | Botón CTA | Elevación `-1 px` + chevron DS (`M9 5l7 7-7 7`) que avanza `3 px`. Solo para 1 CTA de portada (para links usar `ds-link`). |
| `ax-spotlight` | Tarjeta `ds-card` | Halo siguiendo el puntero (requiere `AX.mount()`). Ideal en tarjetas de portal. |
| `ax-lift` | Tarjeta `ds-card` | Sube `3 px` con sombra en hover. |
| `ax-marquee` + `ax-marquee-track` | Tira continua | Cinta infinita con bordes desvanecidos, sin pausa al hover y con botón para detenerla, que agrega `AX.mount()`; sin esa llamada queda quieta. Solo decorativa. Duplica la pista con aria-hidden="true". En modo reducido queda una sola pista estática en varias líneas. |
| `ax-progress` | Lectura | Barra superior de avance de scroll (requiere `AX.mount()`). |
| `ax-reveal` | Scroll narrativo | Sección que entra al bajar (requiere `AX.mount()`). **Prohibido en dashboards BI.** |
| `data-ax-count` | Cifra en `ax-reveal` | Cuenta al entrar la propia cifra en pantalla y conserva el formato final (requiere `AX.mount()`). |

## Cargar

```html
<link rel="stylesheet" href="../design-system/dist/ds.css">
<link rel="stylesheet" href="src/decorativos.css">
<script src="src/animaciones.js"></script>
<script>AX.mount();</script>
```
