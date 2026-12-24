import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from 'remotion';
import { Race } from './shots/Race';
import { Same } from './shots/Same';
import { Sea } from './shots/Sea';
import { Slab } from './shots/Slab';
import timeline from './timeline.json';

const SHOTS = { slab: Slab, race: Race, same: Same, sea: Sea };

/** Four shots, all on the time of the film. */
export const Film = () => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {(Object.keys(SHOTS) as (keyof typeof SHOTS)[]).map((name) => {
        const Shot = SHOTS[name];
        const [from, to] = timeline.shots[name].map((s) => Math.round(s * fps));
        return (
          <Sequence key={name} name={name} from={from} durationInFrames={to - from}>
            {/* Inside, frame 0 is still the first of the film. */}
            <Sequence from={-from} layout="none">
              <Shot />
            </Sequence>
          </Sequence>
        );
      })}
      <Audio src={staticFile('score.wav')} />
    </AbsoluteFill>
  );
};
