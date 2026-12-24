import { AbsoluteFill } from 'remotion';
import { Shader } from '../gl';
import { BONE, SIZE, tween, useTime } from '../theme';
import { Center, Words } from '../Words';

const HIT = 0.5;
const SEA = `
uniform float t, rise;
const vec2 AT = vec2(0., 4.6);
float after() { return t - ${HIT.toFixed(2)}; }
float sea(vec2 p) {
  float h = (noise(p * vec2(.5, .8) + vec2(t * .16, t * .22)) - .5) * .22 + (noise(p * vec2(1.1, 1.7) - vec2(t * .3, 1.)) - .5) * .06 + (noise(p * 3.1 + t * .35) - .5) * .008, a = after(), r = length(p - AT);
  if (a > 0.) {
    float front = a * 2.3;
    h += .24 * sin((r - front) * 8.5) * exp(-pow((r - front + .5) / .75, 2.)) / (1. + a * 1.7) * smoothstep(0., .1, a);
    h -= .42 * exp(-r * r * 9.) * exp(-a * 7.) * smoothstep(0., .06, a);
    float jet = max(0., 1.05 * sin(clamp((a - .16) / .95, 0., 1.) * 3.14159));
    h += jet * (.72 * exp(-pow(r / .085, 2.)) + .28 * exp(-pow(r / .26, 2.)));
    float crown = exp(-pow((r - .22 - a * .75) * 13., 2.)) * exp(-a * 5.) * smoothstep(0., .08, a);
    float turn = atan(p.x - AT.x, p.y - AT.y);
    h += crown * (.32 + .22 * pow(abs(sin(turn * 7.)), 3.));
  }
  return h;
}
float ball(vec3 p) {
  float a = after();
  float d = 9.;
  if (a < .04) { vec3 q = p - vec3(AT.x, .1 - a * 7.5 + a * a * 3., AT.y); q.y *= .86; d = length(q) - .13 * (1. - .45 * smoothstep(.0, .5, q.y)); }
  if (a > .45) { float b = a - .45; vec3 q = p - vec3(AT.x, 1.1 + b * 1.6 - 3.1 * b * b, AT.y); d = min(d, length(q) - .075); }
  return d;
}
// A black studio with two long windows.
vec3 room(vec3 d) {
  vec3 c = mix(vec3(.030, .0005, .003), vec3(.001, 0., .0004), smoothstep(-.02, .42, d.y));
  c += vec3(1., .88, .82) * 3.4 * smoothstep(.12, .03, abs(d.y - .62 - d.x * .10)) * smoothstep(.8, .45, abs(d.x + .1));
  c += vec3(1., .06, .12) * .5 * smoothstep(.16, .0, abs(d.y - .17)) * smoothstep(.2, .85, d.x);
  c += vec3(1., .03, .08) * .16 * exp(-abs(d.y) * 9.) * exp(-d.x * d.x * 2.);
  return c;
}
void main() {
  vec3 sum = vec3(0);
  for (int k = 0; k < 2; k++) {
    vec2 uv = (gl_FragCoord.xy + (float(k) - .25) * .5 - size * .5) / size.y;
    vec3 o = vec3(-.35 + t * .07, 1.02 + rise * .25, 0.), f = normalize(vec3(.075 - t * .015, -.02 - rise * .05, 1.));
    vec3 r = normalize(cross(vec3(0, 1, 0), f)), u = cross(f, r), d = normalize(f * 1.55 + uv.x * r + uv.y * u);
    float s = .6, last = 0.; bool hit = false, drop = false;
    for (int i = 0; i < 220; i++) {
      vec3 p = o + d * s; float a = p.y - sea(p.xz), b = ball(p), m = min(a * mix(.5, .16, exp(-pow(length(p.xz - AT) / .6, 2.))), b);
      if (m < .0012 * s) { hit = true; drop = b < .01; break; }
      s += m; if (s > 40.) break;
    }
    vec3 c = mix(vec3(.030, .0005, .003), vec3(.001, 0., .0004), smoothstep(-.02, .3, d.y));
    if (hit) {
      vec3 p = o + d * s, n; vec2 e = vec2(.004 + .0022 * s, 0);
      if (drop) n = normalize(vec3(ball(p + e.xyy) - ball(p - e.xyy), ball(p + e.yxy) - ball(p - e.yxy), ball(p + e.yyx) - ball(p - e.yyx)));
      else n = normalize(vec3(sea(p.xz - e.xy) - sea(p.xz + e.xy), 2. * e.x, sea(p.xz - e.yx) - sea(p.xz + e.yx)));
      float fr = .035 + .965 * pow(1. - max(dot(n, -d), 0.), 5.);
      vec3 body = vec3(.20, .001, .007) * (.12 + .9 * max(dot(n, normalize(vec3(-.4, .7, -.5))), 0.));
      body += vec3(.42, .004, .016) * smoothstep(.05, .9, p.y) * .7;
      vec3 q = reflect(d, n); q.y = abs(q.y);
      vec3 wet = body + room(q) * fr * 1.5;
      if (drop) wet = vec3(.34, .002, .014) * (.25 + .9 * max(dot(n, normalize(vec3(-.5, .7, -.6))), 0.)) + vec3(1., .85, .8) * 1.6 * pow(max(dot(n, normalize(vec3(-.45, .55, -1.))), 0.), 90.);
      c = mix(c, wet, exp(-max(s - 6., 0.) * .10));
    }
    sum += c;
  }
  vec3 c = sum / 2.;
  c += (hash(gl_FragCoord.xy + fract(t) * 91.) - .5) * .008;
  color = vec4(film(c * 1.25), 1);
}`;

export const Sea = () => {
  const t = useTime();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Shader code={SEA} uniforms={{ t, rise: tween(t, 0, 3.5, 0, 1) }} />
      <Center y={92}>
        <Words
          of={`${SIZE} MB.`}
          at={0.85}
          until={3.3}
          size={230}
          weight={780}
          color={BONE}
          style={{ position: 'relative' }}
        />
      </Center>
      <Center y={336}>
        <Words
          of="One file. No Node.js."
          at={1.15}
          until={3.32}
          size={66}
          weight={460}
          color="#e8cfcf"
          style={{ position: 'relative' }}
          stagger={0.04}
        />
      </Center>
    </AbsoluteFill>
  );
};
