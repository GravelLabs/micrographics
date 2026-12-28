import { expect, it } from "vitest";
import { contours, foldedBands } from "./construction";
import { graphicSvg } from "./vector";
import { href, fromQuery } from "./collection";
import { micrographic, type Micrographic } from "./recipe";
import { settings } from "./draw";

it("keeps contour joins tangent at each level with evenly spaced ink edges", () => {
  for (const n of [2, 6, 12])
    for (const lobes of [2, 3, 5, 10])
      for (const depth of [0, 12, 24]) {
        const { levels, pitch, width, crest, valley, turn, half } = contours(
          n,
          lobes,
          depth,
          12,
          true,
        );
        expect(width).toBeLessThan(pitch);
        for (const [i, { tip, notch }] of levels.entries()) {
          expect(Math.min(tip, notch, valley - notch)).toBeGreaterThan(
            width / 2,
          );
          expect(crest + tip - (valley - notch)).toBeCloseTo(
            (depth / 24) * Math.min(48, 198 / lobes),
            8,
          );
          // End point of a crest equals the start point of the reversed valley.
          expect(crest + tip * Math.cos(turn)).toBeCloseTo(
            valley * Math.cos(half) - notch * Math.cos(turn),
            8,
          );
          expect(tip * Math.sin(turn)).toBeCloseTo(
            valley * Math.sin(half) - notch * Math.sin(turn),
            8,
          );
          if (i) {
            expect(tip - levels[i - 1].tip).toBeCloseTo(pitch, 8);
            expect(levels[i - 1].notch - notch).toBeCloseTo(pitch, 8);
          }
        }
      }
});
it("keeps a band gap above the crossbar with either cap and full stagger", () => {
  for (const n of [2, 4, 9])
    for (const round of [true, false])
      for (const weight of [15, 60, 95]) {
        const { bands, pitch, width } = foldedBands(n, weight, 90, round, true);
        const cap = round ? width / 2 : 0;
        expect(width).toBeLessThan(pitch);
        expect(112 - bands[n - 1].rightEnd - cap).toBeCloseTo(pitch - width, 8);
        for (const [i, b] of bands.entries()) {
          expect(b.rightEnd).toBeGreaterThan(0);
          expect(b.leftEnd + cap).toBeLessThanOrEqual(160);
          if (i) expect(b.radius - bands[i - 1].radius).toBeCloseTo(pitch, 8);
        }
      }
});
const recipes: Micrographic[] = [
  {
    kind: "radial",
    seed: 279240,
    tuning: {
      blade: "Turbine",
      rays: 32,
      hub: 10,
      sweep: 100,
      weight: 95,
      asymmetry: 70,
    },
  },
  {
    kind: "radial",
    seed: 2,
    tuning: { blade: "Petals", rays: 4, centre: "Dot" },
  },
  {
    kind: "radial",
    seed: 3,
    tuning: { blade: "Rays", hub: 65, centre: "Ring" },
  },
  {
    kind: "interference",
    seed: 530757,
    tuning: { field: "Ripples", frequency: 24, beat: 6, registration: 90 },
  },
  {
    kind: "interference",
    seed: 2,
    tuning: {
      field: "Grating",
      crossing: 3,
      frequency: 5,
      beat: 0,
      registration: 5,
    },
  },
  ...(["Weave", "Truchet", "Diamonds"] as const).map((pattern) => ({
    kind: "lattice" as const,
    seed: 599298,
    tuning: { pattern, repeat: 10, rhythm: 4, distortion: -50 },
  })),
];
it.each(recipes)(
  "keeps $kind artwork vector and reproducible at extreme settings",
  (mark) => {
    const source = graphicSvg(mark, "#194e2a");
    const restored = fromQuery(
      new URL(href(mark, "#194e2a"), "https://tabi.sh").searchParams,
    );
    const recipe = micrographic.parse(restored?.mark);
    expect(settings(recipe)).toMatchObject(mark.tuning!);
    expect(graphicSvg(recipe, "#194e2a")).toBe(source);
    expect(source).toContain("<path");
    expect(source).not.toMatch(/NaN|Infinity|<image|data:/);
  },
);
