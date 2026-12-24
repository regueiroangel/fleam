import { AbsoluteFill, Img, staticFile } from 'remotion';
import { BONE, FILES, inOut, RED, tween, useTime } from '../theme';
import { Center, Words } from '../Words';

// One flower minus the other, for real: the two files, drawn one over the other with the difference blend.
export const Same = () => {
  const t = useTime();
  const left = tween(t, 0, 2, 1, 0, inOut);
  const size = 1500 - 420 * (1 - left);
  const copy = (name: string, turn: number, extra = {}) => (
    <AbsoluteFill style={{ background: '#000', ...extra }}>
      <Img
        src={staticFile(name)}
        style={{
          position: 'absolute',
          width: size,
          height: size,
          left: 960 - size / 2,
          top: 540 - size / 2,
          transform: `rotate(${turn}deg)`,
        }}
      />
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill
        style={{
          isolation: 'isolate',
          background: '#000',
          filter: 'saturate(1.15) brightness(1.5)',
        }}
      >
        {copy('fleam.svg', left * 74 + t * 5)}
        {copy('svgo.svg', -left * 148 + t * 5, { mixBlendMode: 'difference' })}
      </AbsoluteFill>
      <Center y={452}>
        <Words
          of="fleam − SVGO"
          at={0.25}
          until={1.78}
          size={150}
          weight={680}
          color={BONE}
          style={{ position: 'relative' }}
        />
      </Center>
      <Center y={372}>
        <Words
          of={[
            { text: '0 bytes', color: BONE },
            { text: ' apart.', color: RED },
          ]}
          at={2}
          until={4.3}
          size={236}
          weight={780}
          color={BONE}
          style={{ position: 'relative' }}
        />
      </Center>
      <Center y={662}>
        <Words
          of={`The output of SVGO, on ${FILES} of ${FILES} files.`}
          at={2.6}
          until={4.32}
          size={62}
          weight={460}
          color="#c9bfb8"
          style={{ position: 'relative' }}
          stagger={0.03}
        />
      </Center>
    </AbsoluteFill>
  );
};
