import {
  matrix,
  matrixPlan,
  registration,
  registrationPlan,
  perforation,
  perforationPlan,
  plate,
  platePlan,
} from "./industrial";
import { label } from "./lettering";
import { drawLockup, lockupPlan } from "./lockups";
import { identity, compose } from "./system";
import {
  barcode,
  barcodePlan,
  radialPlan,
  radial,
  interferencePlan,
  interference,
  latticePlan,
  lattice,
} from "./patterns";
import { pick, type Random, contours, foldedBands } from "./construction";
import { waveGeometry } from "./wave";
import { board, tileIndex, turns } from "./manual";
import cuttings from "./dies.json";
import { mulberry32 } from "./random";
import { dies, isLockup, type Micrographic, type Tuning } from "./recipe";

// Both the Studio renderer and the SVG writer run the very same drawing.
export type Pen = Pick<
  CanvasRenderingContext2D,
  | "save"
  | "restore"
  | "beginPath"
  | "closePath"
  | "moveTo"
  | "lineTo"
  | "quadraticCurveTo"
  | "bezierCurveTo"
  | "fillRect"
  | "strokeRect"
  | "clearRect"
  | "translate"
  | "rotate"
  | "scale"
  | "transform"
  | "stroke"
  | "lineWidth"
  | "lineCap"
  | "lineJoin"
  | "globalCompositeOperation"
> & {
  roundRect(x: number, y: number, w: number, h: number, r: number): void;
  arc(x: number, y: number, r: number, a: number, b: number, ccw?: boolean): void;
  fill(rule?: CanvasFillRule): void;
} & (
    | Pick<CanvasRenderingContext2D, "font" | "fillText" | "measureText">
    | {
        label(word: string, x: number, y: number, w: number, h: number, weight: number): void;
      }
  );
const tau = 2 * Math.PI;
function box(c: Pen, x: number, y: number, w: number, h: number, r = 0) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function inside(c: Pen, x: number, y: number, size: number, draw: () => void) {
  c.save();
  c.translate(x, y);
  c.scale(size / 360, size / 360);
  draw();
  c.restore();
}
function drawTile(c: Pen, kind: number) {
  if (kind === 1) {
    c.fillRect(0, 0, 1, 1);
    return;
  }
  if (kind === 4) {
    box(c, 0, 0, 1, 1, 0.5);
    return;
  }
  c.beginPath();
  c.moveTo(0, 1);
  if (kind === 3) c.lineTo(1, 0);
  else c.arc(1, 1, 1, Math.PI, Math.PI * 1.5);
  if (kind === 5) c.arc(1, 1, 0.5, Math.PI * 1.5, Math.PI, true);
  else c.lineTo(1, 1);
  c.closePath();
  c.fill();
}

export function cellSize(rows: number, columns: number) {
  return 336 / Math.max(rows, columns);
}
// Preserve the same primitive outlines for the seeded and hand-painted grids.
function drawBoard(c: Pen, p: Tuning) {
  const layout = board(p);
  const { rows, columns, gap, axis, symmetry, tiles } = layout;
  const side = cellSize(rows, columns);
  if (axis === "Horizontal") {
    c.translate(360, 0);
    c.rotate(tau / 4);
  }
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < columns; col++) {
      const cell = tiles[tileIndex(layout, row, col)];
      if (!cell || cell === ".") continue;
      const kind = turns.findIndex((options) => options.includes(cell));
      const turn = turns[kind].indexOf(cell);
      c.save();
      c.translate(180 + (col + 0.5 - columns / 2) * side, 180 + (row + 0.5 - rows / 2) * side);
      c.scale(side - gap, side - gap);
      if (col >= columns / 2 && symmetry !== "Free") c.scale(-1, symmetry === "Rotate" ? -1 : 1);
      c.rotate((turn * tau) / 4);
      c.translate(-0.5, -0.5);
      drawTile(c, kind);
      c.restore();
    }
}

// A mirrored pair of half-grids. Fill the spine and cut the corners, so
// even the least dense glyph has a connected silhouette and a clear axis.
function gridPlan(r: Random, alt: boolean, p: Tuning) {
  if (p.tiles !== undefined) return { ...p, ...board(p) };
  const rows = pick(r, [3, 4, 5]),
    columns = pick(r, [4, 6]),
    gap = pick(r, [5, 6, 8, 10]);
  const axis: Tuning["axis"] = alt !== r() < 0.48 ? "Horizontal" : "Vertical";
  const symmetry: Tuning["symmetry"] = pick(r, [0, 1, 2]) === 1 ? "Rotate" : "Mirror";
  return { rows, columns, gap, symmetry, axis, ...p };
}
function grid(c: Pen, r: Random, alt: boolean, p: Tuning = {}) {
  if (p.tiles !== undefined) return drawBoard(c, p);
  const { rows, columns: cols, gap, symmetry, axis, cells } = gridPlan(r, alt, p);
  const sideLength = cellSize(rows, cols);
  if (axis === "Horizontal") {
    c.translate(360, 0);
    c.rotate(tau / 4);
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols / 2; i++) {
      const inner = i === cols / 2 - 1;
      const end = j === 0 || j === rows - 1;
      const original = inner
        ? pick(r, [1, 1, 2, 4, 5])
        : end
          ? pick(r, [0, 2, 3, 5])
          : pick(r, [1, 2, 3, 4, 5]);
      // Consume the original draw even for a painted tile. Its neighbours
      // must stay in place when an empty cell becomes filled or vice versa.
      const originalCorner = original !== 0 && r() > 0.5;
      for (const side of [-1, 1]) {
        const independent = symmetry === "Free" && side < 0;
        const cell = cells?.[j * 4 + i + (independent ? 32 : 0)];
        const painted = cell !== undefined && cell !== ".";
        const flipped = cell === "a" ? 2 : cell === "b" ? 3 : cell === "c" ? 5 : 0;
        const generated = independent ? Math.floor(r() * 6) : original;
        const kind = painted ? flipped || Number(cell) : generated;
        if (!kind) continue;
        const corner = painted ? !!flipped : originalCorner;
        c.save();
        c.translate(180, 180);
        c.scale(side, symmetry === "Rotate" && side < 0 ? -1 : 1);
        c.translate((i - cols / 2) * sideLength + gap / 2, (j - rows / 2) * sideLength + gap / 2);
        c.scale(sideLength - gap, sideLength - gap);
        if (corner !== alt) {
          c.translate(0, 1);
          c.scale(1, -1);
        }
        drawTile(c, kind);
        c.restore();
      }
    }
}
function foldPlan(r: Random, alt: boolean, p: Tuning) {
  const bands = pick(r, [3, 4, 5]),
    ends = r() < 0.72 ? "Round" : "Square",
    taper = pick(r, [0, 24, 48]);
  const rotation = ((Math.floor(2 * r()) + Number(alt)) * tau) / 4;
  const weight = (0.56 + r() * 0.21) * 100;
  return { bands, ends, taper, rotation, weight, ...p };
}
function fold(c: Pen, r: Random, alt: boolean, p: Tuning) {
  const { bands: n, ends, taper: offset, rotation, weight } = foldPlan(r, alt, p);
  const rounded = ends === "Round";
  const { bands, width } = foldedBands(n, weight, offset, rounded, alt);
  c.translate(180, 180);
  c.rotate(rotation);
  c.lineCap = rounded ? "round" : "butt";
  c.lineWidth = width;
  for (const { radius, leftEnd, rightEnd } of bands) {
    c.beginPath();
    c.moveTo(-radius, leftEnd);
    c.lineTo(-radius, 0);
    if (rounded) c.arc(0, 0, radius, Math.PI, tau);
    else {
      c.lineTo(-radius, -radius);
      c.lineTo(radius, -radius);
    }
    c.lineTo(radius, rightEnd);
    c.stroke();
  }
  if (alt) box(c, 20, 112, 136, 48, rounded ? 24 : 0);
}
function wavePlan(r: Random, alt: boolean, p: Tuning) {
  const lines = pick(r, [6, 8, 10, 12]),
    phase = pick(r, [0, -90, 90, 180]),
    cycles = pick(r, [0.75, 1, 1.5, 2]);
  const vertical = r() < 0.45 !== alt;
  return {
    lines,
    cycles,
    vertical,
    amplitude: pick(r, [32, 38, 44, 50]),
    profile: "Stroke",
    weight: 64,
    twist: phase,
    ...p,
  };
}
function wave(c: Pen, r: Random, alt: boolean, p: Tuning) {
  const { lines, cycles, amplitude, twist, weight, vertical, profile } = wavePlan(r, alt, p);
  const { knots, offsets, stroke, ribbon } = waveGeometry(
    lines,
    cycles,
    amplitude,
    (twist * tau) / 360,
    weight,
  );
  c.translate(180, 180);
  if (vertical) c.rotate(tau / 4);
  c.lineWidth = stroke;
  c.lineCap = "round";
  const band = profile === "Ribbon";
  const dx = (knots[1].x - knots[0].x) / 3;
  for (const offset of offsets) {
    const y = offset - (band ? ribbon / 2 : 0);
    c.beginPath();
    c.moveTo(knots[0].x, knots[0].y + y);
    for (let i = 1; i < knots.length; i++) {
      const a = knots[i - 1],
        b = knots[i];
      c.bezierCurveTo(a.x + dx, y + a.y + a.tangent, b.x - dx, y + b.y - b.tangent, b.x, y + b.y);
    }
    if (!band) {
      c.stroke();
      continue;
    }
    // Trace the same curve backwards to get rectilinear ends and a
    // constant ink-to-gap ratio even on very steep waves.
    const bottom = y + ribbon;
    const end = knots[knots.length - 1];
    c.lineTo(end.x, bottom + end.y);
    for (let i = knots.length - 1; i > 0; i--) {
      const a = knots[i],
        b = knots[i - 1];
      c.bezierCurveTo(
        a.x - dx,
        bottom + a.y - a.tangent,
        b.x + dx,
        bottom + b.y + b.tangent,
        b.x,
        bottom + b.y,
      );
    }
    c.closePath();
    c.fill();
  }
}
function diePlan(r: Random, alt: boolean, p: Tuning) {
  const symbol = pick(r, dies);
  const punched = r() < 0.5 !== alt;
  const index = Math.floor(r() * (punched ? 3 : 4));
  const frame = punched ? ["Square", "Soft", "Circle"][index] : "Split";
  const angle = punched ? 0 : [-0.55, -0.27, 0, 0.38][index];
  return {
    symbol,
    frame,
    scale: 100,
    ...p,
    angle: p.angle === undefined ? angle : (tau * p.angle) / 360,
  };
}
function die(c: Pen, r: Random, alt: boolean, p: Tuning = {}) {
  const { symbol, frame, angle, scale } = diePlan(r, alt, p);
  const drawing = cuttings[symbol] as {
    lines: [number, number][][];
    width: number;
    height: number;
  };
  c.save();
  const punched = frame !== "Split";
  if (punched) box(c, 12, 12, 336, 336, frame === "Circle" ? 168 : frame === "Soft" ? 86 : 36);
  if (punched) c.globalCompositeOperation = "destination-out";
  c.translate(180, 180);
  // Even a diagonal tip must leave the same safety margin at a
  // circular edge. A rectangular bounding box alone cannot guarantee it.
  const maxSpan = Math.max(drawing.width, drawing.height);
  let fit = (punched ? 264 : 328) / maxSpan;
  if (punched) {
    let farthest = 0;
    for (const line of drawing.lines)
      for (const [x, y] of line) farthest = Math.max(farthest, Math.hypot(x, y));
    fit = Math.min(fit, 148 / farthest);
  }
  const k = (fit * scale) / 100;
  c.scale(k, -k);
  c.beginPath();
  for (const line of drawing.lines) {
    c.moveTo(...line[0]);
    for (const p of line) c.lineTo(...p);
    c.closePath();
  }
  c.fill("evenodd");
  c.restore();
  if (!punched) {
    c.save();
    c.translate(180, 180);
    c.rotate(angle);
    // Two identical slits, centred on the die with a matching bridge.
    const slit = (8 * scale) / 100;
    for (const centre of [-slit, slit]) c.clearRect(-180, centre - slit / 2, 360, slit);
    c.restore();
  }
}
function plotPlan(r: Random, p: Tuning) {
  return {
    rings: pick(r, [4, 5, 6, 8]),
    lobes: pick(r, [2, 3, 4, 5]),
    phase: r() * tau,
    stroke: pick(r, [4, 6, 8]),
    depth: pick(r, [10, 14, 18, 22]),
    crosses: "On",
    ...p,
  };
}
function plot(c: Pen, r: Random, alt: boolean, p: Tuning) {
  const { rings: n, lobes: freq, phase, stroke, depth, crosses } = plotPlan(r, p);
  const { crest, valley, half, turn, width, levels } = contours(
    n,
    freq,
    depth,
    stroke,
    crosses === "On",
  );
  c.lineWidth = width;
  c.save();
  c.translate(180, 180);
  c.rotate((phase + (alt ? Math.PI : 0)) / freq);
  for (const { tip, notch } of levels) {
    c.beginPath();
    for (let i = 0; i < freq; i++) {
      const a = i * 2 * half,
        b = a + half;
      c.arc(crest * Math.cos(a), crest * Math.sin(a), tip, a - turn, a + turn);
      if (depth)
        c.arc(
          valley * Math.cos(b),
          valley * Math.sin(b),
          notch,
          a + turn + Math.PI,
          a + 2 * half - turn + Math.PI,
          true,
        );
    }
    c.closePath();
    c.stroke();
  }
  c.restore();
  if (crosses === "Off") return;
  for (const x of [12, 316])
    for (const y of [12, 316]) {
      c.fillRect(x, y + 13, 32, 6);
      c.fillRect(x + 13, y, 6, 32);
    }
}
function code(seed: number, p: Tuning) {
  const serial = Math.floor(seed / 6);
  return {
    number: String(p.serial ?? (serial % 97) + 1).padStart(2, "0"),
    letter: "ABCDEFGHJKLMNPRSTUVWXYZ"[Math.floor(serial / 97) % 23],
  };
}
function ticks(c: Pen, r: Random, x: number, y: number, w: number, h: number) {
  const step = w / 24;
  for (let j = 0; j < 24; j++) {
    const width = step * pick(r, [0.28, 0.5, 0.82]);
    c.fillRect(x + j * step + (step - width) / 2, y, width, j % 4 === 0 ? h : (h * 2) / 3);
  }
}
function stencilPlan(r: Random, alt: boolean, p: Tuning, seed: number) {
  const { letter, number } = code(seed, p);
  return {
    caption: alt ? number : letter,
    slant: pick(r, [0, 8, 16]),
    height: pick(r, [222, 246, 266]),
    cuts: r() < 0.6 ? 2 : 1,
    ...p,
  };
}
function stencil(c: Pen, r: Random, alt: boolean, p: Tuning, seed: number) {
  const { caption, slant: percent, height, cuts } = stencilPlan(r, alt, p, seed);
  // A single 336-unit measure for the headline, rule and colophon.
  const slant = percent / 100;
  c.save();
  c.translate(12, 12);
  c.transform(1, 0, -slant, 1, slant * height, 0);
  label(c, caption, 0, 0, 336 - slant * height, height);
  const gap = Math.round(height / 24);
  for (let i = 1; i <= cuts; i++)
    c.clearRect(-height, (height * i) / (cuts + 1) - gap / 2, 336 + 2 * height, gap);
  c.restore();
  c.fillRect(12, height + 24, 336, 6);
  const y = height + 42;
  label(c, alt ? "ISSUE" : "SERIES", 12, y, 204, 348 - y);
  // The last bar ends flush with the headline.
  for (let i = 0; i < 3; i++) c.fillRect(240 + i * 36, y, 12 * (i + 1), 348 - y);
}
function ticketPlan(r: Random, alt: boolean, p: Tuning, seed: number) {
  const caption = pick(r, ["FORM", "PRESS", "TOOL", "UNIT", "LOOM", "PART"]);
  const layout = Math.floor(seed / 6) % 3 === 2 ? 2 : r() < 0.5 !== alt ? 1 : 0;
  return { caption, layout, serial: Number(code(seed, p).number), ...p };
}
function ticket(c: Pen, r: Random, alt: boolean, p: Tuning, seed: number) {
  const { letter, number } = code(seed, p);
  const { caption: station, layout } = ticketPlan(r, alt, p, seed);
  const side = alt ? "R" : "L";
  if (layout === 2) {
    box(c, 12, 12, 336, 336, 28);
    c.save();
    c.globalCompositeOperation = "destination-out";
    label(c, station, 32, 32, 184, 44);
    label(c, letter + number, 232, 32, 96, 44);
    c.fillRect(32, 92, 296, 6);
    label(c, side, 32, 114, 140, 164);
    ticks(c, r, 188, 114, 140, 74);
    label(c, number, 188, 204, 140, 74);
    c.fillRect(32, 294, 296, 8);
    c.fillRect(32, 316, 296, 12);
    c.restore();
    return;
  }
  // Two 160-unit columns on a 16-unit gutter. Swapping columns preserves
  // the baselines and the centre of the number and mark.
  const right = layout === 1;
  c.fillRect(12, 12, 336, 6);
  c.fillRect(12, 92, 336, 6);
  label(c, station, 12, 32, 224, 46);
  label(c, letter + "–" + side, 252, 32, 96, 46, 600);
  inside(c, right ? 188 : 12, 102, 160, () => grid(c, r, alt));
  label(c, number, right ? 12 : 188, 116, 160, 132);
  c.fillRect(12, 266, 336, 6);
  ticks(c, r, 12, 288, 160, 60);
  label(c, pick(r, ["SECTION", "PROCESS", "SERIES", "MODULE"]), 188, 288, 160, 22);
  label(c, letter + " / " + number + " – " + side, 188, 320, 160, 28);
}
const commands = [
  ["TURN", "FOLD", "ROLL", "JOIN"],
  ["FORM", "CAST", "CURE", "FILE"],
  ["PULL", "FEED", "WIND", "BIND"],
  ["PICK", "SORT", "PACK", "SEND"],
  ["LIFT", "MOVE", "SET", "LOCK"],
  ["SPIN", "WEAVE", "DYE", "DRY"],
];
// Each lane ends before the round of its finger. The two outer fingers
// swap lengths between hands, so both get the shorter print area.
function lanes(c: Pen, r: Random, seed: number, p: Tuning) {
  const { letter, number } = code(seed, p);
  const style = p.layout ?? seed % 6;
  const originals = pick(r, commands);
  const words = [p.first, p.second, p.third, p.fourth].map((v, i) => v ?? originals[i]);
  const skip = style === 4 ? Math.floor(4 * r()) : -1;
  const capsule = r() < 0.5;
  for (let i = 0; i < 4; i++) {
    if (i === skip) continue;
    // The outer two lanes are two 32-unit modules shorter.
    const wide = i === 1 || i === 2;
    const length = wide ? 248 : 184;
    c.save();
    c.translate((i + 0.5) * 112, 288);
    c.rotate(-tau / 4);
    if (p.width) c.scale(1, p.width / 100);
    if (style === 0) {
      label(c, words[i], 6, -27, length - 46, 56);
      c.fillRect(length - 32, -28, 8, 56);
      c.fillRect(length - 16, -28, 16, 56);
    } else if (style === 1) {
      label(c, letter + "–" + (i + 1), 0, -17, 77, 34);
      inside(c, length - 80, -40, 80, () => grid(c, r, !!(i % 2)));
    } else if (style === 2) {
      for (let j = 0; j < (wide ? 7 : 5); j++)
        for (let k = -1; k <= 1; k++)
          box(
            c,
            length / 2 + (j - (wide ? 3 : 2)) * 32 - (capsule ? 13 : 10),
            k * 26 - 10,
            capsule ? 26 : 20,
            20,
            capsule ? 10 : 2,
          );
    } else if (style === 3) {
      c.fillRect(0, -20, length, 4);
      const ticks = wide ? 16 : 12;
      for (let j = 0; j <= ticks; j++)
        c.fillRect((j * (length - 3)) / ticks, -20, 3, j % 4 === 0 ? 40 : 16);
      label(c, number + "." + i, 7, 11, 60, 20, 600);
    } else if (style === 4) {
      inside(c, 0, -40, 80, () => die(c, r, false));
      c.fillRect(96, -28, 6, 56);
      label(c, "0" + (i + 1), 118, -20, 64, 40);
    } else {
      c.transform(1, 0, -0.21, 1, 8, 0);
      for (let j = 0; j < 2 + i; j++) c.fillRect(8 + j * 20, -34, 12, 68);
      label(c, letter + (i + 1), length - 65, -26, 65, 52);
    }
    c.restore();
  }
}
function band(c: Pen, r: Random, seed: number, p: Tuning) {
  const { letter, number } = code(seed, p);
  const word = pick(r, ["WORKS", "STOCK", "UNIT", "TYPE", "FORM"]);
  switch (p.layout ?? seed % 6) {
    case 0:
      inside(c, 4, 4, 88, () => grid(c, r, false));
      label(c, (p.caption ?? letter) + "–" + number, 108, 12, 216, 72);
      break;
    case 1:
      label(
        c,
        p.caption ?? pick(r, ["製作所", "道具", "手作業", "工作室", "工房"]),
        12,
        12,
        208,
        72,
      );
      label(c, number, 236, 12, 88, 72);
      break;
    case 2:
      c.lineWidth = 6;
      c.strokeRect(6, 6, 324, 84);
      label(c, (p.caption ?? word) + "  " + number, 24, 24, 288, 48);
      break;
    case 3:
      ticks(c, r, 12, 12, 184, 72);
      label(c, (p.caption ?? letter) + number, 212, 12, 112, 72);
      break;
    case 4:
      inside(c, 4, 4, 88, () => die(c, r, false));
      label(c, p.caption ?? word, 108, 18, 216, 60);
      break;
    default:
      label(c, (p.caption ?? letter) + "  /  " + number, 12, 12, 184, 72);
      for (let i = 0; i < 4; i++) c.fillRect(212 + 28 * i, 12, 10 + i * 6, 72);
  }
}
// Reconstruct the same defaults for the inspector without storing a second
// copy of them in links, artwork layers or old bookmarks.
export function settings({ kind, seed, alternate = false, tuning: p = {} }: Micrographic) {
  if (isLockup(kind)) return lockupPlan(kind, seed, alternate, p);
  const r = mulberry32(seed + 7601);
  switch (kind) {
    case "kit":
      return identity(seed, p);
    case "grid":
      return gridPlan(r, alternate, p);
    case "matrix":
      return matrixPlan(r, p);
    case "registration":
      return registrationPlan(r, p);
    case "plate":
      return platePlan(r, p, seed);
    case "perforation":
      return perforationPlan(r, p, seed);
    case "barcode":
      return barcodePlan(r, p, seed);
    case "radial":
      return radialPlan(r, alternate, p);
    case "interference":
      return interferencePlan(r, alternate, p);
    case "lattice":
      return latticePlan(r, alternate, p);
    case "fold":
      return foldPlan(r, alternate, p);
    case "wave":
      return wavePlan(r, alternate, p);
    case "plot":
      return plotPlan(r, p);
    case "emblem": {
      const v = diePlan(r, alternate, p);
      return { ...v, angle: (v.angle * 360) / tau };
    }
    case "stencil":
      return stencilPlan(r, alternate, p, seed);
    case "ticket":
      return ticketPlan(r, alternate, p, seed);
    case "lanes": {
      const [first, second, third, fourth] = pick(r, commands);
      return {
        layout: seed % 6,
        serial: Number(code(seed, p).number),
        width: 100,
        first,
        second,
        third,
        fourth,
        ...p,
      };
    }
    case "band":
      return {
        layout: seed % 6,
        serial: Number(code(seed, p).number),
        width: 100,
        ...p,
      };
  }
}
export function gridLayout({ seed, alternate = false, tuning = {} }: Micrographic) {
  return gridPlan(mulberry32(seed + 7601), alternate, tuning);
}
const draws = {
  matrix,
  registration,
  perforation,
  plate,
  barcode,
  radial,
  interference,
  lattice,
  grid,
  fold,
  wave,
  emblem: die,
  ticket,
  plot,
  stencil,
};
export function drawScreen(
  c: Pen,
  { kind, seed, alternate = false, tuning = {}, source }: Micrographic,
) {
  if (isLockup(kind)) return drawLockup(c, kind, seed, alternate, tuning);
  const r = mulberry32(seed + 7601);
  if (kind === "kit") compose(c, seed, tuning, alternate, source, drawScreen);
  else if (kind === "lanes") lanes(c, r, seed, tuning);
  else if (kind === "band") band(c, r, seed, tuning);
  else draws[kind](c, r, alternate, tuning, seed);
}
