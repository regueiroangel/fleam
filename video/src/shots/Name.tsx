import { AbsoluteFill } from 'remotion';
import { PAINTING, useSheet } from '../canvas';
import { Shader, useFonts } from '../gl';
import { expoOut, FASTER, INK, inOut, RED, tween, useTime } from '../theme';
import { Center, Words } from '../Words';

const CLOSED = 0.5;

export const Name = () => {
  const t = useTime();
  const ready = useFonts();
  const sheet = useSheet(ready);
  // Back out of the slit while it closes. Nothing is left but clean cloth.
  const zoom = 1.05 + 30 * (1 - tween(t, 0, 0.5, 0, 1, expoOut)) - t * 0.008;
  const open = 1.15 * (1 - tween(t, 0.12, CLOSED, 0, 1, inOut));
  const stamp = tween(t, CLOSED, CLOSED + 0.3, 1.5, 1, expoOut);
  const drop = tween(t, CLOSED + 0.12, CLOSED + 0.42, 0, 1, expoOut);
  return (
    <AbsoluteFill style={{ background: '#5c0419' }}>
      <Shader
        code={PAINTING}
        uniforms={{
          sheet,
          t,
          run: 1,
          open,
          zoom,
          focus: [0, -20 * (1 - t / 6)],
          cx: 0,
          wet: 0,
          quiet: 0,
          print: 0,
          night: tween(t, 0, 0.4, 1, 0),
        }}
      />
      {t >= CLOSED && (
        <svg
          viewBox="-150 -200 300 270"
          width={300}
          height={270}
          style={{
            position: 'absolute',
            left: 810,
            top: 150,
            transform: `scale(${stamp})`,
            overflow: 'visible',
          }}
        >
          <path fill={INK} d="M-104-166H104L78-124H44L0-46-44-124H-78Z" />
          <path
            fill={RED}
            transform={`translate(0 ${(1 - drop) * -40}) scale(${drop})`}
            d="M0-34C0-34-30-3-30 14-30 30.6-16.6 44 0 44 16.6 44 30 30.6 30 14 30-3 0-34 0-34Z"
          />
        </svg>
      )}
      <Center y={400}>
        <Words
          of="fleam"
          at={0.78}
          size={300}
          weight={800}
          width={112}
          color={INK}
          style={{ position: 'relative' }}
          by="letter"
          stagger={0.035}
        />
      </Center>
      <Center y={728}>
        <Words
          of={['SVGO’s output, ', { text: `${FASTER.svgo}× faster.`, color: RED }]}
          at={1.4}
          size={84}
          weight={560}
          color={INK}
          style={{ position: 'relative' }}
        />
      </Center>
      <Center y={868}>
        <Words
          of="github.com/regueiroangel/fleam"
          at={2.1}
          size={46}
          weight={480}
          color="#5b4a47"
          style={{ position: 'relative' }}
        />
      </Center>
    </AbsoluteFill>
  );
};
