import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FILES, tween } from '../theme';
import timeline from '../timeline.json';
import { Line } from '../Words';

const { apart: APART } = timeline;
const [START, END] = timeline.shots.same;

// One flower minus the other, for real: the two files, one over the other with the difference blend. Where they are the same, nothing is left.
export const Same = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const away = 1 - tween(t, START - 0.3, APART, 0, 1, (x) => x ** 2.4);
  const turn = 1 - tween(t, START - 0.6, APART, 0, 1, (x) => x ** 1.5);
  const size = 1500 - 560 * (1 - away);
  const copy = (name: string, side: number, extra = {}) => (
    <AbsoluteFill style={{ background: '#000', ...extra }}>
      <Img
        src={staticFile(name)}
        style={{
          position: 'absolute',
          width: size,
          height: size,
          left: 960 - size / 2 + side * away * 560,
          top: 540 - size / 2,
          transform: `rotate(${side * turn * 150}deg)`,
        }}
      />
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {t < APART && (
        <AbsoluteFill
          style={{ isolation: 'isolate', background: '#000', filter: 'brightness(0.94)' }}
        >
          {copy('fleam.svg', -1)}
          {copy('svgo.svg', 1, { mixBlendMode: 'difference' })}
        </AbsoluteFill>
      )}
      <Line of="fleam − SVGO" at={START + 0.2} until={APART} size={92} />
      <Line of="0 bytes apart" at={APART + 0.35} until={END} size={132} />
      <Line
        of={`The same output on ${FILES} of ${FILES} files`}
        at={APART + 0.85}
        until={END}
        y={668}
        size={50}
        weight={400}
        color="#b9b3ae"
        stagger={0.03}
      />
    </AbsoluteFill>
  );
};
