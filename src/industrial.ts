import { pick, type Random } from "./construction";
import type { Pen } from "./draw";
import { label } from "./lettering";
import type { Tuning } from "./recipe";

const tau = 2 * Math.PI;
function dot(c: Pen, x: number, y: number, r: number) {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, Math.PI);
  c.arc(x, y, r, Math.PI, tau);
}

// Each column is seven bits, top row first. The same cells drive round
// punches and square pixels, with a one-cell gutter between letters.
const glyphs: Record<string, number[]> = {
  A: [126, 9, 9, 9, 126],
  B: [127, 73, 73, 73, 54],
  C: [62, 65, 65, 65, 34],
  D: [127, 65, 65, 34, 28],
  E: [127, 73, 73, 73, 65],
  F: [127, 9, 9, 9, 1],
  G: [62, 65, 73, 73, 122],
  H: [127, 8, 8, 8, 127],
  I: [65, 65, 127, 65, 65],
  J: [32, 64, 65, 63, 1],
  K: [127, 8, 20, 34, 65],
  L: [127, 64, 64, 64, 64],
  M: [127, 2, 12, 2, 127],
  N: [127, 4, 8, 16, 127],
  O: [62, 65, 65, 65, 62],
  P: [127, 9, 9, 9, 6],
  Q: [62, 65, 81, 33, 94],
  R: [127, 9, 25, 41, 70],
  S: [38, 73, 73, 73, 50],
  T: [1, 1, 127, 1, 1],
  U: [63, 64, 64, 64, 63],
  V: [31, 32, 64, 32, 31],
  W: [127, 32, 24, 32, 127],
  X: [99, 20, 8, 20, 99],
  Y: [3, 4, 120, 4, 3],
  Z: [97, 81, 73, 69, 67],
  "0": [62, 81, 73, 69, 62],
  "1": [0, 66, 127, 64, 0],
  "2": [66, 97, 81, 73, 70],
  "3": [34, 65, 73, 73, 54],
  "4": [24, 20, 18, 127, 16],
  "5": [39, 69, 69, 69, 57],
  "6": [62, 73, 73, 73, 50],
  "7": [1, 113, 9, 5, 3],
  "8": [54, 73, 73, 73, 54],
  "9": [38, 73, 73, 73, 62],
  "-": [8, 8, 8, 8, 8],
  "/": [32, 16, 8, 4, 2],
  ".": [0, 96, 96, 0, 0],
  " ": [],
};
export function matrixPlan(r: Random, p: Tuning) {
  return {
    message: pick(r, [
      "A1",
      "SYNC",
      "008",
      "WAVE",
      "R2",
      "UNIT07",
      "PRINT",
      "LAB",
      "NO.4",
      "SAMPLE",
    ]),
    pixel: pick(r, ["Round", "Square"] as const),
    weight: pick(r, [66, 78, 90]),
    slant: pick(r, [0, 0, 12, 18]),
    ...p,
  };
}
export function matrix(c: Pen, r: Random, alt: boolean, p: Tuning) {
  const { message, pixel, weight, slant } = matrixPlan(r, p);
  const text = message.trim().toUpperCase();
  const cols = text.length > 4 ? Math.ceil(text.length / 2) : text.length;
  const lines =
    text.length > 4 ? [text.slice(0, cols), text.slice(cols)] : [text];
  const shear = Math.tan((slant * tau) / 360);
  const unit =
    (alt ? 300 : 336) /
    Math.max(cols * 6 - 1 + 6 * Math.abs(shear), lines.length * 8 - 1);
  const size = (unit * weight) / 100;
  c.save();
  if (alt) {
    const h = (lines.length * 8 - 1) * unit + 32;
    c.fillRect(14, 180 - h / 2, 332, h);
    c.globalCompositeOperation = "destination-out";
  }
  c.beginPath();
  lines.forEach((line, j) => {
    for (let i = 0; i < line.length; i++) {
      glyphs[line[i]].forEach((bits, k) => {
        for (let row = 0; row < 7; row++) {
          if (!(bits & (1 << row))) continue;
          const x =
            180 +
            unit *
              ((i - (line.length - 1) / 2) * 6 + k - 2 + (3 - row) * shear);
          const y = 180 + unit * ((j - (lines.length - 1) / 2) * 8 + row - 3);
          if (pixel === "Round") dot(c, x, y, size / 2);
          else c.fillRect(x - size / 2, y - size / 2, size, size);
        }
      });
    }
  });
  if (pixel === "Round") c.fill();
  c.restore();
}

export function registrationPlan(r: Random, p: Tuning) {
  return {
    rings: pick(r, [2, 3, 4]),
    ticks: pick(r, [12, 24, 36, 48]),
    stroke: pick(r, [3, 5, 8]),
    centre: pick(r, ["Dot", "Open", "Ring"] as const),
    rotation: pick(r, [0, 0, 45]),
    ...p,
  };
}
export function registration(c: Pen, r: Random, alt: boolean, p: Tuning) {
  const { rings, ticks, stroke, centre, rotation } = registrationPlan(r, p);
  c.translate(180, 180);
  c.rotate((rotation * tau) / 360);
  const pitch = 86 / (rings - 1);
  const weight = Math.min(stroke, pitch * 0.68);
  c.lineWidth = weight;
  // Split the rings before each crosshair so even the innermost
  // quadrant keeps a constant clear distance from the arms.
  for (let i = 0; i < rings; i++) {
    const radius = 38 + pitch * i;
    const space = Math.asin((weight + 4) / radius);
    c.beginPath();
    for (let q = 0; q < 4; q++) {
      const a = (q * tau) / 4 + space;
      c.moveTo(radius * Math.cos(a), radius * Math.sin(a));
      c.arc(0, 0, radius, a, ((q + 1) * tau) / 4 - space);
    }
    c.stroke();
  }
  for (let i = 0; i < ticks; i++) {
    c.save();
    c.rotate((tau * i) / ticks);
    if (i % (ticks / 4) === 0)
      c.fillRect(alt ? 32 : 24, -weight / 2, alt ? 136 : 144, weight);
    else {
      const w = Math.min(weight, ((140 * tau) / ticks) * 0.58);
      c.fillRect(140, -w / 2, i % 3 === 0 ? 20 : 10, w);
    }
    c.restore();
  }
  c.beginPath();
  if (alt && centre !== "Open") {
    for (const a of [0, Math.PI]) {
      c.moveTo(0, 0);
      c.arc(0, 0, 29, a, a + Math.PI / 2);
      c.closePath();
    }
  } else if (centre !== "Open") {
    dot(c, 0, 0, 16);
    if (centre === "Ring") dot(c, 0, 0, 9);
  }
  if (centre !== "Open") {
    if (alt && centre === "Ring") dot(c, 0, 0, 12);
    c.fill("evenodd");
  }
}

export function perforationPlan(r: Random, p: Tuning, seed: number) {
  return {
    edge: pick(r, ["Punch", "Tear", "Notch"] as const),
    holes: pick(r, [7, 9, 12, 16]),
    weight: pick(r, [42, 64, 82]),
    serial: seed % 100,
    ...p,
  };
}
export function perforation(
  c: Pen,
  r: Random,
  alt: boolean,
  p: Tuning,
  seed: number,
) {
  const { edge, holes, weight, serial } = perforationPlan(r, p, seed);
  const pitch = 320 / (holes + 1);
  // Even the deepest tear must clear the inner rule at low counts.
  const size = Math.min(edge === "Tear" ? 25 : 34, (pitch * weight) / 200);
  // Keep a full pitch at the corners so cuts from adjacent edges never meet.
  c.save();
  c.translate(180, 180);
  c.beginPath();
  c.moveTo(-160, -160);
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2;
    const cos = Math.round(Math.cos(a)),
      sin = Math.round(Math.sin(a));
    const turn = (x: number, y: number): [number, number] => [
      x * cos - y * sin,
      x * sin + y * cos,
    ];
    const line = (x: number, y: number) => c.lineTo(...turn(x, y));
    for (let i = 0; i < holes; i++) {
      const x = -160 + (i + 1) * pitch;
      line(x - size, -160);
      if (edge === "Punch") c.arc(...turn(x, -160), size, Math.PI + a, a, true);
      else {
        if (edge === "Notch") {
          line(x - size, -160 + size);
          line(x + size, -160 + size);
        } else line(x + size * (r() - 0.5), -160 + size * (0.6 + 0.75 * r()));
        line(x + size, -160);
      }
    }
    line(160, -160);
  }
  c.closePath();
  c.fill();
  c.restore();
  c.save();
  c.globalCompositeOperation = "destination-out";
  if (alt) c.clearRect(62, 62, 236, 236);
  else {
    c.lineWidth = 5;
    c.strokeRect(62, 62, 236, 236);
  }
  c.restore();
  c.save();
  if (!alt) c.globalCompositeOperation = "destination-out";
  label(c, String(serial).padStart(2, "0"), 81, 99, 198, 162);
  c.restore();
}

export function platePlan(r: Random, p: Tuning, seed: number) {
  return {
    brand: pick(r, ["STOCK", "RELAY", "UNIT", "TYPE", "LOOM", "INDEX"]),
    detail: pick(r, ["ISSUE", "SERIES", "FORM", "MODEL", "EDITION"]),
    code:
      pick(r, ["SN", "ID", "REF", "NO"]) + "-" + String(seed).padStart(6, "0"),
    serial: seed % 100,
    ends: pick(r, ["Round", "Square"] as const),
    ...p,
  };
}
export function plate(
  c: Pen,
  r: Random,
  alt: boolean,
  p: Tuning,
  seed: number,
) {
  const { brand, detail, code, serial, ends } = platePlan(r, p, seed);
  c.save();
  c.beginPath();
  c.roundRect(16, 56, 328, 248, ends === "Round" ? 28 : 1);
  c.lineWidth = 8;
  if (alt) c.fill();
  else c.stroke();
  if (alt) c.globalCompositeOperation = "destination-out";
  c.beginPath();
  for (const x of [39, 321]) for (const y of [79, 281]) dot(c, x, y, 7);
  c.fill();
  c.fillRect(32, 146, 296, 6);
  c.fillRect(32, 246, 296, 6);
  c.fillRect(240, 152, 6, 94);
  label(c, brand, 60, 79, 240, 51);
  label(c, detail, 35, 166, 188, 64);
  label(c, String(serial).padStart(2, "0"), 257, 168, 67, 60);
  label(c, code, 62, 265, 236, 27, 600);
  c.restore();
}
