// Build one smooth cycle train and repeat it by translation. In particular,
// phase and amplitude never depend on the row. Each cubic matches the
// sinusoid's value and tangent at both ends (12 cubics per period).
export function waveGeometry(
  lines: number,
  cycles: number,
  amplitude: number,
  phase: number,
  weight: number,
) {
  const pitch = (336 - 2 * amplitude) / lines;
  const right = Math.min(156, 168 - pitch / 2);
  const count = amplitude ? cycles * 12 : 1;
  const step = (2 * right) / count;
  const frequency = (Math.PI * cycles) / right;
  const knots = Array.from({ length: count + 1 }, (_, i) => {
    const x = step * i - right;
    const angle = frequency * x - phase;
    return {
      x,
      y: amplitude * Math.cos(angle),
      tangent: (-amplitude * frequency * Math.sin(angle) * step) / 3,
    };
  });
  // Centre partial cycles too, e.g. a single arch or a quarter turn.
  const ys = knots.map((k) => k.y);
  const centre = (Math.max(...ys) + Math.min(...ys)) / 2;
  const offsets = Array.from(
    { length: lines },
    (_, i) => (i - (lines - 1) / 2) * pitch - centre,
  );

  // The derivative of each cubic is a convex combination of its three
  // control-edge slopes. For any two copies separated by pitch, their
  // closest distance is at least pitch / sqrt(1 + maxSlope²).
  let maxSlope = 0;
  for (let i = 1; i <= count; i++) {
    const a = knots[i - 1],
      b = knots[i];
    const middle = b.y - b.tangent - (a.y + a.tangent);
    maxSlope = Math.max(
      maxSlope,
      Math.abs(a.tangent),
      Math.abs(middle),
      Math.abs(b.tangent),
    );
  }
  maxSlope *= 3 / step;
  const ribbon = (pitch * weight) / 100;
  return {
    knots,
    offsets,
    pitch,
    ribbon,
    stroke: ribbon / Math.hypot(1, maxSlope),
  };
}
