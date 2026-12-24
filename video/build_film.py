#!/usr/bin/env python3
"""Writes the launch film of fleam: data/film.json for Arteria, from this script and measured figures. See STORYBOARD.md.

  python3 build_film.py        ARTERIA=/path/to/arteria changes the engine it asks for sizes

120 beats a minute: a beat is 0.5 s. sound/score.py reads the times from sound/cues.json, which this script writes too."""
import difflib, json, os, pathlib, subprocess
import flower

here = pathlib.Path(__file__).resolve().parent
root = here.parent
B = 0.5
NIGHT, PAPER, SLATE, RED, ROSE, GREY = "#0d1117", "#f8fafc", "#0f172a", "#e11d48", "#fb7185", "#8b98ab"

# ---------------------------------------------------------------- figures: measured, never typed in here

bench = json.loads((root / "bench/results.json").read_text())
FLEAM, OXVG, SVGO = (bench["time"]["corpus, 1 threads"][k] / 1000 for k in ("fleam", "oxvg", "svgo"))
FASTER = int(SVGO / FLEAM + 0.05)
FILES = 1290
SIZE = bench["size"]["fleam command"]["raw"] / 1e6

subprocess.run(["python3", here / "flower.py"], check=True)
subprocess.run([root / "build/fleam", "-q", here / "data/flower.svg", "-o", here / "data/flower.min.svg"], check=True)
before, after = ((here / f"data/{n}.svg").read_text() for n in ("flower", "flower.min"))

# ---------------------------------------------------------------- the file as a wall of letters, in two layers: what stays and what goes

COLS, ROWS = 100, 25
def wall():
    """The first letters of the file, wrapped as the film shows them, with the ones fleam takes out on a sheet of their own."""
    src, dst = before[:9000], after[:9000]
    stays = [False] * len(src)
    for a, _, n in difflib.SequenceMatcher(None, src, dst, autojunk=False).get_matching_blocks():
        for i in range(a, a + n): stays[i] = True
    lines_k, lines_c = [[]], [[]]
    for ch, s in zip(src, stays):
        # line breaks and indents are left out, so that the wall has no holes
        if ch == "\n" or (ch == " " and lines_k[-1][-1:] == [" "] and lines_c[-1][-1:] == [" "]): continue
        if len(lines_k[-1]) == COLS: lines_k.append([]); lines_c.append([])
        lines_k[-1].append(ch if s else " "); lines_c[-1].append(" " if s else ch)
        if len(lines_k) > ROWS: break
    full = lambda ls: "\n".join("".join(x).ljust(COLS, " ") for x in ls[:ROWS])
    return full(lines_k), full(lines_c)
KEEP, CUT = wall()

# ---------------------------------------------------------------- helpers

cues, scenes, clock = [], [], 0.0
def r(x): return round(x, 4)
def cue(at, what, **more): cues.append({"at": r(at), "what": what, **more})
def text(s, x, y, size, color, weight=760, anchor="center", **more):
    return {"type": "text", "text": s, "font": "flex", "weight": weight, "size": size, "letterSpacing": -0.02, "anchor": anchor, "x": x, "y": y, "color": color, **more}
def rise(by="word", stagger=0.06, duration=0.4): return {"type": "rise", "by": by, "stagger": stagger, "duration": duration}
def letters(source, colors, *formula, **more):
    return {"type": "points", "text": source, "font": "mono-bold", "colors": colors, "formula": list(formula), **more}
def scene(name, beats, back, layers, **more):
    global clock
    scenes.append({"id": name, "duration": r(beats * B), "background": back, **more, "layers": [x for x in layers if x]})
    at = clock; clock += beats * B
    return at

def shifted(d, dx, dy, s):
    """The two shapes of the logo, moved and scaled into the frame."""
    return " ".join(tok if isinstance(tok, str) else " ".join(f"{(p * s + (dx, dy)[i % 2]):.2f}" for i, p in enumerate(tok)) for tok in d)
BLADE = ["M", (-104, -166), "L", (104, -166), "L", (78, -124), "L", (44, -124), "L", (0, -46), "L", (-44, -124), "L", (-78, -124), "Z"]   # its tip at 0, -46
DROP = ["M", (0, -34), "C", (0, -34, -30, -3, -30, 14), "C", (-30, 30.6, -16.6, 44, 0, 44), "C", (16.6, 44, 30, 30.6, 30, 14), "C", (30, -3, 0, -34, 0, -34), "Z"]

GRID = "gx = (col - 49.5) * 19.2; gy = (row - 12) * 44"

# ================================================================ 1  the file, and the cut

def cut():
    hit = 2.5
    band = "quiet = max(smooth(66, 150, abs(gy)), smooth(780, 900, abs(gx)))"
    at = scene("cut", 11, NIGHT, [
        letters(KEEP, ["#33415c", "#9fb0c9", PAPER], GRID, band,
            "s = smooth(0, 1, suck * 1.7 - 0.7 * length(gx, gy) / 1100); k = s * s; turn1 = k * 2.4; ca = cos(turn1); sa = sin(turn1)",
            "x = (gx * ca - gy * sa) * (1 - k); y = (gx * sa + gy * ca) * (1 - k) + 20 * k; z = -0.00022 * gx * gx * (1 - k) + 50 * sin(gx / 260 + t * 1.3) * (1 - k) - 500 * k",
            "size = 32 * (1 - 0.6 * k)", "tone = 0.30 + 0.35 * hash(row, col) + 0.35 * lit",
            "light = 0.9 * mix(mix(1, quiet, veil), 1, lit) * mix(1, 0.20, dim * (1 - suck)) * smooth(1, 0.94, k)", 
            scale=1.27, animate={"rotateY": [[0, -11], [2.5, 7, "linear"], [2.56, 0, "out-cubic"], [5.5, -9, "linear"]], "rotateX": [[0, 9], [2.5, -3, "linear"], [5.5, 5, "linear"]], "suck": [[0, 0], [4.6, 0, "hold"], [5.45, 1, "in-quad"]], "lit": [[0, 0], [hit, 0, "hold"], [hit + 0.04, 1], [hit + 0.5, 0, "out-cubic"]],
                     "dim": [[0, 0], [hit + 0.1, 0, "hold"], [hit + 0.5, 1]], "veil": [[0, 1], [hit, 1, "hold"], [hit + 0.1, 0]]}),
        letters(CUT, ["#4a5b78", "#66789a", RED, "#ff5d7a"], GRID, band,
            # each letter goes red in its own time, and falls when the blade is in: first the ones close to it
            "h = hash(row, col); red = smooth(0, 0.12, bleed - h * 0.8 - 0.0002 * abs(gx))",
            "late = 0.00030 * length(gx, gy) + 0.10 * hash(col, row, 3); f = max(fall - late, 0)",
            "side = (hash(row, col, 5) - 0.5) * 260 + sign(gx) * 60; x = gx + side * f; y = gy + 40 * f - 330 * (h - 0.3) * f + 1750 * f * f; z = -0.00022 * gx * gx + 50 * sin(gx / 260 + t * 1.3) + (hash(col, row, 9) - 0.25) * 1500 * f",
            "turn = (h - 0.5) * 500 * f; size = 32", "tone = mix(0.33 * h, 0.66 + 0.34 * h, red)",
            "light = mix(0.9, 1.25, red) * mix(1, quiet, veil)",
            motionBlur=0.6, end=4.4,
            scale=1.27, animate={"rotateY": [[0, -11], [2.5, 7, "linear"], [2.56, 0, "out-cubic"], [5.5, -9, "linear"]], "rotateX": [[0, 9], [2.5, -3, "linear"], [5.5, 5, "linear"]], "bleed": [[0, 0], [0.85, 0, "hold"], [2.1, 1.25, "linear"]], "fall": [[0, 0], [hit, 0, "hold"], [hit + 1.8, 1.8, "linear"]], "veil": [[0, 1], [hit, 1, "hold"], [hit + 0.1, 0]]}),
        {**text(["SVGs carry ", {"text": "dead weight.", "color": ROSE}], 960, 540, 134, PAPER), "end": hit, "motionBlur": 0, "animate": {"scale": [[0, 1.05], [hit, 1.0, "linear"]]}},
        # the blade comes down between two frames, and everything it was holding lets go
        {"type": "rect", "x": 960, "y": 540, "w": 1920, "h": 1080, "fill": PAPER, "start": hit, "end": hit + 0.2, "check": False, "animate": {"opacity": [[hit, 0.85], [hit + 0.2, 0, "out-quad"]]}},
        {"type": "group", "start": hit - 0.13, "motionBlur": 0.7, "check": False, "layers": [
            {"type": "path", "d": shifted(BLADE, 960, 560, 3.0), "fill": PAPER}],
         "animate": {"y": [[hit - 0.13, -760], [hit, 0, "in-quad"], [hit + 0.08, 22, "out-quad"], [hit + 0.4, 0, "in-out-sine"], [4.75, 0, "hold"], [5.2, -760, "in-cubic"]]}},
        {**text("fleam", 960, 700, 190, PAPER, 800), "start": hit + 0.45, "end": 4.85, "enter": rise("char", 0.035), "exit": {"type": "fade", "duration": 0.2}},
        {**text(["a blade for letting ", {"text": "blood.", "color": ROSE}], 960, 838, 72, "#cbd5e1", 520), "start": hit + 0.85, "end": 4.85, "enter": rise(), "exit": {"type": "fade", "duration": 0.2}},
        # one drop is left where the tip was. It carries the picture into the next shot
        {"type": "path", "d": shifted(DROP, 960, 540, 1.0), "fill": RED, "start": 4.7, "check": False, "pivot": [960, 552], "animate": {"scale": [[4.7, 0], [5.2, 2.2, "out-back"], [5.5, 3.0, "in-quad"]]}},
    ], motionBlur=0.4, post={"bloom": 0.25, "bloomRadius": 40, "bloomFrom": 0.6, "animate": {"aberration": [[0, 0], [hit, 0, "hold"], [hit + 0.02, 16], [hit + 0.3, 0, "out-cubic"]]}})
    cue(at, "open"); cue(at + 0.85, "bleed", d=1.25); cue(at + hit, "cut"); cue(at + hit + 0.45, "name"); cue(at + 4.6, "suck", d=0.9)

# ================================================================ 2  the same picture

def petals(grown=True, deep=300):
    """The flower of the file, petal by petal. The inner ones stand nearer to the eye, so that it has volume when it turns."""
    layers = []
    for p in flower.petals():
        t0 = 0.0 + 0.95 * p["k"] ** 1.3
        grow = {"start": r(max(t0 - 0.05, 0)), "animate": {"scale": [[r(t0 - 0.05), 0.02], [r(t0 + 0.75), 1, "out-back"]], "rotate": [[r(t0 - 0.05), -110], [r(t0 + 0.95), 0, "out-expo"]]}} if grown else {}
        layers.append({"type": "group", "pivot": [0, 0], "z": r(deep * (1 - p["k"])), "check": False, **grow,
                       "layers": [{"type": "path", "d": flower.path(p[k], digits=2, gap=" "), "fill": p[c], "pivot": [0, 0], "x": 0, "y": 0} for k, c in (("whole", "fill"), ("half", "dark"))]})
    return layers

def bloom():
    beats, cx, s = 9, 1415, 0.90
    at = scene("bloom", beats, PAPER, [
        # it opens so close that it fills the frame, and the camera backs away from it
        {"type": "group", "pivot": [0, 0], "check": False, "layers": petals(),
         "animate": {"y": [[0, 560], [0.6, 760, "in-out-sine"], [1.45, 740], [2.2, 540, "in-out-expo"]], "x": [[0, 960], [1.45, 960, "hold"], [2.2, cx, "in-out-expo"]], "scale": [[0, 5.2], [0.9, 2.5, "out-quad"], [1.45, 2.1, "linear"], [2.2, s, "in-out-expo"], [4.5, s * 1.05, "linear"]],
                     "rotate": [[0, -80], [1.45, -14, "out-quad"], [2.2, 0, "in-out-cubic"], [4.5, 16, "linear"]],
                     "rotateX": [[0, 0], [0.6, 34, "in-out-sine"], [1.45, 40], [2.4, 0, "in-out-cubic"], [4.5, -12, "in-out-sine"]], "rotateY": [[1.45, 0], [2.4, -20, "in-out-cubic"], [4.5, 16, "in-out-sine"]]}},
        {**text("Same picture.", 110, 470, 118, SLATE, 800, "left"), "start": 1.95, "enter": rise()},
        {**text([f"{len(before) / 1000:.1f} KB"], 110, 610, 70, "#64748b", 560, "left"), "start": 2.35, "enter": rise()},
        {"type": "path", "d": "M108 612 H372", "stroke": RED, "strokeWidth": 9, "start": 2.85, "check": False, "animate": {"trimEnd": [[2.85, 0], [3.05, 1, "out-expo"]]}},
        {**text([f"{len(after) / 1000:.1f} KB"], 410, 610, 70, RED, 800, "left"), "start": 2.95, "enter": {"type": "pop", "duration": 0.35}},
    ], transition={"type": "iris", "duration": 0.35, "ease": "out-cubic"}, motionBlur=0.3)
    cue(at, "bloom"); cue(at + 1.95, "line"); cue(at + 2.85, "strike"); cue(at + 2.95, "less")

# ================================================================ 3  the race, in real time

def race():
    """A sunflower for each program, with a seed for each file. A seed lights up when its file is done, at the speed that was measured."""
    go, beats, R = 0.5, 12, 262
    def head(x, secs, colors, alive):
        return {"type": "points", "count": FILES, "x": x, "y": 535, "colors": colors, "formula": [
            f"k = sqrt((i + 0.5) / {FILES}); a = i * {flower.GOLD:.9f} + t * 0.10; rad = {R} * k",
            f"since = t - {go} - (i + 1) / {FILES} * {secs:.4f}; on = since > 0 ? 1 : 0; pop = on * exp(-max(since, 0) * 7)",
            f"beat = on * {alive} * (0.5 + 0.5 * sin(k * 15 - (t - {go}) * 5.5)); lift = 1 + 0.05 * beat + 0.10 * pop",
            "x = rad * cos(a) * lift; y = rad * sin(a) * lift; z = 60 * pop + 26 * beat",
            "tone = on * (0.45 + 0.35 * k + 0.2 * beat); light = mix(0.42, 1.4, on) + pop * 0.9; size = mix(3.6, 4.6 + 8.2 * k, on) + 5 * pop + 3.0 * beat * k"]}
    won, second = go + FLEAM, go + OXVG
    def label(name_, x, secs, color, done):
        run = secs if done else beats * B - go
        return [text(name_, x, 868, 62, PAPER, 780), {**text("{value} s", x, 956, 74, color, 780), "decimals": 2, "motionBlur": 0,
                "animate": {"value": [[go, 0], [r(go + run), r(run), "linear"]], **({"scale": [[r(go + run), 1], [r(go + run + 0.08), 1.25, "out-cubic"], [r(go + run + 0.4), 1, "out-cubic"]]} if done else {})}}]
    white = ["#475569", "#cbd5e1", PAPER]
    at = scene("race", beats, NIGHT, [
        {**text([f"{FILES} SVGs. ", {"text": "Real time.", "color": GREY}], 960, 130, 96, PAPER), "end": 1.75, "exit": {"type": "up", "duration": 0.2}, "animate": {"scale": [[0, 1.04], [0.5, 1, "out-expo"]]}},
        {**text([{"text": f"{FASTER}×", "color": ROSE}, " faster than SVGO."], 960, 130, 104, PAPER, 800), "start": 1.75, "end": r(second + 0.1), "enter": rise(duration=0.35), "exit": {"type": "up", "duration": 0.2}},
        {**text([{"text": f"{OXVG / FLEAM:.1f}×", "color": ROSE}, " faster than oxvg."], 960, 130, 104, PAPER, 800), "start": r(second + 0.1), "enter": rise(duration=0.35)},
        head(340, FLEAM, ["#475569", RED, "#ff4d6d"], 1), head(960, OXVG, white, 0.5), head(1580, SVGO, white, 0.5),
        *label("fleam", 340, FLEAM, ROSE, True), *label("oxvg", 960, OXVG, "#cbd5e1", True), *label("SVGO", 1580, SVGO, "#cbd5e1", False),
        {**text(f"of {SVGO:.2f} s", 1580, 1026, 46, GREY, 520), "start": 2.4, "check": False, "enter": {"type": "fade", "duration": 0.3}},
    ], post={"bloom": 0.45, "bloomRadius": 40, "bloomFrom": 0.45})
    cue(at, "race"); cue(at + go, "go", d=r(FLEAM)); cue(at + won, "won"); cue(at + 1.75, "faster"); cue(at + second, "second")

# ================================================================ 4  the same bytes

def same():
    """What fleam wrote, minus what SVGO wrote: the two flowers turn into each other, and where they agree there is nothing left."""
    meet = 2.0
    def one_(sign):
        return {"type": "group", "pivot": [0, 0], "x": 960, "y": 540, "check": False, "end": r(meet + 0.05), "layers": petals(False, 0), **({"blend": "difference"} if sign > 0 else {}),
                "animate": {"rotate": [[0, sign * 74], [meet, 0, "in-out-cubic"]], "scale": [[0, 2.6], [meet, 1.75, "in-out-sine"]]}}
    at = scene("same", 9, "#000000", [
        one_(-1), one_(1),
        {**text("fleam − SVGO", 960, 540, 134, PAPER, 800), "check": False, "end": meet},
        {**text(["fleam − SVGO = ", {"text": "0 bytes", "color": ROSE}], 960, 500, 134, PAPER, 800), "start": r(meet + 0.115)},
        {**text(f"The same output, on {FILES} of {FILES} files.", 960, 650, 66, "#94a3b8", 520), "start": r(meet + 0.6), "enter": rise()},
    ], post={"bloom": 0.3, "bloomRadius": 40, "bloomFrom": 0.4})
    cue(at, "slide", d=meet); cue(at + meet, "zero"); cue(at + meet + 0.6, "line")

# ================================================================ 5  how small it is, and the name

LIQUID = [   # a wet drop of blood: its height gives the way it faces, and that gives the light
    "wide(b) { s1 = sat((b / R + 1.45) / 2.45); return R * 2.55 * pow(s1, 1.7) * pow(1 - s1, 0.5) * (1 + 0.05 * shake * sin(b / R * 5 + t * 24)) }",
    "high(p, b) { W = wide(b); return W > 1 ? pow(max(W * W - p * p, 0), 0.5) : 0 }",
    "e = 1.5; nx = (high(x - e, y) - high(x + e, y)) / (2 * e); ny = (high(x, y - e) - high(x, y + e)) / (2 * e); l = 1 / length(nx, ny, 1); nx *= l; ny *= l; nz = l",
    "lit = sat(-0.35 * nx - 0.55 * ny + 0.72 * nz); spot = pow(sat(-0.52 * nx - 0.50 * ny + 0.69 * nz), 60); rim = pow(1 - nz, 3)",
    "r = 0.42 + 0.48 * lit + spot + 0.10 * rim; g = 0.02 + 0.09 * lit + spot * 0.95 + 0.10 * rim; b = 0.08 + 0.19 * lit + spot * 0.95 + 0.14 * rim",
    "a = smooth(-1, 1, wide(y) - abs(x))"]

def small():
    hit = 0.5
    at = scene("small", 6, "#14020a", [
        # a sea of blood, and one drop that sets it moving
        {"type": "points", "count": 420000, "x": 960, "y": 690, "colors": ["#2a0210", "#8f0f31", RED, "#ff8fa3", "#fff1f2"], "rotateX": -20, "check": False, "formula": [
            "x = (r1 - 0.5) * 3800; z = (r2 - 0.62) * 3000; d = length(x, z)",
            f"T = max(t - {hit}, 0); front = T * 900; in_ = smooth(front + 40, front - 160, d)",
            "ring = in_ * cos(d / 34 - T * 15) * exp(-d / 900) * exp(-T * 0.5); swell_ = 16 * noise(x / 420, z / 420, t * 0.5) + 5 * noise(x / 90, z / 90, t)",
            "slope = in_ * sin(d / 34 - T * 15) * exp(-d / 900) * exp(-T * 0.5) * (z / max(d, 40))",
            "y = -95 * ring - swell_ - 210 * exp(-d * d / 2600) * exp(-T * 5) * sin(T * 11)",
            "tone = 0.26 + 0.62 * sat(slope) + 0.35 * sat(ring) * sat(ring) + 0.006 * swell_; light = 1.7 * smooth(2100, 500, d) * smooth(900, 300, z); size = 2.4"]},
        {"type": "pixels", "x": 960, "skip": 8, "w": 420, "h": 520, "formula": LIQUID, "check": False, "end": hit,
         "animate": {"y": [[0, 60], [hit, 660, "in-quad"]], "R": [[0, 92], [hit, 84]], "shake": [[0, 0.8], [hit, 0.8]]}},
        {**text(f"{SIZE:.1f} MB.", 960, 270, 250, PAPER, 840), "start": 0.55, "enter": rise("char", 0.03, 0.4)},
        {**text("One file. No Node.js.", 960, 452, 84, "#fda4af", 600), "start": 1.0, "enter": rise()},
    ], post={"bloom": 0.35, "bloomRadius": 44, "bloomFrom": 0.5, "vignette": 0.3}, camera={"animate": {"z": [[0, 0], [3, 120, "linear"]]}})
    cue(at + hit, "drip"); cue(at + 1.0, "line")

def name():
    land, k = 1.05, 1.55
    at = scene("name", 11, NIGHT, [
        {"type": "group", "check": False, "motionBlur": 0.6, "layers": [{"type": "path", "d": shifted(BLADE, 960, 372, k), "fill": PAPER}],
         "animate": {"y": [[0, -420], [0.3, 0, "in-quad"], [0.36, 12, "out-quad"], [0.6, 0, "in-out-sine"]]}},
        {"type": "path", "d": shifted(DROP, 960, 372, k), "fill": RED, "start": 0.3, "check": False, "pivot": [960, 320],
         "animate": {"scale": [[0.3, 0], [0.75, 1, "spring"]]}},
        # the letters that are left of the file gather, and are the word
        {"type": "particles", "x": 960, "y": 600, "form": {"text": "fleam", "font": "flex", "weight": 820, "size": 230, "grid": 6}, "size": [4, 7], "spread": [2300, 1300], "swirl": 3, "colors": [PAPER, PAPER, "#cbd5e1", ROSE],
         "end": 1.12, "check": False, "animate": {"progress": [[0, 0], [1.05, 1, "in-out-cubic"]], "opacity": [[0, 0], [0.2, 1], [1.0, 1], [1.12, 0]]}},
        {**text("fleam", 960, 600, 230, PAPER, 820), "start": 0.95, "animate": {"opacity": [[0.95, 0], [1.1, 1]], "scale": [[1.05, 1], [1.13, 1.05, "out-cubic"], [1.5, 1, "out-cubic"]]}},
        {**text(f"SVGO’s output, {FASTER}× faster.", 960, 770, 80, "#e2e8f0", 600), "start": 1.45, "enter": rise()},
        {**text(["Open source · ", {"text": "github.com/regueiroangel/fleam", "color": ROSE}], 960, 900, 54, GREY, 560), "start": 2.2, "enter": rise()},
    ], motionBlur=0.3, post={"bloom": 0.2, "bloomRadius": 40, "bloomFrom": 0.6, "animate": {"aberration": [[0, 0], [0.3, 0, "hold"], [0.32, 10], [0.6, 0, "out-cubic"]]}})
    cue(at + 0.3, "stamp"); cue(at + land, "title"); cue(at + 1.45, "line"); cue(at + 2.2, "line")

for part in (cut, bloom, race, same, small, name): part()

film = {"//": "Written by build_film.py", "size": [1920, 1080], "fps": 60, "scenes": scenes}
if (here / "sound/score.wav").exists(): film["audio"] = [{"src": "../sound/score.wav"}]
(here / "data/film.json").write_text(json.dumps(film, ensure_ascii=False, indent=1) + "\n")
(here / "sound").mkdir(exist_ok=True)
(here / "sound/cues.json").write_text(json.dumps({"beat": B, "length": r(clock), "cues": sorted(cues, key=lambda c: c["at"])}, indent=0) + "\n")
print(f"{len(scenes)} scenes, {clock:.1f} s; {len(before)} -> {len(after)} bytes; {FASTER}x; cut {sum(c not in ' \n' for c in CUT)} of {sum(c not in ' \n' for c in CUT + KEEP)} letters")
