#!/usr/bin/env python3
"""Draws data/flower.svg, the picture the film is about, the way a drawing program saves it: a style on each path, an id on
each object, eight decimals. petals() is also what build_film.py animates, so the flower in the film is the flower in the file."""
import math, pathlib

GOLD = math.pi * (3 - math.sqrt(5))
SIZE, MID, COUNT = 1000, 500, 96
RAMP = [(0.0, (58, 4, 20)), (0.25, (120, 8, 38)), (0.55, (190, 18, 60)), (0.8, (225, 29, 72)), (1.0, (251, 113, 133))]

def shade(k, light=1.0):
    for (a, c), (b, d) in zip(RAMP, RAMP[1:]):
        if k <= b:
            m = (k - a) / (b - a)
            return "#%02x%02x%02x" % tuple(max(0, min(255, round((p + (q - p) * m) * light))) for p, q in zip(c, d))
    return "#fb7185"

def petals():
    """From the outside in: angle, where it starts, how long and wide it is, and its two halves as paths around 0, 0."""
    out = []
    for i in range(COUNT - 1, -1, -1):
        k = math.sqrt((i + 0.5) / COUNT)
        a, start, long = i * GOLD, 9 * k, 70 + 380 * k ** 1.15
        w = long * (0.30 - 0.07 * k)
        c, s = math.cos(a), math.sin(a)
        def at(u, v): return (c * u - s * v, s * u + c * v)
        base, tip = at(start, 0), at(start + long, 0)
        def side(sign): return at(start + long * 0.28, sign * w * 1.05), at(start + long * 0.80, sign * w * 0.98)
        l1, l2 = side(-1); r1, r2 = side(1); m1, m2 = at(start + long * 0.35, w * 0.10), at(start + long * 0.70, -w * 0.06)
        out.append({"i": i, "k": k, "tip": tip, "fill": shade(k), "dark": shade(max(k - 0.30, 0), 0.92),
                    "whole": [("M", base), ("C", l1, l2, tip), ("C", r2, r1, base)], "half": [("M", base), ("C", m1, m2, tip), ("C", r2, r1, base)]})
    return out

def path(steps, dx=0.0, dy=0.0, scale=1.0, digits=8, gap=","):
    """The steps as the text of a `d`."""
    n = lambda p: f"{p[0] * scale + dx:.{digits}f}{gap}{p[1] * scale + dy:.{digits}f}"
    return " ".join(s[0] + " " + " ".join(n(p) for p in s[1:]) for s in steps) + " Z"

if __name__ == "__main__":
    o = ['<?xml version="1.0" encoding="UTF-8" standalone="no"?>', "<!-- Created for the fleam film -->",
         f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" id="flower" width="{SIZE}" height="{SIZE}" viewBox="0 0 {SIZE} {SIZE}">',
         '  <title id="title1">Flower</title>', '  <defs id="defs1"></defs>', '  <g id="layer1" style="display:inline;opacity:1">']
    for p in petals():
        for name in ("whole", "half"):
            colour = p["fill"] if name == "whole" else p["dark"]
            o += [f'    <path', f'       id="petal-{p["i"]}-{name}"', f'       style="fill:{colour};fill-opacity:1;fill-rule:nonzero;stroke:none;stroke-width:1.00000000"', f'       d="{path(p[name], MID, MID)}" />']
    o += ["  </g>", "</svg>", ""]
    (pathlib.Path(__file__).resolve().parent / "data/flower.svg").write_text("\n".join(o))
