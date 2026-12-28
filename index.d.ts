import type { Micrographic } from "./dist/recipe.js";
export type { Micrographic, Source, Tuning } from "./dist/recipe.js";
export { kinds, names, formats, micrographic } from "./dist/recipe.js";

export interface Graphic<T extends Micrographic = Micrographic> {
  svg: string;
  recipe: T;
  ink: string;
  editUrl: string;
}
export function generate<const T extends Micrographic>(
  recipe: T,
  ink?: string,
): Graphic<T>;
export function generateSet(
  recipe: Micrographic & { kind: "kit" },
  ink?: string,
): Graphic[];
