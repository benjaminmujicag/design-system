"""AI-facing CLI. Python stdlib only.

  python scripts/ds.py new <file.html>  -> working dashboard to adapt (filters, figures, charts, table)
  python scripts/ds.py new <file.html> --lista  -> working list to adapt (search, detail, form, confirmation, notice)
  python scripts/ds.py find <text>      -> matching components and charts (name, one line)
  python scripts/ds.py show <name>      -> one card: component (html, states, a11y) or chart (when, data, code)
  python scripts/ds.py lint <file.html> [other.html ...] -> exit 1 on violations
  python scripts/ds.py lint <file> --base <before> -> only what the change added (existing apps)
"""
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def out(text):
    """Print UTF-8 safely on Windows consoles (avoids cp1252 UnicodeEncodeError)."""
    data = (text + "\n").encode("utf-8")
    try:
        sys.stdout.buffer.write(data)
        sys.stdout.buffer.flush()
    except Exception:
        print(text.encode("ascii", "replace").decode("ascii"))


def catalog():
    f = ROOT / "catalog.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}


GRAPHS = ROOT.parent / "graficos"


def graphs():
    f = GRAPHS / "catalog.json"
    return json.loads(f.read_text(encoding="utf-8"))["charts"] if f.exists() else {}


def norm(s):
    plain = "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", plain)


SMALL = set("a al como con contra cual cuales cuanta cuantas cuanto cuantos de del el en es esta este hay la las lo los mas me mi muestra otra otro para por que se segun ser si su sus tiene tienen un una uno ver y".split())


# Forms people ask for that the catalog does not have. Silence made the reader guess.
ABSENT = (
    (r"\bmodo (?:oscuro|noche|dark)\b|\bdark mode\b|\btema oscuro\b", "modo oscuro", 'una página nueva va solo en claro. Si la persona lo pide: un botón que cambia data-theme="dark" en <html>; los gráficos se repintan solos.'),
    (r"\bvelocimetro\b|\bgauge\b|\bmedidor\b", "medidor", "no está en el catálogo. Usa un indicador (ds.py show kpi-strip)."),
    (r"\b(?:diagrama|grafico)s? de cajas?\b|\bcajas? y bigotes\b|\bbox ?plot\b|\bcuartil(?:es)?\b", "diagrama de caja", "no está en el catálogo. Usa histograma, con la mediana y el rango en un indicador."),
    (r"\bradar\b", "radar", "no está en el catálogo. Usa ranking o matriz-magnitudes."),
    (r"\bgeografic[oa]\b|\bmapa de (?:chile|calor geografico|comunas|regiones|paises)\b", "mapa geográfico", "no está en el catálogo. Usa ranking por zona."),
    (r"\b(?:dos|doble|2) (?:ejes|escalas)\b|\beje secundario\b", "dos ejes", "no está en el catálogo. Usa un gráfico por unidad, uno al lado del otro."),
)


def find(q):
    missing = [(name, text) for pattern, name, text in ABSENT if re.search(pattern, norm(q))]
    for name, text in missing:
        out(f"{name}: {text}")
    words = [w for w in norm(q).split() if w not in SMALL] or norm(q).split()
    phrase = f" {norm(q)} "
    hits = []
    for name, c in catalog().items():
        hay = norm(name + " " + c.get("title", "") + " " + c.get("desc", "") + " " + " ".join(c.get("alias", [])))
        score = sum(w in hay for w in words)
        if score:
            legacy = c.get("status") == "legacy"
            hits.append((score - legacy * 10, name, f"[legacy: usar {c['instead']}] {c['desc']}" if legacy else c.get("desc", "")))
    for name, c in graphs().items():
        hay = norm(" ".join([name, "grafico", c["title"], c["family"], c["question"], c["use"], *c["alias"]]))
        # An alias inside the question says what the person wants; loose words only hint at it.
        score = sum(w in hay for w in words) + sum(3 * len(norm(a).split()) for a in c["alias"] if f" {norm(a).strip()} " in phrase)
        if score:
            hits.append((score, name, f"[gráfico] {c['question']} {c['use']}"))
    for _, name, desc in sorted(hits, key=lambda h: (-h[0], h[1]))[:8]:
        out(f"{name}: {desc}")
    if not hits and not missing:
        out(f"Nada con «{q}». Prueba con el nombre de la pieza o la pregunta que responde el gráfico.")
    return 0 if hits or missing else 1


def show(name):
    c = catalog().get(name)
    if name in graphs():
        return show_graph(name, graphs()[name])
    if not c:
        out(f"no existe «{name}». Lo más parecido:")
        find(re.sub(r"(?<=[aeiou])s$", "", norm(name)))
        return 1
    out(json.dumps({k: v for k, v in c.items() if k not in ("html", "variants", "js", "call")}, ensure_ascii=False, indent=1))
    if c.get("call"):  # one supported way: do not show the markup it generates
        out("\n--- USO\n" + c["call"])
        return 0
    for label, code in (("HTML", c.get("html")), *c.get("variants", {}).items(), ("JS", c.get("js"))):
        if code:
            out(f"\n--- {label}\n{code}")
    return 0


MEANING = {
    "title": "nombre de la medida sobre el gráfico; obligatorio si un panel lleva más de uno",
    "format": "cifras { prefix, suffix, decimals, scale, sign }, o una función valor => texto. En ranking puede llevar algo más al lado, p. ej. '22 · 28,9 %'; en los demás el eje usa el mismo formato, así que no sirve para agregar texto", "label": "texto accesible", "height": "alto en px",
    "values": "false oculta las cifras; true las muestra donde no van por defecto", "empty": "texto sin datos",
    "highlight": "lista de etiquetas del eje en negrita, p. ej. el mes o el local filtrado", "categories": "en dos-lineas, true si compara dos categorías y no dos años; en los apilados, true usa los colores de categoría: solo si esas partes ya tienen color en una dona o en varias-lineas de la misma página. Dos apilados con names en el mismo orden ya comparten tonos y no la necesitan",
    "trend": "true dibuja la tendencia", "limit": "tope de la escala; en ranking, pasa el mismo a dos que van lado a lado con la misma unidad, para que una barra igual de larga valga lo mismo", "corner": "título de la primera columna",
    "target": "{ value, label }, una sola línea de meta; solo con una regla dada. Las demás metas van en notes", "breaks": "{ 'ene 26': '2026' }, marca dónde empieza un período",
    "alert": "{ above: 48, rule: 'Más de 48 h, fuera de norma' }, o below. Pinta en rojo las barras que pasan ese límite y escribe la regla arriba; solo con una regla dada, citada en ds-rule. Para destacar una barra sin que sea un problema, usa highlight",
    "notes": "lista con la misma forma y orden que data, p. ej. ['+2 %', null, '−1 %']: texto junto a la cifra al pasar el cursor, p. ej. la variación. Con varias series, una lista por serie",
    "share": "true lleva cada barra a 100 %; sin él, el largo es la cantidad y el total va al final",
    "keepOrder": "true respeta tu orden, p. ej. de menor a mayor; por defecto va de mayor a menor",
    "invert": "true si subir es malo, p. ej. rotación, ausentismo o costos: sube en rojo y baja en verde",
    "names": "true escribe el nombre de cada punto donde cabe; el resto, al pasar el cursor",
    "onSelect": "función que recibe el nombre del punto al hacer clic; solo si la app ya abría un detalle. El teclado necesita otro acceso, p. ej. la tabla",
    "refs": "{ data, label }, marca de referencia en cada barra, p. ej. el promedio de la empresa",
    "totals": "true agrega totales por fila y columna; solo si sumar tiene sentido",
    "signIsGood": "true si subir es bueno; solo con una regla dada", "compared": "contra qué se compara, p. ej. mayo", "unit": "unidad"}


WIDTH = {
    "una-linea": "sirve en media columna. Si las cifras no caben, con más de 12 períodos marca máximo, mínimo y último; con menos, agrega una tabla debajo.",
    "dos-lineas": "sirve en media columna. Con values: true y más de 8 períodos, a todo el ancho.",
    "varias-lineas": "sirve en media columna. Con nombres largos, a todo el ancho.",
    "columnas": "con más de 8 períodos, a todo el ancho; si no, las cifras pasan a una tabla debajo.",
    "barras-apiladas": "sirve en media columna.",
    "columnas-apiladas": "con más de 12 períodos, a todo el ancho.",
    "columnas-agrupadas": "con más de 6 períodos, a todo el ancho; si no, las cifras pasan a una tabla debajo."}


def options(name):
    """Real options, read from the code that enforces them."""
    code = (GRAPHS / "src" / "mount.js").read_text(encoding="utf-8")
    m = re.search(rf"^    '{name}': \{{ ([^\n]*)", code, re.M)
    pick = lambda key: (re.search(key + r": '([^']*)'", m.group(1)) or [0, ""])[1].split()
    common = re.search(r"const COMMON = \[([^\]]*)", code).group(1)
    return pick("needs"), pick("may") + re.findall(r"'(\w+)'", common)


def show_graph(name, c):
    example = json.loads((GRAPHS / "examples.json").read_text(encoding="utf-8"))[name]
    for label, key in (("Responde", "question"), ("Úsalo para", "use"), ("No lo uses para", "avoid"), ("En ese caso", "instead"),
                       ("Datos", "needs"), ("Error frecuente", "mistake"), ("Corrección", "fix"), ("Aprobado en", "study")):
        out(f"{label}: {c[key]}")
    if name in WIDTH:
        out("Ancho: " + WIDTH[name])
    if name in ("dispersion", "burbujas"):
        out("Nombres: al pasar el cursor. Con names: true se escriben los que caben; si hay que leerlos todos, agrega una tabla.")
    if name == "ranking":
        out("Un embudo es un ranking con keepOrder: una barra por etapa, en su orden. El porcentaje que avanza va junto a la cifra con format.")
    if name == "cascada":
        out("labels es lo que explica el cambio: tiendas, productos o meses. periods son los dos totales que compara.")
    if name == "mapa-areas":
        out("Dos niveles: un item puede traer children, una lista con la misma forma; se abre al pulsarlo.")
    if name == "calendario":
        out("data parte el 1 de enero, un valor por día. Un día sin dato es null; si el año va a medias, termina en el último día con datos.")
    if name == "sankey":
        out("Solo 3 canales y 3 etapas: postulaciones, entrevistas y contrataciones. Ninguna etapa supera a la anterior.")
    if name in ("una-linea", "varias-lineas", "dos-lineas"):
        out("El eje no parte en cero: muestra el cambio. Si importa el tamaño de cada período, usa columnas.")
    if name in ("columnas-agrupadas", "columnas-apiladas"):
        out("labels suele ser períodos; también sirve una lista con orden propio, como tramos de edad.")
    if name in ("barras-apiladas", "columnas-apiladas"):
        out("Si un filtro deja una sola parte, se dibuja igual. Con más de 6, junta las menores en «Otros».")
    if name in ("dona", "varias-lineas", "columnas-agrupadas"):
        out("Color: lo da la posición en names. Si las mismas categorías van en dos gráficos, ponlas en el mismo orden y deja las que sobran al final; así cada una conserva su color.")
    if name == "ranking":
        out("Acepta negativos: para entradas y salidas (importa y exporta, altas y bajas) usa un solo ranking con el neto, o dos con el mismo limit.")
        out("Si el filtro es la misma categoría y queda una sola barra: conserva todas, pasa la elegida en highlight y dilo en la cabecera.")
    needs, may = options(name)
    out("Obligatorias: " + ", ".join(needs) + "\nOpcionales: " + "; ".join(k + (f" ({MEANING[k]})" if k in MEANING else "") for k in may))
    spec = ",\n".join(f"  {k}: {json.dumps(v, ensure_ascii=False)}" for k, v in example.items())
    out(f"""
--- HTML
<section class="ds-panel"><div class="ds-panel-head"><h2>Título</h2></div><div id="grafico"></div></section>

--- JS
const grafico = ChartKit.mount(document.getElementById('grafico'), '{name}', {{
{spec}
}});
grafico.update({{ /* solo lo que cambió al filtrar */ }});

El llamado ya trae color, ejes, curva, animación, cifras, tabla de respaldo, estado vacío y accesibilidad.
Una opción que no existe da error: no hay forma de cambiar el diseño desde la página.
Cifras: format {{ prefix, suffix, decimals, scale, sign }}. Un dato faltante es null. Si montas antes de tener los datos, pasa data: [].""")
    return 0


def new(target, kind=""):
    """Copy the approved dashboard, or the list with forms, with its links pointing to this DS."""
    if target.startswith("--") or kind not in ("", "--lista"):
        out("Uso: ds.py new <archivo.html> [--lista]")
        return 2
    dst = Path(target).resolve()
    if dst.exists():
        out(f"Ya existe: {dst}")
        return 1
    try:
        base = Path(os.path.relpath(ROOT.parent, dst.parent)).as_posix()
    except ValueError:  # another drive
        base = ROOT.parent.as_uri()
    page = (ROOT / "recipes" / ("lista.html" if kind == "--lista" else "tablero.html")).read_text(encoding="utf-8")
    page = page.replace('"../dist/', f'"{base}/{ROOT.name}/dist/').replace('"../../graficos/', f'"{base}/graficos/')
    dst.write_text(page, encoding="utf-8", newline="\n")
    out(f"OK {dst}\nReemplaza datos, títulos, filtros, indicadores y {'ventanas' if kind == '--lista' else 'gráficos'}. Al terminar: ds.py lint {target}")
    return 0


# Decisions already taken by the DS. A page that takes them again is drifting, even if it looks fine.
OWN_WORK = (
    (r"\bds-kpi-status\b", "etiqueta de estado retirada: usa ChartKit.kpis (ds.py show kpi-strip)"),
    (r"\becharts\s*\.\s*init\s*\(|<v-chart\b|<VChart\b|\bnew\s+Chart\s*\(", "gráfico armado a mano: usa ChartKit.mount (ds.py find <pregunta>)"),
    (r"\btype\s*:\s*[\"'](?:line|bar|pie|scatter|heatmap|treemap|sankey|radar|gauge|funnel)[\"']", "serie de gráfico armada a mano: usa ChartKit.mount"),
    (r"ChartKit\.(?!mount\b|kpis\b|format\b|types\b|version\b)\w+", "pieza interna de ChartKit: usa ChartKit.mount"),
    (r"[\"'\s]ds-combo--chip\b", "filtro armado a mano: usa DSFilters.bar (ds.py show filter-bar)"),
)
STATUS = r"\b(?:is-warn|is-danger|ds-kpi-status|ds-cell--(?:warning|danger|success)|ds-tone--(?:warning|danger|success)|ds-badge--(?:warning|danger)|signIsGood)\b|\btarget\s*:\s*\{\s*(?:value|label)\s*:[^}]*\b(?:value|label)\s*:|ChartKit\.kpis\([^;]*?\btarget\s*:|\bbetter\s*:\s*[\"'](?:up|down)[\"']\s*,\s*target\s*:|\bds-kpi-gap\b|\balert\s*:\s*\{\s*(?:above|below|rule)\s*:|(?i:(?<![<\w-])meta\s*(?:[≥≤<>:=]\s*)?\d)|⚠"
KIT_FILES = {"ds.js", "ds.min.js", "ds-bi.js", "ds-kit.js", "ds-charts.js", "ds-filters.js", "ds-nav.js", "tokens.js", "charts.js", "patterns.js", "mount.js", "animaciones.js", "DsChart.js"}


def is_kit(f):
    """A file of this DS, not one of the app that happens to be called charts.js."""
    if f.name not in KIT_FILES:
        return False
    if f.name.startswith("ds") or f.name == "DsChart.js":
        return True
    first = lambda p: p.read_text(encoding="utf-8").lstrip()[:60]
    own = [p for p in (GRAPHS / "src" / f.name, ROOT.parent / "animaciones" / "src" / f.name) if p.is_file()]
    return first(f).startswith("/* ds tokens") if f.name == "tokens.js" else any(first(f) == first(p) for p in own)


def without_comments(text):
    # Strings come first, so "image/*" does not open a comment.
    parts = r'''("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|<!--.*?-->|/\*.*?\*/|(?:(?<=[\s;{}(])|^)//[^\n]*'''
    return re.sub(parts, lambda m: m.group(1) or "\n" * m.group(0).count("\n"), text, flags=re.S | re.M)


def strict(code, where):
    """Charts, filters and alerts decided by the page instead of the DS or the person."""
    errs, text = [], without_comments(code)
    for pattern, message in OWN_WORK:
        for m in re.finditer(pattern, text):
            errs.append(f"{where}line {line_at(text, m.start())}: {message}: {m.group(0).strip()[:40]}")
    for m in re.finditer(r"ChartKit\s*\.\s*mount\s*\((?:[^(),{'\"`]|\([^()]*\)|'[^'\n]*'|\"[^\"\n]*\")+,\s*['\"]([\w-]+)['\"]", text):
        if graphs() and m.group(1) not in graphs():
            errs.append(f"{where}line {line_at(text, m.start())}: gráfico desconocido: {m.group(1)}")
    return errs


def is_reference(p):
    """Pages of the DS that show or study its pieces: they are the source of the rules."""
    p = p.resolve()
    return (ROOT / "showcase") in p.parents or GRAPHS in p.parents or (p.parent == ROOT.parent and (p.name.endswith("-study.html") or p.name == "chart-catalog.html"))


def declared_rules(html):
    return [m.group(1).strip() for m in re.finditer(r'<meta\s+name="ds-rule"\s+content="([^"]+)"', without_comments(html))]


def defined_classes():
    files = [ROOT / "dist" / n for n in ("ds.css", "ds-fx.css")]
    if not files[0].exists():
        return None
    return set(re.findall(r"\.(ds-[\w-]+)", "".join(f.read_text(encoding="utf-8") for f in files if f.exists())))


def defined_tokens():
    f = ROOT / "dist" / "tokens.css"
    if not f.exists():
        return None
    return set(re.findall(r"(--ds-[\w-]+)\s*:", f.read_text(encoding="utf-8"))) | {"--ds-intensity"}  # set per cell


def line_at(text, pos):
    return text.count("\n", 0, pos) + 1


def find_js_string_slashes(js, base_line):
    """Scan JS tokens so quotes inside // or /* */ comments never cause false positives."""
    hits = []
    i, n, ln = 0, len(js), base_line
    while i < n:
        c = js[i]
        if c == "\n":
            ln += 1
            i += 1
        elif c == "/" and i + 1 < n and js[i + 1] == "/":
            j = js.find("\n", i + 2)
            i = n if j < 0 else j
        elif c == "/" and i + 1 < n and js[i + 1] == "*":
            j = js.find("*/", i + 2)
            chunk = js[i:] if j < 0 else js[i:j + 2]
            ln += chunk.count("\n")
            i = n if j < 0 else j + 2
        elif c in ("'", '"', "`"):
            q, start_ln, buf = c, ln, []
            i += 1
            while i < n:
                ch = js[i]
                if ch == "\\" and i + 1 < n:
                    if js[i + 1] == "\n":
                        ln += 1
                    buf.append(js[i:i + 2])
                    i += 2
                    continue
                if ch == "\n":
                    ln += 1
                    if q != "`":
                        i += 1
                        break
                if ch == q:
                    i += 1
                    break
                buf.append(ch)
                i += 1
            val = "".join(buf)
            if "//" in val and val != "http://www.w3.org/2000/svg":
                hits.append((start_ln, val[:50]))
        else:
            i += 1
    return hits


def lint_one(path, prefix=""):
    p = Path(path)
    ext = p.suffix.lower()
    html = p.read_text(encoding="utf-8")
    # Preserve line numbers by replacing data-ds blocks with same number of newlines
    def blank_ds(m):
        return "\n" * m.group(0).count("\n")
    own = re.sub(r"<(style|script)\b[^>]*\bdata-ds\b[^>]*>.*?</\1>", blank_ds, html, flags=re.S | re.I)
    errs = []
    if ext in (".html", ".htm", ".vue", ".js") and not is_reference(p):
        errs += strict(own, prefix)
        code = own
        for m in re.finditer(r"<script\b[^>]*\bsrc=[\"']([^\"'?#]+)", own, re.I):
            local = p.parent / m.group(1)
            if local.is_file() and not is_kit(local) and "vendor" not in local.parts and not local.name.endswith(".min.js"):
                extra = local.read_text(encoding="utf-8")
                errs += strict(extra, f"{prefix}{local.name} ")
                code += extra
        rules = declared_rules(html)
        used = re.search(STATUS, without_comments(code))
        if used and ext != ".js" and not rules:
            errs.append(f"{prefix}line 1: estado o alerta sin regla ({used.group(0)}): quítalo, o cita la que dio el usuario en <meta name=\"ds-rule\" content=\"...\">")
        # A page with filters is a work screen: cover effects only if the person asked for them.
        plain = without_comments(code)
        effect = re.search(r"(?:class|className)\s*=\s*[\"'`][^\"'`]*\b(ax-[a-z][\w-]*)|classList\.\w+\([^)]*\b(ax-[a-z][\w-]*)|\s(data-ax-count)\b", plain)
        if effect and re.search(r"DSFilters\s*\.\s*bar\b", plain) and not any(r.lower().startswith("animaci") for r in rules):
            errs.append(f"{prefix}line 1: animación de portada en un tablero ({next(filter(None, effect.groups()))}): quítala, o cita quién la pidió en <meta name=\"ds-rule\" content=\"Animación: ...\"> (AI.md, «Animación»)")
        for rule in rules:
            out(f"REGLA {prefix}{rule}")
    if ext == ".js":
        return errs
    if ext != ".css":
        for m in re.finditer(r"<script\b[^>]*\bsrc=[\"'](https?:)?//[^\"']*", own, re.I):
            errs.append(f"{prefix}line {line_at(own, m.start())}: external script (CDN): " + m.group(0)[-60:])
    if ext in (".html", ".htm"):
        for m in re.finditer(r"<script\b([^>]*)>(.*?)</script>", own, re.S | re.I):
            if re.search(r'\btype\s*=\s*["\']application/(?:ld\+)?json["\']', m.group(1), re.I):
                continue
            base_ln = line_at(own, m.start(2))
            for ln, frag in find_js_string_slashes(m.group(2), base_ln):
                errs.append(f"{prefix}line {ln}: '//' inside JS string: {frag}")
    if ext == ".css":
        style_spans = [(0, own)]
    else:
        style_spans = [(m.start(1), m.group(1)) for m in re.finditer(r"<style\b[^>]*>(.*?)</style>", own, re.S | re.I)]
    seen_hex = set()
    for base_idx, css_txt in style_spans:
        for hm in re.finditer(r"#[0-9a-fA-F]{3,8}\b", css_txt):
            h = hm.group(0)
            if h not in seen_hex:
                seen_hex.add(h)
                errs.append(f"{prefix}line {line_at(own, base_idx + hm.start())}: loose hex (use var(--ds-*)): {h}")
    if ext != ".css":
        for m in re.finditer(r'style="([^"]*)"', own):
            for hm in re.finditer(r"#[0-9a-fA-F]{3,8}\b", m.group(1)):
                h = hm.group(0)
                if h not in seen_hex:
                    seen_hex.add(h)
                    errs.append(f"{prefix}line {line_at(own, m.start(1) + hm.start())}: loose hex (use var(--ds-*)): {h}")
        for name, c in catalog().items():
            old = [k for k in c.get("classes", []) if c.get("status") == "legacy" and re.search(rf'class="[^"]*(?<![\w-]){k}(?![\w-])', own)]
            if old:
                out(f"WARN {prefix}legacy class {', '.join(old)}: use {c['instead']}")
        em = re.search(r'class="[^"]*eyebrow', own, re.I)
        if em:
            errs.append(f"{prefix}line {line_at(own, em.start())}: eyebrow pill is not allowed")
        known = defined_classes()
        used_ds = set()
        seen_unknown = set()
        for m in re.finditer(r'class="([^"]*)"', own):
            cls_val = m.group(1)
            for cm in re.finditer(r"\b(ds-[\w-]+)", cls_val):
                c = cm.group(1)
                nxt = cls_val[cm.end():cm.end() + 2]
                if c.endswith("-") and (nxt.startswith("${") or nxt.startswith("{{") or nxt[:1] in ("'", '"', "+")):
                    if known is not None and any(k.startswith(c) for k in known):
                        used_ds.add(c)
                        continue
                used_ds.add(c)
                if known is not None and c not in known and c not in seen_unknown:
                    seen_unknown.add(c)
                    errs.append(f"{prefix}line {line_at(own, m.start(1) + cm.start())}: unknown class (not in dist/ds.css): {c}")
        custom_css_lines = sum(len(t.splitlines()) for _, t in style_spans)
        has_b64_bundle = bool(re.search(r"data:text/javascript;base64,|\batob\s*\(", own))
        if ext in (".html", ".htm") and not has_b64_bundle and re.search(r"data-ds|ds(?:\.min)?\.css", html) and custom_css_lines > 150 and len(used_ds) < 4:
            out(f"WARN {prefix}low DS adoption ({len(used_ds)} ds-* class(es), {custom_css_lines} custom CSS lines): migrate generic UI with class='old ds-*' and remove legacy visual CSS")
    known_tokens = defined_tokens()
    seen_unknown_tok = set()
    for base_idx, css_txt in style_spans:
        for tm in re.finditer(r"var\(\s*(--ds-[\w-]+)", css_txt):
            tok = tm.group(1)
            if known_tokens is not None and tok not in known_tokens and tok not in seen_unknown_tok:
                seen_unknown_tok.add(tok)
                errs.append(f"{prefix}line {line_at(own, base_idx + tm.start(1))}: unknown token (not in dist/tokens.css): {tok}")
    sizes = sum(len(re.findall(r"font-size\s*:\s*[\d.]+(?:px|rem|em)", t)) for _, t in style_spans)
    if sizes:
        out(f"WARN {prefix}{sizes} loose font-size value(s): use var(--ds-font-size-xs..4xl)")
    accent_text_lines = []
    for base_idx, css_txt in style_spans:
        for am in re.finditer(r"(?<![-\w])color\s*:\s*var\(\s*--ds-accent\s*\)", css_txt, re.I):
            accent_text_lines.append(line_at(own, base_idx + am.start()))
    if accent_text_lines:
        uniq = list(dict.fromkeys(accent_text_lines))
        sample = ", ".join(str(x) for x in uniq[:5]) + ("…" if len(uniq) > 5 else "")
        out(f"WARN {prefix}--ds-accent used as text color on line(s) {sample} ({len(accent_text_lines)}x): reserve --ds-accent for focus/active/charts; use --ds-heading or --ds-text-secondary")
    return errs


def signature(err):
    """The issue without its place, so moved lines do not count as new."""
    return re.sub(r"^.*?(?:line \d+: )", "", err)


def collect(target):
    if target.is_dir():
        skip = {"node_modules", "dist", ".git", "__pycache__"}
        skip_css = {"ds.css", "ds.min.css", "ds-fx.css", "tokens.css", "ds-bi.css", "ds-kit.css"}
        files = []
        for f in sorted(target.rglob("*")):
            if not f.is_file() or any(part in skip for part in f.parts):
                continue
            if f.suffix.lower() in (".vue", ".html", ".htm") or (f.suffix.lower() == ".js" and not is_kit(f) and not f.name.endswith(".min.js") and "vendor" not in f.parts) or (f.suffix.lower() == ".css" and f.name not in skip_css):
                files.append(f)
        errs = []
        for f in files:
            rel = f.relative_to(target).as_posix()
            errs.extend(lint_one(f, prefix=f"{rel}: "))
    elif target.is_file():
        errs = lint_one(target, prefix=f"{target}: ")
    else:
        errs = [f"Missing path: {target}"]
    return errs


def lint(path, base=None):
    errs = collect(Path(path))
    if base:
        before = Path(base)
        found = collect(before)
        old = {}
        for e in found:
            old[signature(e)] = old.get(signature(e), 0) + 1
        fresh = []
        for e in errs:
            if old.get(signature(e), 0):
                old[signature(e)] -= 1
            else:
                fresh.append(e)
        out(f"{len(found)} antes, {len(errs)} ahora, {len(fresh)} nuevas, {sum(old.values())} resueltas")
        errs = fresh
    for e in errs:
        out("LINT " + e)
    out(f"{len(errs)} issue(s)")
    return 1 if errs else 0


if __name__ == "__main__":
    a = sys.argv[1:]
    cmd = {"find": lambda: find(" ".join(a[1:])), "show": lambda: show(a[1]) if len(a) > 1 else 2, "new": lambda: new(a[1], *a[2:3]) if len(a) > 1 else 2,
           "lint": lambda: lint(a[1], a[3]) if len(a) == 4 and a[2] == "--base" else max((lint(path) for path in a[1:]), default=2)}
    sys.exit(cmd[a[0]]() if a and a[0] in cmd else (out(__doc__.strip()) or 2))
