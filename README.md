# Tabi Micrographics

Make editable SVG symbols, type-led layouts, technical labels and matching identity sets with 26 generators. Pick a seed, change the geometry and keep the recipe. Generation runs locally without a Tabi account, API key or network connection.

[![Twelve blue marks made with Tabi Micrographics](examples/gallery.svg)](https://www.tabi.sh/micrographics)

[Try the editor](https://www.tabi.sh/micrographics) · [Gallery recipes](examples/gallery.mjs) · [Layout recipes](examples/layouts.mjs) · [Studio skill](https://github.com/GravelLabs/tabi-skill)

## Install from GitHub

Use Git, npm and Node.js 22.12 or newer. The Git dependency builds locally during installation.

```sh
npm install git+https://github.com/GravelLabs/micrographics.git
npx tabi-micrographics radial --seed 279240 --ink '#244be6' --out mark.svg --link
```

A single SVG goes to stdout by default. With `--link`, the edit URL goes to stderr so it stays out of the SVG. Use `--json` for structured output.

## Build an identity from a symbol

```sh
npx tabi-micrographics kit --source radial --seed 279240 --name DRIFT --detail "OCEAN RADIO" --ink '#244be6' --set --out drift
```

Open `drift/index.html` to review four SVGs. Each **Edit** link opens that composition in Tabi. The links encode your text, color and settings. Treat them as shareable copies of the design. Nothing is uploaded by the CLI. Artwork has no watermark.

Give the command a new output path on each run. Reopen a set with a different ink or change the layout seed while preserving the source.

```sh
npx tabi-micrographics --recipe drift/recipe.json --ink '#16533b' --set --out green
npx tabi-micrographics --recipe drift/recipe.json --seed 286777 --set --out remix
```

The outer seed controls the layout and any unspecified identity defaults. Use explicit `brand`, `detail`, `serial`, `density` and `treatment` settings to keep them when changing seeds. Use a nested source recipe for precise control over the symbol.

## Discover controls

```sh
npx tabi-micrographics --list
npx tabi-micrographics --describe radial
npx tabi-micrographics radial --seed 42 --tuning '{"blade":"Petals","rays":12}' --json
```

The thirteen symbol sources are grid, radial, lattice, interference, wave, fold, plot, emblem, barcode, matrix, registration, perforation and plate. Barcode produces decorative marks with no product data. Try a disc, wave, equalizer or straight strip.

```sh
npx tabi-micrographics lanes --seed 2814 --tuning '{"first":"CUT","second":"SEW","third":"WASH","fourth":"WEAR","width":119}' --out fingers.svg
npx tabi-micrographics matrix --seed 2904 --tuning '{"message":"A-01"}' --out dots.svg
npx tabi-micrographics plate --seed 1824 --tuning '{"brand":"LOOM","code":"X-91"}' --out plate.svg
npx tabi-micrographics barcode --seed 37261 --tuning '{"silhouette":"Disc","bars":24,"code":"TB 037261 01"}' --out disc.svg
```

Use ticket, band, lanes or stencil for specialized graphics. The kit family generates a single composition by default. Add `--set` to generate a seal, index, postmark and banner.

## Set your own words in a layout

[![Eight type-led layouts made with Tabi Micrographics](examples/layouts.svg)](https://www.tabi.sh/micrographics?kind=transit&seed=1)

The eight layouts are notice, calendar, world, timecard, transit, lot, strip and ruler. A seed picks the words and the drawing. Pass your own words to replace any of them.

```sh
npx tabi-micrographics transit --seed 1 --tuning '{"headline":"Coast road","lineOne":"Home"}' --out coast.svg
npx tabi-micrographics timecard --seed 1 --tuning '{"title":"Night shift","start":22,"hours":8}' --out shift.svg
npx tabi-micrographics --describe notice
```

Longer words shrink to fit. Add `--alternate` to keep the words and change the drawing. Words can use Latin letters, including accents, with digits and common punctuation. Layout type is drawn from outlines stored in the package, so it looks the same on every machine.

## JavaScript and TypeScript

```ts
import { generate, generateSet } from "@tabi/micrographics";

const mark = generate({ kind: "wave", seed: 5580 });
const pieces = generateSet(
  {
    kind: "kit",
    seed: 286777,
    source: mark.recipe,
    tuning: { brand: "DRIFT", detail: "OCEAN RADIO", serial: 7 },
  },
  "#244be6",
);

for (const { svg, recipe, ink, editUrl } of pieces) {
  // Use the SVG directly and offer editUrl alongside your preview.
  console.log(recipe.tuning?.format, ink, svg.length, editUrl);
}
```

The ESM entry works in Node or a browser bundler. Each result contains the SVG string, validated recipe, ink and edit URL. The `micrographic` export provides a Zod schema for validating untrusted recipes. Use six-digit hex colors. The ink is separate from the recipe.

Outside the eight layouts, text is converted to paths using the machine's installed fonts. Browser lettering uses Canvas and Node loads `@napi-rs/canvas` when needed. Check glyph coverage, especially for Japanese characters on minimal Linux installations. Keep the exported SVG for exact reproduction across platforms or renderer versions.

## Use a mark in Tabi Studio

The [Tabi Studio skill](https://github.com/GravelLabs/tabi-skill) can place a supported recipe on a garment without redrawing it. In the CLI's `--json` output, use `recipe` for the layer's `micrographic` and `ink` for its `color`. For example, this layer puts a 7 cm mark on the left chest.

```json
{
  "micrographic": { "kind": "radial", "seed": 279240 },
  "color": "#244be6",
  "mode": "ink",
  "placement": "left-chest",
  "width_cm": 7
}
```

Check the [live Studio schema](https://www.tabi.sh/developers/openapi.json) before sending a recipe. The local package may include families or settings ahead of the hosted editor and API. Keep the exported SVG if a recipe is unavailable there.

## Standalone agent skill

From a project where the package is installed, choose the skills directory your agent reads.

```sh
npx tabi-micrographics --install-skill .agents/skills
```

This copies `tabi-micrographics/SKILL.md` and its agent metadata into the selected directory. It leaves an existing copy intact. Ask the agent to use `$tabi-micrographics` to make and compare a set, or use the CLI's JSON output directly.

## Build from source

```sh
git clone https://github.com/GravelLabs/micrographics.git
cd micrographics
npm ci
npx playwright install chromium
npm test
```

The tests check geometry and recipe validation, pack the project and install the tarball in a temporary consumer. They exercise the CLI, TypeScript types, Node and browser entry points, skill installation and set replay. Run `node examples/gallery.mjs` and `node examples/layouts.mjs` to regenerate the pictures.

## Font credits

The layouts use outlines from Archivo, Martian Mono, Doto and Departure Mono, all under the SIL Open Font License. See [FONT-LICENSES.txt](FONT-LICENSES.txt).
