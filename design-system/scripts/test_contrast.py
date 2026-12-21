"""WCAG contrast check over tokens.json pairs, light + dark + brands. Exit 1 on failure."""
import re
import sys
from build import load, resolved_theme, resolved_brands

T = load()


def parse(v):
    v = v.strip()
    if v.startswith("#"):
        h = v[1:]
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (1.0,)
    m = re.match(r"rgba?\(([^)]+)\)", v)
    n = [float(x) for x in m.group(1).split(",")]
    return (n[0], n[1], n[2], n[3] if len(n) > 3 else 1.0)


def over(fg, bg):
    a = fg[3]
    return tuple(fg[i] * a + bg[i] * (1 - a) for i in range(3)) + (1.0,)


def lum(c):
    def ch(x):
        x /= 255
        return x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2])


def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


fails = 0
checks = 0
for theme in ("light", "dark"):
    tk = resolved_theme(T, theme)
    for pair in T["contrast"]:
        fg, bg, need = pair[0], pair[1], pair[2]
        base = parse(tk[pair[3] if len(pair) > 3 else "bg"])
        bgc = over(parse(tk[bg]), base)
        r = ratio(over(parse(tk[fg]), bgc), bgc)
        checks += 1
        if r + 1e-9 < need:
            fails += 1
            print(f"FAIL {theme}: {fg} on {bg} = {r:.2f} < {need}")
    for key in (f"cat-{index}" for index in range(1, 7)):
        checks += 1
        r = ratio(parse(tk[key]), parse(tk["elevated"]))
        if r < 3:
            fails += 1
            print(f"FAIL {theme}: {key} on elevated = {r:.2f} < 3")
for name, b in resolved_brands(T).items():
    for label, fg, bg, need, base in (("on/color", b["on"], b["color"], 4.5, None), ("text/bg", b["text"], resolved_theme(T, "light")["elevated"], 4.5, None)):
        r = ratio(parse(fg), parse(bg))
        checks += 1
        if r + 1e-9 < need:
            fails += 1
            print(f"FAIL brand {name} {label} = {r:.2f} < {need}")
print(f"{checks - fails}/{checks} pairs ok")
sys.exit(1 if fails else 0)
