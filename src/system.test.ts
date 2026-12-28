import { expect, it } from "vitest";
import { fromQuery, href, fileName } from "./collection";
import { micrographic, formats, type Micrographic } from "./recipe";
import {
  identity,
  track,
  typeset,
  systemSet,
  withSeed,
  keepIdentity,
} from "./system";

const example: Micrographic = {
  kind: "kit",
  seed: 454,
  source: { kind: "grid", seed: 0, tuning: { tiles: "1.2....1.15", gap: 8 } },
  tuning: { brand: "アトリエ", detail: "FORM / UNIT 2", serial: 0 },
};
it("isolates the source and the lettering from changes to the layout seed", () => {
  const pieces = systemSet(example);
  expect(pieces.map((m) => m.tuning.format)).toEqual(formats);
  const ink = "#323642";
  for (const piece of pieces) {
    const next = withSeed(piece, 999999);
    expect(next).toMatchObject({
      source: example.source,
      tuning: piece.tuning,
    });
    const parsed = fromQuery(
      new URL(href(next, ink), "https://tabi.sh").searchParams,
    );
    expect(parsed?.mark).toMatchObject(next);
    expect(fileName(next, ink)).not.toBe(
      fileName({ ...next, source: { kind: "grid", seed: 5 } }, ink),
    );
  }
  const start: Micrographic = { kind: "kit", seed: 0 };
  const saved = keepIdentity(start);
  const plan = identity(0);
  expect(saved.tuning).toEqual({
    brand: plan.brand,
    detail: plan.detail,
    serial: plan.serial,
  });
  expect(withSeed(start, 1).source).toEqual(saved.source);
});
it("accepts one geometric source, never a nested system or incompatible fields", () => {
  expect(micrographic.safeParse(example).success).toBe(true);
  for (const mark of [
    { ...example, source: example },
    { ...example, source: { kind: "fold", seed: 10, tuning: { rays: 3 } } },
    { ...example, kind: "wave", tuning: undefined },
    { ...example, tuning: { brand: "<>" } },
    { ...example, tuning: { detail: "x".repeat(25) } },
  ])
    expect(micrographic.safeParse(mark).success).toBe(false);
});
it("preserves gutters and separates the angular envelopes of every letter", () => {
  for (const weights of [
    [1, 2, 3],
    [1.2, 1.3, 5, 7],
    [4, 2.4],
  ]) {
    const cells = track(336, weights, 9);
    const last = cells.at(-1)!;
    expect(last.x + last.w).toBeCloseTo(336, 10);
    for (let i = 1; i < cells.length; i++)
      expect(cells[i].x - cells[i - 1].x - cells[i - 1].w).toBeCloseTo(9, 10);
  }
  for (const word of ["W", "ABCDEFGHI", "IWM".repeat(8), "製作所".repeat(8)]) {
    const span = Math.PI - 0.36,
      r = 139;
    let end = -span / 2;
    for (const { a, w, h } of typeset(word, r, span, 32)) {
      const extent = Math.atan2(w / 2, r - h / 2);
      expect(a - extent).toBeGreaterThan(end);
      end = a + extent;
    }
    expect(end).toBeLessThan(span / 2);
  }
});
