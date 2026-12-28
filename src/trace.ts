type Pair = [number, number];
const { abs, hypot } = Math;
/** The lines where the ink is half there, with ink always to the left. */
export function traceInk(ink: Float32Array, width: number, height: number) {
  // A clear border closes whatever runs off the edge.
  const w = width + 2,
    h = height + 2;
  const at = (x: number, y: number) =>
    x < 1 || y < 1 || x > width || y > height ? 0 : ink[(y - 1) * width + x - 1];
  const next = new Map<number, number[]>();
  const where = new Map<number, Pair>();
  // Points lie on the edges between pixels: across is even, down is odd.
  const across = (x: number, y: number) => {
    const id = 2 * (y * w + x);
    if (!where.has(id)) {
      const a = at(x, y),
        b = at(x + 1, y);
      where.set(id, [x + (0.5 - a) / (b - a), y]);
    }
    return id;
  };
  const down = (x: number, y: number) => {
    const id = 2 * (y * w + x) + 1;
    if (!where.has(id)) {
      const a = at(x, y),
        b = at(x, y + 1);
      where.set(id, [x, y + (0.5 - a) / (b - a)]);
    }
    return id;
  };
  const link = (a: number, b: number) => {
    const list = next.get(a);
    if (list) list.push(b);
    else next.set(a, [b]);
  };
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const on = (v: number) => (v > 0.5 ? 1 : 0);
      const code =
        on(at(x, y)) + 2 * on(at(x + 1, y)) + 4 * on(at(x + 1, y + 1)) + 8 * on(at(x, y + 1));
      if (code === 0 || code === 15) continue;
      const t = () => across(x, y),
        r = () => down(x + 1, y),
        b = () => across(x, y + 1),
        l = () => down(x, y);
      switch (code) {
        case 1:
          link(t(), l());
          break;
        case 2:
          link(r(), t());
          break;
        case 3:
          link(r(), l());
          break;
        case 4:
          link(b(), r());
          break;
        case 5:
          link(t(), l());
          link(b(), r());
          break;
        case 6:
          link(b(), t());
          break;
        case 7:
          link(b(), l());
          break;
        case 8:
          link(l(), b());
          break;
        case 9:
          link(t(), b());
          break;
        case 10:
          link(r(), t());
          link(l(), b());
          break;
        case 11:
          link(r(), b());
          break;
        case 12:
          link(l(), r());
          break;
        case 13:
          link(t(), r());
          break;
        case 14:
          link(l(), t());
          break;
      }
    }
  const lines: Pair[][] = [];
  for (const start of next.keys()) {
    while (next.get(start)?.length) {
      const line: Pair[] = [];
      let k: number | undefined = start;
      while (k !== undefined) {
        const to: number | undefined = next.get(k)?.pop();
        if (to === undefined) break;
        const [x, y] = where.get(k)!;
        line.push([x, -y]);
        k = to;
      }
      if (line.length > 3) lines.push(line);
    }
  }
  return lines;
}

/** Leaves out every point that is nearer than this to the line without it. */
export function fewer(line: Pair[], slack: number): Pair[] {
  // A loop is split at the two points furthest apart, which are always kept.
  let far = 0,
    most = -1;
  line.forEach(([x, y], k) => {
    const d = hypot(x - line[0][0], y - line[0][1]);
    if (d > most) {
      most = d;
      far = k;
    }
  });
  const keep = new Set([0, far]);
  const work: [number, number][] = [
    [0, far],
    [far, line.length],
  ];
  while (work.length) {
    const [a, b] = work.pop()!;
    const [ax, ay] = line[a],
      [bx, by] = line[b % line.length];
    const long = hypot(bx - ax, by - ay) || 1;
    let worst = slack,
      at = -1;
    for (let k = a + 1; k < b; k++) {
      const [x, y] = line[k];
      const off = abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / long;
      if (off > worst) {
        worst = off;
        at = k;
      }
    }
    if (at < 0) continue;
    keep.add(at);
    work.push([a, at], [at, b]);
  }
  return line.filter((_, k) => keep.has(k));
}
