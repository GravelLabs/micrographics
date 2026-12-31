import type { Pen } from "./draw";
import outlines from "./glyphs.json";

// Type drawn from outlines, so a layout is the same in Studio, in an SVG and
// on a device that has none of the fonts. Every face is under an open licence:
// see FONT-LICENSES.txt.
export type Face = "wide" | "mono" | "pixel" | "dots";
type Segment = [string, ...number[]];
type Glyph = { advance: number; path: Segment[]; left: number; right: number };
const source = outlines as unknown as Record<
  Face,
  { glyphs: Record<string, [number, string]>; kern?: Record<string, number> }
>;
const cache = new Map<string, Glyph>();
const plain = (c: string) => c.normalize("NFD")[0];
function glyph(face: Face, c: string): Glyph {
  const key = face + c;
  const known = cache.get(key);
  if (known) return known;
  const { glyphs } = source[face];
  const [advance, d] = glyphs[c] ?? glyphs[plain(c)] ?? [600, ""];
  const path = (d.match(/[MLQCZ][^MLQCZ]*/g) ?? []).map((part): Segment => [
    part[0],
    ...(part.length > 1 ? part.slice(1).split(" ").map(Number) : []),
  ]);
  const xs = path.flatMap(([, ...points]) =>
    (points as number[]).filter((_, i) => i % 2 === 0),
  );
  const made = {
    advance,
    path,
    left: xs.length ? Math.min(...xs) : 0,
    right: xs.length ? Math.max(...xs) : advance,
  };
  cache.set(key, made);
  return made;
}

export const capitals = (text: string) => text.toLocaleUpperCase("en-US");
/** Where every letter goes at capitals one unit high, from ink to ink. */
function run(text: string, face: Face, track = 0) {
  const letters = [...capitals(text).trim()];
  const kern = source[face].kern;
  let at = 0;
  const placed = letters.map((c, i) => {
    const g = glyph(face, c);
    if (i) at += (kern?.[plain(letters[i - 1]) + plain(c)] ?? 0) + track * 1000;
    const x = at;
    at += g.advance;
    return { g, x };
  });
  const first = placed[0];
  const last = placed.at(-1);
  const start = first ? first.g.left : 0;
  return {
    placed,
    start,
    width: last ? (last.x + last.g.right - start) / 1000 : 0,
  };
}
export const inkWidth = (text: string, face: Face, track = 0) =>
  run(text, face, track).width;

const near = (n: number) => Math.round(n * 100) / 100;
/** Capitals stand from y down to y + cap. The ink starts exactly at x. */
export function write(
  c: Pen,
  text: string,
  x: number,
  y: number,
  cap: number,
  face: Face,
  track = 0,
) {
  const { placed, start } = run(text, face, track);
  const k = cap / 1000;
  c.beginPath();
  for (const { g, x: at } of placed) {
    const X = (n: number) => near(x + (at + n - start) * k);
    const Y = (n: number) => near(y + n * k);
    for (const [op, ...p] of g.path) {
      const [a, b, d, e, f, h] = p as number[];
      if (op === "M") c.moveTo(X(a), Y(b));
      else if (op === "L") c.lineTo(X(a), Y(b));
      else if (op === "Q") c.quadraticCurveTo(X(a), Y(b), X(d), Y(e));
      else if (op === "C") c.bezierCurveTo(X(a), Y(b), X(d), Y(e), X(f), Y(h));
      else c.closePath();
    }
  }
  c.fill();
}

/** The ink along one level of a letter, as shares of its width. */
export function spans(letter: string, face: Face, level: number) {
  const { path, left, right } = glyph(face, capitals(letter));
  const ys = path.flatMap(([, ...p]) =>
    (p as number[]).filter((_, i) => i % 2 === 1),
  );
  const top = Math.min(...ys),
    bottom = Math.max(...ys);
  // A hair off the grid, so a level never runs along a flat edge.
  const y = top + (bottom - top) * level + 0.0137;
  const hits: [x: number, turn: number][] = [];
  let from = [0, 0],
    open = [0, 0];
  const line = (to: number[]) => {
    const [a, b] = [from, to];
    if (a[1] < y !== b[1] < y)
      hits.push([
        a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]),
        a[1] < b[1] ? 1 : -1,
      ]);
    from = to;
  };
  for (const [op, ...points] of path) {
    const p = points as number[];
    if (op === "M") open = from = [p[0], p[1]];
    else if (op === "Z") line(open);
    else if (op === "L") line([p[0], p[1]]);
    else {
      const curve = [from];
      for (let i = 0; i < p.length; i += 2) curve.push([p[i], p[i + 1]]);
      for (let i = 1; i <= 12; i++) {
        let level = curve;
        while (level.length > 1)
          level = level
            .slice(1)
            .map((q, j) =>
              q.map((v, n) => level[j][n] + ((v - level[j][n]) * i) / 12),
            );
        line(level[0]);
      }
    }
  }
  hits.sort((a, b) => a[0] - b[0]);
  const found: [number, number][] = [];
  let depth = 0,
    start = 0;
  for (const [x, turn] of hits) {
    if (!depth) start = x;
    depth += turn;
    if (!depth)
      found.push([
        (start - left) / (right - left),
        (x - left) / (right - left),
      ]);
  }
  return found;
}
