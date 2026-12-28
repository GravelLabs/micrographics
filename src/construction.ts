export type Random = () => number;
export function pick<T>(r: Random, options: readonly T[]) {
  return options[Math.floor(r() * options.length)];
}
// Parallel offsets of alternating convex and concave arcs. Their centres
// lie on two concentric polygons, half a sector apart. Each pair must stay
// externally tangent, so the sum of its radii is the centre distance.
export function contours(
  count: number,
  lobes: number,
  depth: number,
  stroke: number,
  crosses: boolean,
) {
  const half = Math.PI / lobes;
  const outer = crosses ? 153 : 162;
  const relief = (depth / 24) * Math.min(48, 198 / lobes);
  const valley = outer - relief + 20;
  // Solve a - b + distance(a,b) = relief for the crest centre a.
  const crest =
    (relief * (2 * valley + relief)) /
    (2 * (valley * (1 - Math.cos(half)) + relief));
  const dx = valley * Math.cos(half) - crest,
    dy = valley * Math.sin(half);
  const turn = Math.atan2(dy, dx);
  const distance = Math.hypot(dx, dy);
  const inner = Math.max(34, relief + 18, crest + 12);
  const pitch = (outer - inner) / (count - 1);
  const width = Math.min(stroke, pitch * 0.8);
  const levels = Array.from({ length: count }, (_, i) => {
    const tip = inner + i * pitch - crest;
    return { tip, notch: distance - tip };
  });
  return { crest, valley, half, turn, width, levels, pitch };
}

// Measure to the edges of the ink. The shorter arm of the alternate
// always leaves a full gutter above the crossbar, even with round caps.
export function foldedBands(
  count: number,
  weight: number,
  stagger: number,
  round: boolean,
  alt: boolean,
) {
  const pitch = 136 / count,
    width = (pitch * weight) / 100;
  const cap = round ? width / 2 : 0;
  const end = 160 - cap;
  const gap = pitch - width;
  const right = alt ? 112 - gap - cap : end;
  const span = Math.min(stagger, right - 4);
  const bands = Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return {
      radius: 20 + pitch * (i + 0.5),
      leftEnd: end - span * t,
      rightEnd: right - span * (1 - t),
    };
  });
  return { bands, width, pitch };
}
