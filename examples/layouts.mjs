import { writeFileSync } from "node:fs";
import { generate } from "../node.mjs";

// Change the words through tuning. Add alternate to redraw with the same words.
const layouts = [
  [{ kind: "notice", seed: 2 }, 40, 40, 340],
  [{ kind: "calendar", seed: 1, alternate: true }, 430, 40, 340],
  [{ kind: "world", seed: 1 }, 820, 40, 340],
  [{ kind: "timecard", seed: 1, alternate: true }, 40, 320, 340],
  [{ kind: "lot", seed: 22 }, 490, 320, 220],
  [
    { kind: "transit", seed: 1, tuning: { headline: "Coast road", lineOne: "Home" } },
    820,
    320,
    340,
  ],
  [{ kind: "ruler", seed: 31 }, 820, 510, 340],
  [{ kind: "strip", seed: 9 }, 40, 640, 1120],
];
const art = layouts.map(([recipe, x, y, width]) => {
  const { svg } = generate(recipe, "#161616");
  const [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/);
  return svg.replace(
    `width="${w}" height="${h}"`,
    `overflow="visible" x="${x}" y="${y}" width="${width}" height="${Math.round((width * h) / w)}"`,
  );
});
writeFileSync(
  new URL("./layouts.svg", import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 855" width="1200" height="855">
<rect width="1200" height="855" fill="#f5f6fa"/>
${art.join("\n")}
</svg>\n`,
);
