import { expect, it } from "vitest";
import { waveGeometry } from "./wave";
import { board, stamp, empty, blank, tileIndex } from "./manual";
import { cellSize, gridLayout } from "./draw";
import { graphicSvg } from "./vector";
import { micrographic } from "./recipe";
import { fromQuery, href } from "./collection";

it("repeats one sine with aligned extrema, constant pitch and clearance at maximum weight", () => {
  for (const lines of [4, 8, 18])
    for (const cycles of [0.5, 1.5, 4])
      for (const amplitude of [0, 44, 84])
        for (const phase of [0, 0.7, Math.PI]) {
          const { knots, offsets, pitch, stroke, ribbon } = waveGeometry(
            lines,
            cycles,
            amplitude,
            phase,
            95,
          );
          expect(offsets).toHaveLength(lines);
          for (let i = 1; i < lines; i++)
            expect(offsets[i] - offsets[i - 1]).toBeCloseTo(pitch, 8);
          expect(ribbon).toBeLessThan(pitch);
          const right = knots[knots.length - 1].x;
          const frequency = (Math.PI * cycles) / right;
          let steepest = 0;
          for (let i = 1; i < knots.length; i++) {
            const a = knots[i - 1],
              b = knots[i];
            for (let s = 0; s <= 8; s++) {
              const t = s / 8,
                u = 1 - t,
                x = a.x * u + b.x * t;
              const y =
                a.y * u ** 3 +
                3 * (a.y + a.tangent) * u * u * t +
                3 * (b.y - b.tangent) * u * t * t +
                b.y * t ** 3;
              expect(
                Math.abs(y - amplitude * Math.cos(frequency * x - phase)),
              ).toBeLessThan(0.02);
              const slope =
                (3 *
                  (a.tangent * u * u +
                    2 * (b.y - b.tangent - a.y - a.tangent) * u * t +
                    b.tangent * t * t)) /
                (b.x - a.x);
              steepest = Math.max(steepest, Math.abs(slope));
              expect(Math.abs(y + offsets[0]) + ribbon / 2).toBeLessThan(169);
              expect(
                Math.abs(y + offsets[lines - 1]) + ribbon / 2,
              ).toBeLessThan(169);
            }
          }
          expect(stroke * Math.hypot(1, steepest)).toBeLessThan(pitch);
          expect(right + stroke / 2).toBeLessThan(169);
        }
});
it("keeps the phase and profile when sharing and exporting a waveform", () => {
  const recipe = {
    kind: "wave",
    seed: 5580,
    tuning: { twist: -45, profile: "Ribbon" },
  } as const;
  const ink = "#244be6";
  const url = new URL(href(recipe, ink), "https://tabi.sh");
  expect(fromQuery(url.searchParams)?.mark).toMatchObject(recipe);
  const svg = graphicSvg(recipe, ink);
  expect(svg.match(/Z"/g)).toHaveLength(8);
  expect(svg).toContain("C");
  expect(svg).not.toContain("stroke-width");
  const strokes = graphicSvg(
    { ...recipe, tuning: { ...recipe.tuning, profile: "Stroke" } },
    ink,
  );
  expect(strokes.match(/stroke-linecap="round"/g)).toHaveLength(8);
});
it("keeps a square module and a gap across the centre seam of the opening glyph", () => {
  const { rows, columns, gap } = gridLayout({ kind: "grid", seed: 2292 });
  expect(cellSize(rows, columns)).toBe(56);
  expect(gap).toBeGreaterThan(0);
  const svg = graphicSvg({ kind: "grid", seed: 2292 }, "#244be6");
  expect(svg).toContain("scale(51 51)");
  expect(svg).toContain("translate(-53.5");
});
it("keeps empty cells empty and rotates manual shapes in place", () => {
  let tiles = stamp("", 0, 3, true);
  for (const expected of ["b", "e", "h", "3"]) {
    tiles = stamp(tiles, 0, 3, true);
    expect(tiles).toBe(expected);
  }
  const mark = {
    ...blank,
    tuning: { tiles: stamp(tiles, 7, 4, false), columns: 8 },
  };
  expect(empty(blank)).toBe(true);
  expect(empty(mark)).toBe(false);
  const url = new URL(href(mark, "#112233"), "https://tabi.sh");
  expect(fromQuery(url.searchParams)?.mark).toMatchObject(mark);
  expect(graphicSvg(mark, "#112233")).toEqual(
    graphicSvg({ ...mark, seed: 4341 }, "#112233"),
  );
  expect(
    micrographic.safeParse({ ...mark, tuning: { tiles, cells: "1" } }).success,
  ).toBe(false);
  expect(tileIndex(board({ symmetry: "Rotate" }), 5, 5)).toBe(0);
  expect(tileIndex(board({ symmetry: "Mirror" }), 0, 5)).toBe(0);
  expect(tileIndex(board(), 0, 5)).toBe(5);
});
