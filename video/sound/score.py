#!/usr/bin/env python3
"""The sound of the fleam film: the music, cut to the picture, and a few effects worked out here with numpy.

  python3 score.py [music.mp3]     reads ../src/timeline.json and ../../build/vanguard.mp3, writes ../public/score.wav

The music is 'Vanguard' by Scott Buckley, released under CC-BY 4.0, www.scottbuckley.com.au. It is shortened: two parts of it,
joined on a bar. The effects are CC0. The times come from the timeline of the film, so a picture that moves takes its sound with it."""
import json, pathlib, subprocess, sys, wave
import numpy as np

video = pathlib.Path(__file__).resolve().parent.parent
sheet = json.loads((video / "src" / "timeline.json").read_text())
speed = json.loads((video.parent / "bench" / "results.json").read_text())["time"]["corpus, 1 threads"]
T, BAR = sheet["length"], sheet["bar"]
CUT, BURST, GATHER, BLOOM, FLAT, GO, APART, DROP, NAME = (sheet[k] for k in ("cut", "burst", "gather", "bloom", "flat", "go", "apart", "drop", "name"))
RACE, SAME, SEA = (sheet["shots"][k][0] for k in ("race", "same", "sea"))

SR = 48000
N = int(round(T * SR))
rng = np.random.default_rng(3)
bus = {k: np.zeros((N, 2)) for k in ("fx", "hall")}

# ---------------------------------------------------------------- the music

def recording(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], check=True, capture_output=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, 2).astype(float)
song = recording(sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != "stems" else video.parent / "build" / "vanguard.mp3")
# Its stop and its great return fall on the cut and on the burst. Then, on the start of the race, its end begins.
FIRST, SECOND = 71.69 - BURST, 217.49 - APART
def part(offset):
    i = int(round(offset * SR)); return song[i:i + N]
now = np.arange(N) / SR
k = np.clip((now - GO + 0.045) / 0.04, 0, 1)[:, None]
music = part(FIRST) * np.cos(k * np.pi / 2) + part(SECOND) * np.sin(k * np.pi / 2)
music *= np.clip(now / 0.02, 0, 1)[:, None]

# ---------------------------------------------------------------- the desk

def tt(d): return np.arange(int(d * SR)) / SR
def hz(m): return 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)
def two(s): return np.stack([s, s], 1) if s.ndim == 1 else s
def put(s, at, vol=1.0, pan=0.0, hall=0.0):
    """Lays a sound down. `at` is where it begins, -1 to 1 is left to right."""
    i, s = int(round(at * SR)), two(s)
    if i < 0: s, i = s[-i:], 0
    s = s[:max(0, N - i)]
    if not len(s): return
    s = s * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.4142 * vol
    bus["fx"][i:i + len(s)] += s
    if hall: bus["hall"][i:i + len(s)] += s * hall
def back(s, at, *a, **k): put(s, at - len(s) / SR, *a, **k)   # so that it ends at `at`

def env(d, a=0.005, r=0.05, hold=None):
    t = tt(d); return np.clip(t / a, 0, 1) * np.clip((d - t) / r, 0, 1)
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
def glide(*keys): return lambda t: np.exp(np.interp(t, [k[0] for k in keys], [np.log(k[1]) for k in keys]))

# ---------------------------------------------------------------- the instruments

def sweep(f0, f1, k, t): return 2 * np.pi * (f1 * t + (f0 - f1) * (1 - np.exp(-t * k)) / k)
def taiko(m=38, d=1.3, v=1.0): t = tt(d); f = float(hz(m)); return drive(np.sin(sweep(f * 1.9, f, 22, t)) * np.exp(-t * 4.2) + 0.4 * np.sin(sweep(f * 3.1, f * 1.6, 30, t)) * np.exp(-t * 11), 1.7) * v + 0.5 * spectrum(noise(d), low(1900)) * np.exp(-t * 45)
def boom(f=36.0, d=2.6): t = tt(d); return drive(np.sin(sweep(f * 4.4, f, 10, t)) * np.exp(-t * 1.7), 2.2) * env(d, 0.001, 0.4) + 0.5 * spectrum(noise(d), low(1400)) * np.exp(-t * 8)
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
def click(m=96, d=0.03): t = tt(d); return np.sin(2 * np.pi * hz(m - 12) * t) * np.exp(-t * 170) + 0.35 * spectrum(noise(d), high(2500), 256) * np.exp(-t * 420)
def blade(d=1.6):
    """Steel: a few partials that have nothing to do with each other, and the hiss of the edge."""
    t = tt(d); s = sum(np.sin(2 * np.pi * f * t + k) * np.exp(-t * q) * g for k, (f, q, g) in enumerate(((2140, 4, 0.5), (3370, 5, 0.6), (4915, 6, 0.45), (6630, 8, 0.4), (8420, 11, 0.3))))
    return s * 0.35 + spectrum(noise(d), high(4500), 512) * np.exp(-t * 26) * 0.9
def bell(m, d=1.6): t = tt(d); f = hz(m); return (np.sin(2 * np.pi * f * t + 1.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 9)) + 0.3 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 14)) * np.exp(-t * 3.6) * env(d, 0.001, 0.1)
def knock(f, d=0.12):
    """A tile that hits another."""
    t = tt(d); return np.sin(2 * np.pi * f * t * (1 + 0.5 * np.exp(-t * 90))) * np.exp(-t * 46) + 0.5 * np.sin(2 * np.pi * f * 2.7 * t) * np.exp(-t * 95) + 0.25 * noise(d) * np.exp(-t * 300)

# ---------------------------------------------------------------- the effects

# Along the lines of the file, and back.
for i in range(70): put(click(62 + int(rng.integers(0, 22)), 0.03), CUT * 0.92 * (i / 70) ** 0.8, 0.05 + 0.03 * rng.random(), 1.6 * rng.random() - 0.8, 0.1)
put(whoosh(1.1, 0.75, 160, 4000), CUT - 1.0, 0.30, 0, 0.2)
# The cut, and the weight that starts to move.
put(blade(1.8), CUT, 0.62, 0.15, 0.55); put(whoosh(0.35, 0.3, 700, 12000), CUT - 0.08, 0.40, 0.2, 0.2)
wait = BURST - CUT
put(spectrum(np.stack([noise(wait), noise(wait)], 1), low(glide((0, 60), (wait, 210)))) * (np.linspace(0, 1, int(wait * SR)) ** 2.2)[:, None], CUT, 1.5, 0, 0.1)
for i in range(16): k = i / 16; put(knock(300 + 500 * rng.random()), CUT + 0.35 + (wait - 0.4) * k ** 0.6, 0.05 + 0.14 * k, rng.random() - 0.5, 0.3)
back(whoosh(0.9, 0.97, 200, 9000), BURST, 0.40, 0, 0.1)
# The burst: the letters fly past, and the upper half comes down.
put(boom(36, 2.6), BURST, 0.62, 0, 0.12); put(taiko(38), BURST, 0.5, 0, 0.3); put(splash(1.8, 0.9, 200), BURST + 0.02, 0.30, 0, 0.25)
for i in range(150): k = rng.random(); put(click(52 + int(rng.integers(0, 32)), 0.03), BURST + 0.08 + 1.5 * k ** 0.8, 0.13 * (1 - 0.7 * k), 1.8 * rng.random() - 0.9, 0.2)
put(boom(31, 2.0), BURST + 1.95, 0.45, -0.5, 0.35); put(taiko(31), BURST + 1.95, 0.35, -0.5, 0.3)
# What stays goes up, and becomes the flower.
put(whoosh(BLOOM - GATHER, 0.72, 240, 6500), GATHER, 0.34, 0, 0.3)
for i in range(90): k = i / 90; put(bell(74 + (0, 3, 7, 10, 12, 15, 19)[int(rng.integers(0, 7))], 0.6), GATHER + 0.3 + (BLOOM - GATHER) * k, 0.012 + 0.018 * k, 1.6 * rng.random() - 0.8, 0.6)
put(whoosh(0.8, 0.35, 200, 3000), BLOOM - 0.15, 0.22, 0, 0.3)
back(whoosh(0.6, 0.9, 300, 7000), FLAT + 0.62, 0.22, 0, 0.1); put(knock(170), FLAT + 0.58, 0.5, 0, 0.25)
put(whoosh(GO - RACE - 0.2, 0.55, 160, 3600), RACE + 0.1, 0.30, 0, 0.2)
# The race: each knock is one file of a program, when it was done. For fleam they are too fast to count.
FILES = 1290
for name, pan, vol, every, pitch in (("fleam", -0.6, 0.15, 3, 420), ("oxvg", 0, 0.05, 5, 300), ("svgo", 0.6, 0.06, 5, 250)):
    each = speed[name] / 1000 / FILES
    for i in range(0, FILES, every):
        at = GO + (i + 1) * each + 0.06
        if at < SAME - 0.05: put(knock(pitch * (1 + (0.9 if name == "fleam" else 0.3) * i / FILES) * (0.96 + 0.08 * rng.random()), 0.05), at, vol * (0.8 + 0.4 * rng.random()), pan, 0.08)
won = GO + speed["fleam"] / 1000
put(boom(38, 2.0), won, 0.50, -0.4, 0.2); put(bell(86, 1.8), won, 0.16, -0.4, 0.6); put(bell(93, 1.8), won + 0.05, 0.10, -0.4, 0.6)
put(taiko(40), GO + speed["oxvg"] / 1000, 0.22, 0, 0.3)
# Two become one, and nothing is left.
back(whoosh(APART - SAME, 0.97, 180, 9000), APART, 0.42, 0, 0.05); put(boom(34, 1.6), APART, 0.35)
# A drop.
fall = 0.62
put(np.sin(2 * np.pi * np.cumsum(glide((0, 1300), (fall, 240))(tt(fall))) / SR) * env(fall, 0.5, 0.02), DROP - fall, 0.022, 0, 0.4)
put(gulp(170, 7, 0.25), DROP, 0.62, 0, 0.35); put(splash(2.2, 0.8, 190), DROP, 0.34, 0, 0.3); put(boom(33, 2.4), DROP, 0.40, 0, 0.2)
put(gulp(330, 4, 0.12), DROP + 1.28, 0.26, 0.05, 0.4); put(splash(0.8, 0.5, 40), DROP + 1.28, 0.07, 0, 0.3)
put(blade(1.8), NAME + 0.3, 0.12, 0, 0.6)

# ---------------------------------------------------------------- the room, and the master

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
def gate(a, b, soft=0.004):
    """Silence from a to b, for every bus and for the rooms too."""
    t = np.arange(N) / SR; return 1 - np.clip((t - a) / soft + 1, 0, 1) * np.clip((b - t) / soft + 1, 0, 1)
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

hall = room(bus["hall"], 2.6, 5200)
fx = bus["fx"] + 0.9 * hall
# Where the film goes silent, so do the effects.
fx *= gate(APART + 0.9, SEA + 0.1, 0.5)[:, None]
MUSIC = 0.80
out = music * MUSIC + fx * 0.55

AIM, PEAK = -14.0, 10 ** (-1.75 / 20)
out = spectrum(out, high(26, 2), 4096); g = 1.0
for _ in range(6):
    y = tame(out * g, PEAK); g *= 10 ** ((AIM - loud(y)) / 20)
y = tame(out * g, PEAK)
end = int(0.9 * SR); y[-end:] *= np.linspace(1, 0, end)[:, None] ** 1.4
def write(name, x):
    with wave.open(str(video / "public" / name), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x + (rng.random(x.shape) - rng.random(x.shape)) / 65536, -1, 1) * 32767).astype("<i2").tobytes())
write("score.wav", y)
if "stems" in sys.argv: write("stem_music.wav", music * MUSIC * g); write("stem_fx.wav", fx * 0.55 * g)
print(f"score.wav: {T:.1f} s, {loud(y):.1f} LUFS, peak {20 * np.log10(np.abs(y).max()):.2f} dB, gain {g:.2f}")
