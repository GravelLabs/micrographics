import { z } from "zod";
import {
  micrographic,
  kinds,
  fields,
  tuning,
  names,
  formats,
  type Micrographic,
} from "./src/recipe";
import { graphicSvg, type CanvasFactory } from "./src/vector";
import { systemSet } from "./src/system";
import { href } from "./src/collection";

export { kinds, names, formats, micrographic, fields, tuning };
const colour = z.string().regex(/^#[a-f0-9]{6}$/i, "Use a six-digit hex ink, such as #244be6.");
export function generator(canvas?: CanvasFactory) {
  function render(recipe: Micrographic, ink: string) {
    colour.parse(ink);
    const svg = graphicSvg(recipe, ink, canvas);
    const link = new URL(href(recipe, ink), "https://www.tabi.sh");
    link.searchParams.set("utm_source", "tabi_micrographics");
    link.searchParams.set("utm_medium", "package");
    return { svg, recipe, ink, editUrl: link.href };
  }
  function generate(recipe: Micrographic, ink = "#161616") {
    return render(micrographic.parse(recipe), ink);
  }
  function generateSet(recipe: Micrographic, ink = "#161616") {
    const mark = micrographic.parse(recipe);
    if (mark.kind !== "kit") throw Error("A coordinated set requires kind kit.");
    return systemSet(mark).map((piece) => render(piece, ink));
  }
  return { generate, generateSet };
}
