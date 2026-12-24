import { useLayoutEffect, useRef } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type World = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
};

/** A scene in space. `make` builds it once and gives back what moves it to a moment. */
export const Three = ({ make }: { make: (world: World) => (t: number) => void }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const made = useRef<(World & { move: (t: number) => void }) | null>(null);
  const t = useCurrentFrame() / useVideoConfig().fps;
  useLayoutEffect(() => {
    if (!made.current) {
      const renderer = new THREE.WebGLRenderer({
        canvas: ref.current!,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(1.5);
      renderer.setSize(1920, 1080, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const scene = new THREE.Scene();
      scene.environment = new THREE.PMREMGenerator(renderer).fromScene(
        new RoomEnvironment(),
        0.03,
      ).texture;
      const world = { scene, camera: new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 200), renderer };
      made.current = { ...world, move: make(world) };
    }
    const { renderer, scene, camera, move } = made.current;
    move(t);
    renderer.render(scene, camera);
    renderer.getContext().finish();
  }, [t, make]);
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: 1920, height: 1080 }} />;
};

/** A light with soft shadows over a square of the given half side. */
export const sun = (
  scene: THREE.Scene,
  color: string,
  power: number,
  at: [number, number, number],
  half: number,
) => {
  const light = new THREE.DirectionalLight(color, power);
  light.position.set(...at);
  light.castShadow = true;
  light.shadow.mapSize.set(4096, 4096);
  Object.assign(light.shadow.camera, {
    left: -half,
    right: half,
    top: half,
    bottom: -half,
    near: 0.1,
    far: 80,
  });
  light.shadow.radius = 5;
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.02;
  scene.add(light, light.target);
  return light;
};
