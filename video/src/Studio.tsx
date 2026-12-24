import { useLayoutEffect, useRef } from 'react';
import { getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';

/** What a shot can move. The lens and the lights are sampled many times for each frame. */
export type Set = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  /** Where the camera is, what it looks at, what is sharp, and how wide the lens is open. */
  shot: { from: THREE.Vector3; to: THREE.Vector3; sharp: number; open: number; roll: number };
  /** A lamp with a size, and light from all of the sky. Both throw shadows around `around`, `half` wide. */
  key: { at: THREE.Vector3; size: number; power: number; color: THREE.Color };
  sky: { power: number; color: THREE.Color };
  shade: { around: THREE.Vector3; half: number };
  look: { exposure: number; bloom: number };
};
export type Make = (set: Set) => (t: number) => void;

const [W, H] = [1920, 1080];
const TRIANGLE = new THREE.BufferGeometry().setAttribute(
  'position',
  new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
);
const pass = (
  code: string,
  uniforms: Record<string, unknown>,
  blending: THREE.Blending = THREE.NoBlending,
) => {
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader:
      'in vec3 position; out vec2 uv; void main() { uv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; in vec2 uv; out vec4 color; ${code}`,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
    depthTest: false,
    depthWrite: false,
    transparent: blending !== THREE.NoBlending,
    blending,
  });
  const mesh = new THREE.Mesh(TRIANGLE, material);
  mesh.frustumCulled = false;
  return { mesh, uniforms: material.uniforms };
};

const camera = new THREE.Camera();
const radical = (i: number, base: number) => {
  let [r, f] = [0, 1 / base];
  for (let n = i; n > 0; n = Math.floor(n / base), f /= base) r += f * (n % base);
  return r;
};

const studio = (canvas: HTMLCanvasElement, make: Make, samples: number, shutter: number) => {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  const scene = new THREE.Scene();
  const set: Set = {
    scene,
    camera: new THREE.PerspectiveCamera(35, W / H, 0.05, 900),
    renderer,
    shot: {
      from: new THREE.Vector3(0, 0, 10),
      to: new THREE.Vector3(),
      sharp: 0,
      open: 0,
      roll: 0,
    },
    key: {
      at: new THREE.Vector3(-6, 12, 8),
      size: 0.12,
      power: 3,
      color: new THREE.Color('#fff4ea'),
    },
    sky: { power: 1, color: new THREE.Color('#c9d6ff') },
    shade: { around: new THREE.Vector3(), half: 20 },
    look: { exposure: 1, bloom: 0.5 },
  };
  const lamp = (bias: number) => {
    const light = new THREE.DirectionalLight();
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.radius = 2;
    light.shadow.bias = bias;
    scene.add(light, light.target);
    return light;
  };
  const [key, sky] = [lamp(-0.0005), lamp(-0.001)];
  const move = make(set);

  const target = (w: number, h: number, type: THREE.TextureDataType, depth = false) =>
    new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: depth, generateMipmaps: false });
  const one = target(W, H, THREE.HalfFloatType, true);
  const sum = target(W, H, THREE.FloatType);
  const add = pass(
    'uniform sampler2D map; uniform float part; void main() { color = vec4(min(texture(map, uv).rgb, vec3(24.)) * part, 1.); }',
    { map: one.texture, part: 1 / samples },
    THREE.AdditiveBlending,
  );
  // The glow: smaller and smaller copies, and back up.
  const levels = Array.from(
    { length: 7 },
    (_, i) =>
      [
        target(W >> (i + 1), H >> (i + 1), THREE.HalfFloatType),
        target(W >> (i + 1), H >> (i + 1), THREE.HalfFloatType),
      ] as const,
  );
  const down = pass(
    `uniform sampler2D map; uniform vec2 px; uniform float first;
     vec3 at(vec2 o) { vec3 c = texture(map, uv + o * px).rgb; if (first > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 2.2, l); } return c; }
     void main() { color = vec4((at(vec2(-1)) + at(vec2(1, -1)) + at(vec2(-1, 1)) + at(vec2(1))) * .125 + (at(vec2(0)) * 2. + at(vec2(-2, 0)) + at(vec2(2, 0)) + at(vec2(0, -2)) + at(vec2(0, 2))) / 12., 1.); }`,
    { map: null, px: new THREE.Vector2(), first: 0 },
  );
  const up = pass(
    `uniform sampler2D map, same; uniform vec2 px;
     void main() { vec3 c = vec3(0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture(map, uv + vec2(x, y) * px).rgb * float((2 - abs(x)) * (2 - abs(y))) / 16.;
     color = vec4(texture(same, uv).rgb + c * .92, 1.); }`,
    { map: null, same: null, px: new THREE.Vector2() },
  );
  const last = pass(
    `uniform sampler2D map, glow; uniform float exposure, bloom, seed;
     float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
     vec3 film(vec3 c) {
       const mat3 a = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), b = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
       c = a * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081); return clamp(b * c, 0., 1.);
     }
     void main() {
       vec2 d = uv - .5; vec2 off = d * dot(d, d) * .006;
       vec3 c = vec3(texture(map, uv + off).r, texture(map, uv).g, texture(map, uv - off).b) + texture(glow, uv).rgb * bloom;
       c *= exposure * (1. - dot(d, d) * .55);
       c = pow(film(c), vec3(1. / 2.2));
       color = vec4(c + (hash(gl_FragCoord.xy + seed) - .5) * .016, 1.);
     }`,
    { map: sum.texture, glow: levels[0][1].texture, exposure: 1, bloom: 0.1, seed: 0 },
  );
  const draw = (what: { mesh: THREE.Mesh }, to: THREE.WebGLRenderTarget | null) => {
    renderer.setRenderTarget(to);
    renderer.render(what.mesh, camera);
  };

  const [side, high, ahead, lens] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  return (frame: number, fps: number) => {
    renderer.setRenderTarget(sum);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    for (let i = 0; i < samples; i++) {
      const [a, b, c] = [radical(i + 1, 2), radical(i + 1, 3), radical(i + 1, 5)];
      move((frame + ((i + 0.5) / samples) * shutter) / fps);
      const { shot, camera: eye } = set;
      ahead.subVectors(shot.to, shot.from);
      const far = shot.sharp || ahead.length();
      ahead.normalize();
      side.crossVectors(ahead, eye.up).normalize();
      high.crossVectors(side, ahead);
      const [r, turn] = [Math.sqrt(a) * shot.open, b * Math.PI * 2];
      lens
        .copy(shot.from)
        .addScaledVector(side, Math.cos(turn) * r)
        .addScaledVector(high, Math.sin(turn) * r);
      eye.position.copy(lens);
      eye.lookAt(ahead.multiplyScalar(far).add(shot.from));
      eye.rotateZ(shot.roll);
      eye.setViewOffset(W, H, c - 0.5, radical(i + 1, 7) - 0.5, W, H);
      eye.updateProjectionMatrix();
      // The lamp is a disc and the sky a dome: each sample sees another point of them.
      const { around, half } = set.shade;
      for (const [light, at] of [
        [
          key,
          side
            .copy(set.key.at)
            .normalize()
            .add(high.set(c - 0.5, a - 0.5, b - 0.5).multiplyScalar(set.key.size * 2))
            .normalize(),
        ],
        [
          sky,
          new THREE.Vector3(
            Math.cos(c * 6.2832) * Math.sqrt(b),
            Math.sqrt(1 - b) + 0.05,
            Math.sin(c * 6.2832) * Math.sqrt(b),
          ).normalize(),
        ],
      ] as const) {
        light.position.copy(around).addScaledVector(at, half * 3);
        light.target.position.copy(around);
        const { camera: view } = light.shadow;
        if (view.right !== half) {
          Object.assign(view, {
            left: -half,
            right: half,
            top: half,
            bottom: -half,
            near: 0.1,
            far: half * 7,
          });
          view.updateProjectionMatrix();
        }
        light.shadow.normalBias = half * 0.0012;
      }
      key.intensity = set.key.power;
      key.color.copy(set.key.color);
      sky.intensity = set.sky.power;
      sky.color.copy(set.sky.color);
      renderer.setRenderTarget(one);
      renderer.setClearColor((scene.fog as THREE.FogExp2 | null)?.color ?? 0x000000, 1);
      renderer.clear();
      renderer.render(scene, eye);
      draw(add, sum);
    }
    let from: THREE.WebGLRenderTarget = sum;
    levels.forEach(([to], i) => {
      down.uniforms.map.value = from.texture;
      down.uniforms.px.value.set(1 / from.width, 1 / from.height);
      down.uniforms.first.value = i ? 0 : 1;
      draw(down, to);
      from = to;
    });
    for (let i = levels.length - 2; i >= 0; i--) {
      const below = i === levels.length - 2 ? levels[i + 1][0] : levels[i + 1][1];
      up.uniforms.map.value = below.texture;
      up.uniforms.same.value = levels[i][0].texture;
      up.uniforms.px.value.set(1 / below.width, 1 / below.height);
      draw(up, levels[i][1]);
    }
    last.uniforms.exposure.value = set.look.exposure;
    last.uniforms.bloom.value = set.look.bloom * 0.16;
    last.uniforms.seed.value = (frame % 61) * 7.13;
    draw(last, null);
    renderer.getContext().finish();
  };
};

/** A scene in space, filmed: each frame is the mean of many, over the time the shutter is open, the lens and the lamps. */
export const Studio = ({
  make,
  samples = Number(getInputProps().samples ?? 24),
  shutter = 0.8,
}: {
  make: Make;
  samples?: number;
  shutter?: number;
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const made = useRef<ReturnType<typeof studio> | null>(null);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  useLayoutEffect(() => {
    made.current ??= studio(ref.current!, make, samples, shutter);
    made.current(frame, fps);
  }, [frame, fps, make, samples, shutter]);
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: W, height: H }} />;
};

/** What shiny things reflect: a black room with soft boxes. */
export const room = (
  { scene, renderer }: Set,
  boxes: [x: number, y: number, z: number, w: number, h: number, color: string, power: number][],
  power = 1,
) => {
  const place = new THREE.Scene();
  place.background = new THREE.Color('#030306');
  for (const [x, y, z, w, h, color, light] of boxes) {
    const box = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(light),
        side: THREE.DoubleSide,
      }),
    );
    box.position.set(x, y, z);
    box.lookAt(0, 0, 0);
    place.add(box);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(place, 0.01).texture;
  scene.environmentIntensity = power;
};

export const mixed = (a: THREE.Vector3, b: THREE.Vector3, k: number, out: THREE.Vector3) =>
  out.copy(a).lerp(b, k);
