// The painting: a raw canvas printed with the code of an SVG, slashed the way Lucio Fontana did it.
import { useMemo } from 'react';
import letters from './letters.json';

const [COLUMNS, STEP, LINE] = [176, 12.1, 31];
export const SHEET = [2200, 1300] as const;

/** Where each letter is, in pixels from the centre of the painting. */
const places = [...letters.text].map((c, i) => ({
  c,
  x: ((i % COLUMNS) - (COLUMNS - 1) / 2) * STEP,
  y: (Math.floor(i / COLUMNS) - (letters.text.length / COLUMNS - 1) / 2) * LINE,
  stays: letters.stays[i] === '1',
}));
export const dead = places.filter((p) => !p.stays && p.c !== ' ');

export const useSheet = (ready: boolean) =>
  useMemo(() => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [SHEET[0] * 2, SHEET[1] * 2];
    if (!ready) return canvas;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(2, 0, 0, 2, SHEET[0], SHEET[1]);
    g.fillStyle = '#fff';
    g.font = '700 20px "JetBrains Mono"';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const { c, x, y, stays } of places) if (stays) g.fillText(c, x, y);
    return canvas;
  }, [ready]);

/** The slit, the same here and in the shader. */
export const slit = (y: number, { cx, run, open }: { cx: number; run: number; open: number }) => {
  const v = Math.min(1, Math.max(0, (y + 400) / (830 * Math.max(run, 0.001))));
  return {
    mid: cx + 34 * Math.sin(y / 260 + 0.6) - 0.1 * y,
    wide: open * 140 * v ** 0.55 * (1 - v) ** 0.8,
  };
};

export const PAINTING = `
uniform float t, run, open, zoom, cx, wet, quiet, print, night; uniform vec2 focus; uniform sampler2D sheet;
float mid(float y) { return cx + 34. * sin(y / 260. + .6) - .1 * y; }
float gape(float y) { float v = clamp((y + 400.) / (830. * max(run, .001)), 0., 1.); return open * 140. * pow(v, .55) * pow(1. - v, .8); }
const vec3 L = vec3(-.52, -.56, .645);

float weave(vec2 p) {
  p += (vec2(noise(p / 37.), noise(p / 41. + 9.)) - .5) * 5.;
  float a = sin(p.x * 1.45), b = sin(p.y * 1.45);
  return a * b * .5 + .35 * noise(vec2(p.x * .9, p.y * .06)) + .35 * noise(vec2(p.x * .06, p.y * .9));
}
float broad(vec2 p) { return fbm(p / 420.) * 60. + fbm(p / 120. + 4.) * 7.; }

// Blood that leaves the right lip and runs down: how thick it is here.
float drips(vec2 p) {
  float h = 0.;
  for (int i = 0; i < 9; i++) {
    float k = float(i), r = hash(vec2(k, 3.7)), y0 = -190. + k * 66. + r * 34.;
    float x0 = mid(y0) + gape(y0) + 1., born = .15 + r * .5, age = max(wet - born, 0.);
    float reach = (120. + 420. * hash(vec2(k, 8.1))) * (1. - exp(-age * (.7 + r)));
    float x = x0 + 5. * sin(p.y / 70. + k * 2.) * smoothstep(0., 80., p.y - y0);
    float w = (3.2 + 4.5 * hash(vec2(k, 5.5))) * smoothstep(0., .25, age);
    float end = y0 + reach, along = clamp(p.y, y0 - 8., end);
    float bead = 1. + .95 * exp(-pow((p.y - end + 6.) / 15., 2.)) + 1.2 * exp(-(p.y - y0 + 8.) / 14.) * step(y0 - 8., p.y);
    float d = length(vec2(p.x - x, p.y - along)) / max(w * bead, .01);
    if (age > 0.) h = max(h, sqrt(max(1. - d * d, 0.)) * w * bead);
  }
  return h;
}

// Folds of what lies behind the cloth.
float fold(vec2 q) { return noise(q) + .32 * noise(q * vec2(2.3, 1.4) + 5.) + .05 * noise(q * vec2(7., 2.) + 9.); }

vec3 inside(vec2 p, float s, float W) {
  float u = s / max(W, 1.), y = p.y;
  vec2 q = vec2(s / 30. + 1.5 * noise(vec2(s / 90., y / 170.)), y / 330.);
  float e = .05, dx = (fold(q + vec2(e, 0)) - fold(q - vec2(e, 0))) / (2. * e);
  float light = smoothstep(-.1, 1., .5 - dx * .62);
  float deep = pow(1. - u * u, .7);
  vec3 c = mix(vec3(.30, .004, .02), vec3(.62, .012, .045), light) * light;
  c += vec3(1., .30, .30) * pow(light, 7.) * .16;
  c *= mix(1., mix(.16, .7, night), deep) * mix(smoothstep(-1.05, .35, u + .2), 1., night);
  return c + vec3(.022, .0, .003);
}

vec3 cloth(vec2 p, float s, float W) {
  float side = sign(s), e = abs(s) - W, on = smoothstep(0., 16., W);
  vec2 d = vec2(1.2, 0);
  vec3 n = vec3(0, 0, 1);
  n.xy -= vec2(weave(p + d.xy) - weave(p - d.xy), weave(p + d.yx) - weave(p - d.yx)) * .15;
  d.x = 6.;
  n.xy -= vec2(broad(p + d.xy) - broad(p - d.xy), broad(p + d.yx) - broad(p - d.yx)) / 12. * 1.1;
  // The lips curl in, and pull the cloth around them.
  float roll = exp(-e / 15.) * 1.9 + exp(-e / 95.) * .42 * sin(p.y / 47. + s / 60.) * .55 + exp(-e / 70.) * .26;
  n.x -= side * roll * on;
  n = normalize(n);
  float lit = max(dot(n, L), 0.) / L.z;
  vec3 flax = mix(vec3(.80, .695, .56), vec3(.88, .79, .67), noise(p / 3.) * .5 + fbm(p / 60.) * .5);
  // Letters go with the cloth that the slit pushes aside.
  vec2 at = vec2(p.x - side * W * exp(-abs(s) / 150.) * .75, p.y) / vec2(2200., 1300.) + .5;
  float ink = texture(sheet, at).r * print;
  ink *= 1. - quiet * smoothstep(120., -40., p.x) * smoothstep(300., 190., abs(p.y + 10.)) * .86;
  flax = mix(flax, vec3(.10, .055, .06), ink * .62);
  vec3 c = flax * (.30 + .74 * lit) * mix(1., .55, exp(-e / 7.) * on);
  c += flax * pow(max(dot(n, normalize(L + vec3(0, 0, 1))), 0.), 24.) * .05;
  float stain = exp(-max(e, 0.) / 5.) * on * smoothstep(0., .5, wet) * (.35 + .65 * noise(vec2(p.y / 9., side)));
  c = mix(c, vec3(.33, .004, .02) * (.4 + .6 * lit), stain);
  // Drips: a shadow, then the drop itself with a window in it.
  if (wet > 0.) {
    c *= 1. - .5 * smoothstep(0., 7., drips(p - vec2(5., 6.)));
    float h = drips(p);
    if (h > 0.) {
      vec3 m = normalize(vec3(h - drips(p + vec2(1, 0)), h - drips(p + vec2(0, 1)), .9));
      float k = max(dot(m, L), 0.);
      vec3 blood = mix(vec3(.20, .0, .012), vec3(.62, .006, .035), k) + pow(max(dot(m, normalize(L + vec3(0, 0, 1))), 0.), 60.) * vec3(1.5, 1.35, 1.3);
      c = mix(c, blood, smoothstep(0., 1.6, h));
    }
  }
  return c;
}

void main() {
  vec3 sum = vec3(0);
  for (int i = 0; i < 4; i++) {
    vec2 f = gl_FragCoord.xy + (vec2(i & 1, i >> 1) - .5) * .5;
    vec2 p = vec2(f.x - size.x * .5, size.y * .5 - f.y) * 1920. / size.x / zoom + focus;
    float s = p.x - mid(p.y), W = gape(p.y);
    sum += abs(s) < W ? inside(p, s, W) : cloth(p, s, W);
  }
  vec3 c = sum / 4.;
  vec2 v = gl_FragCoord.xy / size - .5;
  c *= 1. - dot(v, v) * .75;
  c += (hash(gl_FragCoord.xy + fract(t) * 91.) - .5) * .012;
  color = vec4(film(c * .94) * vec3(1.015, .985, .93), 1);
}`;
