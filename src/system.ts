import type { Pen } from "./draw";
import { label } from "./lettering";
import {
  formats,
  identityDefaults,
  type Source,
  type Micrographic,
  type Tuning,
} from "./recipe";
import { pick, type Random } from "./construction";
import { mulberry32 } from "./random";

const tau = 2 * Math.PI;

// The identity, the source artwork and the composition have independent
// random streams. Adding a divider must never change the underlying mark.
export function identity(seed: number, p: Tuning = {}) {
  const r = mulberry32(seed + 621);
  const brand = pick(r, [
    "DRIFT",
    "INDEX",
    "RELAY",
    "ECHO",
    "AXIS",
    "MOTION",
    "SIGNAL",
    "FOLD",
    "PARALLEL",
    "PHASE",
    "NORTH",
    "VOLUME",
  ]);
  const subject = pick(r, [
    "MATERIAL",
    "FIELD",
    "SOUND",
    "PRINT",
    "COLOUR",
    "TYPE",
    "OBJECT",
    "FORM",
  ]);
  const group = pick(r, [
    "RESEARCH",
    "CLUB",
    "ARCHIVE",
    "EXCHANGE",
    "DEPT.",
    "OFFICE",
    "STUDIO",
  ]);
  return {
    brand,
    detail: subject + " " + group,
    serial: Math.floor(r() * 100),
    format: formats[seed % formats.length],
    density: pick(r, [2, 3, 4]),
    treatment: pick(r, ["Linear", "Dotted", "Solid"] as const),
    ...p,
  };
}
export function symbolFor({ source, seed }: Micrographic): Source {
  if (source) return source;
  const r = mulberry32(seed + 1029);
  return { kind: pick(r, identityDefaults), seed: Math.floor(r() * 1000000) };
}
export function keepIdentity(mark: Micrographic): Micrographic {
  const { brand, detail, serial } = identity(mark.seed, mark.tuning);
  return {
    ...mark,
    source: symbolFor(mark),
    tuning: { brand, detail, serial, ...mark.tuning },
  };
}
export function withSeed(mark: Micrographic, seed: number): Micrographic {
  if (mark.kind !== "kit") return { ...mark, seed };
  const frozen = keepIdentity(mark);
  return {
    ...frozen,
    seed,
    tuning: {
      ...frozen.tuning,
      format: identity(mark.seed, mark.tuning).format,
    },
  };
}
export function systemSet(mark: Micrographic) {
  const base = keepIdentity(mark);
  return formats.map((format) => ({
    ...base,
    tuning: { ...base.tuning, format },
  }));
}

type Treatment = NonNullable<Tuning["treatment"]>;
type Tile = (x: number, y: number, w: number, h: number) => void;
type Block = { width: number; draw: Tile };
// Solve the flexible measures after reserving the gutters. Use the residual
// at the end of each row so every row shares the same right edge.
export function track(width: number, weights: number[], gap: number) {
  const unit =
    (width - gap * (weights.length - 1)) / weights.reduce((a, b) => a + b, 0);
  let cursor = 0;
  return weights.map((weight, i) => {
    const x = cursor,
      w = i === weights.length - 1 ? width - x : weight * unit;
    cursor += w + gap;
    return { x, w };
  });
}
function row(
  x: number,
  y: number,
  w: number,
  h: number,
  gap: number,
  blocks: Block[],
) {
  track(
    w,
    blocks.map((b) => b.width),
    gap,
  ).forEach((cell, i) => blocks[i].draw(x + cell.x, y, cell.w, h));
}

const advance = (letter: string) =>
  /[Iil]/u.test(letter)
    ? 0.25
    : /[1.,:']/u.test(letter)
      ? 0.46
      : /[MWmw]/u.test(letter)
        ? 1.22
        : letter === " "
          ? 0.5
          : letter.charCodeAt(0) > 127
            ? 1.32
            : 0.91;
function measure(word: string) {
  return Array.from(word).reduce((sum, l) => sum + advance(l), 0);
}
// Allocate tangential advances at the INNER edge of the type. Even the
// lower corners of adjacent letters fit inside disjoint angular sectors.
export function typeset(
  word: string,
  radius: number,
  span: number,
  maxHeight: number,
) {
  const letters = Array.from(word);
  const units = letters.map((l) => advance(l) + 0.14);
  const total = units.reduce((s, u) => s + u, 0);
  const h = Math.min(maxHeight, (span * radius) / (total + span / 2));
  const step = Math.min(span / total, (h * 1.24) / (radius - h / 2));
  let a = (-step * total) / 2;
  return letters.map((l, i) => {
    const sector = step * units[i];
    a += sector;
    return {
      l,
      a: a - sector / 2,
      w: Math.min(
        advance(l) * h,
        2 * (radius - h / 2) * Math.tan(sector / 2) * 0.9,
      ),
      h,
    };
  });
}
function arcText(
  c: Pen,
  word: string,
  radius: number,
  top: boolean,
  h: number,
) {
  const sign = top ? 1 : -1;
  for (const glyph of typeset(word, radius, Math.PI - 0.36, h)) {
    if (glyph.l === " ") continue;
    c.save();
    c.rotate(sign * glyph.a);
    label(
      c,
      glyph.l,
      -glyph.w / 2,
      -sign * radius - glyph.h / 2,
      glyph.w,
      glyph.h,
    );
    c.restore();
  }
}
function rim(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stroke = 0,
) {
  const d = stroke / 2;
  c.beginPath();
  c.roundRect(x + d, y + d, w - stroke, h - stroke, Math.max(0, r - d));
  if (stroke) {
    c.lineWidth = stroke;
    c.stroke();
  } else c.fill();
}
function disc(c: Pen, x: number, y: number, r: number, stroke = 0) {
  c.beginPath();
  // A full circle needs two endpoints in SVG.
  c.arc(x, y, r - stroke / 2, 0, Math.PI);
  c.arc(x, y, r - stroke / 2, Math.PI, tau);
  c.closePath();
  if (stroke) {
    c.lineWidth = stroke;
    c.stroke();
  } else c.fill();
}
function line(
  c: Pen,
  x: number,
  y: number,
  u: number,
  v: number,
  width: number,
) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.lineWidth = width;
  c.stroke();
}
function spark(c: Pen, x: number, y: number, size: number, points: number) {
  c.save();
  c.translate(x, y);
  for (let i = 0; i < points; i++) {
    c.rotate(tau / points);
    c.fillRect(-size * 0.08, -size / 2, size * 0.16, size / 2 + 0.1);
  }
  c.restore();
}
// Every row can use the same modules, from compact wordmarks to tall
// registration sheets. A module receives its final bounds before it draws.
function modules(
  c: Pen,
  r: Random,
  number: string,
  density: number,
  treatment: Treatment,
) {
  const solid = treatment !== "Linear";
  const radius = treatment === "Dotted" ? 0.5 : pick(r, [0, 0.2, 0.5]);
  const facets = pick(r, [4, 6, 8, 12]);
  const text = (
    word: string,
    width: number,
    boxed = false,
    reverse = false,
  ): Block => ({
    width,
    draw: (x, y, w, h) => {
      const pad = boxed ? Math.min(h * 0.22, w * 0.16) : 0;
      const size = Math.min(h - pad * 2, ((w - pad * 2) * 1.5) / measure(word));
      const length = Math.min(w - pad * 2, size * measure(word) * 1.7);
      c.save();
      if (boxed) {
        rim(c, x, y, w, h, radius * h, reverse ? 0 : Math.min(h, w) * 0.07);
        if (reverse) c.globalCompositeOperation = "destination-out";
      }
      label(c, word, x + (w - length) / 2, y + (h - size) / 2, length, size);
      c.restore();
    },
  });
  const checks: Block = {
    width: 2,
    draw: (x, y, w, h) => {
      const rows = density + 1;
      const cols = Math.max(2, Math.round((w * rows) / h));
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++)
          if ((i + j) % 2 === 0)
            if (treatment === "Dotted")
              disc(
                c,
                x + ((i + 0.5) * w) / cols,
                y + ((j + 0.5) * h) / rows,
                Math.min(w / cols, h / rows) * 0.48,
              );
            else
              c.fillRect(
                x + (i * w) / cols,
                y + (j * h) / rows,
                w / cols,
                h / rows,
              );
    },
  };
  const rails: Block = {
    width: 2.6,
    draw: (x, y, w, h) => {
      const n = 3 + density * 2;
      for (let i = 0; i < n; i++)
        c.fillRect(x + (i * w) / n, y, (w / n) * (i % 3 === 0 ? 0.8 : 0.46), h);
    },
  };
  const stars: Block = {
    width: 2.8,
    draw: (x, y, w, h) => {
      const n = Math.max(1, Math.round(w / h));
      for (let i = 0; i < n; i++)
        spark(
          c,
          x + ((i + 0.5) * w) / n,
          y + h / 2,
          Math.min(w / n, h) * 0.94,
          facets,
        );
    },
  };
  const code: Block = {
    width: 2,
    draw: (x, y, w, h) => {
      const d = Math.min(w / 2, h);
      for (let i = 0; i < 2; i++) {
        const cx = x + w / 2 + (i - 0.5) * d;
        disc(c, cx, y + h / 2, d * 0.49, solid ? 0 : 0.065 * d);
        c.save();
        if (solid) c.globalCompositeOperation = "destination-out";
        label(
          c,
          number[i],
          cx - d * 0.18,
          y + h / 2 - d * 0.244,
          d * 0.36,
          d * 0.488,
        );
        c.restore();
      }
    },
  };
  const arrow: Block = {
    width: 2,
    draw: (x, y, w, h) => {
      const d = Math.min(w, h) * 0.38;
      line(c, x, y + h / 2, x + w - d * 0.22, y + h / 2, d * 0.35);
      for (const sign of [-1, 1])
        line(
          c,
          x + w - d * 1.12,
          y + h / 2 + sign * d,
          x + w - d * 0.1,
          y + h / 2,
          d * 0.35,
        );
    },
  };
  return {
    text,
    code,
    ornaments: [checks, stars, rails, arrow],
    solid,
  };
}

function seal(
  c: Pen,
  brand: string,
  detail: string,
  number: string,
  density: number,
  r: Random,
  alt: boolean,
  icon: Tile,
  treatment: Treatment,
) {
  c.save();
  c.translate(180, 180);
  const boundary = pick(r, [0, 2, 5]);
  const serial = pick(r, ["centre", "arc", "split"]);
  const rimWidth = pick(r, [44, 50, 55]);
  const radius = 168 - boundary - rimWidth / 2;
  const inner = 168 - boundary - rimWidth;
  const stroke = pick(r, [2, 4, 6]);
  const spacing = pick(r, [4, 6, 8]);
  const n = spacing * (density + 1);
  // The type, separators and dial share a centre. Rotate that assembly
  // independently of the source so an upright glyph remains upright.
  c.save();
  const tilt = pick(r, [-1, 0, 0, 1]);
  c.rotate(((alt ? (tilt === 0 ? 1 : -tilt) : tilt) * tau) / 24);
  if (boundary) disc(c, 0, 0, 168, boundary);
  arcText(
    c,
    serial === "arc" ? brand + " / " + number : brand,
    radius,
    true,
    rimWidth - 14,
  );
  arcText(c, detail, radius, false, rimWidth - 18);
  for (const sign of [-1, 1]) {
    if (serial === "split") {
      disc(c, sign * radius, 0, 17, 2.5);
      label(c, number[sign > 0 ? 1 : 0], sign * radius - 6, -9, 12, 18);
    } else spark(c, sign * radius, 0, 27, 4 + 2 * density);
  }
  c.restore();
  const double = r() < 0.35;
  if (treatment === "Linear") {
    disc(c, 0, 0, inner, stroke);
    if (double) disc(c, 0, 0, inner - 10, 2);
  }
  for (let i = 0; i < n; i++) {
    c.save();
    c.rotate((i * tau) / n);
    if (treatment === "Dotted") {
      const bead = Math.min((inner - 8) * Math.sin(Math.PI / n) * 0.84, 7.5);
      disc(c, 0, -inner + 8, double && i % 2 ? bead * 0.45 : bead);
    } else if (treatment === "Solid" || (!double && i % 2 === 0)) {
      const w =
        treatment === "Solid"
          ? Math.min(2 * stroke, (Math.PI * (inner - 15)) / n)
          : stroke;
      c.fillRect(-w / 2, -inner, w, i % 4 ? 9 : 15);
    }
    c.restore();
  }
  const inCentre = serial === "centre";
  const top = alt ? -1 : 1;
  const side = Math.SQRT2 * (inner - (inCentre ? 29 : 19));
  icon(-side / 2, -side / 2 - (inCentre ? top * 11 : 0), side, side);
  if (inCentre) label(c, number, -21, top * (inner - 35) - 10, 42, 20);
  c.restore();
}

// Orthographic meridians are ellipses. The parallel lengths follow the
// circle equation, so both families of lines meet the same horizon.
function globe(
  c: Pen,
  x: number,
  y: number,
  d: number,
  n: number,
  tilt: number,
) {
  c.save();
  c.translate(x + d / 2, y + d / 2);
  c.rotate(tilt);
  const radius = 0.48 * d;
  const width = d * 0.019;
  disc(c, 0, 0, radius + width / 2, width);
  for (let i = 1 - n; i < n; i++) {
    const a = (i * Math.PI) / (2 * n);
    const u = radius * Math.sin(a),
      v = radius * Math.cos(a);
    line(c, -v, u, v, u, width);
    c.beginPath();
    c.moveTo(0, -radius);
    const k = 0.55228475;
    c.bezierCurveTo(u * k, -radius, u, -radius * k, u, 0);
    c.bezierCurveTo(u, radius * k, u * k, radius, 0, radius);
    c.stroke();
  }
  c.restore();
}
// A second projection uses the same latitude divisions as the globe.
// Each band terminates on the limb with a circular arc at either end.
function horizon(
  c: Pen,
  x: number,
  y: number,
  d: number,
  n: number,
  tilt: number,
) {
  c.save();
  c.translate(x + d / 2, y + d / 2);
  c.rotate(tilt);
  const radius = 0.48 * d;
  for (let i = -n; i < n; i++) {
    const lo = Math.asin((i + 0.16) / n),
      hi = Math.asin((i + 0.84) / n);
    c.beginPath();
    c.arc(0, 0, radius, lo, hi);
    c.arc(0, 0, radius, Math.PI - hi, Math.PI - lo);
    c.closePath();
    c.fill();
  }
  c.restore();
}
function dots(
  c: Pen,
  x: number,
  y: number,
  d: number,
  n: number,
  tilt: number,
) {
  c.save();
  c.translate(x + d / 2, y + d / 2);
  c.rotate(tilt);
  const pitch = d / (2 * n + 1);
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const radius = Math.hypot(i, j) / n;
      if (radius <= 1)
        disc(c, i * pitch, j * pitch, pitch * (0.48 - 0.32 * radius ** 2));
    }
  c.restore();
}
function postmark(
  c: Pen,
  brand: string,
  detail: string,
  number: string,
  density: number,
  r: Random,
  alt: boolean,
  icon: Tile,
  treatment: Treatment,
) {
  const corner = pick(r, [0, 20, 62]);
  const outer = pick(r, [3, 5, 8]);
  const n = 8 + density * 2;
  const ink = modules(c, r, number, density, treatment);
  rim(c, 14, 14, 332, 332, corner, outer);
  const rails = treatment !== "Dotted";
  for (let i = 1; i < n; i++) {
    const x = 42 + (i * 276) / n;
    for (const y of [30, 330]) {
      if (rails) c.fillRect(x - 2, y - 4, 4, 8);
      else disc(c, x, y, 3);
    }
  }
  const size = pick(r, [128, 146, 166]);
  const rest = 272 - size;
  const headlineFirst = r() < 0.5;
  const mid = headlineFirst ? 230 : 130;
  const tilt = (pick(r, [-35, -17, 0, 24]) * Math.PI) / 180;
  const gx = alt ? 44 + rest : 36;
  const ix = alt ? 36 : 44 + size;
  const project =
    treatment === "Linear" ? globe : treatment === "Dotted" ? dots : horizon;
  project(c, gx, mid - size / 2, size, density + 2, tilt);
  const iconSize = Math.min(rest, 104);
  icon(ix + (rest - iconSize) / 2, mid - 16 - iconSize / 2, iconSize, iconSize);
  row(ix, mid + iconSize / 2 - 7, rest, 29, 7, [
    ink.code,
    pick(r, ink.ornaments),
  ]);
  const y = headlineFirst ? 50 : 232;
  c.fillRect(36, headlineFirst ? 139 : 218, 288, 3);
  ink.text(brand, 1).draw(36, y, 288, 42);
  ink.text(detail, 1).draw(36, y + 56, 288, 19);
}
function letterDiscs(c: Pen, word: string, solid: boolean): Tile {
  const letters = Array.from(word);
  return (x, y, w, h) => {
    const d = Math.min(w / letters.length, h);
    for (const [i, l] of letters.entries()) {
      const cx = x + w / 2 + (i - (letters.length - 1) / 2) * d,
        cy = y + h / 2;
      disc(c, cx, cy, d * 0.48, solid ? 0 : d * 0.054);
      if (l === " ") continue;
      c.save();
      if (solid) c.globalCompositeOperation = "destination-out";
      const width = d * 0.45 * advance(l);
      label(c, l, cx - width / 2, cy - d * 0.23, width, d * 0.46);
      c.restore();
    }
  };
}
function assembly(
  c: Pen,
  brand: string,
  detail: string,
  number: string,
  density: number,
  r: Random,
  alt: boolean,
  icon: Tile,
  treatment: Treatment,
  banner: boolean,
) {
  const { text, ornaments, solid, code } = modules(
    c,
    r,
    number,
    density,
    treatment,
  );
  // Vary the order and population of rows independently from their scale.
  const take = () => ornaments.splice(Math.floor(r() * ornaments.length), 1)[0];
  const logo: Block = { width: 2.5, draw: icon };
  const boxed = r() < 0.55;
  const length = measure(brand);
  const wordmark = text(brand, Math.min(9, Math.max(4, length * 1.4)));
  const mode = pick(r, ["straight", "oblique", "discs"]);
  const slant = mode === "oblique" ? 0.21 : 0;
  const discs =
    (treatment === "Dotted" || mode === "discs") && length >= 3 && length <= 9;
  const flank = r() < 0.38;
  const headline: Block[] = [
    {
      width: wordmark.width,
      draw: discs
        ? letterDiscs(c, brand, solid)
        : (x, y, w, h) => {
            c.save();
            c.translate(x + slant * h, y);
            c.transform(1, 0, -slant, 1, 0, 0);
            wordmark.draw(0, 0, w - slant * h, h);
            c.restore();
          },
    },
  ];
  if (!flank) headline.push(logo);
  const info = [
    text(detail, Math.max(5, measure(detail) * 0.76), boxed, solid),
    code,
  ];
  if (density >= 3) info.splice(1, 0, take());
  if (alt) headline.reverse();
  else info.reverse();
  const rows = [
    {
      blocks: headline,
      size: discs ? 2.1 : Math.min(banner ? 3 : 4, 22 / length),
    },
    { blocks: info, size: 1.45 },
  ];
  if (!banner) {
    const line = [
      take(),
      text(Array.from(brand)[0] + " / " + number, 3.8, true, !solid),
      take(),
    ];
    if (density > 3 && ornaments.length) line.splice(1, 0, take());
    if (alt) line.reverse();
    rows.splice(Math.floor(r() * 3), 0, {
      blocks: line,
      size: pick(r, [1.6, 2, 2.5]),
    });
  }
  if (r() < 0.45) rows.reverse();
  const gap = 16 - density * 1.8;
  const ruled = pick(r, [0, 3, 6]);
  const height =
    (banner ? 116 + density * 10 : 226 + density * 15) *
    (discs ? 0.83 : 1) *
    (flank ? 0.82 : 1);
  const y = (360 - height) / 2;
  const slots = track(
    height,
    rows.map((v) => v.size),
    gap,
  );
  if (ruled) {
    c.fillRect(12, y - gap - ruled, 336, ruled);
    c.fillRect(12, y + height + gap, 336, ruled);
  }
  const margin = flank ? Math.min(120, height) + gap : 0;
  if (flank) icon(alt ? 12 : 348 - margin + gap, y, margin - gap, height);
  for (const [i, slot] of slots.entries()) {
    row(
      12 + (alt ? margin : 0),
      y + slot.x,
      336 - margin,
      slot.w,
      gap,
      rows[i].blocks,
    );
  }
}
export function compose(
  c: Pen,
  seed: number,
  tuning: Tuning,
  alt: boolean,
  source: Source | undefined,
  draw: (c: Pen, mark: Micrographic) => void,
) {
  const plan = identity(seed, tuning);
  const brand = plan.brand.trim(),
    detail = plan.detail.trim();
  const number = String(plan.serial).padStart(2, "0");
  const mark = symbolFor({ kind: "kit", seed, source });
  const icon: Tile = (x, y, w, h) => {
    const side = Math.min(w, h);
    c.save();
    c.translate(x + (w - side) / 2, y + (h - side) / 2);
    c.scale(side / 360, side / 360);
    draw(c, mark);
    c.restore();
  };
  const r = mulberry32(seed + 993);
  const args = [
    c,
    brand,
    detail,
    number,
    plan.density,
    r,
    alt,
    icon,
    plan.treatment,
  ] as const;
  if (plan.format === "Seal") seal(...args);
  else if (plan.format === "Postmark") postmark(...args);
  else assembly(...args, plan.format === "Banner");
}
