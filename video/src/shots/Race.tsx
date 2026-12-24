import { AbsoluteFill } from 'remotion';
import * as THREE from 'three';
import { GOLD } from '../../flower.mjs';
import { Three, sun, type World } from '../Three';
import {
  BONE,
  expoOut,
  FASTER,
  FILES,
  INK,
  inOut,
  RED,
  SANS,
  TIME,
  tween,
  useTime,
} from '../theme';
import { Words } from '../Words';

const GO = 0.5;
const RACERS = [
  { name: 'fleam', time: TIME.fleam, x: -4.25, color: '#b80022' },
  { name: 'oxvg', time: TIME.oxvg, x: 0, color: '#c4701c' },
  { name: 'SVGO', time: TIME.svgo, x: 4.25, color: '#1c2230' },
];
const done = (t: number, time: number) => Math.min(FILES, Math.max(0, ((t - GO) / time) * FILES));

const make = ({ scene, camera, renderer }: World) => {
  renderer.toneMappingExposure = 0.86;
  const paper = new THREE.Color('#e9e0d3');
  scene.background = paper;
  scene.environmentIntensity = 0.42;
  sun(scene, '#fff0e0', 3.6, [-9, 11, -6], 10);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#e4d9ca', roughness: 1 }),
  );
  floor.position.y = -0.09;
  floor.receiveShadow = true;
  scene.add(floor);
  const matrix = new THREE.Object3D();
  const seeds = RACERS.map((racer) => {
    const mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshPhysicalMaterial({ roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
      FILES,
    );
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return {
      ...racer,
      mesh,
      full: new THREE.Color(racer.color),
      empty: new THREE.Color('#e2d5c3'),
    };
  });
  const tint = new THREE.Color();
  return (t: number) => {
    for (const { mesh, time, x, full, empty } of seeds) {
      for (let i = 0; i < FILES; i++) {
        const k = Math.sqrt((i + 0.5) / FILES);
        const age = t - (GO + ((i + 1) / FILES) * time);
        const a = i * GOLD + 0.05 * t;
        const lit = Math.min(1, Math.max(0, age / 0.05));
        const jump = age > 0 ? Math.exp(-age * 7) * Math.sin(Math.min(age * 16, Math.PI)) : 0;
        const enter = expoOut(Math.min(1, Math.max(0, (t + 0.32 - k * 0.3) / 0.45)));
        const size = 0.05 * (0.62 + 0.38 * k) * (0.72 + 0.38 * lit) * enter;
        matrix.position.set(
          x + Math.cos(a) * k * 1.98,
          0.03 + 0.42 * (1 - k * k) + lit * 0.05 + jump * 0.42 + (1 - enter) * 1.5,
          Math.sin(a) * k * 1.98,
        );
        matrix.scale.setScalar(size);
        matrix.updateMatrix();
        mesh.setMatrixAt(i, matrix.matrix);
        mesh.setColorAt(i, tint.copy(empty).lerp(full, lit));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
    // Close over the first one while it wins, then back to see the others still at it.
    const back = tween(t, 0.95, 1.85, 0, 1, inOut);
    camera.fov = 26;
    camera.position.set(-5.05 + 5.05 * back + t * 0.03, 3.5 + 13.6 * back, 5.6 - 0.6 * back);
    camera.lookAt(-5.05 + 5.05 * back, 0.1, -0.42 + 0.04 * back);
    camera.updateProjectionMatrix();
  };
};

export const Race = () => {
  const t = useTime();
  const show = tween(t, 1.5, 1.9, 0, 1);
  return (
    <AbsoluteFill style={{ background: BONE }}>
      <Three make={make} />
      <Words
        of={`${FILES} SVGs.`}
        at={0.02}
        until={1.1}
        size={118}
        weight={680}
        color={INK}
        style={{ left: 110, top: 90 }}
      />
      <Words
        of="Real time."
        at={0.22}
        until={1.12}
        size={118}
        weight={680}
        color={RED}
        style={{ left: 110, top: 212 }}
      />
      <Words
        of={[{ text: `${FASTER.svgo}× faster `, color: RED }, 'than SVGO.']}
        at={1.7}
        until={3.82}
        size={150}
        weight={720}
        color={INK}
        style={{ left: 110, top: 74 }}
      />
      <Words
        of={[{ text: `${FASTER.oxvg}× faster `, color: RED }, 'than oxvg.']}
        at={4.0}
        until={5.8}
        size={150}
        weight={720}
        color={INK}
        style={{ left: 110, top: 74 }}
      />
      {RACERS.map(({ name, time, color }, i) => {
        const files = Math.floor(done(t, time));
        const finished = files >= FILES;
        return (
          <div
            key={name}
            style={{
              position: 'absolute',
              top: 880,
              left: 116 + i * 594,
              width: 500,
              textAlign: 'center',
              opacity: show,
              fontFamily: SANS,
              color: INK,
            }}
          >
            <div
              style={{
                fontSize: 58,
                fontVariationSettings: '"wght" 720',
                letterSpacing: '-0.02em',
                color,
              }}
            >
              {name}
            </div>
            <div
              style={{
                fontSize: 40,
                fontVariationSettings: '"wght" 500',
                fontVariantNumeric: 'tabular-nums',
                opacity: 0.8,
                marginTop: 6,
              }}
            >
              {finished ? `${time.toFixed(2)} s` : `${files} of ${FILES}`}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
