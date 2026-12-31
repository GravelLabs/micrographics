import { expect, it } from "vitest";
import { settings } from "./draw";
import { fromQuery, href } from "./collection";
import { dimensions, fields, lockups, micrographic } from "./recipe";
import { inkWidth, spans } from "./type";
import { graphicSvg } from "./vector";

const ink = "#111111";
it.each(lockups)("draws %s from its seed, in outlines alone", (kind) => {
  for (const seed of [0, 7, 999999]) {
    const mark = { kind, seed } as const;
    const svg = graphicSvg(mark, ink);
    expect(svg).toBe(graphicSvg(mark, ink));
    expect(svg).not.toMatch(/<(image|text)|NaN|Infinity|undefined/);
    expect(svg).not.toBe(graphicSvg({ ...mark, alternate: true }, ink));
    const [w, h] = dimensions(kind);
    // Studio refuses a larger picture in a design link.
    expect(Math.max(w, h)).toBeLessThanOrEqual(512);
    expect(svg).toContain(`viewBox="0 0 ${w} ${h}"`);
    // Everything the panel shows is a setting that can be saved as it stands.
    const plan: Record<string, unknown> = settings(mark);
    const tuning = Object.fromEntries(fields[kind].map((k) => [k, plan[k]]));
    const saved = micrographic.parse({ ...mark, tuning });
    expect(graphicSvg(saved, ink).replace(/tabi-[\w-]+-cut/g, "")).toBe(
      svg.replace(/tabi-[\w-]+-cut/g, ""),
    );
    const url = new URL(href(saved, ink), "https://tabi.sh");
    expect(fromQuery(url.searchParams)?.mark).toMatchObject(saved);
  }
});
it("keeps the words on the companion", () => {
  for (const kind of lockups) {
    const words = (alternate: boolean) => {
      const plan: Record<string, unknown> = settings({
        kind,
        seed: 12,
        alternate,
      });
      return ["headline", "title", "lineOne", "foot"].map((k) => plan[k]);
    };
    expect(words(true)).toEqual(words(false));
  }
});
it("takes accented words and refuses letters it cannot draw", () => {
  const world = (headline: string) =>
    micrographic.safeParse({ kind: "world", seed: 1, tuning: { headline } })
      .success;
  expect(world("Blåbær & Øl")).toBe(true);
  for (const word of ["製作所", "Москва", "<b>", " "])
    expect(world(word)).toBe(false);
  expect(inkWidth("Ø", "wide")).toBeGreaterThan(0.5);
  // A letter the face lacks falls back to its plain form.
  expect(inkWidth("Ĉ", "mono")).toBe(inkWidth("C", "mono"));
});
it("reads the counters of a letter when it is sliced", () => {
  expect(spans("H", "wide", 0.1)).toHaveLength(2);
  expect(spans("H", "wide", 0.5)).toHaveLength(1);
  expect(spans("O", "wide", 0.5)).toHaveLength(2);
});
