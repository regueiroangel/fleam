#!/usr/bin/env python3
"""The score of the fleam film. Everything is worked out here with numpy: no samples, no presets. Released as CC0.

  python3 score.py            reads ../src/timeline.json, writes ../public/score.wav

The instruments and the desk come from Arteria's own score (github.com/regueiroangel/arteria, video/sound/score.py, CC0).
D minor at 120 beats a minute. The times come from the timeline of the film, so a picture that moves takes its sound with it."""
import json, pathlib, sys, wave
import numpy as np

video = pathlib.Path(__file__).resolve().parent.parent
sheet = json.loads((video / "src" / "timeline.json").read_text())
CUES, BEAT, T = sheet["cues"], sheet["beat"], sheet["length"]
BAR, S16 = 4 * BEAT, BEAT / 4
def when(what): return [c["at"] for c in CUES if c["what"] == what]
def one(what): return when(what)[0]

SR = 48000
N = int(round(T * SR))
rng = np.random.default_rng(3)
BUSES = ("drums", "bass", "music", "lead", "fx", "near", "hall", "room", "echo")
bus = {k: np.zeros((N, 2)) for k in BUSES}

# ---------------------------------------------------------------- the desk

def tt(d): return np.arange(int(d * SR)) / SR
def hz(m): return 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)
def two(s): return np.stack([s, s], 1) if s.ndim == 1 else s
def put(where, s, at, vol=1.0, pan=0.0, hall=0.0, room=0.0, echo=0.0):
    """Lays a sound on a bus. `at` is where it begins, -1 to 1 is left to right."""
    i, s = int(round(at * SR)), two(s)
    if i < 0: s, i = s[-i:], 0
    s = s[:max(0, N - i)]
    if not len(s): return
    g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.4142 * vol
    s = s * g
    bus[where][i:i + len(s)] += s
    for name, v in (("hall", hall), ("room", room), ("echo", echo)):
        if v: bus[name][i:i + len(s)] += s * v
def back(s, at, *a, **k): put(a[0], s, at - len(s) / SR, *a[1:], **k)   # so that it ends at `at`

def env(d, a=0.005, r=0.05, hold=None):
    t = tt(d); return np.clip(t / a, 0, 1) * np.clip((d - t) / r, 0, 1)
def curve(d, *keys):
    """A line through (second, value)."""
    return np.interp(tt(d), [k[0] for k in keys], [k[1] for k in keys])
def noise(d): return rng.standard_normal(int(d * SR))
def drive(x, k): return np.tanh(x * k) / np.tanh(k)

def spectrum(x, gain, size=2048):
    """Filters that move: `gain(t, f)` says how much of each frequency passes at each moment."""
    if x.ndim == 2: return np.stack([spectrum(x[:, 0], gain, size), spectrum(x[:, 1], gain, size)], 1)
    hop = size // 4; w = np.hanning(size + 1)[:-1]
    y = np.concatenate([np.zeros(size), x, np.zeros(size + hop)])
    k = (len(y) - size) // hop + 1
    f = np.fft.rfftfreq(size, 1 / SR); t = (np.arange(k) * hop - size / 2) / SR
    fr = np.lib.stride_tricks.sliding_window_view(y, size)[::hop][:k] * w
    fr = np.fft.irfft(np.fft.rfft(fr, axis=1) * gain(t[:, None], f[None, :]), size, axis=1) * w
    out = np.zeros(len(y))
    for j in range(4):
        part = fr[j::4]; out[j * hop:j * hop + part.size] += part.reshape(-1)
    return out[size:size + len(x)] / 1.5
def low(fc, q=0.0, steep=4):
    fc_ = fc if callable(fc) else (lambda t: fc)
    def g(t, f):
        c = np.maximum(fc_(t), 20); r = np.maximum(f, 1) / c
        return (1 + q * np.exp(-(np.log2(r) / 0.22) ** 2)) / np.sqrt(1 + r ** (2 * steep))
    return g
def high(fc, steep=3): return lambda t, f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1)) ** (2 * steep))
def band(lo, hi): a, b = high(lo), low(hi, 0, 3); return lambda t, f: a(t, f) * b(t, f)
def line(*keys): return lambda t: np.interp(t, [k[0] for k in keys], [k[1] for k in keys])
def glide(*keys): return lambda t: np.exp(np.interp(t, [k[0] for k in keys], [np.log(k[1]) for k in keys]))
def body(*peaks, floor=0.03):
    """The mouth or the wood a tone passes through: (frequency, width in octaves, height)."""
    return lambda t, f: floor + sum(h * np.exp(-(np.log2(np.maximum(f, 20) / p) / w) ** 2) for p, w, h in peaks)
AH = body((740, 0.22, 1.0), (1150, 0.18, 0.7), (2600, 0.16, 0.35), (3300, 0.15, 0.25))
OO = body((330, 0.30, 1.0), (760, 0.22, 0.35), (2400, 0.15, 0.06))
WOOD = body((220, 0.5, 0.9), (430, 0.35, 0.8), (900, 0.5, 0.45), (2300, 0.6, 0.35), floor=0.06)

# ---------------------------------------------------------------- the instruments
# The whole band plays low: a choir of men, cellos, horns, the left half of the piano. What is written high sounds an octave down.

def deep(ms, top=64): return sorted({m - 12 if m > top else m for m in ms})

def saw(f, phase=None):
    """A sawtooth without the harsh mirror tones: the jump is rounded over two samples."""
    f = np.broadcast_to(f, f.shape) if isinstance(f, np.ndarray) else np.full(1, f)
    dt = f / SR; p = (np.cumsum(dt) + (rng.random() if phase is None else phase)) % 1
    y = 2 * p - 1
    a = p < dt; b = p > 1 - dt
    u = p[a] / dt[a]; y[a] -= u + u - u * u - 1
    u = (p[b] - 1) / dt[b]; y[b] -= u * u + u + u + 1
    return y
def wide(ms, d, spread=0.16, voices=7, octave=0.0):
    """Many saws for each note, a little apart in pitch and in place."""
    n = int(d * SR); out = np.zeros((n, 2))
    for m in ms:
        for v in range(voices):
            k = (v / (voices - 1) - 0.5) * 2
            s = saw(np.full(n, hz(m + spread * k * (1 + 0.1 * rng.random()))))
            out[:, 0] += s * (0.5 - 0.42 * k * (-1) ** v); out[:, 1] += s * (0.5 + 0.42 * k * (-1) ** v)
    return out / np.sqrt(len(ms) * voices)
def voices(ms, d, mouth, a=0.25, r=0.5, count=6, shake=0.10, breath=0.03):
    """A choir or a section of strings: nobody is quite in tune, nobody starts together, everybody shakes at their own speed."""
    ms = deep(ms); n = int(d * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for m in ms:
        for _ in range(count):
            late, rate, pan = rng.random() * 0.05, 4.8 + rng.random() * 1.4, rng.random() * 1.6 - 0.8
            f = hz(m + rng.normal(0, 0.06) + shake * np.sin(2 * np.pi * rate * t + rng.random() * 6.3) * np.clip((t - late) / 0.6, 0, 1) - 0.25 * np.exp(-t / 0.05))
            s = saw(f) * np.clip((t - late) / a, 0, 1) ** 1.3 * np.clip((d - t) / r, 0, 1)
            out[:, 0] += s * np.cos((pan + 1) * np.pi / 4); out[:, 1] += s * np.sin((pan + 1) * np.pi / 4)
    if breath: out += breath * np.sqrt(len(ms) * count) * rng.standard_normal((n, 2)) * env(d, a, r)[:, None]
    return spectrum(out, mouth) / np.sqrt(len(ms) * count) * 2.2
def bow(notes, d, mouth=WOOD, glide_=0.05, shake=0.16):
    """One string player: [(when, note, how loud)], each note slides into the next."""
    if max(x[1] for x in notes) > 69: notes = [(a, m - 12, v) for a, m, v in notes]
    t = tt(d); at = np.array([x[0] for x in notes]); pitch = np.array([float(x[1]) for x in notes]); loud = np.array([x[2] for x in notes])
    k = np.clip(np.searchsorted(at, t, "right") - 1, 0, len(at) - 1); since = t - at[k]
    before = pitch[np.maximum(k - 1, 0)]; p = pitch[k] + (before - pitch[k]) * np.exp(-since / glide_ * 2.2) * (k > 0)
    p = p + shake * np.sin(2 * np.pi * 5.4 * t + 0.6 * np.sin(2 * np.pi * 0.7 * t)) * np.clip((since - 0.12) / 0.35, 0, 1)
    a = np.interp(t, np.concatenate([[0], at + 0.09, [d]]), np.concatenate([[0], loud, [0]])) * np.clip(t / 0.08, 0, 1) * np.clip((d - t) / 0.35, 0, 1)
    s = (saw(hz(p)) + 0.6 * saw(hz(p + 0.04))) * (1 + 0.12 * spectrum(noise(d), low(18), 8192)[:len(t)] * 8) + 0.10 * spectrum(noise(d), band(900, 5000))
    return spectrum(s * a, lambda t, f: mouth(t, f) * low(2600)(t, f)) * 1.5
def piano(m, d=3.0, hard=0.5):
    """Felt on two strings: stiff partials, each dying at its own pace, and the thud of the key."""
    t = tt(d); f = float(hz(m - 12 if m > 60 else m)); s = np.zeros((len(t), 2))
    for n in range(1, 26):
        fn = n * f * np.sqrt(1 + 0.00035 * n * n)
        if fn > 9000: break
        g = n ** -1.1 * np.exp(-n * f / (900 + 3400 * hard)) * abs(np.sin(np.pi * n * 0.12)) * 3
        dec = (0.55 + f / 700 + 0.20 * n * (0.6 + f / 900))
        for c, det in ((0, -0.35), (1, 0.35)): s[:, c] += g * np.sin(2 * np.pi * (fn + det * n ** 0.5) * t + n) * (0.75 * np.exp(-t * dec * 2.2) + 0.25 * np.exp(-t * dec * 0.5))
    knock = spectrum(noise(0.09), low(420)) * np.exp(-tt(0.09) * 60) * 0.5
    s[:len(knock)] += knock[:, None] * (0.4 + hard)
    return s * env(d, 0.002, 0.3)[:, None]
def glass(m, d=1.6, hard=1.0): t = tt(d); f = hz(m - 12); return (np.sin(2 * np.pi * f * t + hard * 1.8 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 9)) + 0.35 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 14)) * np.exp(-t * 3.6) * env(d, 0.001, 0.1)
def pluck(m, d=0.35, open_=2600.0, q=0.6):
    m, open_ = m - 12, open_ * 0.6
    s = saw(np.full(int(d * SR), hz(m))) + 0.7 * saw(np.full(int(d * SR), hz(m + 0.07))) + 0.4 * saw(np.full(int(d * SR), hz(m - 12)))
    return spectrum(s, low(glide((0, open_), (0.05, open_ * 0.45), (d, open_ * 0.12)), q), 1024) * env(d, 0.002, 0.06) * np.exp(-tt(d) * 5)
def brass(ms, d, open_=2200.0, a=0.03, r=0.25, dirt=1.6):
    open_ *= 0.6; s = wide(deep(ms, 60), d, 0.09, 5)
    s = spectrum(s, low(glide((0, 180), (a * 2, open_), (d * 0.5, open_ * 0.5), (d, 160)), 0.5))
    return drive(s, dirt) * env(d, a, r)[:, None]
def sub(m, d, r=0.06): t = tt(d); f = float(hz(m)); return drive(np.sin(2 * np.pi * f * t) + 0.18 * np.sin(4 * np.pi * f * t), 1.4) * env(d, 0.004, r)
def growl(m, d, rate, open_=900.0):
    """Two low saws that beat against each other, behind a filter that opens and shuts with the pulse."""
    n = int(d * SR); s = saw(np.full(n, hz(m - 0.14))) + saw(np.full(n, hz(m + 0.13))) + 0.6 * saw(np.full(n, hz(m + 12.05)))
    s = spectrum(drive(s, 1.2), low(lambda t: 130 + open_ * (0.5 - 0.5 * np.cos(2 * np.pi * np.clip(t, 0, d) * rate)) ** 2, 1.6), 1024)
    return drive(s, 2.2) * env(d, 0.01, 0.05)

def sweep(f0, f1, k, t): return 2 * np.pi * (f1 * t + (f0 - f1) * (1 - np.exp(-t * k)) / k)
def kick(v=1.0): t = tt(0.34); return drive(np.sin(sweep(210, 44, 36, t)) * np.exp(-t * 7), 2.2) * env(0.34, 0.0006, 0.05) * v + 0.16 * spectrum(noise(0.34), high(2000), 512) * np.exp(-t * 420)
def snare():
    t = tt(0.34); n = 0.6 * spectrum(noise(0.34), band(600, 4500), 512)
    return 0.7 * np.sin(sweep(250, 130, 50, t)) * np.exp(-t * 26) + n * (0.7 * np.exp(-t * 17) + sum(np.exp(-((t - d) * 480) ** 2) for d in (0, 0.012, 0.024)))
def taiko(m=38, d=1.3, v=1.0): t = tt(d); f = float(hz(m)); return drive(np.sin(sweep(f * 1.9, f, 22, t)) * np.exp(-t * 4.2) + 0.4 * np.sin(sweep(f * 3.1, f * 1.6, 30, t)) * np.exp(-t * 11), 1.7) * v + 0.5 * spectrum(noise(d), low(1900)) * np.exp(-t * 45)
def crash(d=2.4, dark=9000): t = tt(d); s = np.stack([noise(d), noise(d)], 1); return spectrum(s, lambda t_, f: high(2600)(t_, f) * low(glide((0, 8000), (d, dark * 0.25)))(t_, f)) * (np.exp(-t * 2.6) * env(d, 0.001, 0.3))[:, None]
def boom(f=36.0, d=2.6): t = tt(d); return drive(np.sin(sweep(f * 4.4, f, 10, t)) * np.exp(-t * 1.7), 2.2) * env(d, 0.001, 0.4) + 0.5 * spectrum(noise(d), low(1400)) * np.exp(-t * 8)

# the heart: two valves that shut, heard through a wall or with the ear on the chest
def lub(close=0.0):
    t = tt(0.5); s = np.sin(sweep(118, 43, 24, t)) * np.exp(-t * 9) + 0.4 * np.sin(sweep(205, 74, 40, t)) * np.exp(-t * 24)
    return drive(s, 2.0) + (0.10 + 0.5 * close) * spectrum(noise(0.5), band(120, 900)) * np.exp(-t * 34)
def dub(close=0.0):
    t = tt(0.36); s = np.sin(sweep(150, 60, 34, t)) * np.exp(-t * 15) + 0.3 * np.sin(sweep(260, 110, 50, t)) * np.exp(-t * 34)
    return drive(s, 1.8) + (0.08 + 0.4 * close) * spectrum(noise(0.36), band(160, 1300)) * np.exp(-t * 48)

# the liquid: a bubble is a sine that climbs as it dies, a splash is a slap and a few hundred of them
def bubble(f, d=0.12, up=0.8): t = tt(d); return np.sin(2 * np.pi * f * (t + up * t * t / (2 * d))) * np.exp(-t * 5.5 / d) * np.clip(t * 900, 0, 1)
def gulp(f=190.0, n=6, d=0.3):
    out = np.zeros(int((d + 0.3) * SR))
    for i in range(n):
        b = bubble(f * (1 + 0.35 * i) * (0.9 + 0.2 * rng.random()), 0.16 - 0.012 * i, 1.4); k = int(d * (i / n) ** 1.4 * SR); out[k:k + len(b)] += b * (0.9 - 0.09 * i)
    return out
def splash(d=2.2, big=1.0, many=170):
    t = tt(d); s = np.stack([noise(d), noise(d)], 1)
    s = spectrum(s, lambda t_, f: band(260, 9000)(t_, f) * low(glide((0, 11000), (0.12, 5200), (d, 900)))(t_, f)) * (np.exp(-t * 9) + 0.22 * np.exp(-t * 2.4))[:, None] * 0.8
    for _ in range(many):
        at = 0.03 + rng.exponential(0.34); f = 340 * 2 ** (rng.random() * 3.4) / big; b = two(bubble(f, 0.04 + 26 / f, 0.6 + rng.random())); k = int(at * SR)
        if k + len(b) < len(s): p = rng.random(); s[k:k + len(b)] += b * [p, 1 - p] * 0.5 * np.exp(-at * 1.3)
    return s
def whoosh(d, peak=0.7, lo=300, hi=7000, q=1.5):
    """Air: up to the moment something passes, and away."""
    s = np.stack([noise(d), noise(d)], 1); top = d * peak
    s = spectrum(s, lambda t, f: high(lo * 0.6)(t, f) * low(glide((0, lo), (top, hi * 0.55), (d, lo * 1.5)), q)(t, f))
    k = tt(d) / d; return s * np.where(k < peak, (k / peak) ** 2.6, np.clip((1 - k) / (1 - peak), 0, 1) ** 1.7)[:, None]
def climb(d, m0, m1, bright=6000):
    """The riser: a stack of saws that slides up, and air."""
    m0, m1, bright = m0 - 12, m1 - 12, bright * 0.45; t = tt(d); k = t / d; out = np.zeros((len(t), 2))
    for i, off in enumerate((0, 0.13, -0.12, 7, 12.05, 11.9)): out[:, i % 2] += saw(hz(m0 + (m1 - m0) * k ** 1.5 + off)); out[:, 1 - i % 2] += 0.4 * out[:, i % 2] * 0
    out = spectrum(out + 1.1 * np.stack([noise(d), noise(d)], 1) * k[:, None] ** 2, low(glide((0, 260), (d, bright)), 1.0))
    return out * (k ** 2)[:, None] * (0.72 + 0.28 * np.sin(2 * np.pi * np.cumsum(3 + 5 * k ** 2) / SR))[:, None]
def click(m=96, d=0.03): t = tt(d); return np.sin(2 * np.pi * hz(m - 12) * t) * np.exp(-t * 170) + 0.35 * spectrum(noise(d), high(2500), 256) * np.exp(-t * 420)
def ratchet(d, n=6):
    out = np.zeros(int((d + 0.05) * SR))
    for i in range(n): c = click(88 + i, 0.03); k = int(d * (i / n) ** 1.5 * SR); out[k:k + len(c)] += c * (0.5 + 0.5 * (i == n - 1))
    return out
def dust(x, bits=5, hold=9): y = np.repeat(x[::hold], hold, 0)[:len(x)]; return np.round(y * 2 ** bits) / 2 ** bits   # a poor digital copy

# ---------------------------------------------------------------- what it plays

Dm, Bb, F_, C_, D_ = (38, (62, 65, 69, 74)), (34, (62, 65, 70, 74)), (41, (60, 65, 69, 72)), (36, (60, 64, 67, 72)), (38, (62, 66, 69, 74))
E8 = BEAT / 2
pumps = []
def thump(at, v=1.0, deep=0.7): put("drums", kick(), at, 0.86 * v, 0, 0, 0.05); pumps.append((at, deep * min(1, v)))
def heart(at, v=1.0): put("near", lub(0.5), at, v, -0.04, 0.10 * v, 0.2); put("near", dub(0.5), at + 0.22, 0.66 * v, 0.05, 0.10 * v, 0.2)
def blow(at, chord, v=1.0):
    root, ch = chord
    put("fx", boom(38.0), at, 0.7 * v, 0, 0.12); put("drums", taiko(38), at, 0.7 * v, 0, 0.35); put("fx", crash(), at, 0.10 * v, 0, 0.2); pumps.append((at, 0.8))
    put("lead", brass([root, root + 7, root + 12, *ch[:3]], 1.2, 2400, 0.015, 0.5, 1.9), at, 0.34 * v, 0, 0.35)
def groove(a, b, chord_at, v=1.0, arp=0.15):
    """Drums, bass and a broken chord from a to b."""
    for i in range(int(round((b - a) / S16))):
        t = a + i * S16; root, ch = chord_at(t); root = root if root < 41 else root - 12
        if i % 8 == 0: thump(t, 0.95 * v)
        if i % 16 == 14: thump(t, 0.45 * v, 0.3)
        if i % 8 == 4: put("drums", snare(), t, 0.26 * v, 0.03, 0.2, 0.25)
        if i % 4 == 2: put("drums", spectrum(noise(0.05), high(7000), 256) * np.exp(-tt(0.05) * 90), t, 0.20 * v, 0.25, 0, 0.1)
        if i % 4 == 0: put("bass", sub(root, BEAT * 0.9), t, 0.55 * v); put("bass", growl(root, BEAT * 0.9, 2, 380), t, 0.20 * v)
        if i % 2 == 0: put("music", pluck(ch[(0, 2, 1, 3, 2, 3, 1, 2)[i // 2 % 8]] + 12, 0.5, 2600), t, arp * v, 0.5 * np.sin(i * 0.9), 0.25, 0, 0.14)
def pad(at, d, chord, v=0.4, mouth=WOOD, a=0.2, r=0.3): put("music", voices([chord[0] + 12, *chord[1]], d + r * 0.6, mouth, a, r), at, v, 0, 0.5)
def blade(d=1.6):
    """Steel: a few partials that have nothing to do with each other, and the hiss of the edge."""
    t = tt(d); s = sum(np.sin(2 * np.pi * f * t + k) * np.exp(-t * q) * g for k, (f, q, g) in enumerate(((2140, 4, 0.5), (3370, 5, 0.6), (4915, 6, 0.45), (6630, 8, 0.4), (8420, 11, 0.3))))
    return s * 0.35 + spectrum(noise(d), high(4500), 512) * np.exp(-t * 26) * 0.9

(first, bleed, chop, named, pull, bud) = (one(x) for x in ("open", "bleed", "cut", "name", "suck", "bloom"))
strike, race, go, won, slide, zero, drip, stamp, title = (one(x) for x in ("strike", "race", "go", "won", "slide", "zero", "drip", "stamp", "title"))
lines, race_len, meet = when("line"), next(c for c in CUES if c["what"] == "go")["d"], next(c for c in CUES if c["what"] == "slide")["d"]

# ---- the file: a low string, a heart, and more and more letters that go red
put("lead", piano(50, 3.0, 0.7), first, 0.5, -0.1, 0.4); put("lead", piano(38, 3.0, 0.7), first, 0.5, 0.1, 0.3); put("fx", boom(37, 1.6), first, 0.4)
put("music", voices([38, 45, 50], chop - 0.1, WOOD, 0.3, 0.05), first, 0.45, 0, 0.4)
for i in range(3): heart(first + 0.5 + 0.75 * i, 0.55 + 0.15 * i)
for i in range(46): k = i / 46; put("fx", dust(click(74 + int(rng.integers(0, 20)), 0.03)), bleed + (chop - bleed - 0.15) * k ** 0.7, 0.07 + 0.08 * k, 1.8 * rng.random() - 0.9, 0.05, 0.1)
back(climb(chop - bleed, 38, 57, 7000), chop - 0.09, "fx", 0.34, 0, 0.1); back(whoosh(0.5, 0.95, 400, 11000), chop, "fx", 0.42)

# ---- the cut
put("near", blade(), chop, 0.42, 0.1, 0.5, 0.2); blow(chop, Dm, 1.1); put("fx", splash(1.6, 0.9, 200), chop + 0.03, 0.42, 0, 0.25)
for i in range(60): k = rng.random(); put("fx", click(60 + int(rng.integers(0, 30)), 0.03), chop + 0.15 + 1.3 * k ** 0.8, 0.10 * (1 - 0.6 * k), 1.8 * rng.random() - 0.9, 0.1, 0.2)
for m, v in ((50, 0.4), (62, 0.36), (65, 0.3), (69, 0.3)): put("near", piano(m, 3.0, 0.5), named, v, (m - 60) / 30, 0.6)
put("near", piano(74, 2.6, 0.5), named + BEAT, 0.36, 0.2, 0.6); put("near", piano(72, 2.6, 0.4), named + 2 * BEAT, 0.30, 0.1, 0.6)
put("music", voices([38, 50, 57, 62], pull - named + 0.4, WOOD, 0.5, 0.3), named, 0.30, 0, 0.5)
back(whoosh(0.9, 0.97, 200, 9000, 2.0), bud, "fx", 0.5, 0, 0.1); back(climb(0.9, 45, 69, 8000), bud, "fx", 0.30); back(gulp(110, 12, 0.5)[::-1], bud, "fx", 0.4)

# ---- the flower: the band comes in with it
turn = lambda t: Bb if t < bud + 4 * BEAT else (F_ if t < bud + 7 * BEAT else C_)
blow(bud, Bb, 0.95); groove(bud, race, turn, 0.9, 0.17)
pad(bud, 4 * BEAT, Bb, 0.60, AH, 0.05); pad(bud + 4 * BEAT, 3 * BEAT, F_, 0.52); pad(bud + 7 * BEAT, 2 * BEAT, C_, 0.52)
for i in range(16): put("lead", piano((58, 62, 65, 70, 74, 77, 82, 86)[i % 8] + 12 * (i // 8), 1.4, 0.8), bud + 0.06 * i, 0.17, 0.11 * i - 0.8, 0.45)
put("lead", bow([(0, 62, 0.8), (2 * BEAT, 65, 0.9), (4 * BEAT, 69, 1.0), (7 * BEAT, 67, 1.0)], 9 * BEAT, glide_=0.07), bud, 0.55, -0.2, 0.5)
put("near", blade(0.5), strike, 0.12, -0.4, 0.2); put("lead", glass(86, 1.2), strike + 0.1, 0.22, -0.2, 0.4, 0, 0.2)

# ---- the race: held breath, 0.63 s of climbing, and it is over. The clock of the other one goes on
blow(race, Dm, 0.7); pad(race, go - race, Dm, 0.3)
n = 14
for i in range(n): put("lead", pluck(50 + (0, 3, 7, 12, 15, 19, 24)[i % 7] + 12 * (i // 7), 0.3, 4600), go + race_len * i / n, 0.22 + 0.012 * i, -0.6 + 0.4 * i / n, 0.2, 0, 0.1)
put("fx", climb(race_len, 50, 74, 9000), go, 0.40, -0.3, 0.1)
blow(won, Dm, 1.05); put("lead", glass(86, 1.6), won, 0.34, -0.4, 0.5, 0, 0.3); put("lead", glass(93, 1.6), won + 0.06, 0.26, -0.4, 0.5, 0, 0.3)
start = race + 3 * BEAT; turn2 = lambda t: Dm if t < start + 4 * BEAT else Bb
second = one("second")
blow(second, Bb, 0.6); put("lead", glass(81, 1.4), second, 0.26, 0, 0.5, 0, 0.3)
groove(start, slide, turn2, 0.72, 0.12); pad(won, start - won + 4 * BEAT, Dm, 0.44); pad(start + 4 * BEAT, slide - start - 4 * BEAT, Bb, 0.46)
for i in range(1, int((slide - go) / E8)): put("fx", click(84 if i % 2 else 79, 0.04), go + i * E8, 0.16, 0.5, 0.05, 0.2)
put("lead", bow([(0, 69, 0.7), (2 * BEAT, 74, 0.9), (4 * BEAT, 77, 1.0), (6 * BEAT, 74, 0.9)], slide - start, glide_=0.08), start, 0.45, 0.2, 0.5)

# ---- the same bytes: two voices far apart that become one, and then nothing at all
t = tt(meet); k = np.clip(t / meet, 0, 1); near = 1 - np.where(k < 0.5, 8 * k ** 4, 1 - (2 - 2 * k) ** 4 / 2)
for sign in (-1, 1):
    s = spectrum(saw(hz(50 + sign * 7 * near)) + 0.6 * saw(hz(62 + sign * 12 * near)), low(glide((0, 500), (meet, 3600)), 0.8)) * env(meet, 0.05, 0.004) * (0.45 + 0.55 * k)
    put("lead", np.stack([s * (0.5 - sign * 0.5 * near), s * (0.5 + sign * 0.5 * near)], 1), slide, 0.34)
put("fx", whoosh(meet, 0.96, 200, 8000, 1.5), slide, 0.34); thump(slide, 0.8)
for m, v in ((38, 0.44), (50, 0.40), (62, 0.36), (69, 0.32), (74, 0.40)): put("near", piano(m, 3.4, 0.5), zero + 0.12, v, (m - 60) / 40, 0.6)
heart(zero + 0.12, 0.7); heart(zero + 0.12 + 2 * BEAT, 0.5)
for x, m in ((2, 77), (3, 76), (4, 74)): put("near", piano(m, 2.6, 0.4), zero + 0.12 + x * BEAT, 0.32, 0.2, 0.6)

# ---- a drop
put("fx", np.sin(2 * np.pi * np.cumsum(glide((0, 1500), (0.4, 260))(tt(0.4))) / SR) * env(0.4, 0.06, 0.02), drip - 0.4, 0.14, -0.3, 0.4)
put("fx", gulp(190, 7, 0.25), drip, 0.85, -0.3, 0.35); put("fx", splash(1.2, 0.7, 60), drip, 0.22, -0.3, 0.3); blow(drip, Bb, 0.7)
tail = stamp - 0.3 - drip; pad(drip, tail, Bb, 0.46, WOOD, 0.05, 0.2)
for i, m in enumerate((70, 74, 77, 82)): put("near", piano(m, 2.4, 0.6), drip + i * E8, 0.34, 0.1 * i, 0.5)
put("music", voices([48, 60, 64, 67, 72], 0.9, AH, 0.4, 0.02), stamp - 0.95, 0.55, 0, 0.5); back(climb(0.9, 48, 72, 8000), stamp - 0.06, "fx", 0.30); back(whoosh(0.45, 0.95, 400, 10000), stamp, "fx", 0.36)

# ---- the name, in D major
left = T - stamp
put("near", blade(1.8), stamp, 0.30, 0.1, 0.5, 0.2); blow(stamp, D_, 1.15); put("bass", sub(38, left - 1.8, 1.4), stamp, 0.42)
put("lead", voices([62, 69, 74, 78, 81], left - 0.8, AH, 0.04, left * 0.6), stamp, 0.60, 0, 0.7); put("music", voices([50, 57, 62, 66, 69, 74], left - 0.6, WOOD, 0.03, left * 0.6), stamp, 0.80, 0, 0.5)
put("fx", gulp(230, 6, 0.2), stamp + 0.12, 0.5, 0, 0.3)
for i, m in enumerate((62, 66, 69, 74, 78)): put("lead", piano(m, 2.0, 0.8), title + 0.05 * i, 0.22, 0.3 * i - 0.6, 0.4)
put("lead", bow([(0, 74, 0.9), (2 * BEAT, 78, 1.0), (4 * BEAT, 81, 0.9)], min(left - 0.6, 8 * BEAT), glide_=0.06), stamp, 0.5, -0.1, 0.6)
for at, m in zip([stamp + BEAT * x for x in (2, 3, 4, 6, 8)], (74, 76, 78, 81, 86)): put("near", piano(m, 3.0, 0.45), at, 0.36, 0.2, 0.6)
for i in range(3): heart(stamp + 2 * BEAT * i, 0.8 * 0.8 ** i)

# ---------------------------------------------------------------- the rooms, and the master

def room(x, d, dark, pre=0.018, k=5):
    """An echo chamber made of noise whose high tones die first."""
    n = int(d * SR); t = np.arange(n) / SR; out = np.zeros_like(x)
    size = 1 << int(np.ceil(np.log2(N + n + 4096)))
    for c in (0, 1):
        ir = spectrum(rng.standard_normal(n), lambda t_, f: np.exp(-np.maximum(t_, 0) * 6.9 / d * (1 + np.maximum(f, 0) / dark)) * high(150)(t_, f)) * np.clip(t / 0.006, 0, 1)
        for j in range(k): ir[int((0.004 + 0.052 * rng.random()) * SR)] += 1.4 * rng.choice((-1, 1)) * 0.8 ** j
        ir = np.concatenate([np.zeros(int(pre * SR)), ir / np.sqrt((ir ** 2).sum())])
        out[:, c] = np.fft.irfft(np.fft.rfft(x[:, c] * 0.85 + x[:, 1 - c] * 0.15, size) * np.fft.rfft(ir, size), size)[:N]
    return out
def pingpong(x, d, turns=5, back_=0.5):
    out = np.zeros_like(x); s = x.copy()
    for i in range(1, turns + 1):
        k = int(d * i * SR); s = s[:, ::-1] * back_; out[k:] += s[:N - k]
    return spectrum(out, band(500, 4200))
def gate(a, b, soft=0.004):
    """Silence from a to b, for every bus and for the rooms too."""
    t = np.arange(N) / SR; return 1 - np.clip((t - a) / soft + 1, 0, 1) * np.clip((b - t) / soft + 1, 0, 1)

duck = np.ones(N)
for at, deep in pumps:
    i, n = int(at * SR), int(0.27 * SR); m = min(n, N - i); k = np.arange(m) / n
    duck[i:i + m] = np.minimum(duck[i:i + m], 1 - deep * (1 - k) ** 1.7)
D = duck[:, None]
mix = {"drums": bus["drums"], "bass": bus["bass"] * (0.35 + 0.65 * D), "music": bus["music"] * D, "lead": bus["lead"] * (0.35 + 0.65 * D), "fx": bus["fx"], "near": bus["near"],
       "hall": room(bus["hall"], 3.0, 5200) * (0.25 + 0.75 * D) * 0.62, "room": room(bus["room"], 0.5, 7000, 0.004) * 0.55, "echo": pingpong(bus["echo"], 3 * S16) * D * 0.7}
LEVEL = {"drums": 0.74, "bass": 0.72, "music": 1.75, "lead": 1.65, "fx": 0.86, "near": 0.72, "hall": 1.45, "room": 2.4, "echo": 6.0}
# Each bus has its own place in the picture: air for the strings and the choir, no mud under them, and a kick that also exists on a phone.
BOX = lambda f: 1 - 0.34 * np.exp(-(np.log2(np.maximum(f, 20) / 330) / 0.8) ** 2)   # low notes pile up here
AIR = lambda t, f: BOX(f) * (1 + 0.85 / (1 + (2600 / np.maximum(f, 1)) ** 2)) * high(70, 1)(t, f)
CLICK = lambda t, f: 1 + 0.60 * np.exp(-(np.log2(np.maximum(f, 20) / 2600) / 1.1) ** 2) + 0.90 / (1 + (6500 / np.maximum(f, 1)) ** 4) - 0.25 * np.exp(-(np.log2(np.maximum(f, 20) / 52) / 0.5) ** 2)
for k, eq in (("music", AIR), ("lead", AIR), ("hall", AIR), ("drums", CLICK), ("fx", CLICK)): mix[k] = spectrum(mix[k], eq)
# Silence before the cut and after the two outputs meet: it is what makes them loud.
RIDE = [(0, -3), (chop - 0.1, -1), (chop, 2.5), (chop + 0.8, -1), (bud - 0.05, 0), (bud, 1.2), (race - 0.02, 1.2), (race, -1), (won, 2), (won + 1, 0), (slide, 0), (zero + 0.1, -2), (drip - 0.05, -2), (drip, 0.5), (stamp - 0.02, 0), (stamp, 2.6), (T, 1)]
ride = 10 ** (np.interp(np.arange(N) / SR, [a for a, _ in RIDE], [b for _, b in RIDE]) / 20)
hush = gate(chop - 0.085, chop - 0.002) * gate(zero, zero + 0.115, 0.006) * gate(stamp - 0.055, stamp - 0.002)
out = sum(mix[k] * LEVEL[k] for k in mix) * (hush * ride)[:, None]

def loud(x):
    """Loudness as broadcasters measure it (BS.1770): in LUFS, quiet blocks left out."""
    f = np.fft.rfftfreq(len(x), 1 / SR); w = 2j * np.pi * f
    shelf = lambda s: (1.584864701130855 * s * s + 1.584864701130855 ** 0.5 * 1.0 * s * 2 * np.pi * 1681.97 / 0.7071 * 1.0 + (2 * np.pi * 1681.97) ** 2) / (s * s + s * 2 * np.pi * 1681.97 / 0.7071 + (2 * np.pi * 1681.97) ** 2)
    cut = lambda s: s * s / (s * s + s * 2 * np.pi * 38.1355 / 0.5003 + (2 * np.pi * 38.1355) ** 2)
    y = np.stack([np.fft.irfft(np.fft.rfft(x[:, c]) * shelf(w) * cut(w), len(x)) for c in (0, 1)], 1)
    e = np.concatenate([[0], np.cumsum((y ** 2).sum(1))]); n, h = int(0.4 * SR), int(0.1 * SR); b = (e[n::h] - e[:-n:h][:len(e[n::h])]) / n
    b = b[b > 10 ** ((-70 + 0.691) / 10)]; b = b[b > b.mean() / 10]
    return -0.691 + 10 * np.log10(b.mean())
def tame(x, ceiling):
    """Turns the level down a moment before a peak would pass the ceiling, and lets it come back."""
    n = 48; k = int(np.ceil(N / n)); p = np.abs(np.pad(x, ((0, k * n - N), (0, 0)))).max(1).reshape(k, n).max(1)
    g = np.minimum(1, ceiling / np.maximum(p, 1e-9)); g = np.lib.stride_tricks.sliding_window_view(np.pad(g, 5, mode="edge"), 11).min(1)
    for i in range(1, k): g[i] = min(g[i], g[i - 1] + (1 - g[i - 1]) * 0.018)
    g = np.convolve(np.pad(g, 3, mode="edge"), np.hanning(9)[1:-1] / np.hanning(9)[1:-1].sum(), "valid")
    return x * np.interp(np.arange(N), (np.arange(k) + 0.5) * n, g)[:, None]
def glue(x, level=0.24, ratio=1.6):
    """A slow hand on the fader: loud passages come down a little, so that the quiet ones can be near."""
    n = 480; k = N // n + 1; e = np.sqrt((np.pad(x, ((0, k * n - N), (0, 0))) ** 2).mean(1).reshape(k, n).mean(1)); s = np.zeros(k); a = e[0]
    for i in range(k): a += (e[i] - a) * (0.35 if e[i] > a else 0.05); s[i] = a
    g = np.minimum(1, (np.maximum(s, 1e-6) / level) ** (1 / ratio - 1)); return x * np.interp(np.arange(N), np.arange(k) * n, g)[:, None]

AIM, PEAK = -14.0, 10 ** (-1.75 / 20)
out = spectrum(out, high(26, 2), 4096); out = glue(out); g = 1.0
for _ in range(6):
    y = tame(np.tanh(out * g * 0.5) / 0.5, PEAK); g *= 10 ** ((AIM - loud(y)) / 20)
y = tame(np.tanh(out * g * 0.5) / 0.5, PEAK)
end = int(0.5 * SR); y[-end:] *= np.linspace(1, 0, end)[:, None] ** 1.4
def write(name, x):
    with wave.open(str(video / "public" / name), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x + (rng.random(x.shape) - rng.random(x.shape)) / 65536, -1, 1) * 32767).astype("<i2").tobytes())
write("score.wav", y)
if "stems" in sys.argv:
    for k in mix: write(f"stem_{k}.wav", np.tanh(mix[k] * LEVEL[k] * (hush * ride)[:, None] * g * 0.8))
print(f"score.wav: {T:.1f} s, {loud(y):.1f} LUFS, peak {20 * np.log10(np.abs(y).max()):.2f} dB, gain {g:.2f}")
