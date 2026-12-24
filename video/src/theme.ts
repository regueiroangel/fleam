import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import { Easing, interpolate } from 'remotion';
import bench from '../../bench/results.json';
import letters from './letters.json';

export const BONE = '#f6f1e9';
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

/** How much lighter the flower gets, in percent. */
export const LIGHTER = Math.round((1 - letters.after / letters.before) * 100);

type Ease = (x: number) => number;
export const expoOut: Ease = Easing.bezier(0.16, 1, 0.3, 1);
export const inOut: Ease = Easing.bezier(0.76, 0, 0.24, 1);
export const soft: Ease = Easing.inOut(Easing.sin);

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
