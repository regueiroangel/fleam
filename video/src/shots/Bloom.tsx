import { AbsoluteFill, Img, staticFile } from 'remotion';
import * as THREE from 'three';
import { petals, shade } from '../../flower.mjs';
import { Three, sun, type World } from '../Three';
import { BONE, expoOut, inOut, KB, line, soft, tween, useTime } from '../theme';
import { Words } from '../Words';

const [LONG, ACROSS] = [18, 8];
const FLAT = [1.9, 2.75] as const;
const UNIT = 1 / 100;

/** The edge of a petal at u, the curve of the SVG: 0 at both ends. */
const edge = (u: number) => {
  // The curve gives u and v from its own parameter. Find the parameter.
  let [a, b] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const s = (a + b) / 2;
    const at = 3 * s * (1 - s) ** 2 * 0.28 + 3 * s * s * (1 - s) * 0.8 + s ** 3;
    if (at < u) a = s;
    else b = s;
  }
  return 3 * a * (1 - a) ** 2 * 1.05 + 3 * a * a * (1 - a) * 0.98;
};

const make = ({ scene, camera, renderer }: World) => {
  renderer.toneMappingExposure = 0.72;
  scene.background = new THREE.Color('#3a0211');
  scene.environmentIntensity = 0.2;
  sun(scene, '#ffe3d6', 4.4, [-9, 9, 1], 8);
  const rim = new THREE.DirectionalLight('#ff4060', 2.2);
  rim.position.set(9, 3, -8);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#7d0a24', roughness: 0.95 }),
  );
  floor.position.y = -1.1;
  floor.receiveShadow = true;
  scene.add(floor);

  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.62,
    sheen: 0.25,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color('#ff7088'),
  });
  const all = petals().map((petal) => {
    const geometry = new THREE.PlaneGeometry(1, 1, LONG, ACROSS);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    const tint = new THREE.Color();
    for (let i = 0; i <= LONG; i++)
      for (let j = 0; j <= ACROSS; j++) {
        const u = i / LONG;
        const [r, g, b] = shade(petal.k * (0.66 + 0.34 * u ** 2), j > ACROSS / 2 ? 0.8 : 1);
        tint
          .setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)
          .toArray(colors, (j * (LONG + 1) + i) * 3);
      }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.rotation.y = -petal.angle;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { ...petal, geometry };
  });
  const edges = Array.from({ length: LONG + 1 }, (_, i) => edge(i / LONG));

  return (t: number) => {
    const flat = tween(t, FLAT[0], FLAT[1], 0, 1, inOut);
    for (const { k, i: n, start, long, wide, geometry } of all) {
      // Outer petals open first. A closed petal stands up and bends over the heart.
      const wait = (1 - k) * 0.75;
      const open =
        tween(t, -1 + wait * 0.8, 1.3 + wait * 0.8, 0, 1, soft) * 0.94 +
        0.06 * tween(t, 0, 3, 0, 1, line);
      const breath = 0.03 * Math.sin(t * 3 + n * 1.7) * (1 - flat);
      const rise = (1 - flat) * (1.5 - 1.28 * open * (0.35 + 0.65 * k) + breath);
      const bend = (1 - flat) * (1.35 * (1 - open) - 0.62 * open * k);
      const cup = (1 - flat) * (0.55 - 0.25 * open);
      const lift = (1 - flat) * (1 - k) * 0.9 + (n % 97) * -0.0009 * flat;
      const position = geometry.attributes.position;
      let [x, y] = [start * UNIT, lift];
      for (let i = 0; i <= LONG; i++) {
        const u = i / LONG;
        const lean = rise + bend * u * u * 1.4;
        if (i)
          [x, y] = [
            x + (Math.cos(lean) * long * UNIT) / LONG,
            y + (Math.sin(lean) * long * UNIT) / LONG,
          ];
        for (let j = 0; j <= ACROSS; j++) {
          const v = (j / ACROSS) * 2 - 1;
          const side = edges[i] * wide * v * UNIT;
          const curl =
            cup * v * v * edges[i] * wide * UNIT + (1 - flat) * 0.05 * Math.sin(u * 9 + n) * v * u;
          const crease = (1 - flat) * -0.05 * Math.exp(-v * v * 16) * edges[i];
          position.setXYZ(
            j * (LONG + 1) + i,
            x - Math.sin(lean) * (curl + crease),
            y + Math.cos(lean) * (curl + crease),
            side,
          );
        }
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    }
    // Straight down into the bud, back while it opens, and above it again when it lies flat.
    const back = tween(t, -0.5, 2, 0, 1, inOut);
    const tilt = 1.42 - 0.62 * back + flat * (Math.PI / 2 - 0.801);
    const high = (2.4 - 1.5 * back) * (1 - flat);
    const far = 4.6 + 6.4 * back + flat * 28.5;
    const around = -0.9 + t * 0.32 * (1 - flat) + 0;
    const yaw = around + (Math.PI / 2 - around) * flat;
    camera.position.set(
      Math.cos(yaw) * Math.cos(tilt) * far,
      high + Math.sin(tilt) * far,
      Math.sin(yaw) * Math.cos(tilt) * far,
    );
    camera.up.set(0, 1, 0);
    if (flat > 0.999) camera.up.set(0, 0, -1);
    camera.fov = 34 - flat * 18.1;
    camera.lookAt(0, high, 0);
    camera.updateProjectionMatrix();
  };
};

export const Bloom = () => {
  const t = useTime();
  // The same flower, now the file itself.
  const file = tween(t, 2.68, 2.92, 0, 1, soft);
  const shift = tween(t, 2.9, 3.5, 0, 1, inOut);
  const leave = tween(t, 4.72, 5, 0, 1, (x) => x ** 3);
  return (
    <AbsoluteFill style={{ background: '#7d0a24' }}>
      <Three make={make} />
      <AbsoluteFill
        style={{
          opacity: file,
          background: 'radial-gradient(circle at 50% 50%, #8d0c2a, #5c0419 75%)',
        }}
      />
      <Img
        src={staticFile('fleam.svg')}
        style={{
          position: 'absolute',
          width: 980,
          height: 980,
          left: 470 - shift * 420,
          top: 50,
          opacity: file,
          transform: `rotate(${shift * 40 + (t - 2.8) * 3}deg) scale(${1 + leave * 3})`,
          filter: 'drop-shadow(0 26px 34px #22000a90)',
        }}
      />
      <Words
        of="Same picture."
        at={3.05}
        until={4.7}
        size={116}
        weight={640}
        color={BONE}
        style={{ left: 1080, top: 318 }}
      />
      <Words
        of={`${KB.before} KB`}
        at={3.2}
        until={3.42}
        size={196}
        weight={760}
        color="#ffffff80"
        style={{ left: 1074, top: 470 }}
      />
      <Words
        of={`${KB.after} KB`}
        at={3.44}
        until={4.74}
        size={196}
        weight={760}
        color={BONE}
        style={{ left: 1074, top: 470 }}
        by="letter"
        stagger={0.02}
      />
      <Words
        of={`was ${KB.before} KB`}
        at={3.62}
        until={4.7}
        size={60}
        weight={480}
        color="#ffb3c0"
        style={{ left: 1086, top: 700 }}
      />
    </AbsoluteFill>
  );
};
