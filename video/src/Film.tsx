import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from 'remotion';
import { Bloom } from './shots/Bloom';
import { Cut } from './shots/Cut';
import { Name } from './shots/Name';
import { Race } from './shots/Race';
import { Same } from './shots/Same';
import { Sea } from './shots/Sea';
import timeline from './timeline.json';

const SHOTS = { cut: Cut, bloom: Bloom, race: Race, same: Same, sea: Sea, name: Name };

export const Film = () => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {(Object.keys(SHOTS) as (keyof typeof SHOTS)[]).map((name) => {
        const Shot = SHOTS[name];
        const [from, to] = timeline.shots[name];
        return (
          <Sequence key={name} name={name} from={from * fps} durationInFrames={(to - from) * fps}>
            <Shot />
          </Sequence>
        );
      })}
      <Audio src={staticFile('score.wav')} />
    </AbsoluteFill>
  );
};
