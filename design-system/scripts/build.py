"""Build dist/ from tokens/tokens.json + src/. Python stdlib only.

  python scripts/build.py [--strict]          -> dist/
  python scripts/build.py inline in.html out.html  -> standalone HTML (GAS-safe)
  python scripts/build.py kit <carpeta> [--ds]  -> what an app needs to carry in its own folder: charts, ECharts and the Vue component;
                                                  --ds adds the whole DS (ds.css, ds.min.js, ds-filters.js)
"""
import gzip
import html
from html.parser import HTMLParser
from urllib.parse import urlsplit
from ds import find_js_string_slashes
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
LAYERS = "@layer reset, tokens, base, components, dataviz, utilities, app;"


def load():
    return json.loads((ROOT / "tokens" / "tokens.json").read_text(encoding="utf-8"))


def decls(d, p):
    return "".join(f"--{p}-{k}:{v};" for k, v in d.items())


def resolve_color(value, tokens, prefix="ds", stack=()):
    """Resolve palette aliases and derived sRGB colors for the JS fallback."""
    alias = re.fullmatch(rf"var\(--{prefix}-([\w-]+)\)", value)
    if alias:
        key = alias.group(1)
        if key in stack:
            raise ValueError(f"Circular token reference: {key}")
        return resolve_color(tokens[key], tokens, prefix, (*stack, key))
    mix = re.fullmatch(r"color-mix\(in srgb,\s*(var\(--[\w-]+\))\s+([\d.]+)%,\s*(transparent|var\(--[\w-]+\))\)", value)
    if mix:
        first = resolve_color(mix.group(1), tokens, prefix, stack)
        amount = float(mix.group(2)) / 100
        rgb = tuple(int(first[i:i + 2], 16) for i in (1, 3, 5))
        if mix.group(3) == "transparent":
            return f"rgba({rgb[0]}, {rgb[1]}, {rgb[2]}, {amount:g})"
        second = resolve_color(mix.group(3), tokens, prefix, stack)
        other = tuple(int(second[i:i + 2], 16) for i in (1, 3, 5))
        return "#" + "".join(f"{round(a * amount + b * (1 - amount)):02X}" for a, b in zip(rgb, other))
    return value


def resolved_theme(t, mode):
    lookup = {**t["static"], **t[mode]}
    return {key: resolve_color(value, lookup, t["prefix"], (key,)) for key, value in t[mode].items()}


def resolved_brands(t, mode="light"):
    lookup = {**t["static"], **t[mode]}
    return {name: {key: resolve_color(value, lookup, t["prefix"]) for key, value in brand.items()}
            for name, brand in t["brands"].items()}


def tokens_css(t):
    p = t["prefix"]
    out = [f"/* ds {t['version']} tokens: generated from tokens/tokens.json, do not edit */"]
    out.append("@layer tokens{")
    base = t["brands"]["base"]
    brand_defaults = {"brand": base["color"], "on-brand": base["on"], "brand-text": base["text"]}
    out.append(f":root{{color-scheme:light;{decls(t['static'], p)}{decls(t['light'], p)}{decls(brand_defaults, p)}}}")
    dark = decls(t["dark"], p)
    out.append(f':root[data-theme="dark"]{{color-scheme:dark;{dark}}}')
    balanced = {k: t["static"][k] for k in t["motion"]["expressive"]}
    for name, values in {"balanced": balanced, **t["motion"]}.items():
        out.append(f'[data-motion="{name}"]{{{decls(values, p)}}}')
    for name, b in t["brands"].items():
        out.append(f'[data-brand="{name}"]{{--{p}-brand:{b["color"]};--{p}-on-brand:{b["on"]};--{p}-brand-text:{b["text"]};}}')
    out.append("}")
    return "\n".join(out) + "\n"


def kit_tokens(t):
    """What the approved charts need and an older DS may lack or define differently. Font, text and surfaces stay the app's."""
    own = lambda theme: {k: v for k, v in theme.items() if re.fullmatch(r"primary|accent|cat-\d", k)}
    rest = lambda theme: {k: v for k, v in theme.items() if k not in own(theme)}
    sizes = {k: v for k, v in t["static"].items() if re.match(r"font-size|space|dur|ease|spring", k)}
    p = t["prefix"]
    return (f".gx-mount{{{decls(sizes, p)}{decls(own(resolved_theme(t, 'light')), p)}}}\n"
            f".gx-mount[data-ds-dark]{{{decls(own(resolved_theme(t, 'dark')), p)}}}\n"
            # An app without any DS color: mount.js marks it and sets the surface it finds behind the chart.
            f".gx-mount[data-ds-bare]{{{decls(rest(resolved_theme(t, 'light')), p)}}}\n"
            f".gx-mount[data-ds-bare][data-ds-dark]{{{decls(rest(resolved_theme(t, 'dark')), p)}}}\n")


def tip_css():
    css = (ROOT / "src/css/04-dataviz.css").read_text(encoding="utf-8")
    return "@layer dataviz{\n" + css[css.index("  .ds-chart-tip {"):css.index("  .ds-table--exceptions :is(th,td)")] + "}\n"


def tokens_js(t):
    data = {"version": t["version"], "static": t["static"], "light": resolved_theme(t, "light"),
            "dark": resolved_theme(t, "dark"), "brands": resolved_brands(t)}
    body = json.dumps(data, indent=1, ensure_ascii=True)
    return "/* ds tokens (generated). Fallback for charts without DOM. */\nglobalThis.DS_TOKENS=" + body + ";\n"


WIDE = {"app-shell", "topbar", "panel", "filter-bar", "kpi-strip", "table", "hero", "layout"}
RULES = "Reglas para la IA"  # nothing to look at: listed last, closed, without a demo


def component_html(name, c):
    """One showcase entry, built only from what `ds.py show` gives an AI."""
    esc = lambda text: html.escape(text, quote=False)
    demo = lambda code: f'<div class="x-demo">{re.sub(r"<(/?)main", r"<" + chr(92) + "1div", code)}</div>'
    demos = demo(c["html"]) if "html" in c else ""
    demos += "".join(f"<h4>{esc(label)}</h4>{demo(code)}" for label, code in c.get("variants", {}).items())
    facts = "".join(f"<dt>{label}</dt><dd>{esc(c[key])}</dd>" for key, label in
                    (("states", "Estados"), ("a11y", "Accesibilidad"), ("notes", "Notas")) if key in c)
    parts = [c["html"]] if "html" in c else []
    parts += [f"<!-- {label} -->\n{v}" for label, v in c.get("variants", {}).items()]
    if "js" in c:
        parts.append(f"<!-- JS -->\n{c['js']}")
    code = "\n\n".join(parts)
    more = (f"<dl>{facts}</dl>" if facts else "") + (f'<pre tabindex="0"><code>{esc(code)}</code></pre>' if code else "")
    if c["group"] == RULES:
        return (f'<details class="ds-accordion x-comp" id="c-{name}" data-component="{name}"><summary><span>{esc(c["title"])}</span><code>{name}</code></summary>'
                f'<div class="x-body"><p class="ds-muted">{esc(c["desc"])}</p><dl><dt>Úsalo para</dt><dd>{esc(c["use"])}</dd>'
                f'<dt>No lo uses para</dt><dd>{esc(c["avoid"])}</dd></dl>{more}</div></details>')
    return (f'<article class="ds-panel x-comp{" x-wide" if name in WIDE else ""}" id="c-{name}" data-component="{name}">'
            f'<div class="ds-panel-head"><h3>{esc(c["title"])}</h3><code>{name}</code></div><div class="x-body"><p class="ds-muted">{esc(c["desc"])}</p>{demos}'
            f'<dl><dt>Úsalo para</dt><dd>{esc(c["use"])}</dd><dt>No lo uses para</dt><dd>{esc(c["avoid"])}</dd></dl>'
            + (f'<details class="x-more"><summary class="ds-btn ds-btn--sm ds-btn--rect">Ver lo que lee la IA</summary>{more}</details>' if more else "")
            + "</div></article>")


def showcase_html(catalog, template):
    groups = {}
    for name, c in catalog.items():
        groups.setdefault(c["group"], []).append(component_html(name, c))
    sections = "\n".join(f'<section id="g-{i}" class="ds-col" aria-labelledby="g-{i}-t"><h2 id="g-{i}-t" class="ds-section-title">{g}</h2>\n'
                         + ('<p class="ds-muted">No son piezas que se vean: son instrucciones que la IA sigue en todas las páginas.</p>\n' if g == RULES else "") +
                         f'<div class="x-comps">\n' + "\n".join(items) + "\n</div></section>" for i, (g, items) in enumerate(groups.items()))
    nav = "".join(f'<a href="#g-{i}">{g}</a>' for i, g in enumerate(groups))
    # Snippets that start with `document.` are complete: the page runs the same code the AI copies.
    js = "\n".join("(() => {\n" + c["js"] + "\n})();" for c in catalog.values() if c.get("js", "").startswith("document."))
    for mark, text in (("<!-- ds:nav -->", nav), ("<!-- ds:components -->", sections), ("<!-- ds:count -->", str(len(catalog))),
                       ("/* ds:js */", js)):
        assert template.count(mark) == 1, mark
        template = template.replace(mark, text)
    return template.replace("<!doctype html>", "<!doctype html>\n<!-- Generated by scripts/build.py from catalog.json and showcase/template.html. Do not edit. -->", 1)


JS_LIMIT = 15_000
GZIP_TARGET = 5_000


def minify_core(source):
    """Whitespace-only minification for ds.js. Preserve line breaks for ASI."""
    lines = []
    for line in source.split("\n"):
        line = line.strip(" \t")
        if not line or line.startswith("//"):
            continue
        # Never silently trim significant indentation in a continued string.
        simple_template = r"[^`]*`(?:[^`$\\]|\$\{[\w.]+\})*`[^`]*"
        if line.endswith("\\") or ("`" in line and not re.fullmatch(simple_template, line)):
            raise ValueError("ds.js: use simple single-line literals for whitespace minification")
        lines.append(line)
    if not re.sub(r"/\*.*?\*/", "", "\n".join(lines), flags=re.S).strip():
        raise ValueError("ds.js: no executable content")
    return ("\n".join(lines) + "\n").encode("utf-8")


def check_budget(data):
    size = len(data)
    compressed = len(gzip.compress(data, compresslevel=9, mtime=0))
    print(f"ds.min.js: {size}/{JS_LIMIT} B, gzip: {compressed}/{GZIP_TARGET} B")
    if not data.strip() or size > JS_LIMIT:
        print("FAIL ds.min.js: empty or over budget")
        return False
    if size * 5 >= JS_LIMIT * 4:
        print("WARN ds.min.js: at least 80% of budget used")
    if compressed > GZIP_TARGET:
        print("WARN ds.min.js: above gzip target")
    return True


def minify_css(s):
    s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
    s = re.sub(r"\s+", " ", s)
    return re.sub(r"\s*([{};,>])\s*", r"\1", s).strip() + "\n"


def read_all(paths):
    return "\n".join(p.read_text(encoding="utf-8") for p in paths)


def copy_kit(outputs, target, whole):
    """Write the kit into an app, straight from the sources: no path to this computer stays in the app."""
    names = ["ds-kit.css", "ds-kit.js"] + (["ds.css", "ds.min.js", "ds-filters.js"] if whole else [])
    files = {name: outputs[name] for name in names}
    files["echarts.min.js"] = (ROOT.parent / "graficos/vendor/echarts.min.js").read_text(encoding="utf-8")
    files["DsChart.js"] = (ROOT / "vue/DsChart.js").read_text(encoding="utf-8")
    target.mkdir(parents=True, exist_ok=True)
    for name, text in files.items():
        (target / name).write_text(text, encoding="utf-8", newline="\n")
    print(f"OK kit en {target}:", ", ".join(files))
    print("Se carga en este orden: ds-kit.css, echarts.min.js, ds-kit.js. DsChart.js es solo para Vue. Para actualizarlo, repite el comando.")
    return 0


def build(strict=False, kit_to=None, whole=False):
    t = load()
    dist = ROOT / "dist"
    if not kit_to:
        dist.mkdir(exist_ok=True)
    css_files = sorted(p for p in (ROOT / "src" / "css").glob("0*.css"))
    fx = ROOT / "src" / "css" / "ds-fx.css"
    js = ROOT / "src" / "js" / "ds.js"
    filters = js.with_name("ds-filters.js")
    nav = ROOT / "src" / "js" / "ds-nav.js"
    charts = ROOT / "src" / "js" / "ds-charts.js"
    missing = [str(p.relative_to(ROOT)) for p in [js, nav, charts, filters, fx] if not p.exists()]
    if not css_files:
        missing.append("src/css/0*.css")
    if missing:
        print("WARN missing:", ", ".join(missing))
        if strict:
            return 1
    # Prepare and validate the full distribution before replacing any file.
    outputs = {}
    for src in (js, nav, charts, filters, fx):
        if src.exists():
            outputs[src.name] = src.read_text(encoding="utf-8")
    if js.exists():
        core = minify_core(outputs["ds.js"])
        if not check_budget(core):
            return 1
        outputs["ds.min.js"] = core.decode("utf-8")
    outputs["tokens.css"] = tokens_css(t)
    outputs["tokens.js"] = tokens_js(t)
    outputs["ds.css"] = LAYERS + "\n" + outputs["tokens.css"] + read_all(css_files)
    outputs["ds.min.css"] = minify_css(outputs["ds.css"])
    # One script and one style for BI pages: DS, filters, navigation and the approved charts.
    kit = ROOT.parent / "graficos" / "src"
    parts = [kit / n for n in ("charts.js", "patterns.js", "mount.js", "charts.css", "patterns.css")]
    if all(p.exists() for p in parts) and js.exists():
        charts = "\n".join([outputs["tokens.js"], outputs["ds-charts.js"], *(p.read_text(encoding="utf-8") for p in parts[:3])])
        # Charts for an app that keeps its DS version: own palette and sizes, and its globals untouched.
        outputs["ds-kit.js"] = ("(() => {\nconst kit = {}, own = globalThis.DSCharts, before = globalThis.ChartKit;\n" + charts.replace("globalThis.DS_TOKENS", "kit.DS_TOKENS")
                                + "\nif (own) globalThis.DSCharts = own;\nif (before) globalThis.ChartKit = { ...globalThis.ChartKit, ...before, mount: globalThis.ChartKit.mount, format: globalThis.ChartKit.format, types: globalThis.ChartKit.types };\n})();\n")
        outputs["ds-kit.css"] = kit_tokens(t) + tip_css() + read_all(parts[3:])
        outputs["ds-bi.js"] = "\n".join([outputs["ds.min.js"], outputs["ds-filters.js"], outputs["ds-nav.js"], charts])
        outputs["ds-bi.css"] = outputs["ds.css"] + "\n" + read_all(parts[3:])
    elif strict:
        print("FAIL missing graficos/src for ds-bi")
        return 1
    for name, text in outputs.items():
        if name.endswith(".js") and find_js_string_slashes(text, 1):
            raise ValueError(f"{name}: '//' inside a string literal (GAS unsafe)")
    if kit_to:
        return copy_kit(outputs, Path(kit_to), whole)
    catalog = ROOT / "catalog.json"
    template = ROOT / "showcase/template.html"
    files = {dist / name: text for name, text in outputs.items()}
    if catalog.exists() and template.exists():
        files[template.with_name("index.html")] = showcase_html(
            json.loads(catalog.read_text(encoding="utf-8")), template.read_text(encoding="utf-8"))
    for path, text in files.items():
        path.write_text(text, encoding="utf-8", newline="\n")
    sizes = {p.name: p.stat().st_size for p in sorted(dist.iterdir())}
    print("OK dist:", ", ".join(f"{k} {v}B" for k, v in sizes.items()))
    return 0


class AssetParser(HTMLParser):
    """Collect real asset tags, ignoring comments and strings inside scripts."""
    def __init__(self, page):
        super().__init__()
        self.page = page
        self.starts = [0] + [m.end() for m in re.finditer("\n", page)]
        self.edits = []
        self.core_seen = False

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if tag == "script":
            url = attr.get("src")
        elif tag == "link" and "stylesheet" in (attr.get("rel") or "").lower().split():
            url = attr.get("href")
        else:
            return
        if not url:
            return
        parts = urlsplit(url)
        if parts.scheme or parts.netloc:
            if tag == "script":
                raise ValueError(f"External script requires separate bundling: {url}")
            return
        name = Path(parts.path).name
        if name == "ds.js":
            name = "ds.min.js"
        if name in ("ds.min.js", "ds-bi.js"):
            if self.core_seen:
                raise ValueError("Duplicate DS core")
            self.core_seen = True
        assets = {"script": {"ds.min.js", "ds-filters.js", "ds-charts.js", "ds-nav.js", "tokens.js", "ds-bi.js", "ds-kit.js", "echarts.min.js"},
                  "link": {"ds-bi.css", "ds-kit.css", "ds.css", "ds.min.css", "ds-fx.css", "tokens.css"}}
        if name not in assets[tag]:
            raise ValueError(f"Bundle local dependency before inline: {url}")
        line, col = self.getpos()
        start = self.starts[line - 1] + col
        end = start + len(self.get_starttag_text())
        home = ROOT.parent / "graficos" / "vendor" if name == "echarts.min.js" else ROOT / "dist"
        text = (home / name).read_text(encoding="utf-8")
        if tag == "script":
            close = re.match(r"\s*</script\s*>", self.page[end:], re.I)
            if not close or attr.get("type") == "module" or "async" in attr or "defer" in attr:
                raise ValueError(f"Expected an empty classic script tag: {url}")
            end += close.end()
            text = re.sub(r"</script", lambda m: r"<\/script", text, flags=re.I)
            replacement = f"<script data-ds>{text}</script>"
        else:
            replacement = f"<style data-ds>{text}</style>"
        self.edits.append((start, end, replacement))


def inline(src, dst):
    raw = Path(src).read_bytes().decode("utf-8")
    eol = "\r\n" if raw.count("\r\n") * 2 > raw.count("\n") else "\n"  # keep the file's own line ends
    page = raw.replace("\r\n", "\n")
    parser = AssetParser(page)
    parser.feed(page)
    parser.close()
    for start, end, replacement in reversed(parser.edits):
        page = page[:start] + replacement + page[end:]
    Path(dst).write_text(page, encoding="utf-8", newline=eol)
    print("OK inline:", dst, len(page), "B")
    return 0


def main():
    a = sys.argv[1:]
    if a and a[0] == "inline" and len(a) == 3:
        sys.exit(inline(a[1], a[2]))
    if a and a[0] == "kit" and (len(a) == 2 or a[2:] == ["--ds"]) and not a[1].startswith("-"):
        sys.exit(build(kit_to=a[1], whole="--ds" in a))
    if a not in ([], ["--strict"]):
        print(__doc__)
        sys.exit(2)
    sys.exit(build("--strict" in a))

if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as error:
        sys.exit(f"FAIL {error}")
