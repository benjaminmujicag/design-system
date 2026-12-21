"""AI-facing CLI. Python stdlib only.

  python scripts/ds.py find <text>      -> matching components (name, one line)
  python scripts/ds.py show <name>      -> one component card (html, states, a11y)
  python scripts/ds.py lint <file.html> [other.html ...] -> exit 1 on violations
"""
import json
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


def norm(s):
    plain = "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", plain)


def find(q):
    words = norm(q).split()
    hits = []
    for name, c in catalog().items():
        hay = norm(name + " " + c.get("title", "") + " " + c.get("desc", "") + " " + " ".join(c.get("alias", [])))
        score = sum(w in hay for w in words)
        if score:
            legacy = c.get("status") == "legacy"
            hits.append((score - legacy * 10, name, f"[legacy: usar {c['instead']}] {c['desc']}" if legacy else c.get("desc", "")))
    for _, name, desc in sorted(hits, key=lambda h: (-h[0], h[1]))[:8]:
        out(f"{name}: {desc}")
    return 0 if hits else 1


def show(name):
    c = catalog().get(name)
    if not c:
        out("not found: " + name)
        return 1
    out(json.dumps({k: v for k, v in c.items() if k not in ("html", "variants", "js")}, ensure_ascii=False, indent=1))
    for label, code in (("HTML", c.get("html")), *c.get("variants", {}).items(), ("JS", c.get("js"))):
        if code:
            out(f"\n--- {label}\n{code}")
    return 0


def defined_classes():
    files = [ROOT / "dist" / n for n in ("ds.css", "ds-fx.css")]
    if not files[0].exists():
        return None
    return set(re.findall(r"\.(ds-[\w-]+)", "".join(f.read_text(encoding="utf-8") for f in files if f.exists())))


def defined_tokens():
    f = ROOT / "dist" / "tokens.css"
    if not f.exists():
        return None
    return set(re.findall(r"(--ds-[\w-]+)\s*:", f.read_text(encoding="utf-8")))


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


def lint(path):
    target = Path(path)
    if target.is_dir():
        skip = {"node_modules", "dist", ".git", "__pycache__"}
        skip_css = {"ds.css", "ds.min.css", "ds-fx.css", "tokens.css"}
        files = []
        for f in sorted(target.rglob("*")):
            if not f.is_file() or any(part in skip for part in f.parts):
                continue
            if f.suffix.lower() in (".vue", ".html", ".htm") or (f.suffix.lower() == ".css" and f.name not in skip_css):
                files.append(f)
        errs = []
        for f in files:
            rel = f.relative_to(target).as_posix()
            errs.extend(lint_one(f, prefix=f"{rel}: "))
    elif target.is_file():
        errs = lint_one(target, prefix=f"{target}: ")
    else:
        errs = [f"Missing path: {target}"]
    for e in errs:
        out("LINT " + e)
    out(f"{len(errs)} issue(s)")
    return 1 if errs else 0


if __name__ == "__main__":
    a = sys.argv[1:]
    cmd = {"find": lambda: find(" ".join(a[1:])), "show": lambda: show(a[1]) if len(a) > 1 else 2, "lint": lambda: max((lint(path) for path in a[1:]), default=2)}
    sys.exit(cmd[a[0]]() if a and a[0] in cmd else (out(__doc__.strip()) or 2))
