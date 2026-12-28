import { expect, it } from "vitest";
import { micrographic, recipeKey, type Micrographic } from "./recipe";
import { fromQuery, href, fileName, savedEntry } from "./collection";
import { graphicSvg } from "./vector";
import { settings } from "./draw";
const mark: Micrographic = {
  kind: "grid",
  seed: 2292,
  tuning: { symmetry: "Free", gap: 6, columns: 6, rows: 4, cells: "..3a..0" },
};
const ink = "#244be6";
it("keeps a painted grid through saved entries and links", () => {
  const params = new URL(href(mark, ink), "https://tabi.sh").searchParams;
  const restored = fromQuery(params)!;
  expect(restored.mark).toMatchObject(mark);
  expect(savedEntry.parse(restored)).toEqual(restored);
});
it("distinguishes edits without depending on the order of adjustments", () => {
  const restored = micrographic.parse(mark);
  const changed = { ...mark, tuning: { ...mark.tuning, gap: 0 } };
  expect(recipeKey(restored)).toEqual(recipeKey(mark));
  expect(fileName(mark, ink)).not.toEqual(fileName(changed, ink));
  expect(graphicSvg(mark, ink)).not.toEqual(graphicSvg(changed, ink));
  expect(settings({ ...mark, seed: 77 })).toMatchObject(mark.tuning!);
  expect(fileName({ kind: "grid", seed: 2292 }, ink)).toBe("tabi-grid-2292-244be6.svg");
});
it("rejects unsafe, invalid and unrelated settings on incoming recipes", () => {
  for (const tuning of [
    { columns: 5 },
    { rows: 100000 },
    { cells: "a".repeat(65) },
    { angle: 65 },
    { other: 1 },
  ]) {
    expect(micrographic.safeParse({ ...mark, tuning }).success).toBe(false);
  }
  expect(fromQuery(new URLSearchParams("kind=grid&seed=9&tuning=broken"))).toBeUndefined();
  expect(
    micrographic.safeParse({
      kind: "ticket",
      seed: 1,
      tuning: { caption: "<script>" },
    }).success,
  ).toBe(false);
});
