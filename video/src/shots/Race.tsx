import { useEffect, useState } from 'react';
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import * as THREE from 'three';
import { mixed, room, type Set, Studio } from '../Studio';
import { BONE, expoOut, FASTER, FILES, inOut, SANS, soft, TIME, tween } from '../theme';
import timeline from '../timeline.json';
import { Line } from '../Words';

const { go: GO } = timeline;
const [START, END] = timeline.shots.race;
const [OUT, GAP, PITCH] = [15, 0.42, 1.3];
const RUNS = [
  { name: 'fleam', time: TIME.fleam, x: -34, lit: new THREE.Color(1.35, 0.012, 0.05), flash: 9 },
  { name: 'oxvg', time: TIME.oxvg, x: 0, lit: new THREE.Color(0.16, 0.19, 0.27), flash: 1.6 },
  { name: 'SVGO', time: TIME.svgo, x: 34, lit: new THREE.Color(0.16, 0.19, 0.27), flash: 1.6 },
];

/** One slab for each file, on a spiral that goes in. */
const spot = (i: number) => {
  const r = Math.sqrt(OUT * OUT - (i * GAP * PITCH) / Math.PI);
  const a = (Math.PI * 2 * (OUT - r)) / PITCH + Math.PI / 2;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r, turn: Math.PI - a };
};
const SPOTS = Array.from({ length: FILES }, (_, i) => spot(i));
const CLOSE = 2.13;
const [EYE, AIM] = [new THREE.Vector3(0, 152, 98), new THREE.Vector3(0, 0, 0.5)];

const make = (picture: HTMLImageElement) => (set: Set) => {
  const { scene, camera, shot, key, sky, shade, look } = set;
  scene.fog = new THREE.FogExp2('#05060a', 0.0014);
  room(
    set,
    [
      [-10, 12, 6, 10, 10, '#ffffff', 5],
      [12, 5, -4, 4, 14, '#9fb4ff', 4],
      [0, 16, 0, 16, 6, '#ffffff', 3],
    ],
    0.32,
  );
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2),
    new THREE.MeshPhysicalMaterial({
      color: '#10121a',
      roughness: 0.42,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
    }),
  );
  floor.receiveShadow = true;
  scene.add(floor);

  // The face of each slab is what fleam writes for the flower.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#d9d7d2';
  g.fillRect(0, 0, 1024, 1024);
  g.drawImage(picture, 48, 48, 928, 928);
  const face = new THREE.CanvasTexture(canvas);
  face.colorSpace = THREE.SRGBColorSpace;
  face.anisotropy = 16;
  const plain = { roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35 };
  const [side, front] = [
    new THREE.MeshPhysicalMaterial({ ...plain, color: '#d9d7d2' }),
    new THREE.MeshPhysicalMaterial({ ...plain, map: face }),
  ];
  // The slab stands on its near edge, so that it falls about it.
  const box = new THREE.BoxGeometry(1, 1, 0.1).translate(0, 0.5, 0);
  const runs = RUNS.map((run) => {
    const mesh = new THREE.InstancedMesh(box, [side, side, side, side, front, side], FILES);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const color = new THREE.Color(1, 1, 1);
    SPOTS.forEach((_, i) => mesh.setColorAt(i, color));
    scene.add(mesh);
    const head = new THREE.PointLight(run.name === 'fleam' ? '#ff1838' : '#b9c8ff', 0, 40, 1.7);
    // When the last one falls, the light goes up.
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          tint: { value: new THREE.Color(run.name === 'fleam' ? '#ff1230' : '#7f95d8') },
          power: { value: 0 },
        },
        vertexShader:
          'varying float h; varying float edge; void main() { h = position.y; vec3 n = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position, 1.); edge = abs(dot(n, normalize(-q.xyz))); gl_Position = projectionMatrix * q; }',
        fragmentShader:
          'varying float h; varying float edge; uniform vec3 tint; uniform float power; void main() { gl_FragColor = vec4(tint * power * pow(edge, 3.) * exp(-h * 3.2), 1.); }',
      }),
    );
    beam.position.set(run.x, 0, 0);
    scene.add(head, beam);
    return { ...run, mesh, head, beam };
  });

  const d = new THREE.Object3D();
  d.rotation.order = 'YXZ';
  const color = new THREE.Color();
  const white = new THREE.Color(1, 1, 1);
  const first = SPOTS[0];
  const near = new THREE.Vector3(RUNS[0].x + first.x, 0.42, first.z);
  const [v, w] = [new THREE.Vector3(), new THREE.Vector3()];
  // Straight in front of the first one.
  const normal = new THREE.Vector3(Math.sin(first.turn), 0, Math.cos(first.turn));
  let before = Infinity;
  return (t: number) => {
    for (const run of runs) {
      const { mesh, time, x, lit, flash, head, beam } = run;
      // Only those that are falling have to be moved again.
      const all = t < before;
      const low = all ? 0 : Math.max(0, Math.floor(((before - 1.5 - GO) / time) * FILES));
      const top = all ? FILES - 1 : Math.min(FILES - 1, Math.ceil(((t - GO) / time) * FILES));
      for (let i = low; i <= top; i++) {
        const { x: px, z, turn } = SPOTS[i];
        const age = t - GO - ((i + 1) / FILES) * time;
        const k = Math.min(1, Math.max(0, age / 0.3));
        const fall = 1.17 * k * k * (1.35 - 0.35 * k);
        d.position.set(x + px, 0, z);
        d.rotation.set(-fall, turn, 0);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
        const hot = age > 0 ? Math.exp(-age * 5) * Math.min(1, age / 0.04) : 0;
        mesh.setColorAt(
          i,
          color
            .copy(white)
            .lerp(lit, Math.min(1, Math.max(0, age / 0.09)))
            .multiplyScalar(1 + flash * hot),
        );
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
      const at = Math.min(FILES - 1, Math.max(0, Math.floor(((t - GO) / time) * FILES)));
      head.position.set(x + SPOTS[at].x, 1.6, SPOTS[at].z);
      const end = t - GO - time;
      head.intensity =
        t < GO ? 0 : (run.name === 'fleam' ? 900 : 90) * (end > 0 ? Math.exp(-end * 2.2) : 1);
      beam.visible = end > 0;
      const burst = Math.min(1, end / 0.12) * (0.16 + Math.exp(-end * 2.2));
      (beam.material as THREE.ShaderMaterial).uniforms.power.value =
        (run.name === 'fleam' ? 7 : 1.3) * burst;
      const wide = 1.1 + 1.4 * (1 - Math.exp(-Math.max(0, end) * 3));
      beam.scale.set(wide, 90, wide);
    }
    before = t;
    // From one file to all of them. The distance grows by the same factor in the same time.
    const out = tween(t, START, GO - 0.02, 0, 1, inOut);
    const far = CLOSE * (181 / CLOSE) ** out;
    const share = (far - CLOSE) / (181 - CLOSE);
    v.copy(near).addScaledVector(normal, CLOSE);
    mixed(v, EYE, share, shot.from);
    shot.from.y += Math.sin(Math.min(1, share * 6) * Math.PI) * 0.5;
    mixed(near, AIM, share, shot.to);
    shot.from.lerp(w.set(0, 136, 101), tween(t, GO, END, 0, 1, soft));
    shot.to.z += 1.5 * share;
    shot.open = 0.02 + 0.3 * share * (1 - share);
    // A longer lens from far away, so that the three look the same.
    camera.fov = 36 - 15.5 * share;
    key.at.set(6, 7, 7);
    key.size = 0.05;
    key.power = 4.4;
    sky.power = 0.7;
    shade.half = far < 9 ? 9 : far < 40 ? 28 : 56;
    shade.around.copy(far < 40 ? near : AIM);
    look.exposure = 0.95;
    look.bloom = 0.8;
  };
};

export const Race = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const [film, setFilm] = useState<{ make: ReturnType<typeof make> }>();
  const [handle] = useState(() => delayRender('the flower'));
  useEffect(() => {
    const image = new Image(1000, 1000);
    image.onload = () => {
      setFilm({ make: make(image) });
      continueRender(handle);
    };
    image.src = staticFile('fleam.svg');
  }, [handle]);
  const show = tween(t, GO - 0.35, GO + 0.1, 0, 1, expoOut);
  return (
    <AbsoluteFill style={{ background: '#05060a' }}>
      {film && <Studio make={film.make} />}
      <Line
        of={`${FILES} SVGs, in real time`}
        at={START + 0.75}
        until={GO + 0.9}
        y={118}
        size={76}
      />
      <Line
        of={`${FASTER.svgo}× faster than SVGO`}
        at={GO + 0.98}
        until={14.48}
        y={118}
        size={108}
      />
      <Line of={`${FASTER.oxvg}× faster than oxvg`} at={14.48} y={118} size={108} />
      {RUNS.map(({ name, time }, i) => {
        const files = Math.min(FILES, Math.max(0, Math.floor(((t - GO) / time) * FILES)));
        return (
          <div
            key={name}
            style={{
              position: 'absolute',
              top: 905,
              left: 960 + (i - 1) * 590 - 250,
              width: 500,
              textAlign: 'center',
              opacity: show,
              fontFamily: SANS,
              color: BONE,
            }}
          >
            <div
              style={{
                fontSize: 46,
                fontVariationSettings: '"wght" 560',
                letterSpacing: '-0.02em',
              }}
            >
              {name}
            </div>
            <div
              style={{
                fontSize: 40,
                fontVariationSettings: '"wght" 420',
                fontVariantNumeric: 'tabular-nums',
                opacity: 0.72,
                marginTop: 4,
              }}
            >
              {files >= FILES ? `${time.toFixed(2)} s` : files}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
