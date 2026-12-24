// The flower of the film, petal by petal. prepare.mjs writes it as an SVG file, Flower.tsx builds it in space.
export const GOLD = Math.PI * (3 - Math.sqrt(5));
export const COUNT = 96;
const RAMP = [
  [0, [58, 4, 20]],
  [0.25, [120, 8, 38]],
  [0.55, [190, 18, 60]],
  [0.8, [225, 29, 72]],
  [1, [251, 113, 133]],
];

export const shade = (k, light = 1) => {
  const n = Math.max(
    1,
    RAMP.findIndex(([at]) => k <= at),
  );
  const [a, from] = RAMP[n - 1];
  const [b, to] = RAMP[n];
  const part = Math.max(0, (k - a) / (b - a));
  return from.map((c, i) => Math.min(255, Math.round((c + (to[i] - c) * part) * light)));
};

/** From the outside in: the angle, where the petal starts, its length and half its width. */
export const petals = () =>
  Array.from({ length: COUNT }, (_, n) => {
    const i = COUNT - 1 - n;
    const k = Math.sqrt((i + 0.5) / COUNT);
    const long = 70 + 380 * k ** 1.15;
    return { i, k, angle: i * GOLD, start: 9 * k, long, wide: long * (0.3 - 0.07 * k) };
  });
