import { createRequire } from "node:module";
import { generator } from "./dist/core.js";
export { kinds, names, formats, micrographic } from "./dist/core.js";

// Load the native canvas only for traced type. Geometry uses pure SVG.
const require = createRequire(import.meta.url);
export const { generate, generateSet } = generator(() =>
  require("@napi-rs/canvas").createCanvas(1, 1),
);
