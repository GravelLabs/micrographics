import { writeFileSync } from "node:fs";
import { generate } from "../node.mjs";

// Change the seed to explore a family or pass tuning to edit the construction.
const marks = [
  {
    kind: "grid",
    seed: 2292,
    tuning: { cells: "..5.1...c.c", rows: 3, columns: 6, symmetry: "Mirror", axis: "Vertical" },
  },
  { kind: "radial", seed: 279240 },
  { kind: "wave", seed: 5580 },
  { kind: "fold", seed: 2292, alternate: true },
  { kind: "registration", seed: 2512 },
  { kind: "plate", seed: 1824, tuning: { brand: "TABI", detail: "SERIES", code: "MG-001824" } },
  { kind: "lattice", seed: 599298 },
  { kind: "barcode", seed: 37261, tuning: { silhouette: "Disc", bars: 24, code: "TB 037261 01" } },
  { kind: "interference", seed: 530757 },
  { kind: "perforation", seed: 6517 },
  { kind: "matrix", seed: 2904, tuning: { message: "A-01" } },
  { kind: "plot", seed: 5460 },
];
const art = marks.map((recipe, i) => {
  const { svg } = generate(recipe, "#244be6");
  const x = 200 * (i % 6) + 22,
    y = 200 * Math.floor(i / 6) + 22;
  return svg.replace('width="360" height="360"', `x="${x}" y="${y}" width="156" height="156"`);
});
writeFileSync(
  new URL("./gallery.svg", import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400" width="1200" height="400">
<rect width="1200" height="400" fill="#f5f6fa"/>
${art.join("\n")}
</svg>\n`,
);
