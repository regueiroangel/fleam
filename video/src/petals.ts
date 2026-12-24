import * as THREE from 'three';
import { petals, shade } from '../flower.mjs';
import { expoOut, tween } from './theme';

const [LONG, ACROSS] = [18, 8];
const UNIT = 1 / 100;

/** Half the width of a petal at u, on the curve of the SVG: 0 at both ends. */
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

/** Where a point of a petal is, for an open flower (`flat` 0) or the drawing itself (`flat` 1). `grown` is 0 to 1. */
export const point = (
  petal: ReturnType<typeof petals>[number],
  u: number,
  v: number,
  open: number,
  flat: number,
  grown: number,
  t: number,
  out: THREE.Vector3,
) => {
  const { k, i: n, start, long, wide, angle } = petal;
  const breath = 0.03 * Math.sin(t * 3 + n * 1.7) * (1 - flat);
  const rise = (1 - flat) * (1.5 - 1.28 * open * (0.35 + 0.65 * k) + breath);
  const bend = (1 - flat) * (1.35 * (1 - open) - 0.62 * open * k);
  const cup = (1 - flat) * (0.55 - 0.25 * open);
  let [x, y] = [start * UNIT, (1 - flat) * (1 - k) * 0.9 + (n % 97) * -0.0011 * flat];
  const steps = 10;
  const length = long * UNIT * grown * u;
  let lean = rise;
  for (let i = 1; i <= steps; i++) {
    const at = (u * i) / steps;
    lean = rise + bend * at * at * 1.4;
    x += (Math.cos(lean) * length) / steps;
    y += (Math.sin(lean) * length) / steps;
  }
  const half = edge(u) * wide * UNIT * grown;
  const lift =
    cup * v * v * half +
    (1 - flat) *
      (0.05 * Math.sin(u * 9 + n) * v * u - 0.05 * Math.exp(-v * v * 16) * edge(u)) *
      grown;
  x -= Math.sin(lean) * lift;
  y += Math.cos(lean) * lift;
  const z = half * v;
  return out.set(
    Math.cos(angle) * x - Math.sin(angle) * z,
    y,
    Math.sin(angle) * x + Math.cos(angle) * z,
  );
};

export const makeFlower = () => {
  const group = new THREE.Group();
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.5,
    sheen: 0.4,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color('#ff5070'),
  });
  const all = petals().map((petal) => {
    const geometry = new THREE.PlaneGeometry(1, 1, LONG, ACROSS);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    const tint = new THREE.Color();
    for (let i = 0; i <= LONG; i++)
      for (let j = 0; j <= ACROSS; j++) {
        const [r, g, b] = shade(
          j > ACROSS / 2 ? Math.max(petal.k - 0.3, 0) : petal.k,
          j > ACROSS / 2 ? 0.92 : 1,
        );
        tint
          .setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)
          .toArray(colors, (j * (LONG + 1) + i) * 3);
      }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { petal, geometry };
  });
  const at = new THREE.Vector3();
  /** `begin` is when the first petal starts to grow. */
  const move = (t: number, begin: number, flat: number) => {
    for (const { petal, geometry } of all) {
      const wait = petal.k * 0.35;
      const grown = Math.max(0.001, tween(t, begin + wait, begin + wait + 0.75, 0, 1, expoOut));
      const open = tween(
        t,
        begin - 0.2 + (1 - petal.k) * 0.3,
        begin + 0.9 + (1 - petal.k) * 0.3,
        0.3,
        1,
      );
      const position = geometry.attributes.position;
      for (let i = 0; i <= LONG; i++)
        for (let j = 0; j <= ACROSS; j++) {
          point(petal, i / LONG, (j / ACROSS) * 2 - 1, open, flat, grown, t, at);
          position.setXYZ(j * (LONG + 1) + i, at.x, at.y, at.z);
        }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  };
  return { group, move };
};
