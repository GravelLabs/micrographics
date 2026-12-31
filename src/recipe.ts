import { z } from "zod";

// A graphic is independent of the garment, placement and ink. The alternate
// belongs to the same series, with its own contours and readable lettering.
const industrial = ["matrix", "registration", "perforation", "plate"] as const;
export const symbols = [
  "grid",
  "fold",
  "wave",
  "emblem",
  "ticket",
  "stencil",
  "plot",
  "radial",
  "interference",
  "lattice",
  "kit",
  "barcode",
  ...industrial,
] as const;
// Layouts led by type, each with its own frame.
export const lockups = [
  "notice",
  "calendar",
  "world",
  "timecard",
  "transit",
  "lot",
  "strip",
  "ruler",
] as const;
export type Lockup = (typeof lockups)[number];
export const isLockup = (kind: string): kind is Lockup =>
  lockups.some((k) => k === kind);
export const kinds = [...symbols, "lanes", "band", ...lockups] as const;
export const formats = ["Seal", "Index", "Postmark", "Banner"] as const;
// Keep the automatic source pool stable for existing identity seeds.
export const identityDefaults = [
  "grid",
  "radial",
  "wave",
  "fold",
  "plot",
  "lattice",
  "interference",
  "emblem",
] as const;
export const motifs = [...identityDefaults, "barcode", ...industrial] as const;
const wording = (limit: number) =>
  z
    .string()
    .max(limit)
    .regex(/^[\p{L}\p{N} &+.,'’·:/-]+$/u)
    .refine((s) => !!s.trim());
// Lockups are set in outlines, which cover Latin letters.
const latin = (limit: number) =>
  z
    .string()
    .max(limit)
    .regex(/^[\p{Script=Latin}0-9 &+.,'’·:/!?#()=%-]+$/u)
    .refine((s) => !!s.trim());
// Only manual changes travel with the seed. Other settings remain generative.
export const dies = [
  "bolt",
  "moon",
  "spear",
  "leaf",
  "pebble",
  "star",
  "bone",
  "flame",
  "bloom",
  "bow",
] as const;
const range = (min: number, max: number) => z.int().min(min).max(max);
export const tuning = z
  .strictObject({
    brand: wording(12),
    detail: wording(24),
    format: z.enum(formats),
    density: range(1, 5),
    treatment: z.enum(["Linear", "Dotted", "Solid"]),
    rows: range(2, 8),
    columns: range(2, 8).multipleOf(2),
    gap: range(0, 20),
    symmetry: z.enum(["Mirror", "Rotate", "Free"]),
    axis: z.enum(["Vertical", "Horizontal"]),
    // Each half has four slots per row. A dot follows the seed.
    tiles: z.string().regex(/^[.1-5a-i]{0,64}$/),
    cells: z.string().regex(/^[.0-5abc]{1,64}$/),
    blade: z.enum(["Rays", "Petals", "Turbine"]),
    rays: range(4, 32),
    rotation: range(0, 360),
    hub: range(10, 65),
    centre: z.enum(["Open", "Ring", "Dot"]),
    sweep: range(-100, 100),
    asymmetry: range(0, 70),
    field: z.enum(["Grating", "Ripples"]),
    frequency: range(5, 24),
    crossing: range(3, 90),
    registration: range(5, 90),
    beat: range(0, 6),
    pattern: z.enum(["Weave", "Truchet", "Diamonds"]),
    repeat: range(3, 10),
    rhythm: range(1, 4),
    distortion: range(-50, 50),
    code: z
      .string()
      .max(16)
      .regex(/^[A-Za-z0-9 ./-]+$/)
      .regex(/[A-Za-z0-9]/),
    message: z
      .string()
      .max(8)
      .regex(/^[A-Za-z0-9 ./-]+$/)
      .regex(/[A-Za-z0-9]/),
    pixel: z.enum(["Round", "Square"]),
    ticks: range(8, 64).multipleOf(4),
    holes: range(5, 24),
    edge: z.enum(["Punch", "Tear", "Notch"]),
    first: wording(8),
    second: wording(8),
    third: wording(8),
    fourth: wording(8),
    bars: range(8, 40),
    silhouette: z.enum(["Strip", "Disc", "Wave", "Equalizer"]),
    bands: range(2, 9),
    ends: z.enum(["Round", "Square"]),
    taper: range(0, 90),
    weight: range(15, 95),
    profile: z.enum(["Stroke", "Ribbon"]),
    lines: range(4, 18),
    cycles: z.number().min(0.5).max(4).multipleOf(0.25),
    amplitude: range(0, 84),
    twist: range(-360, 360),
    symbol: z.enum(dies),
    frame: z.enum(["Split", "Square", "Soft", "Circle"]),
    angle: range(-90, 90),
    scale: range(40, 100),
    rings: range(2, 12),
    lobes: range(2, 10),
    depth: range(0, 24),
    stroke: range(1, 12),
    crosses: z.enum(["On", "Off"]),
    slant: range(0, 30),
    height: range(160, 280),
    cuts: range(0, 3),
    caption: z
      .string()
      .max(10)
      .regex(/^[\p{L}\p{N} &+./-]+$/u)
      .refine((s) => !!s.trim()),
    serial: range(0, 99),
    layout: range(0, 5),
    width: range(45, 125),
    headline: latin(20),
    title: latin(18),
    lineOne: latin(18),
    lineTwo: latin(18),
    lineThree: latin(18),
    lineFour: latin(18),
    foot: latin(28),
    tag: latin(12),
    left: latin(8),
    right: latin(8),
    letters: latin(4).regex(/^[\p{Script=Latin}0-9]+$/u),
    batch: latin(8),
    year: z
      .string()
      .regex(/^\d{1,4}$/)
      .max(4),
    number: z
      .string()
      .regex(/^\d{1,4}$/)
      .max(4),
    capsule: z.enum(["Solid", "Outline"]),
    dash: z.enum(["Dots", "Dashes", "Lines"]),
    scatter: range(0, 100),
    night: range(1, 28),
    view: z.enum(["Full", "Half"]),
    meridians: range(1, 6),
    start: range(0, 23),
    minute: range(0, 59),
    hours: range(1, 24),
    stripes: range(1, 6),
    route: z.enum(["Dip", "Climb"]),
    face: z.enum(["Wide", "Dots"]),
    slices: range(5, 15),
    end: z.enum(["Code", "Planet", "Checker"]),
    length: range(6, 48).multipleOf(6),
    division: z.enum(["Halves", "Quarters", "Fifths"]),
    mark: z.enum([
      "Arrows",
      "Checker",
      "Globe",
      "Bars",
      "Moon",
      "Line",
      "Wash",
      "Dry",
      "Iron",
    ]),
  })
  .partial();
export type Tuning = z.infer<typeof tuning>;
export const fields = {
  kit: ["brand", "detail", "format", "serial", "treatment", "density"],
  grid: ["rows", "columns", "gap", "symmetry", "axis", "cells", "tiles"],
  radial: [
    "blade",
    "rays",
    "hub",
    "sweep",
    "weight",
    "centre",
    "rotation",
    "asymmetry",
  ],
  interference: [
    "field",
    "frequency",
    "crossing",
    "registration",
    "beat",
    "weight",
    "rotation",
  ],
  lattice: ["pattern", "repeat", "rhythm", "weight", "distortion"],
  fold: ["bands", "ends", "taper", "weight"],
  wave: ["profile", "lines", "cycles", "amplitude", "twist", "weight"],
  emblem: ["symbol", "frame", "angle", "scale"],
  barcode: ["code", "silhouette", "bars", "gap", "height", "axis"],
  plot: ["rings", "lobes", "depth", "stroke", "crosses"],
  stencil: ["caption", "height", "slant", "cuts"],
  ticket: ["layout", "caption", "serial"],
  band: ["layout", "caption", "serial"],
  lanes: ["layout", "first", "second", "third", "fourth", "width", "serial"],
  matrix: ["message", "pixel", "weight", "slant"],
  registration: ["rings", "ticks", "stroke", "centre", "rotation"],
  perforation: ["edge", "holes", "weight", "serial"],
  plate: ["brand", "detail", "code", "serial", "ends"],
  notice: [
    "lineOne",
    "lineTwo",
    "lineThree",
    "lineFour",
    "title",
    "foot",
    "serial",
    "capsule",
  ],
  calendar: ["title", "headline", "foot", "dash", "scatter", "night", "year"],
  world: [
    "headline",
    "left",
    "right",
    "foot",
    "view",
    "meridians",
    "stroke",
    "year",
  ],
  timecard: [
    "title",
    "lineOne",
    "lineTwo",
    "tag",
    "start",
    "minute",
    "hours",
    "number",
  ],
  transit: [
    "headline",
    "foot",
    "lineOne",
    "lineTwo",
    "lineThree",
    "lineFour",
    "stripes",
    "route",
    "serial",
    "start",
    "minute",
  ],
  lot: [
    "lineOne",
    "lineTwo",
    "lineThree",
    "lineFour",
    "number",
    "batch",
    "face",
    "year",
  ],
  strip: [
    "letters",
    "lineOne",
    "lineTwo",
    "lineThree",
    "slices",
    "weight",
    "end",
  ],
  ruler: ["headline", "foot", "tag", "length", "division", "mark"],
} as const satisfies Record<(typeof kinds)[number], readonly (keyof Tuning)[]>;
const common = {
  seed: range(0, 999999),
  alternate: z.boolean().optional(),
  tuning: tuning.optional(),
};
function validControls({
  kind,
  tuning,
}: {
  kind: (typeof kinds)[number];
  tuning?: Tuning;
}) {
  if (!tuning) return true;
  const allowed: readonly string[] = fields[kind];
  return (
    !(tuning.tiles !== undefined && tuning.cells !== undefined) &&
    Object.keys(tuning).every((k) => allowed.includes(k)) &&
    !(kind === "ticket" && (tuning.layout ?? 0) > 2)
  );
}
const source = z
  .strictObject({ kind: z.enum(motifs), ...common })
  .refine(validControls);
export type Source = z.infer<typeof source>;
export const micrographic = z
  .strictObject({ kind: z.enum(kinds), ...common, source: source.optional() })
  .refine(
    ({ kind, source }) => !source || kind === "kit",
    "Only a system takes a source symbol",
  )
  .refine(validControls, "Invalid controls for this family");
export type Micrographic = z.infer<typeof micrographic>;
export function recipeKey({
  kind,
  seed,
  alternate,
  tuning,
  source,
}: Micrographic): string {
  const base =
    kind +
    "-" +
    seed +
    (alternate ? "-b" : "") +
    (source ? "-source-" + recipeKey(source) : "");
  if (!tuning) return base;
  return fields[kind].reduce(
    (key, k) =>
      tuning[k] === undefined ? key : key + "-" + k + "=" + tuning[k],
    base,
  );
}
export const names: Record<Micrographic["kind"], string> = {
  kit: "Identity system",
  grid: "Grid glyph",
  radial: "Radial",
  interference: "Interference",
  lattice: "Lattice",
  fold: "Folded ribbon",
  wave: "Waveform",
  emblem: "Die cut",
  barcode: "Barcode",
  matrix: "Dot matrix",
  registration: "Registration",
  perforation: "Perforations",
  plate: "Serial plate",
  ticket: "Job ticket",
  stencil: "Stencil",
  plot: "Contour plot",
  lanes: "Finger marks",
  band: "Batch strip",
  notice: "Care notice",
  calendar: "Moon calendar",
  world: "World mark",
  timecard: "Time card",
  transit: "Transit line",
  lot: "Lot label",
  strip: "Sliced letters",
  ruler: "Ruler",
};
// Fine type needs more pixels than a symbol to print cleanly. A side of 512
// is the most that Studio keeps in a design link.
const frames: Record<Lockup, [number, number]> = {
  notice: [512, 313],
  calendar: [490, 346],
  world: [512, 299],
  timecard: [512, 391],
  transit: [512, 213],
  lot: [415, 512],
  strip: [512, 80],
  ruler: [512, 121],
};
export function dimensions(kind: Micrographic["kind"]) {
  if (isLockup(kind)) return frames[kind];
  return kind === "band"
    ? [336, 96]
    : kind === "lanes"
      ? [448, 304]
      : [360, 360];
}
export function aspectOf(kind: Micrographic["kind"]) {
  const [w, h] = dimensions(kind);
  return w / h;
}
