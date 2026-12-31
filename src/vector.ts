import { fewer, traceInk } from "./trace";
import { drawScreen } from "./draw";
import { labelFont } from "./lettering";
import { crc32 } from "./crc32";
import { recipeKey, dimensions, type Micrographic } from "./recipe";

const n = (x: number) => Number(x.toFixed(5));
const args = (...values: number[]) => values.map(n).join(" ");

// Outline a label at large size with Studio's own type metrics, including
// system fallback glyphs. No reference to the font survives the export.
export type CanvasFactory = () => Pick<
  HTMLCanvasElement,
  "width" | "height" | "getContext"
>;
function outline(word: string, weight: number, canvas?: CanvasFactory) {
  const sheet = canvas ? canvas() : document.createElement("canvas");
  const c = sheet.getContext("2d")!;
  c.font = labelFont(weight, 220);
  const b = c.measureText(word);
  const width = b.actualBoundingBoxLeft + b.actualBoundingBoxRight;
  const height = b.actualBoundingBoxAscent + b.actualBoundingBoxDescent;
  sheet.width = Math.ceil(width) + 8;
  sheet.height = Math.ceil(height) + 8;
  c.font = labelFont(weight, 220);
  c.fillText(word, 4 + b.actualBoundingBoxLeft, 4 + b.actualBoundingBoxAscent);
  const pixels = c.getImageData(0, 0, sheet.width, sheet.height).data;
  const alpha = new Float32Array(sheet.width * sheet.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[4 * i + 3] / 255;
  return traceInk(alpha, sheet.width, sheet.height)
    .map(
      (line) =>
        "M" +
        fewer(line, 0.34)
          .map(([x, y]) => args((x - 4.5) / width, (-y - 4.5) / height))
          .join("L") +
        "Z",
    )
    .join("");
}

// Transforms stay in SVG's local coordinates. A cut erases only the ink
// already down, so later marks may cross the same area.
class VectorPen {
  lineWidth = 1;
  lineCap: CanvasLineCap = "butt";
  lineJoin: CanvasLineJoin = "miter";
  globalCompositeOperation: GlobalCompositeOperation = "source-over";
  transformList = "";
  stack: {
    lineWidth: number;
    lineCap: CanvasLineCap;
    lineJoin: CanvasLineJoin;
    globalCompositeOperation: GlobalCompositeOperation;
    transformList: string;
  }[] = [];
  path = "";
  content = "";
  defs = "";
  cuts = 0;
  constructor(
    readonly colour: string,
    readonly prefix: string,
    readonly canvas?: CanvasFactory,
  ) {}
  save() {
    const {
      lineWidth,
      lineCap,
      lineJoin,
      globalCompositeOperation,
      transformList,
    } = this;
    this.stack.push({
      lineWidth,
      lineCap,
      lineJoin,
      globalCompositeOperation,
      transformList,
    });
  }
  restore() {
    Object.assign(this, this.stack.pop());
  }
  translate(x: number, y: number) {
    this.transformList += "translate(" + args(x, y) + ") ";
  }
  rotate(a: number) {
    this.transformList += "rotate(" + n((a * 180) / Math.PI) + ") ";
  }
  scale(x: number, y: number) {
    this.transformList += "scale(" + args(x, y) + ") ";
  }
  transform(...matrix: number[]) {
    this.transformList += "matrix(" + args(...matrix) + ") ";
  }
  beginPath() {
    this.path = "";
  }
  closePath() {
    this.path += "Z";
  }
  moveTo(x: number, y: number) {
    this.path += "M" + args(x, y);
  }
  lineTo(x: number, y: number) {
    this.path += (this.path ? "L" : "M") + args(x, y);
  }
  quadraticCurveTo(...points: number[]) {
    this.path += "Q" + args(...points);
  }
  bezierCurveTo(...points: number[]) {
    this.path += "C" + args(...points);
  }
  arc(x: number, y: number, r: number, a: number, b: number, ccw = false) {
    this.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    this.path +=
      "A" +
      args(
        r,
        r,
        0,
        Number(Math.abs(b - a) > Math.PI),
        ccw ? 0 : 1,
        x + r * Math.cos(b),
        y + r * Math.sin(b),
      );
  }
  roundRect(x: number, y: number, w: number, h: number, r: number) {
    const radius = Math.min(r, w / 2, h / 2);
    this.moveTo(x + radius, y);
    const turn = (px: number, py: number) => {
      this.path += "A" + args(radius, radius, 0, 0, 1, px, py);
    };
    this.lineTo(x + w - radius, y);
    turn(x + w, y + radius);
    this.lineTo(x + w, y + h - radius);
    turn(x + w - radius, y + h);
    this.lineTo(x + radius, y + h);
    turn(x, y + h - radius);
    this.lineTo(x, y + radius);
    turn(x + radius, y);
    this.closePath();
  }
  paint(element: string, stroke = false, erase = false) {
    const cut = erase || this.globalCompositeOperation === "destination-out";
    const ink = cut ? "black" : this.colour;
    const style = stroke
      ? `fill="none" stroke="${ink}" stroke-width="${n(this.lineWidth)}" stroke-linecap="${this.lineCap}"${this.lineJoin === "miter" ? "" : ` stroke-linejoin="${this.lineJoin}"`}`
      : `fill="${ink}"`;
    const transform = this.transformList
      ? ` transform="${this.transformList.trim()}"`
      : "";
    const shape = `<${element} ${style}${transform}/>`;
    if (!cut) {
      this.content += shape;
      return;
    }
    const id = this.prefix + "-cut" + this.cuts++;
    this.defs += `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect width="100%" height="100%" fill="white"/>${shape}</mask>`;
    this.content = `<g mask="url(#${id})">${this.content}</g>`;
  }
  fill(rule: CanvasFillRule = "nonzero") {
    this.paint(`path fill-rule="${rule}" d="${this.path}"`);
  }
  stroke() {
    this.paint(`path d="${this.path}"`, true);
  }
  rect(x: number, y: number, w: number, h: number) {
    return `rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"`;
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.paint(this.rect(x, y, w, h));
  }
  clearRect(x: number, y: number, w: number, h: number) {
    this.paint(this.rect(x, y, w, h), false, true);
  }
  strokeRect(x: number, y: number, w: number, h: number) {
    this.paint(this.rect(x, y, w, h), true);
  }
  label(
    word: string,
    x: number,
    y: number,
    w: number,
    h: number,
    weight: number,
  ) {
    this.save();
    this.translate(x, y);
    this.scale(w, h);
    this.paint(
      `path fill-rule="evenodd" d="${outline(word, weight, this.canvas)}"`,
    );
    this.restore();
  }
}

function svg(w: number, h: number, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}
function ink(colour: string) {
  if (!/^#[0-9a-f]{6}$/i.test(colour)) throw Error("Invalid ink colour");
  return colour;
}
// Keep user lettering out of filenames and SVG ids, while distinguishing
// two saved edits of the same seed in a single download.
export function exportKey(recipe: Micrographic) {
  const base = recipeKey({ ...recipe, tuning: undefined, source: undefined });
  const key = recipeKey(recipe);
  return key === base
    ? base
    : base + "-" + crc32(new TextEncoder().encode(key)).toString(36);
}
export function graphicSvg(
  recipe: Micrographic,
  colour: string,
  canvas?: CanvasFactory,
) {
  const pen = new VectorPen(ink(colour), `tabi-${exportKey(recipe)}`, canvas);
  drawScreen(pen, recipe);
  const [w, h] = dimensions(recipe.kind);
  return svg(
    w,
    h,
    (pen.defs ? "<defs>" + pen.defs + "</defs>" : "") + pen.content,
  );
}
