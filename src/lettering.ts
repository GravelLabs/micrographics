import type { Pen } from "./draw";
export const labelFont = (weight: number, size: number) =>
  weight + " " + size + 'px Arial, "Hiragino Sans", sans-serif';
export function label(
  c: Pen,
  word: string,
  x: number,
  y: number,
  w: number,
  h: number,
  weight = 900,
) {
  if ("label" in c) return c.label(word, x, y, w, h, weight);
  c.save();
  c.font = labelFont(weight, 100);
  const b = c.measureText(word);
  c.translate(x, y);
  c.scale(
    w / (b.actualBoundingBoxLeft + b.actualBoundingBoxRight),
    h / (b.actualBoundingBoxAscent + b.actualBoundingBoxDescent),
  );
  c.fillText(word, b.actualBoundingBoxLeft, b.actualBoundingBoxAscent);
  c.restore();
}
