import { AbsoluteFill } from 'remotion';
import * as THREE from 'three';
import { petals, shade } from '../../flower.mjs';
import { useFonts } from '../gl';
import letters from '../letters.json';
import { makeFlower, point } from '../petals';
import { mixed, room, type Set, Studio } from '../Studio';
import { inOut, LIGHTER, soft, tween } from '../theme';
import timeline from '../timeline.json';
import { Line } from '../Words';

const { cut: CUT, burst: BURST, gather: GATHER, bloom: BLOOM, flat: FLAT } = timeline;
const [WIDE, HIGH, DEEP] = [18, 32, 5];
const [MIDDLE, SLOPE] = [17, Math.tan(0.36)];
const ALONG = new THREE.Vector3(1, SLOPE, 0).normalize();
const ACROSS = new THREE.Vector3(-ALONG.y, ALONG.x, 0);
const FLOWER = new THREE.Vector3(0, 74, 0);

const [COLUMNS, STEP] = [282, 0.0632];
const ATLAS = 16;

const atlas = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fff';
  g.font = '700 104px "JetBrains Mono"';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 32; i < 127; i++)
    g.fillText(
      String.fromCharCode(i),
      ((i % ATLAS) + 0.5) * 128,
      (Math.floor(i / ATLAS) + 0.5) * 128,
    );
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 16;
  return texture;
};

/** Every letter of the file, on the face of the slab. The graphics card moves them: there are more than fifty thousand. */
const makeLetters = () => {
  const place = [...letters.text]
    .map((c, i) => ({ c: c.charCodeAt(0), i, stays: letters.stays[i] === '1' }))
    .filter(({ c }) => c > 32);
  const rows = Math.ceil(letters.text.length / COLUMNS);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.instanceCount = place.length;
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const [home, goal, tint, code] = [3, 3, 3, 2].map((n) => new Float32Array(place.length * n));
  const all = petals();
  const total = all.reduce((s, p) => s + p.long * p.wide, 0);
  const kept = place.filter((p) => p.stays).length;
  let [petal, left] = [0, 0];
  const out = new THREE.Vector3();
  const random = (i: number, k: number) => {
    const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  place.forEach(({ c, i, stays }, n) => {
    home.set(
      [
        ((i % COLUMNS) - (COLUMNS - 1) / 2) * STEP,
        HIGH - 0.35 - ((Math.floor(i / COLUMNS) + 0.5) * (HIGH - 0.7)) / rows,
        DEEP / 2 + 0.012,
      ],
      n * 3,
    );
    code.set([c, stays ? 1 : 0], n * 2);
    if (stays) {
      if (left <= 0 && petal < all.length)
        left += (all[petal++].long * all[petal - 1].wide * kept) / total;
      left--;
      const p = all[petal - 1];
      const [u, v] = [random(n, 1) ** 0.8, random(n, 2) * 1.7 - 0.85];
      point(p, u, v, 1, 0, 1, 0, out);
      const [r, g, b] = shade(p.k * (0.8 + 0.2 * u), 1.1);
      goal.set(out.toArray(), n * 3);
      tint.set(
        new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).toArray(),
        n * 3,
      );
    }
  });
  geometry.setAttribute('home', new THREE.InstancedBufferAttribute(home, 3));
  geometry.setAttribute('goal', new THREE.InstancedBufferAttribute(goal, 3));
  geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
  geometry.setAttribute('code', new THREE.InstancedBufferAttribute(code, 2));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    uniforms: {
      t: { value: 0 },
      map: { value: atlas() },
      upper: { value: new THREE.Matrix4() },
      bloom: { value: new THREE.Matrix4() },
      fogged: { value: 0 },
    },
    vertexShader: `
      attribute vec3 home, goal, tint; attribute vec2 code; uniform float t; uniform mat4 upper, bloom; varying vec2 at; varying vec4 ink; varying float far;
      float rnd(float k) { return fract(sin(dot(home.xy + k, vec2(127.1, 311.7))) * 43758.5453); }
      mat3 spin(vec3 a, float r) { a = normalize(a); float c = cos(r), s = sin(r), o = 1. - c; return mat3(a.x*a.x*o+c, a.x*a.y*o+a.z*s, a.x*a.z*o-a.y*s, a.x*a.y*o-a.z*s, a.y*a.y*o+c, a.y*a.z*o+a.x*s, a.x*a.z*o+a.y*s, a.y*a.z*o-a.x*s, a.z*a.z*o+c); }
      vec3 swirl(vec3 p) { return vec3(sin(p.y * .31 + p.z * .17) + sin(p.z * .53 + 1.), sin(p.z * .29 + p.x * .19 + 2.) + sin(p.x * .47), sin(p.x * .27 + p.y * .23 + 4.) + sin(p.y * .59 + 3.)); }
      void main() {
        float off = home.y - ${MIDDLE.toFixed(1)} - home.x * ${SLOPE.toFixed(5)}, near = abs(off) * ${ALONG.x.toFixed(5)};
        float a = rnd(1.), b = rnd(2.), c = rnd(3.), stays = code.y;
        vec3 p = home; mat3 turn = mat3(1.); float size = 1.;
        if (off > 0.) { p = (upper * vec4(home, 1.)).xyz; turn = mat3(upper); }
        ink = vec4(.60, .56, .52, .95);
        if (stays < .5) {
          // What has to go turns red, starts to glow, and is thrown out by the cut.
          float hot = smoothstep(0., .25, t - .5 - a * .9);
          ink = vec4(mix(ink.rgb, vec3(.75, .006, .03), hot), .95);
          float age = t - ${BURST.toFixed(3)} - near * .024 - b * b * .30;
          float wake = smoothstep(${CUT.toFixed(3)}, ${BURST.toFixed(3)}, t) * exp(-near * .35);
          ink.rgb += vec3(2.6, .05, .10) * wake;
          if (age > 0.) {
            float way = sign(off) * (.25 + .75 * a);
            vec3 v = vec3(${ACROSS.x.toFixed(4)}, ${ACROSS.y.toFixed(4)}, 0.) * way * (5. + 7. * exp(-near * .3)) + vec3((b - .5) * 26., (c - .32) * 17., 9. + 40. * c * c + 9. * a);
            float d = 1. - exp(-age * 1.5);
            p += v * d / 1.5 * 1.25 + swirl(p * .8 + v) * age * .55 + vec3(0., -2.6 * age * age, 0.);
            turn = spin(vec3(a - .5, b - .5, c - .5), age * (3. + 9. * b)) * turn;
            size = 1. + (.5 + 8. * smoothstep(.95, 1., a)) * smoothstep(0., .45, age);
            ink.rgb = mix(ink.rgb, vec3(2.6, .03, .09) * (.05 + .22 * c * c + 4.6 * exp(-age * 4.2)), smoothstep(0., .15, age));
          }
        } else {
          // What stays is the picture: it leaves the slab and becomes the flower.
          float age = (t - ${GATHER.toFixed(3)} - (1. - home.y / ${HIGH.toFixed(1)}) * .75 - a * .22) / (1.45 + .3 * b);
          if (age > 0.) {
            float k = clamp(age, 0., 1.), e = k * k * k * (k * (k * 6. - 15.) + 10.);
            vec3 to = (bloom * vec4(goal, 1.)).xyz;
            vec3 mid = vec3((a - .5) * 20., 44. + 14. * b, 12. + 12. * c);
            float round = e * 5.2 + c * .8;
            mid.xz += vec2(cos(round), sin(round)) * (5. + 6. * a);
            p = mix(mix(p, mid, e), mix(mid, to, e), e) + swirl(p * .5 + t) * 1.1 * sin(e * 3.14159);
            turn = spin(vec3(a - .5, b - .5, c - .5), (1. - e) * 9. * k + (1. - k) * 0. + a * 6. * k) * turn;
            size = mix(1., 1.7, e) + 1.5 * sin(e * 3.14159);
            ink = vec4(mix(ink.rgb, mix(vec3(4.2, 1.1, .75), tint * 2.4, e), smoothstep(0., .10, k)), .95);
            size *= 1. - smoothstep(${(BLOOM - 0.05).toFixed(3)}, ${(BLOOM + 0.75).toFixed(3)}, t - b * .2);
          }
        }
        vec4 q = viewMatrix * vec4(p + turn * vec3(position.xy * .136 * size, 0.), 1.);
        far = -q.z;
        at = vec2((mod(code.x, 16.) + position.x + .5) / 16., 1. - (floor(code.x / 16.) + .5 - position.y) / 16.);
        gl_Position = projectionMatrix * q;
      }`,
    fragmentShader: `
      uniform sampler2D map; varying vec2 at; varying vec4 ink; varying float far;
      void main() { float a = texture2D(map, at).a * ink.a * smoothstep(.12, .5, far); if (a < .08) discard; gl_FragColor = vec4(ink.rgb * exp(-pow(far * .0075, 2.)), a); }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, uniforms: material.uniforms };
};

const make = (set: Set) => {
  const { scene, camera, shot, key, sky, shade: shadow, look } = set;
  scene.fog = new THREE.FogExp2('#05060a', 0.0085);
  room(
    set,
    [
      [-10, 10, 8, 8, 14, '#ffffff', 6],
      [12, 3, 2, 3, 18, '#c4cfff', 2.4],
      [0, 16, 0, 16, 5, '#ffffff', 3],
      [0, 2, -14, 26, 2, '#ff2040', 3],
    ],
    0.35,
  );
  const stone = new THREE.MeshPhysicalMaterial({
    color: '#16171d',
    roughness: 0.42,
    clearcoat: 0.7,
    clearcoatRoughness: 0.22,
  });

  /** Half of the slab: the outline of its face, pushed back. */
  const half = (points: [number, number][]) => {
    const geometry = new THREE.ExtrudeGeometry(
      new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))),
      { depth: DEEP, bevelEnabled: false },
    );
    const mesh = new THREE.Mesh(geometry.translate(0, 0, -DEEP / 2), stone);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const edge = (x: number) => MIDDLE + x * SLOPE;
  const w = WIDE / 2;
  const lower = half([
    [-w, 0],
    [w, 0],
    [w, edge(w)],
    [-w, edge(-w)],
  ]);
  const upper = half([
    [-w, edge(-w)],
    [w, edge(w)],
    [w, HIGH],
    [-w, HIGH],
  ]);
  // Inside, it is red and wet.
  const flesh = new THREE.MeshPhysicalMaterial({
    color: '#7a0014',
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    emissive: '#ff0a26',
    emissiveIntensity: 0.6,
    side: THREE.DoubleSide,
  });
  const wound = (sign: number) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(WIDE / ALONG.x, DEEP, 1, 1).rotateX(-Math.PI / 2),
      flesh,
    );
    mesh.rotation.z = Math.atan(SLOPE);
    mesh.position.set(0, MIDDLE, 0).addScaledVector(ACROSS, sign * 0.006);
    return mesh;
  };
  lower.add(wound(1));
  upper.add(wound(-1));
  scene.add(lower, upper);

  const text = makeLetters();
  scene.add(text.mesh);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2),
    new THREE.MeshPhysicalMaterial({
      color: '#0c0d13',
      roughness: 0.38,
      metalness: 0.2,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
    }),
  );
  floor.receiveShadow = true;
  scene.add(floor);

  // The blade is too fast to be seen: what is left is its light.
  const flash = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(14, 11, 10),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  flash.rotation.z = Math.atan(SLOPE);
  scene.add(flash);
  // It is not alone: more of them, as far as one can see, before a low light that turns red.
  const horizon = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 260).translate(0, 130, 0),
    new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: { tint: { value: new THREE.Color() } },
      vertexShader:
        'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader:
        'varying vec3 p; uniform vec3 tint; void main() { gl_FragColor = vec4(vec3(.0015, .0018, .003) + tint * exp(-p.y / 26.) * (.35 + .65 * exp(-pow((p.x - 40.) / 170., 2.))), 1.); }',
    }),
  );
  horizon.position.z = -330;
  scene.add(horizon);
  const others = new THREE.InstancedMesh(
    new THREE.BoxGeometry(WIDE, HIGH, DEEP).translate(0, HIGH / 2, 0),
    stone,
    90,
  );
  others.frustumCulled = false;
  for (let i = 0; i < 90; i++) {
    const [row, column] = [Math.floor(i / 15), (i % 15) - 7];
    const wave = Math.sin(i * 12.9898) * 43758.5453;
    const k = wave - Math.floor(wave);
    others.setMatrixAt(
      i,
      new THREE.Matrix4()
        .makeScale(1, 0.7 + 0.7 * k, 1)
        .setPosition((column + (row % 2) / 2 + 0.25) * 42 + (k - 0.5) * 8, 0, -52 - row * 44),
    );
  }
  scene.add(others);
  const seam = new THREE.Mesh(
    flash.geometry,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.12, 0.3), fog: false }),
  );
  seam.rotation.z = flash.rotation.z;
  seam.position.set(0, MIDDLE, DEEP / 2 + 0.03);
  scene.add(seam);
  const glow = new THREE.PointLight('#ff1030', 0, 90, 1.6);
  scene.add(glow);
  const dust = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshPhysicalMaterial({ color: '#2a2b33', roughness: 0.6 }),
    900,
  );
  dust.castShadow = true;
  dust.frustumCulled = false;
  scene.add(dust);
  const bits = Array.from({ length: 900 }, (_, i) => {
    const r = (k: number) => {
      const x = Math.sin(i * 91.17 + k * 47.71) * 43758.5453;
      return x - Math.floor(x);
    };
    const x = (r(1) - 0.5) * WIDE;
    return {
      from: new THREE.Vector3(x, edge(x), (r(2) - 0.5) * DEEP + 1),
      v: new THREE.Vector3((r(3) - 0.6) * 22, (r(4) - 0.35) * 18, (r(5) - 0.15) * 30),
      size: 0.03 + 0.34 * r(6) ** 5,
      spin: r(7) * 14,
      red: r(8) > 0.6,
    };
  });
  bits.forEach(({ red }, i) =>
    dust.setColorAt(i, red ? new THREE.Color(2.2, 0.02, 0.06) : new THREE.Color(1, 1, 1)),
  );

  const flower = makeFlower();
  const stand = new THREE.Group();
  stand.position.copy(FLOWER);
  stand.scale.setScalar(1.5);
  const tile = new THREE.Mesh(
    new THREE.BoxGeometry(11.03, 0.4, 11.03),
    new THREE.MeshPhysicalMaterial({ color: '#d9d7d2', roughness: 0.55, clearcoat: 0.25 }),
  );
  tile.receiveShadow = true;
  stand.add(flower.group, tile);
  scene.add(stand);

  const d = new THREE.Object3D();
  const slide = new THREE.Vector3();
  const [v1, v2] = [new THREE.Vector3(), new THREE.Vector3()];
  // Where the camera is and what it looks at.
  const skim = {
    a: [new THREE.Vector3(-7.4, 27.6, 3.35), new THREE.Vector3(-5.2, 28.6, 2.5)],
    b: [new THREE.Vector3(-1.2, 24.6, 4.7), new THREE.Vector3(-0.2, 23.7, 2.5)],
  };
  const hero = {
    a: [new THREE.Vector3(8.5, 1.5, 25), new THREE.Vector3(0.9, 14.2, 0)],
    b: [new THREE.Vector3(6.4, 1.9, 23), new THREE.Vector3(0.5, 14.8, 0)],
  };
  // The tile ends as large and as high as the first one of the next shot.
  const LOW = 1.35;
  const above = [new THREE.Vector3(0, 74 - LOW, 43), new THREE.Vector3(0, 74 - LOW, 0)];

  return (t: number) => {
    // The upper half: a hair at first, then all its weight.
    const tau = Math.max(0, t - BURST);
    const slip = tween(t, CUT + 0.35, BURST, 0, 0.55, (x) => x ** 3) + 1.5 * tau + 4.6 * tau * tau;
    slide.copy(ALONG).multiplyScalar(-slip);
    const tip = 0.4 * Math.max(0, tau - 0.6) ** 2;
    d.position.copy(slide).add(v1.set(0, -5 * Math.max(0, tau - 0.9) ** 2, 0));
    d.rotation.set(0, 0, tip);
    d.scale.setScalar(1);
    d.updateMatrix();
    upper.matrixAutoUpdate = false;
    upper.matrix.copy(d.matrix);
    text.uniforms.upper.value.copy(d.matrix);
    text.uniforms.t.value = t;

    const pass = tween(t, CUT, CUT + 0.075, 0, 1, (x) => x);
    const fade = t < CUT ? 0 : Math.exp(-(t - CUT) * 5.5);
    const reach = 60 * pass;
    flash.position.set(0, MIDDLE, DEEP / 2 + 0.05).addScaledVector(ALONG, 30 - reach / 2);
    flash.scale.set(Math.max(reach, 0.01), 0.05 + 0.22 * Math.exp(-Math.max(0, t - CUT) * 9), 1);
    (flash.material as THREE.MeshBasicMaterial).opacity = t < BURST ? Math.min(1, fade) : 0;
    flash.visible = t >= CUT && t < BURST;

    seam.visible = t > CUT && t < BURST + 0.6;
    seam.scale.set(
      WIDE / ALONG.x,
      (0.03 + 0.17 * tween(t, CUT, BURST, 0, 1, (x) => x ** 2)) *
        (1 + 9 * Math.min(1, tau / 0.05)) *
        Math.exp(-tau * 9),
      1,
    );
    const open = Math.min(1, tau / 0.12);
    const red = tween(t, CUT, BURST, 0, 0.35, soft) + 0.65 * open;
    horizon.material.uniforms.tint.value.setRGB(
      0.035 + 0.16 * red,
      0.045 * (1 - red) + 0.002,
      0.075 * (1 - red) + 0.008,
    );
    flesh.emissiveIntensity = 0.5 + 2.6 * open * Math.exp(-tau * 1.1);
    glow.position.set(0, MIDDLE + 0.6, -0.4);
    glow.intensity =
      (t > CUT ? 90 * tween(t, CUT, BURST, 0, 1) : 0) + 16000 * open * Math.exp(-tau * 1.8);
    dust.visible = tau > 0 && tau < 3.2;
    if (dust.visible) {
      bits.forEach(({ from, v, size, spin }, i) => {
        d.position.copy(from).addScaledVector(v, (1 - Math.exp(-tau * 1.2)) / 1.2);
        d.position.y -= 5 * tau * tau;
        d.rotation.set(spin * tau, spin * tau * 0.7, i);
        d.scale.setScalar(size * Math.min(1, tau * 12));
        d.updateMatrix();
        dust.setMatrixAt(i, d.matrix);
      });
      dust.instanceMatrix.needsUpdate = true;
    }

    // The flower, facing us in the end.
    const flat = tween(t, FLAT, FLAT + 0.72, 0, 1, inOut);
    stand.visible = t > BLOOM - 0.6;
    stand.rotation.set(0.62 + (Math.PI / 2 - 0.62) * flat, 0, 0);
    flower.group.rotation.y = (1 - flat) * (0.9 - (t - BLOOM) * 0.35);
    stand.updateMatrix();
    d.position.copy(FLOWER);
    d.rotation.copy(stand.rotation);
    d.scale.copy(stand.scale);
    d.updateMatrix();
    text.uniforms.bloom.value.copy(d.matrix);
    if (stand.visible) flower.move(t, BLOOM - 0.12, flat);
    const plate = tween(t, FLAT - 0.05, FLAT + 0.6, 0.001, 1, inOut);
    tile.visible = plate > 0.01;
    tile.scale.set(plate, 1, plate);
    tile.position.y = -0.36 - (1 - flat) * 1.4;

    // Close along the lines, back to see how big it is, and up after the letters.
    const rush = tween(t, 0, 1.25, 0, 1, soft);
    const away = tween(t, 0.95, CUT + 0.12, 0, 1, inOut);
    const wait = tween(t, CUT, BURST, 0, 1, soft);
    const kick = 3.4 * (1 - Math.exp(-tau * 5)) + 1.4 * tau;
    mixed(skim.a[0], skim.b[0], rush, shot.from).lerp(mixed(hero.a[0], hero.b[0], wait, v1), away);
    mixed(skim.a[1], skim.b[1], rush, shot.to).lerp(mixed(hero.a[1], hero.b[1], wait, v2), away);
    shot.from.z += kick;
    const climb = tween(t, GATHER + 0.1, 7.15, 0, 1, inOut);
    shot.from.lerp(above[0], climb);
    shot.to.lerp(above[1], climb);
    shot.from.z -= 4 * tween(t, 6.6, FLAT + 0.72, 0, 1, soft);
    shot.roll = -0.1 * (1 - away) + 0.035 * wait * (1 - climb) * Math.exp(-tau);
    shot.sharp = 0;
    shot.open = 0.03 * (1 - away) + 0.42 * away * (1 - climb) + 0.5 * climb * (1 - flat);
    camera.fov = 38 + 24 * away * (1 - climb) - 6 * climb;

    key.at.set(-7, 7 - 3 * away * (1 - climb), 6 - 1.5 * away * (1 - climb));
    key.power = 3.6 + 0.9 * flat;
    key.size = 0.1;
    sky.power = 0.75;
    const near = 1 - away;
    shadow.half = climb > 0.6 ? 14 : near > 0.5 ? 26 : 34;
    if (climb > 0.6) shadow.around.copy(FLOWER);
    else shadow.around.set(0, 13, 3);
    look.exposure = 0.95;
    look.bloom = 0.9 + (tau > 0 ? 1.3 * Math.exp(-tau * 4) : 0);
  };
};

export const Slab = () => {
  const ready = useFonts();
  return (
    <AbsoluteFill style={{ background: '#05060a' }}>
      {ready && <Studio make={make} shutter={0.5} />}
      <Line of="SVGs carry dead weight" at={0.12} until={CUT} />
      <Line of="fleam cuts it out" at={BURST + 0.3} until={5.75} size={128} />
      <Line
        of={`Same picture, ${LIGHTER}% lighter`}
        at={BLOOM + 0.12}
        until={9.08}
        y={982}
        size={76}
      />
    </AbsoluteFill>
  );
};
