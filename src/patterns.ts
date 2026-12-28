import { label } from "./lettering";
import { mulberry32 } from "./random";
import { crc32 } from "./crc32";
import type { Pen } from "./draw";
import type { Tuning } from "./recipe";
import { pick, type Random } from "./construction";

const tau = 2 * Math.PI;
const deg = Math.PI / 180;

export function radialPlan(r: Random, alt: boolean, p: Tuning) {
  const blade = pick(r, ["Rays", "Petals", "Turbine"]);
  const rays = pick(r, [6, 8, 10, 12, 16, 20, 24]);
  return {
    blade,
    rays,
    hub: pick(r, [14, 24, 32, 48]),
    weight: pick(r, [38, 50, 66, 78]),
    sweep: pick(r, [-72, -36, 36, 72]) * (alt ? -1 : 1),
    centre: pick(r, ["Open", "Dot", "Ring"]),
    asymmetry: 0,
    rotation: alt ? Math.round(180 / rays) : 0,
    ...p,
  };
}

export function radial(c: Pen, r: Random, alt: boolean, p: Tuning) {
  const { blade, rays, hub, weight, sweep, centre, asymmetry, rotation } =
    radialPlan(r, alt, p);
  const step = tau / rays,
    half = (step * weight) / 200;
  const inner = hub * 1.68;
  c.translate(180, 180);
  c.rotate(-tau / 4 + rotation * deg);
  for (let i = 0; i < rays; i++) {
    const a = i * step;
    const outer =
      168 - ((168 - inner) * (asymmetry / 100) * (1 - Math.cos(a))) / 2;
    c.beginPath();
    if (blade === "Rays") {
      c.arc(0, 0, outer, a - half, a + half);
      c.arc(0, 0, inner, a + half, a - half, true);
    } else {
      // One sector in polar coordinates. The two sides advance through
      // the same angle at each radius, even on the most swept impeller.
      const sweepAngle = blade === "Turbine" ? sweep * deg : 0;
      const span = outer - inner;
      const steps = 8;
      // Convert polar tangents to Cartesian Bézier handles so the SVG
      // remains smooth at large sizes, including the thin inner tips.
      for (const side of [-1, 1]) {
        const dt = -side / steps;
        let hx = 0,
          hy = 0;
        for (let j = 0; j <= steps; j++) {
          const t = side === -1 ? j / steps : 1 - j / steps;
          const radius = inner + span * t;
          const extent =
            blade === "Petals" ? Math.sin(Math.PI * t) : 0.18 + 0.82 * t;
          const derivative =
            blade === "Petals" ? Math.PI * Math.cos(Math.PI * t) : 0.82;
          const fraction = span / (168 - inner);
          const theta =
            a +
            sweepAngle * (1 - (1 - t * fraction) ** 2) +
            side * half * extent;
          const dTheta =
            2 * sweepAngle * (1 - t * fraction) * fraction +
            side * half * derivative;
          const cos = Math.cos(theta),
            sin = Math.sin(theta);
          const x = radius * cos,
            y = radius * sin;
          const dx = ((span * cos - y * dTheta) * dt) / 3;
          const dy = ((span * sin + x * dTheta) * dt) / 3;
          if (j === 0) c.lineTo(x, y);
          else c.bezierCurveTo(hx, hy, x - dx, y - dy, x, y);
          hx = x + dx;
          hy = y + dy;
        }
      }
    }
    c.closePath();
    c.fill();
  }
  if (centre !== "Open") {
    c.beginPath();
    circle(c, 0, 0, inner * 0.72);
    if (centre === "Ring") circle(c, 0, 0, inner * 0.42);
    c.fill("evenodd");
  }
}

function circle(c: Pen, x: number, y: number, r: number) {
  c.moveTo(x + r, y);
  // SVG needs at least two arcs to describe a complete turn.
  c.arc(x, y, r, 0, Math.PI);
  c.arc(x, y, r, Math.PI, tau);
  c.closePath();
}

export function interferencePlan(r: Random, alt: boolean, p: Tuning) {
  return {
    field: pick(r, ["Grating", "Ripples"]),
    frequency: pick(r, [8, 10, 12, 15, 18]),
    crossing: pick(r, [6, 12, 18, 30, 45, 72]),
    registration: pick(r, [12, 24, 36, 50, 66]),
    beat: pick(r, [0, 1, 2, 3]),
    weight: pick(r, [30, 40, 50, 60]),
    rotation: pick(r, [0, 45, 90, 135]) + (alt ? 90 : 0),
    ...p,
  };
}

// Intersect each band with the same disc analytically. Keeping both sets
// in one even-odd path cuts out their crossings in both renderers.
function grating(
  c: Pen,
  count: number,
  ratio: number,
  axis: number,
  shift: number,
) {
  const radius = 166,
    step = (2 * radius) / count;
  // A phase shift can bring a partial band in from either edge.
  for (let i = -1; i <= count; i++) {
    const mid = -radius + step * (i + 0.5 + shift);
    const lo = Math.max(-radius, mid - (step * ratio) / 2),
      hi = Math.min(radius, mid + (step * ratio) / 2);
    if (hi <= lo) continue;
    const a = Math.asin(lo / radius),
      b = Math.asin(hi / radius);
    c.moveTo(radius * Math.cos(axis + a), radius * Math.sin(axis + a));
    c.arc(0, 0, radius, axis + a, axis + b);
    c.arc(0, 0, radius, axis + Math.PI - b, axis + Math.PI - a);
    c.closePath();
  }
}

export function interference(c: Pen, r: Random, alt: boolean, p: Tuning) {
  const { field, frequency, crossing, registration, beat, weight, rotation } =
    interferencePlan(r, alt, p);
  c.translate(180, 180);
  c.rotate(rotation * deg);
  c.beginPath();
  for (const side of [-1, 1]) {
    const count = frequency + (side > 0 ? beat : 0);
    if (field === "Grating") {
      grating(
        c,
        count,
        weight / 100,
        (side * crossing * deg) / 2,
        (side * registration) / 200,
      );
    } else {
      const offset = registration * 0.82;
      const step = (166 - offset) / count;
      for (let j = 0; j < count; j++) {
        const radius = (j + 0.5) * step;
        const half = (step * weight) / 200;
        circle(c, offset * side, 0, radius + half);
        circle(c, offset * side, 0, radius - half);
      }
    }
  }
  c.fill("evenodd");
}

export function latticePlan(r: Random, alt: boolean, p: Tuning) {
  return {
    pattern: pick(r, ["Weave", "Truchet", "Diamonds"]),
    repeat: pick(r, [3, 4, 5, 6, 7, 8]),
    rhythm: pick(r, [1, 2, 3]),
    weight: pick(r, [34, 48, 62, 76]),
    distortion: 0,
    phase: Math.floor(r() * 6) + (alt ? 1 : 0),
    ...p,
  };
}

export function lattice(c: Pen, r: Random, alt: boolean, p: Tuning) {
  const {
    pattern,
    repeat: n,
    rhythm,
    weight,
    distortion,
    phase,
  } = latticePlan(r, alt, p);
  const size = 324 / n,
    half = size / 2,
    thick = (half * weight) / 100;
  c.translate(180, 180);
  const skew = distortion / 100;
  // Fit the whole sheared lattice, including the two far corners.
  c.scale(1 / (1 + Math.abs(skew)), 1 / (1 + Math.abs(skew)));
  c.transform(1, 0, skew, 1, 0, 0);
  c.translate(-162, -162);
  c.lineCap = "butt";
  c.lineWidth = thick;
  c.beginPath();
  for (let row = 0; row < n; row++)
    for (let col = 0; col < n; col++) {
      const x = col * size,
        y = row * size;
      const flip =
        (Math.floor((col + phase) / rhythm) + Math.floor(row / rhythm)) % 2;
      if (pattern === "Truchet") {
        // Every tile arrives normal to each edge at its midpoint. A neighbour
        // of either orientation therefore continues the same strand.
        for (const corner of [flip, flip + 2]) {
          const cx = x + (corner === 1 || corner === 2 ? size : 0);
          const cy = y + (corner >= 2 ? size : 0);
          const a = (corner * tau) / 4;
          c.moveTo(cx + half * Math.cos(a), cy + half * Math.sin(a));
          c.arc(cx, cy, half, a, a + tau / 4);
        }
      } else if (pattern === "Weave") {
        // A twill repeat advances one crossing on each row. Leave a
        // symmetric opening under the top strand.
        const over = (row + col + phase) % (rhythm + 1) === 0;
        const gap = thick / 2 + size * 0.08;
        c.moveTo(x, y + half);
        if (over) {
          c.lineTo(x + half - gap, y + half);
          c.moveTo(x + half + gap, y + half);
        }
        c.lineTo(x + size, y + half);
        c.moveTo(x + half, y);
        if (!over) {
          c.lineTo(x + half, y + half - gap);
          c.moveTo(x + half, y + half + gap);
        }
        c.lineTo(x + half, y + size);
      } else {
        const radius = half * (flip ? 0.48 + weight / 220 : 0.93);
        const cx = x + half,
          cy = y + half;
        for (const d of [radius, radius * (1 - weight / 100)]) {
          c.moveTo(cx, cy - d);
          c.lineTo(cx + d, cy);
          c.lineTo(cx, cy + d);
          c.lineTo(cx - d, cy);
          c.closePath();
        }
      }
    }
  if (pattern === "Diamonds") c.fill("evenodd");
  else c.stroke();
}

// Graphic bars, independent of any retail encoding. The whole run shares
// one module width so changing the gap never drifts outside the artboard.
export function barcodePlan(r: Random, p: Tuning, seed: number) {
  const silhouette = pick(r, ["Strip", "Disc", "Wave", "Equalizer"] as const);
  return {
    silhouette,
    bars: pick(r, [18, 22, 26, 30, 34]),
    gap: pick(r, [4, 6, 8, 10]),
    height: pick(r, [176, 208, 244, 280]),
    axis: r() < 0.18 ? "Horizontal" : "Vertical",
    code: [
      pick(r, ["LX", "NR", "07", "TR", "32", "80"]),
      String(seed).padStart(6, "0"),
      String(Math.floor(r() * 100)).padStart(2, "0"),
    ].join(" "),
    ...p,
  };
}
export function barcode(
  c: Pen,
  random: Random,
  alt: boolean,
  p: Tuning,
  seed: number,
) {
  const { silhouette, bars, gap, height, axis, code } = barcodePlan(
    random,
    p,
    seed,
  );
  const text = code.trim().toUpperCase();
  const r = mulberry32(seed ^ crc32(new TextEncoder().encode(text)));
  const phase = r() * tau;
  const widths = Array.from({ length: bars }, () =>
    pick(r, [1, 1, 2, 2, 3, 4]),
  );
  const space = 0.5 + gap / 8;
  const unit = 336 / (widths.reduce((a, b) => a + b, 0) + (bars - 1) * space);
  c.save();
  c.translate(180, 155);
  if (axis === "Horizontal") {
    c.rotate(Math.PI / 2);
    c.scale(280 / 336, 1);
  }
  // Flip only the bars. The identifier stays upright on either axis.
  if (alt) c.scale(-1, 1);
  let x = -168;
  for (const [i, modules] of widths.entries()) {
    const width = modules * unit;
    const t = (x + width / 2) / 168;
    let h = height,
      y = 0;
    switch (silhouette) {
      case "Strip":
        if (i >= 2 && i < bars - 2 && i !== Math.floor(bars / 2)) {
          h -= 18;
          y = -9;
        }
        break;
      case "Disc":
        h *= Math.sqrt(1 - t * t);
        break;
      case "Wave":
        h *= 0.5;
        y = 0.25 * height * Math.sin(phase + Math.PI * t);
        break;
      case "Equalizer":
        h *= (2 + Math.floor(7 * r())) / 8;
        break;
    }
    c.fillRect(x, y - h / 2, width, h);
    x += width + space * unit;
  }
  c.restore();
  const pitch = Math.min(30, 336 / text.length);
  const baseline = 155 + (axis === "Horizontal" ? 140 : height / 2) + 14;
  for (let i = 0; i < text.length; i++) {
    const glyph = text[i];
    if (glyph === " ") continue;
    const w = pitch * (glyph === "I" || glyph === "." ? 0.22 : 0.7);
    const h = glyph === "-" || glyph === "." ? 5 : 29;
    const y = glyph === "-" ? baseline + 12 : baseline + 29 - h;
    label(
      c,
      glyph,
      180 + (i - (text.length - 1) / 2) * pitch - w / 2,
      y,
      w,
      h,
      600,
    );
  }
}
