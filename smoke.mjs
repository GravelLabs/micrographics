// Exercise the actual tarball in an empty consumer, outside Tabi's module tree.
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { build } from "vite";

const temp = mkdtempSync(join(tmpdir(), "tabi-micrographics-"));
const read = (path) => readFileSync(join(temp, path), "utf8");
const write = (path, src) => writeFileSync(join(temp, path), src);
const npm = (args, cwd) => execFileSync("npm", args, { cwd, encoding: "utf8" });
const cli = (...args) =>
  execFileSync(
    process.execPath,
    ["node_modules/@tabi/micrographics/cli.mjs", ...args],
    { cwd: temp, encoding: "utf8", stdio: "pipe" },
  );
try {
  const pack = npm(["pack", "--silent", "--pack-destination", temp])
    .trim()
    .split("\n")
    .at(-1);
  write("package.json", JSON.stringify({ type: "module", private: true }));
  npm(
    ["install", "--ignore-scripts", "--no-audit", "--no-fund", "./" + pack],
    temp,
  );
  write(
    "consumer.ts",
    `import {generate, generateSet, kinds, type Graphic} from "@tabi/micrographics";
const single=generate({kind:"wave",seed:5580});
const set:Graphic[]=generateSet({kind:"kit",seed:42,source:single.recipe});
export {single,set,kinds,generate};`,
  );
  const local = createRequire(import.meta.url);
  const tsc = resolve(
    dirname(local.resolve("typescript/package.json")),
    "bin/tsc",
  );
  execFileSync(
    process.execPath,
    [
      tsc,
      "--ignoreConfig",
      "--strict",
      "--target",
      "es2022",
      "--module",
      "nodenext",
      "--types",
      "",
      "consumer.ts",
    ],
    { cwd: temp, stdio: "inherit" },
  );
  const { single, set, kinds, generate } = await import(
    pathToFileURL(join(temp, "consumer.js")).href
  );
  for (const id of [
    "barcode",
    "matrix",
    "registration",
    "perforation",
    "plate",
  ])
    assert.ok(kinds.includes(id));
  assert.equal(set.length, 4);
  for (const kind of kinds) {
    const controls = JSON.parse(cli("--describe", kind));
    assert.ok(Object.keys(controls.properties).length);
    for (const seed of [0, 1, 2, 3, 4, 5, 999999]) {
      const result = generate({ kind, seed });
      assert.match(result.svg, /^<svg/);
      assert.doesNotMatch(result.svg, /NaN|Infinity|<image|<text| d=""/);
      assert.equal(result.svg, generate(result.recipe, result.ink).svg);
    }
  }
  assert.equal(cli("wave", "--seed", "5580").trim(), single.svg);
  assert.throws(() => cli("kit", "--seed", "-5"));
  assert.throws(() => cli("radial", "--tuning", '{"rays":200}'));
  assert.throws(() => cli("grid", "--source", "kit"));
  assert.throws(() => cli("radial", "--ink", '#000000"'));
  const args = [
    "kit",
    "--name",
    "DRIFT",
    "--detail",
    "OCEAN RADIO",
    "--source",
    "radial",
    "--seed",
    "42",
    "--set",
    "--out",
    "proof",
  ];
  cli(...args);
  assert.throws(() => cli(...args));
  const replay = JSON.parse(
    cli("--recipe", "proof/recipe.json", "--set", "--json"),
  );
  assert.equal(replay.length, 4);
  for (const result of replay) {
    const file = result.recipe.tuning.format.toLowerCase() + ".svg";
    assert.equal(read("proof/" + file), result.svg);
    const link = new URL(result.editUrl);
    assert.equal(link.origin, "https://www.tabi.sh");
    assert.equal(link.pathname, "/micrographics");
    assert.deepEqual(
      JSON.parse(link.searchParams.get("source")),
      result.recipe.source,
    );
    assert.deepEqual(
      JSON.parse(link.searchParams.get("tuning")),
      result.recipe.tuning,
    );
    assert.ok(read("proof/index.html").includes(file));
  }
  cli("--install-skill", ".agents/skills");
  assert.match(
    read(".agents/skills/tabi-micrographics/SKILL.md"),
    /name: tabi-micrographics/,
  );
  assert.throws(() => cli("--install-skill", ".agents/skills"));
  await build({
    root: temp,
    configFile: false,
    logLevel: "error",
    build: {
      lib: {
        entry: "consumer.js",
        name: "Consumer",
        formats: ["iife"],
        fileName: () => "browser.js",
      },
    },
  });
  assert.doesNotMatch(read("dist/browser.js"), /@napi-rs|next\/|node:module/);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(join(temp, "proof/index.html")).href);
    assert.equal(
      await page
        .locator("article img")
        .evaluateAll(
          (images) => images.filter((i) => i.naturalWidth > 0).length,
        ),
      4,
    );
    await page.addScriptTag({ path: join(temp, "dist/browser.js") });
    const results = await page.evaluate(() =>
      globalThis.Consumer.kinds.map(
        (kind) => globalThis.Consumer.generate({ kind, seed: 42 }).svg,
      ),
    );
    assert.equal(results.length, kinds.length);
    for (const [index, svg] of results.entries()) {
      assert.doesNotMatch(svg, /NaN|Infinity|<image|<text| d=""/);
      const kind = kinds[index];
      if (
        ![
          "ticket",
          "stencil",
          "kit",
          "lanes",
          "band",
          "barcode",
          "plate",
          "perforation",
        ].includes(kind)
      )
        assert.equal(svg, generate({ kind, seed: 42 }).svg);
    }
  } finally {
    await browser.close();
  }
  console.log(
    "Passed clean npm install, TypeScript, Node, browser, CLI, skill and set replay.",
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
