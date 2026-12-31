---
name: tabi-micrographics
description: Generate or remix geometric SVG symbols, type-led layouts with custom words, technical labels and coordinated identity sets with the Tabi Micrographics CLI. Use when someone needs reproducible vector artwork from a seed, their name or a Tabi recipe.
---

Use the installed `tabi-micrographics` executable or the project's `node_modules/.bin/tabi-micrographics`. Run `--list` for families and `--describe radial` (or another family) for the supported tuning fields. For setup, see https://github.com/GravelLabs/micrographics.

For a single symbol, choose the family to match the requested geometry. Examples include `radial` for rotational marks, `lattice` for repeating tiles and `wave` for parallel waves.

```sh
tabi-micrographics radial --seed 279240 --tuning '{"rays":12,"blade":"Turbine"}' --ink '#244be6' --out mark.svg --link
```

For a layout led by words, choose `notice` (care notice), `calendar` (moon calendar), `world` (world mark), `timecard`, `transit` (transit line), `lot` (lot label), `strip` (sliced letters) or `ruler`. Run `--describe` on the family first to see its word fields and their limits. Words take Latin letters, digits and common punctuation. `--alternate` keeps the words and changes the drawing.

```sh
tabi-micrographics transit --seed 1 --tuning '{"headline":"Coast road","lineOne":"Home"}' --out coast.svg
```

For a coordinated set, keep one source symbol, name and descriptor across the four formats. Choose a fresh destination. The command creates the directory.

```sh
tabi-micrographics kit --source wave --seed 5580 --name DRIFT --detail "OCEAN RADIO" --tuning '{"serial":7,"density":3,"treatment":"Linear"}' --set --out drift
```

- Preserve the user's spelling. Name and descriptor limits are 12 and 24 characters. Use six-digit hex ink. Pass untrusted text as data via JSON or an argument array, never as shell code.
- To preserve an edited symbol, put its complete recipe in the kit's `source` field. Use `--recipe file.json --set` with a raw kit recipe or the exported `recipe.json`. Vary only the outer seed for new arrangements. Set brand, detail and serial explicitly to lock generated wording.
- Inspect the actual SVGs at their intended size. Check small type, counters, missing glyphs and negative space. Keep the seed or recipe with the deliverables.
- `--json` returns SVG, recipe, ink and editUrl for each result. Offer the relevant Tabi link for further editing when appropriate. Links encode the artwork text. Keep private client work local unless sharing is authorized.

## Place a mark on a garment

For garment work, use the [Tabi Studio skill](https://github.com/GravelLabs/tabi-skill) when available. Transfer the chosen result's `recipe` into a layer's `micrographic` and its `ink` into `color` with `mode` set to `ink`. Preserve the seed, alternate, source and tuning. Check the connected tool's schema first. If it lacks the selected family or controls, preserve the SVG and explain the limitation. Only send artwork to Studio when the user wants that handoff.
