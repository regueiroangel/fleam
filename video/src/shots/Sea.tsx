import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Shader } from '../gl';
import { BONE, expoOut, FASTER, inOut, SIZE, soft, tween } from '../theme';
import timeline from '../timeline.json';
import { Line } from '../Words';

const { drop: HIT, name: NAME } = timeline;
const START = timeline.shots.sea[0];
// Where the music swells for the last time.
const SWELL = NAME + 2.1;

// The mark of fleam, a blade and a drop, over a sea of it.
const SEA = `
uniform float t, lamp, hang, near, gleam;
const vec2 AT = vec2(0., 6.);
const float TIP = 2.05;
float after() { return t - ${HIT.toFixed(3)}; }
float sea(vec2 p) {
  float h = (noise(p * vec2(.45, .75) + vec2(t * .16, t * .22)) - .5) * .20 + (noise(p * vec2(1.1, 1.7) - vec2(t * .3, 1.)) - .5) * .05 + (noise(p * 3.1 + t * .35) - .5) * .007, a = after(), r = length(p - AT);
  if (a > 0.) {
    float front = a * 2.5;
    h += .30 * sin((r - front) * 7.5) * exp(-pow((r - front + .5) / .85, 2.)) / (1. + a * 1.3) * smoothstep(0., .1, a);
    h -= .5 * exp(-r * r * 8.) * exp(-a * 7.) * smoothstep(0., .06, a);
    float jet = max(0., 1.0 * sin(clamp((a - .18) / 1.05, 0., 1.) * 3.14159));
    h += jet * (.72 * exp(-pow(r / .095, 2.)) + .28 * exp(-pow(r / .28, 2.)));
    float crown = exp(-pow((r - .26 - a * .95) * 11., 2.)) * exp(-a * 4.) * smoothstep(0., .07, a), turn = atan(p.x - AT.x, p.y - AT.y);
    h += crown * (.46 + .34 * pow(abs(sin(turn * 7.)), 3.));
  }
  return h;
}
float bead(vec3 q, float r) {
  float top = 2.3 * r;
  if (q.y <= 0.) return length(q) - r;
  if (q.y >= top) return length(q - vec3(0., top, 0.));
  return (length(q.xz) - r * pow(1. - smoothstep(0., top, q.y), .8)) * .55;
}
float ball(vec3 p) {
  float a = after(), d = 9.;
  vec3 q = p - vec3(AT.x, 0., AT.y);
  // It falls from the tip: 0.62 s for that height.
  float fall = max(a + .62, 0.);
  if (a < .05) d = bead(q - vec3(0., TIP - .22 - 4.6 * fall * fall, 0.), max(.001, .15 * smoothstep(-1.37, -.62, a)));
  if (hang > 0.) d = min(d, bead(q - vec3(0., TIP - .39, 0.), .125 * hang));
  if (a > .5) { float b = a - .5; d = min(d, length(q - vec3(0., 1.02 + b * 1.7 - 3.3 * b * b, 0.)) - .07); }
  return d;
}
float edge(vec2 p, vec2 a, vec2 b, inout float s) {
  vec2 e = b - a, w = p - a, d = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.);
  bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x);
  if (all(c) || all(not(c))) s = -s;
  return dot(d, d);
}
float blade(vec3 p) {
  vec2 q = vec2(p.x - AT.x, p.y - TIP) / .0112; // the units of the logo
  q.y = -46. - q.y; float s = 1.;
  float d = edge(q, vec2(-104, -166), vec2(104, -166), s);
  d = min(d, edge(q, vec2(104, -166), vec2(78, -124), s)); d = min(d, edge(q, vec2(78, -124), vec2(44, -124), s));
  d = min(d, edge(q, vec2(44, -124), vec2(0, -46), s)); d = min(d, edge(q, vec2(0, -46), vec2(-44, -124), s));
  d = min(d, edge(q, vec2(-44, -124), vec2(-78, -124), s)); d = min(d, edge(q, vec2(-78, -124), vec2(-104, -166), s));
  float f = s * sqrt(d) * .0112, z = abs(p.z - AT.y);
  // Ground on both sides, to an edge.
  float thick = .02 + .16 * smoothstep(0., .34, -f);
  vec2 w = vec2(f, z - thick);
  return (min(max(w.x, w.y), 0.) + length(max(w, 0.))) * .5 - .004;
}
vec3 room(vec3 d) {
  vec3 c = mix(vec3(.030, .0005, .003), vec3(.001, 0., .0004), smoothstep(-.02, .42, d.y));
  c += vec3(1., .88, .82) * 3.2 * smoothstep(.12, .03, abs(d.y - .62 - d.x * .10)) * smoothstep(.8, .45, abs(d.x + .1));
  c += vec3(1., .9, .86) * 2.4 * smoothstep(.16, .02, abs(d.x + .72 - d.y * .2)) * smoothstep(-.1, .2, d.y) * smoothstep(.95, .6, d.y);
  c += vec3(1., .05, .10) * .9 * smoothstep(.16, .0, abs(d.y - .17)) * smoothstep(.2, .85, d.x);
  c += vec3(1., .03, .08) * .16 * exp(-abs(d.y) * 9.) * exp(-d.x * d.x * 2.);
  return c * lamp;
}
vec3 body(vec3 p, vec3 n, vec3 d) {
  float fr = .035 + .965 * pow(1. - max(dot(n, -d), 0.), 5.);
  vec3 c = vec3(.17, .001, .006) * (.12 + .9 * max(dot(n, normalize(vec3(-.4, .7, -.5))), 0.)) * lamp + vec3(.42, .004, .016) * smoothstep(.05, .9, p.y) * .7 * lamp;
  vec3 q = reflect(d, n); q.y = abs(q.y);
  return c + room(q) * fr * 1.5;
}
void main() {
  vec3 sum = vec3(0);
  for (int k = 0; k < 4; k++) {
    vec2 uv = (gl_FragCoord.xy + (vec2(k & 1, k >> 1) - .5) * .5 - size * .5) / size.y;
    vec3 o = vec3(-.5 * (1. - near), 1.05 - .22 * near, .2 + .55 * (1. - near)), f = normalize(vec3(.08 * (1. - near), .10 + .065 * near, 1.));
    vec3 r = normalize(cross(vec3(0, 1, 0), f)), u = cross(f, r), d = normalize(f * 1.32 + uv.x * r + uv.y * u);
    float s = .6; int hit = 0;
    for (int i = 0; i < 200; i++) {
      vec3 p = o + d * s; float a = p.y - (p.y < 1.4 ? sea(p.xz) : .2), b = ball(p), c = p.y > 1.7 ? blade(p) : 1.7 - p.y + .4;
      a *= mix(.5, .16, exp(-pow(length(p.xz - AT) / .6, 2.)));
      float m = min(a, min(b, c));
      if (m < .0011 * s) { hit = m == b ? 2 : m == c ? 3 : 1; break; }
      s += m; if (s > 44.) break;
    }
    vec3 c = mix(vec3(.022, .0004, .002), vec3(.0008, 0., .0003), smoothstep(-.02, .3, d.y)) * lamp;
    if (hit > 0) {
      vec3 p = o + d * s, n; vec2 e = vec2(.004 + .0022 * s, 0), z = vec2(.003, 0), y = vec2(.007, 0);
      if (hit == 1) { n = normalize(vec3(sea(p.xz - e.xy) - sea(p.xz + e.xy), 2. * e.x, sea(p.xz - e.yx) - sea(p.xz + e.yx))); c = mix(c, body(p, n, d), exp(-max(s - 7., 0.) * .10)); }
      if (hit == 2) { n = normalize(vec3(ball(p + z.xyy) - ball(p - z.xyy), ball(p + z.yxy) - ball(p - z.yxy), ball(p + z.yyx) - ball(p - z.yyx)));
        c = vec3(.40, .002, .016) * (.22 + .95 * max(dot(n, normalize(vec3(-.5, .7, -.6))), 0.)) + vec3(1., .85, .8) * 1.8 * pow(max(dot(n, normalize(vec3(-.45, .55, -1.))), 0.), 70.) + vec3(.8, .02, .05) * pow(1. - max(dot(n, -d), 0.), 3.); c *= lamp; }
      if (hit == 3) { n = normalize(vec3(blade(p + y.xyy) - blade(p - y.xyy), blade(p + y.yxy) - blade(p - y.yxy), blade(p + y.yyx) - blade(p - y.yyx)));
        vec3 q = reflect(d, n), l = room(q); l = mix(vec3(dot(l, vec3(.3, .5, .2))), l, .12);
        c = vec3(.86, .89, .96) * (l + (.015 + .20 * pow(max(dot(n, normalize(vec3(-.65, .5, -.6))), 0.), 3.)) * lamp) + vec3(.05, .001, .004) * smoothstep(.0, -.8, q.y) * lamp;
        c += vec3(1., .96, .92) * .55 * exp(-pow((p.x - AT.x + .6 * (p.y - TIP) - gleam) / .30, 2.)) * (.35 + .65 * max(dot(n, normalize(vec3(-.3, .5, -.8))), 0.));
        c *= .93 + .14 * noise(vec2(p.x * 3., p.y * 160.)); }
    }
    sum += c;
  }
  vec3 c = sum / 4.;
  c += (hash(gl_FragCoord.xy + fract(t) * 91.) - .5) * .008;
  // The water goes dark towards us, where the words are.
  c *= mix(.16, 1., smoothstep(.0, mix(.30, .42, near), gl_FragCoord.y / size.y));
  color = vec4(film(c * 1.25), 1);
}`;

export const Sea = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const near = tween(t, START, SWELL + 1.6, 0, 1, soft);
  const lamp =
    tween(t, START, START + 0.55, 0, 1, soft) +
    0.5 * tween(t, HIT, HIT + 0.05, 0, 1) * Math.exp(-Math.max(0, t - HIT) * 3);
  const url = tween(t, SWELL, SWELL + 0.8, 0, 1, expoOut);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Shader
        code={SEA}
        uniforms={{
          t,
          near,
          lamp,
          gleam: tween(t, SWELL - 0.6, SWELL + 0.8, -1.8, 2.6, soft),
          hang: tween(t, NAME + 0.1, NAME + 1.6, 0, 1, inOut),
        }}
      />
      <Line of={`One ${SIZE} MB file, no Node.js`} at={HIT + 0.7} until={NAME} y={962} size={76} />
      <Line
        of="fleam"
        at={NAME + 0.3}
        y={700}
        size={220}
        weight={640}
        style={{ letterSpacing: '-0.045em' }}
      />
      <Line
        of={`SVGO’s output, ${FASTER.svgo}× faster`}
        at={NAME + 1.1}
        y={862}
        size={66}
        weight={480}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 934,
          textAlign: 'center',
          fontFamily: 'JetBrains Mono',
          fontWeight: 500,
          fontSize: 32,
          letterSpacing: '-0.02em',
          color: BONE,
          opacity: url * 0.72,
        }}
      >
        github.com/regueiroangel/fleam
      </div>
    </AbsoluteFill>
  );
};
