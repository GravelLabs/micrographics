import type { Micrographic, Tuning } from "./recipe";

// Manual tiles use absolute, row-major coordinates in an 8×8 backing grid.
// Resizing hides the extra cells and never changes an existing coordinate.
export const blank: Micrographic = {
  kind: "grid",
  seed: 0,
  tuning: { tiles: "" },
};
export const manual = (mark: Micrographic) =>
  mark.kind === "grid" && mark.tuning?.tiles !== undefined;
export const board = (p: Tuning = {}) => ({
  rows: p.rows ?? 6,
  columns: p.columns ?? 6,
  gap: p.gap ?? 2,
  symmetry: p.symmetry ?? "Free",
  axis: p.axis ?? "Vertical",
  tiles: p.tiles ?? "",
});

export function tileIndex(
  { columns, rows, symmetry }: ReturnType<typeof board>,
  row: number,
  col: number,
) {
  if (col < columns / 2 || symmetry === "Free") return row * 8 + col;
  return (symmetry === "Rotate" ? rows - row - 1 : row) * 8 + columns - 1 - col;
}
export function empty(mark: Micrographic) {
  const layout = board(mark.tuning);
  for (let j = 0; j < layout.rows; j++)
    for (let i = 0; i < layout.columns; i++) {
      const tile = layout.tiles[tileIndex(layout, j, i)];
      if (tile && tile !== ".") return false;
    }
  return true;
}

// Each character is a primitive and its quarter turn. The two symmetric
// primitives need only one orientation. A dot always means empty.
export const turns = [".", "1", "2adg", "3beh", "4", "5cfi"];
export function stamp(
  tiles: string,
  index: number,
  brush: number,
  rotate: boolean,
) {
  const options = turns[brush];
  const next = rotate
    ? options[(options.indexOf(tiles[index]) + 1) % options.length]
    : options[0];
  const cells = tiles.padEnd(64, ".").split("");
  cells[index] = next;
  return cells.join("").replace(/\.+$/, "");
}
