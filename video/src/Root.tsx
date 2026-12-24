import { Composition } from 'remotion';
import { Film } from './Film';
import timeline from './timeline.json';

export const FPS = 60;

export const Root = () => (
  <Composition
    id="fleam"
    component={Film}
    width={1920}
    height={1080}
    fps={FPS}
    durationInFrames={Math.round(timeline.length * FPS)}
  />
);
