#!/usr/bin/env node
import { fields, tuning } from "./dist/core.js";
import { sheet } from "./preview.mjs";
import { parseArgs } from "node:util";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generate, generateSet, kinds, names } from "./node.mjs";

const help = `Tabi Micrographics
  tabi-micrographics radial --seed 279240 > mark.svg
  tabi-micrographics kit --name DRIFT --detail "OCEAN RADIO" --source radial --seed 42 --set --out drift
  tabi-micrographics --recipe drift/recipe.json --set --json

Supply a family or a saved --recipe FILE. Select --set for all four kit formats.
  --list                  List all families
  --describe FAMILY       Show valid controls as JSON Schema
  --install-skill DIR     Copy the agent skill into DIR/tabi-micrographics
  --seed 0..999999        Default is a random seed
  --ink '#244be6'         Six-digit hex ink
  --tuning JSON           Partial controls for the selected family
  --alternate             Companion drawing
  --source FAMILY         Source symbol for a kit, using the same seed
  --name, --detail TEXT   Kit name and descriptor
  --out PATH              New file for one SVG or new directory for a set
  --json                  Return SVGs, recipes and editor URLs on stdout
  --link                  Print the editor URL on stderr for a single SVG

Open a recipe at https://www.tabi.sh/micrographics. Links contain the design text.
`;

const flag = { type: "boolean" },
  param = { type: "string" };
function run() {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { ...flag, short: "h" },
      list: flag,
      describe: param,
      "install-skill": param,
      seed: param,
      ink: param,
      tuning: param,
      alternate: flag,
      recipe: param,
      name: param,
      detail: param,
      source: param,
      out: param,
      set: flag,
      json: flag,
      link: flag,
    },
  });
  if (v.help || process.argv.length === 2) return process.stdout.write(help);
  if (v["install-skill"] !== undefined) {
    const folder = join(v["install-skill"], "tabi-micrographics");
    mkdirSync(v["install-skill"], { recursive: true });
    cpSync(new URL("./skills/tabi-micrographics/", import.meta.url), folder, {
      recursive: true,
      force: false,
      errorOnExist: true,
    });
    return console.log("Installed " + folder);
  }
  if (v.describe !== undefined) {
    const kind = v.describe;
    if (!kinds.includes(kind)) throw Error("Unknown family. See --list.");
    const schema = tuning
      .pick(Object.fromEntries(fields[kind].map((key) => [key, true])))
      .toJSONSchema();
    return console.log(JSON.stringify(schema, null, 2));
  }
  if (v.list)
    return console.log(
      v.json
        ? JSON.stringify(names)
        : kinds.map((k) => k + "\t" + names[k]).join("\n"),
    );
  if (positionals.length !== (v.recipe === undefined ? 1 : 0))
    throw Error("Choose one family or --recipe FILE.");
  if (v.out !== undefined && v.json) throw Error("Choose --out or --json.");
  if (v.seed !== undefined && !/^\d{1,6}$/.test(v.seed))
    throw Error("Seed must be an integer from 0 to 999999.");
  const saved =
    v.recipe !== undefined
      ? JSON.parse(readFileSync(v.recipe, "utf8"))
      : undefined;
  const mark = saved?.recipe ??
    saved ?? {
      kind: positionals[0],
      seed: Math.floor(Math.random() * 1000000),
    };
  if (v.seed !== undefined) mark.seed = Number(v.seed);
  if (v.alternate) mark.alternate = true;
  if (v.source !== undefined) mark.source = { kind: v.source, seed: mark.seed };
  if (
    v.tuning !== undefined ||
    v.name !== undefined ||
    v.detail !== undefined
  ) {
    const patch = v.tuning === undefined ? {} : JSON.parse(v.tuning);
    mark.tuning = { ...mark.tuning, ...tuning.parse(patch) };
    if (v.name !== undefined) mark.tuning.brand = v.name;
    if (v.detail !== undefined) mark.tuning.detail = v.detail;
  }
  const ink = v.ink ?? saved?.ink;
  if (v.set) {
    const results = generateSet(mark, ink);
    if (v.json || v.out === undefined)
      return console.log(JSON.stringify(results));
    // An exclusive directory protects prior runs, including their recipes.
    mkdirSync(v.out);
    for (const result of results) {
      const file = result.recipe.tuning.format.toLowerCase() + ".svg";
      writeFileSync(join(v.out, file), result.svg, { flag: "wx" });
    }
    writeFileSync(join(v.out, "index.html"), sheet(results), { flag: "wx" });
    // Persist resolved lettering and the actual source so a new outer seed
    // can rearrange a saved set without silently replacing its identity.
    const { source, tuning: resolved } = results[0].recipe;
    const { brand, detail, serial } = resolved;
    const recipe = {
      ...mark,
      source,
      tuning: { brand, detail, serial, ...mark.tuning },
    };
    const links = results.map(({ recipe: piece, editUrl }) => [
      piece.tuning.format,
      editUrl,
    ]);
    writeFileSync(
      join(v.out, "recipe.json"),
      JSON.stringify(
        { recipe, ink: results[0].ink, links: Object.fromEntries(links) },
        null,
        2,
      ) + "\n",
      { flag: "wx" },
    );
    return console.error(
      "Wrote index.html, four SVGs and recipe.json to " + v.out,
    );
  }
  const result = generate(mark, ink);
  if (v.link) console.error(result.editUrl);
  if (v.json) return console.log(JSON.stringify(result));
  if (v.out !== undefined) writeFileSync(v.out, result.svg, { flag: "wx" });
  else process.stdout.write(result.svg + "\n");
}
try {
  run();
} catch (error) {
  const issue = error.issues?.[0];
  console.error(
    "tabi-micrographics:",
    issue ? [issue.path.join("."), issue.message].join(" ") : error.message,
  );
  process.exitCode = 1;
}
