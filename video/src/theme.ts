import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import bench from '../../bench/results.json';
import letters from './letters.json';

export const INK = '#12060b';
export const BONE = '#f6f1e9';
export const RED = '#d90f36';
export const SANS = '"Archivo Variable", sans-serif';

/** Every figure in the film is measured, and read from here. */
const seconds = (tool: 'fleam' | 'oxvg' | 'svgo') => bench.time['corpus, 1 threads'][tool] / 1000;
export const FILES = 1290;
export const TIME = { fleam: seconds('fleam'), oxvg: seconds('oxvg'), svgo: seconds('svgo') };
export const FASTER = {
  svgo: Math.round(TIME.svgo / TIME.fleam),
  oxvg: (TIME.oxvg / TIME.fleam).toFixed(1),
};
export const SIZE = (bench.size['fleam command'].raw / 1e6).toFixed(1);
export const KB = {
  before: (letters.before / 1000).toFixed(1),
  after: (letters.after / 1000).toFixed(1),
};

/** Seconds since the start of the shot. */
export const useTime = () => useCurrentFrame() / useVideoConfig().fps;

type Ease = (x: number) => number;
export const expoOut: Ease = Easing.bezier(0.16, 1, 0.3, 1);
export const expoIn: Ease = Easing.bezier(0.7, 0, 0.84, 0);
export const inOut: Ease = Easing.bezier(0.76, 0, 0.24, 1);
export const soft: Ease = Easing.inOut(Easing.sin);
export const line: Ease = Easing.linear;

/** Goes from one value to another between two moments, and stays. */
export const tween = (
  t: number,
  from: number,
  to: number,
  a: number,
  b: number,
  ease: Ease = expoOut,
) =>
  interpolate(t, [from, to], [a, b], {
    easing: ease,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
