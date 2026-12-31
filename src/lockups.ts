import { mulberry32 } from "./random";
import { pick, type Random } from "./construction";
import type { Pen } from "./draw";
import { dimensions, type Lockup, type Tuning } from "./recipe";
import { inkWidth, spans, write, type Face } from "./type";

// Layouts led by type: a headline, a rule or two and small working marks,
// all set to one measure. Each draws at its own size and is then fitted to
// the family's frame, so longer or shorter words never stretch.
const tau = 2 * Math.PI;
const two = (n: number) => String(n).padStart(2, "0");
// Room above capitals for a ring, a dot or an accent.
const rise = (s: string, cap: number) =>
  /\p{M}/u.test(s.normalize("NFD")) ? cap * 0.36 : 0;
type Item = { w: number; draw: (x: number, y: number) => void };
type Align = "left" | "right" | "centre";
export type Glyphs = NonNullable<Tuning["mark"]>;

class Sheet {
  constructor(
    readonly c: Pen,
    readonly r: Random,
  ) {}
  rect(x: number, y: number, w: number, h: number) {
    this.c.fillRect(x, y, w, h);
  }
  cut(draw: () => void) {
    this.c.save();
    this.c.globalCompositeOperation = "destination-out";
    draw();
    this.c.restore();
  }
  round(x: number, y: number, w: number, h: number, r: number, line = 0) {
    const { c } = this;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (!line) return c.fill();
    c.lineWidth = line;
    c.stroke();
  }
  disc(x: number, y: number, r: number, line = 0) {
    this.round(x - r, y - r, 2 * r, 2 * r, r, line);
  }
  stroke(points: number[][], line: number, closed = false) {
    const { c } = this;
    c.lineWidth = line;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (closed) c.closePath();
    c.stroke();
  }
  /** Set at a cap height, or smaller where the words need more than `room`. */
  text(
    s: string,
    x: number,
    y: number,
    cap: number,
    face: Face,
    align: Align = "left",
    room = Infinity,
  ) {
    const unit = inkWidth(s, face);
    const size = Math.min(cap, room / (unit || 1));
    const w = unit * size;
    write(
      this.c,
      s,
      x - (align === "right" ? w : align === "centre" ? w / 2 : 0),
      y + (cap - size) / 2,
      size,
      face,
    );
    return w;
  }
  /** As large as fills the measure. A short word is spaced out to fill it. */
  fit(s: string, x: number, y: number, w: number, face: Face, max: number) {
    const unit = inkWidth(s, face, -0.01);
    const cap = Math.min(max, w / (unit || 1));
    const letters = [...s.trim()].length;
    const spare = w - unit * cap;
    const track = letters > 1 ? spare / cap / (letters - 1) - 0.01 : 0;
    write(this.c, s, letters > 1 ? x : x + spare / 2, y, cap, face, track);
    return cap;
  }
  /** Words and marks pushed out to both edges. */
  spread(
    items: (string | Item)[],
    y: number,
    w: number,
    cap: number,
    face: Face,
    gap = 1.2,
  ) {
    const parts = items.filter((v) => typeof v !== "string" || v.trim());
    const least = cap * gap * (parts.length - 1);
    const fixed = parts.reduce(
      (sum, v) => sum + (typeof v === "string" ? 0 : v.w),
      0,
    );
    const words = parts.reduce(
      (sum, v) => sum + (typeof v === "string" ? inkWidth(v, face) * cap : 0),
      0,
    );
    const size = cap * Math.min(1, (w - least - fixed) / (words || 1));
    const widths = parts.map((v) =>
      typeof v === "string" ? inkWidth(v, face) * size : v.w,
    );
    const space =
      (w - widths.reduce((a, b) => a + b, 0)) / (parts.length - 1 || 1);
    let at = 0;
    parts.forEach((v, i) => {
      if (typeof v === "string")
        this.text(v, at, y + (cap - size) / 2, size, face);
      else v.draw(at, y);
      at += widths[i] + space;
    });
  }
  /** A word in a capsule, solid or drawn as a line. `h` is its full height. */
  capsule(s: string, h: number, face: Face, line = 0, room = Infinity): Item {
    const cap = Math.min(h * 0.56, (room - h * 0.7) / inkWidth(s, face));
    const w = inkWidth(s, face) * cap + h * 0.7;
    return {
      w,
      draw: (x, y) => {
        const put = () =>
          this.text(s, x + w / 2, y + (h - cap) / 2, cap, face, "centre");
        if (line) {
          this.round(
            x + line / 2,
            y + line / 2,
            w - line,
            h - line,
            h / 2,
            line,
          );
          put();
        } else {
          this.round(x, y, w, h, h / 2);
          this.cut(put);
        }
      },
    };
  }
  checker(x: number, y: number, columns: number, rows: number, side: number) {
    for (let j = 0; j < rows; j++)
      for (let i = j % 2; i < columns; i += 2)
        this.rect(x + i * side, y + j * side, side, side);
  }
  arrows(x: number, y: number, h: number, line: number) {
    for (let i = 0; i < 3; i++) {
      const a = x + line * 0.35 + i * h * 0.78;
      this.stroke(
        [
          [a, y + line * 0.36],
          [a + h * 0.5, y + h / 2],
          [a, y + h - line * 0.36],
        ],
        line,
      );
    }
  }
  /** A solid square and bars that thin out. */
  bars(x: number, y: number, w: number, h: number) {
    const u = w / 13;
    this.rect(x, y, u * 5, h * 0.44);
    for (const [a, b] of [
      [0, 1.4],
      [2, 1.2],
      [3.9, 1.1],
    ])
      this.rect(x + a * u, y + h * 0.5, b * u, h * 0.5);
    for (const [a, b] of [
      [6, 2],
      [8.7, 1.7],
      [11.2, 1.8],
    ])
      this.rect(x + a * u, y, b * u, h);
  }
  code(y: number, w: number, h: number) {
    for (let x = 0; x < w - 1;) {
      const bar = Math.min(w - x, 2 + Math.floor(this.r() * 4) * 2);
      this.rect(x, y, bar, h);
      x += bar + 2 + Math.floor(this.r() * 3) * 2;
    }
  }
  /** A block of cells with two ruled sides, joined so no seams show. */
  data(x: number, y: number, n: number, size: number) {
    const u = size / n;
    for (let j = 0; j < n; j++) {
      let from = -1;
      for (let i = 0; i <= n; i++) {
        const on =
          i < n &&
          (i === 0 ||
            j === n - 1 ||
            (j === 0 || i === n - 1 ? (i + j) % 2 === 0 : this.r() < 0.5));
        if (on && from < 0) from = i;
        if (on || from < 0) continue;
        this.rect(
          x + from * u,
          y + j * u,
          (i - from) * u,
          u + (j < n - 1 ? 0.3 : 0),
        );
        from = -1;
      }
    }
  }
  /** A planet in dots, dashes or lines, breaking up across its dark side. */
  body(
    x: number,
    y: number,
    d: number,
    {
      dash,
      phase,
      side = 1,
      scatter = 55,
    }: { dash: Tuning["dash"]; phase: number; side?: number; scatter?: number },
  ) {
    const { c } = this;
    const rows = 16;
    const columns = dash === "Dashes" ? 8 : 16;
    const p = d / rows,
      u = d / columns;
    const f = (n: number) => Math.round(n * 10) / 10;
    c.beginPath();
    for (let j = 0; j < rows; j++) {
      const v = ((j + 0.5) / rows) * 2 - 1;
      const half = Math.sqrt(1 - v * v);
      const Y = y + (j + 0.5) * p;
      let from = -1;
      for (let i = 0; i <= columns; i++) {
        const a = ((i + 0.5) / columns) * 2 - 1;
        const lit = side * a - phase * half;
        const on =
          i < columns &&
          Math.abs(a) <= half &&
          this.r() <=
            (lit < 0 ? 1 : (Math.max(0, 1 - lit / 0.95) ** 2 * scatter) / 100);
        const X = x + i * u;
        if (dash === "Lines") {
          // One long mark for neighbours, which also keeps the file small.
          if (on && from < 0) from = i;
          if (on || from < 0) continue;
          const [l, r] = [f(x + from * u), f(X)];
          c.moveTo(l, f(Y - p * 0.3));
          c.lineTo(r, f(Y - p * 0.3));
          c.lineTo(r, f(Y + p * 0.3));
          c.lineTo(l, f(Y + p * 0.3));
          c.closePath();
          from = -1;
        } else if (on && dash === "Dashes") {
          const h = p * 0.8;
          c.moveTo(f(X), f(Y));
          c.quadraticCurveTo(f(X + u / 2), f(Y - h), f(X + u), f(Y));
          c.quadraticCurveTo(f(X + u / 2), f(Y + h), f(X), f(Y));
          c.closePath();
        } else if (on) {
          const h = f(Math.min(u, p) * 0.46);
          const m = f(X + u / 2);
          c.moveTo(m + h, f(Y));
          c.arc(m, f(Y), h, 0, tau / 2);
          c.arc(m, f(Y), h, tau / 2, tau);
          c.closePath();
        }
      }
    }
    c.fill();
  }
  globe(
    x: number,
    y: number,
    w: number,
    h: number,
    line: number,
    meridians = 2,
  ) {
    const X = x + w / 2,
      Y = y + h / 2,
      a = (w - line) / 2,
      b = (h - line) / 2;
    const oval = (rx: number, ry: number, cy = Y) =>
      Array.from({ length: 120 }, (_, i) => [
        X + rx * Math.cos((i / 120) * tau),
        cy + ry * Math.sin((i / 120) * tau),
      ]);
    for (let i = meridians; i > 0; i--)
      this.stroke(oval((a * i) / meridians, b), line, true);
    this.stroke(
      [
        [X, Y - b],
        [X, Y + b],
      ],
      line,
    );
    this.stroke(
      [
        [X - a, Y],
        [X + a, Y],
      ],
      line,
    );
    // The tropics curve away from the equator and stop at the rim.
    for (const s of [-1, 1]) {
      const points: number[][] = [];
      for (let i = 0; i <= 200; i++) {
        const t = (i / 200) * (tau / 2);
        const px = -a * 1.02 * Math.cos(t);
        const py = s * b * (1.32 - 0.78 * Math.sin(t));
        if ((px / a) ** 2 + (py / b) ** 2 <= 1) points.push([X + px, Y + py]);
      }
      this.stroke(points, line);
    }
  }
  laundry(x: number, y: number, s: number, kind: string) {
    const { c } = this;
    const line = s * 0.085;
    c.save();
    c.lineCap = c.lineJoin = "round";
    const go = (points: number[][], closed = false) =>
      this.stroke(
        points.map(([a, b]) => [x + a * s, y + b * s]),
        line,
        closed,
      );
    if (kind === "Wash") {
      go([
        [0.04, 0.2],
        [0.17, 0.92],
        [0.83, 0.92],
        [0.96, 0.2],
      ]);
      const at = (...p: number[]) =>
        p.map((n, i) => (i % 2 ? y : x) + n * s) as [
          number,
          number,
          number,
          number,
          number,
          number,
        ];
      c.beginPath();
      c.moveTo(x + 0.08 * s, y + 0.38 * s);
      c.bezierCurveTo(...at(0.3, 0.2, 0.36, 0.56, 0.55, 0.38));
      c.bezierCurveTo(...at(0.7, 0.26, 0.78, 0.44, 0.92, 0.36));
      c.stroke();
    } else if (kind === "Bleach")
      go(
        [
          [0.5, 0.08],
          [0.96, 0.92],
          [0.04, 0.92],
        ],
        true,
      );
    else if (kind === "Dry") {
      go(
        [
          [0.06, 0.06],
          [0.94, 0.06],
          [0.94, 0.94],
          [0.06, 0.94],
        ],
        true,
      );
      this.disc(x + s / 2, y + s / 2, s * 0.32, line);
    } else if (kind === "Iron") {
      go([
        [0.3, 0.24],
        [0.84, 0.24],
        [0.96, 0.86],
        [0.04, 0.86],
        [0.14, 0.55],
        [0.87, 0.55],
      ]);
    } else this.disc(x + s / 2, y + s / 2, s * 0.44, line);
    c.restore();
  }
  /** A working mark that stands as tall as the capitals beside it. */
  mark(kind: Glyphs, h: number): Item {
    const item = (w: number, draw: Item["draw"]) => ({ w: w * h, draw });
    switch (kind) {
      case "Wash":
        return item(1.1, (x, y) =>
          this.laundry(x, y - h * 0.06, h * 1.1, kind),
        );
      case "Dry":
        return item(1, (x, y) => this.laundry(x, y, h, kind));
      case "Iron":
        return item(1.2, (x, y) => this.laundry(x, y - h * 0.1, h * 1.2, kind));
      case "Checker":
        return item(2, (x, y) => this.checker(x, y, 8, 4, h / 4));
      case "Arrows":
        return item(2.24, (x, y) => this.arrows(x, y, h, h * 0.17));
      case "Moon":
        return item(1, (x, y) =>
          this.body(x, y, h, { dash: "Dots", phase: -0.1, scatter: 80 }),
        );
      case "Globe":
        return item(1.24, (x, y) => this.globe(x, y, h * 1.24, h, h * 0.075));
      case "Bars":
        return item(0.95, (x, y) => this.bars(x, y, h * 0.95, h));
      case "Line":
        return item(1.3, (x, y) =>
          this.rect(x, y + h * 0.42, h * 1.3, h * 0.16),
        );
    }
  }
}

// A line of the notice. A bar shows where its mark goes. A word in brackets
// sits in a capsule. Neither is stored: typed words keep the seed's setting.
type Setting = "between" | "before" | "after" | "last" | "first";
type Line = [words: string, setting: Setting, mark?: Glyphs];
const notices: Line[][] = [
  [
    ["Wash cold", "between", "Wash"],
    ["Out late", "between", "Moon"],
    ["Left right", "between", "Arrows"],
    ["Made slow", "between", "Bars"],
    ["Press flat", "between", "Iron"],
    ["Dry flat", "between", "Dry"],
    ["Go outside", "between", "Globe"],
    ["Try harder", "between", "Line"],
  ],
  [
    ["Hang it outside", "last"],
    ["Home by sunrise", "last"],
    ["For long walks", "last"],
    ["Cut on the fold", "first"],
    ["Better with age", "last"],
    ["Open all night", "first"],
    ["Good in wind", "last"],
  ],
  [
    ["Then wear", "before", "Globe"],
    ["Rain is fine", "before", "Wash"],
    ["Anywhere", "before", "Globe"],
    ["Take your time", "before", "Moon"],
    ["Day or night", "before", "Moon"],
    ["No exceptions", "before", "Bars"],
  ],
  [
    ["Repeat", "before", "Arrows"],
    ["No sleep", "between", "Line"],
    ["Sold as is", "between", "Checker"],
    ["Do not rush", "after", "Checker"],
    ["Ask twice", "between", "Bars"],
    ["See you there", "after", "Arrows"],
  ],
];
function noticePlan(r: Random, p: Tuning) {
  const order = notices.map((set) => Math.floor(r() * set.length));
  const [lineOne, lineTwo, lineThree, lineFour] = order.map(
    (n, i) => notices[i][n][0],
  );
  const serial = 1 + Math.floor(r() * 98);
  return {
    order: order.join(""),
    lineOne,
    lineTwo,
    lineThree,
    lineFour,
    title: "Care notice",
    foot: pick(r, ["Keep this label", "Read before use", "Do not remove"]),
    serial,
    capsule: "Solid" as Tuning["capsule"],
    ...p,
  };
}
function notice(q: Sheet, _: Random, p: ReturnType<typeof noticePlan>) {
  const W = 1000,
    unit = 100;
  let y = 0,
    top = 0;
  [p.lineOne, p.lineTwo, p.lineThree, p.lineFour].forEach((words, i) => {
    const [, setting, mark] = notices[i][Number(p.order[i])];
    const parts = words.trim().split(/\s+/);
    const tag = (s: string, h: number) =>
      q.capsule(s, h, "wide", p.capsule === "Outline" ? h * 0.07 : 0);
    const items = (h: number): (string | Item)[] => {
      if (setting === "first" && parts.length > 1)
        return [tag(parts[0], h), parts.slice(1).join(" ")];
      if (setting === "last" && parts.length > 1)
        return [parts.slice(0, -1).join(" "), tag(parts.at(-1)!, h)];
      if (!mark) return [parts.join(" ")];
      const icon = q.mark(mark, h);
      if (setting === "between" && parts.length > 1)
        return [parts[0], icon, parts.slice(1).join(" ")];
      return setting === "after"
        ? [parts.join(" "), icon]
        : [icon, parts.join(" ")];
    };
    // Everything scales with the capitals, so one trial gives the size.
    const trial = items(unit);
    const wide = trial.reduce(
      (sum, v) =>
        sum + (typeof v === "string" ? inkWidth(v, "wide") * unit : v.w),
      38 * (trial.length - 1),
    );
    const cap = Math.min(170, (W / wide) * unit);
    if (i) y += rise(words, cap);
    else top = rise(words, cap);
    q.spread(items(cap), y, W, cap, "wide", 0.3);
    y += cap * 1.08 + 11;
  });
  y += 13;
  q.rect(0, y, W, 6);
  q.spread([p.title, "No. " + two(p.serial), p.foot], y + 32, W, 24, "mono");
  return [W, y + 56, top];
}

const calendars = [
  ["Night shift", "Almanac", "28 nights off"],
  ["Tide table", "No swimming", "28 low waters"],
  ["Sleep log", "Incomplete", "28 attempts"],
  ["Moon watch", "Volume two", "Clear skies"],
  ["After hours", "Calendar", "Open late"],
  ["Lunar post", "Late edition", "Four weeks"],
];
function calendarPlan(r: Random, p: Tuning, look: Random) {
  const [title, headline, foot] = pick(r, calendars);
  return {
    title,
    headline,
    foot,
    year: "2027",
    dash: pick<NonNullable<Tuning["dash"]>>(look, ["Dots", "Dashes", "Lines"]),
    scatter: 35 + Math.floor(look() * 45),
    night: 6 + Math.floor(look() * 18),
    ...p,
  };
}
function calendar(q: Sheet, _: Random, p: ReturnType<typeof calendarPlan>) {
  // Dots share one pitch across the sheet, which keeps the print even and
  // the saved image small.
  const d = 112,
    gap = 28,
    W = 7 * d + 6 * gap;
  // The chosen night stands a little proud of the grid.
  const edge = 10;
  q.c.translate(gap / 2, 0);
  q.spread([p.title, p.headline], 0, W, 46, "pixel");
  const top = 90;
  for (let n = 0; n < 28; n++) {
    const x = (n % 7) * (d + gap),
      y = top + Math.floor(n / 7) * (d + gap);
    const lit = 1 - Math.abs((n / 28) * 2 - 1);
    const moon = () =>
      q.body(x, y, d, {
        dash: p.dash,
        phase: lit * 2 - 1,
        side: n < 14 ? -1 : 1,
        scatter: p.scatter,
      });
    if (n === p.night - 1) {
      q.round(x - edge, y - edge, d + 2 * edge, d + 2 * edge, 26);
      q.cut(moon);
    } else moon();
  }
  const y = top + 4 * d + 3 * gap + 42;
  q.spread([p.foot, "Night " + two(p.night), p.year], y, W, 28, "pixel");
  return [W + gap, y + 28, rise(p.title + p.headline, 46)];
}

const places = [
  ["Everywhere", "North", "South", "But mostly nearby"],
  ["Lost property", "Found", "Kept", "International department"],
  ["Room service", "Open", "Late", "Worldwide, within reason"],
  ["Long distance", "Here", "There", "Reverse the charges"],
  ["Foreign office", "In", "Out", "No appointments"],
  ["Out of town", "Left", "Early", "Back on Monday"],
];
function worldPlan(r: Random, p: Tuning, look: Random) {
  const [headline, left, right, foot] = pick(r, places);
  return {
    headline,
    left,
    right,
    foot,
    year: "2027",
    view: pick<NonNullable<Tuning["view"]>>(look, ["Full", "Half"]),
    meridians: pick(look, [2, 3, 3, 4]),
    stroke: pick(look, [4, 6, 6, 8]),
    ...p,
  };
}
function world(q: Sheet, _: Random, p: ReturnType<typeof worldPlan>) {
  const W = 1200,
    line = p.stroke * 2.8;
  if (p.view === "Half") {
    const w = 860,
      h = 340;
    q.globe((W - w) / 2, 0, w, 2 * h, line, p.meridians);
    q.cut(() => q.rect(-20, h, W + 40, h + 40));
    q.rect(0, h, W, line);
    q.text(p.left, 0, h - 58, 32, "mono", "left", 150);
    q.text(p.right, W, h - 58, 32, "mono", "right", 150);
    let y = h + line + 42 + rise(p.headline, 100);
    y += q.fit(p.headline, 0, y, W, "wide", 150) + 38;
    q.spread(
      [p.foot, q.mark("Checker", 28), "Est. " + p.year],
      y,
      W,
      28,
      "mono",
    );
    return [W, y + 28];
  }
  const w = 760,
    h = 620;
  const cap = Math.min(140, W / inkWidth(p.headline, "wide", -0.01));
  const y = (h - cap) / 2,
    above = rise(p.headline, cap);
  q.globe((W - w) / 2, 0, w, h, line, p.meridians);
  q.cut(() => q.rect(-10, y - 30 - above, W + 20, cap + 60 + above));
  q.fit(p.headline, 0, y, W, "wide", cap);
  q.text(p.left, 0, y - 66 - above, 32, "mono", "left", 180);
  q.text(p.right, W, y - 66 - above, 32, "mono", "right", 180);
  q.text("Est.", 0, y + cap + 34, 32, "mono");
  q.text(p.year, W, y + cap + 34, 32, "mono", "right");
  q.text(p.foot, W / 2, h + 42, 32, "mono", "centre", W);
  return [W, h + 74];
}

const crews = [
  ["Night shift", "Clocked in", "Never left", "Late"],
  ["Overtime club", "Started early", "Stayed later", "Unpaid"],
  ["Graveyard crew", "Quiet hours", "Loud machines", "On duty"],
  ["Early doors", "First one in", "Kettle on", "Awake"],
  ["Closing time", "Lights off", "Music on", "Last one"],
];
function timecardPlan(r: Random, p: Tuning, look: Random) {
  const [title, lineOne, lineTwo, tag] = pick(r, crews);
  return {
    title,
    lineOne,
    lineTwo,
    tag,
    number: String(Math.floor(r() * 10000)).padStart(4, "0"),
    start: (19 + Math.floor(look() * 12)) % 24,
    minute: Math.floor(look() * 60),
    hours: 5 + Math.floor(look() * 7),
    ...p,
  };
}
function timecard(q: Sheet, _: Random, p: ReturnType<typeof timecardPlan>) {
  const W = 1060;
  q.spread([p.title, "No. " + p.number], 0, W, 34, "mono");
  q.rect(0, 62, W, 9);
  let y = 111;
  const hour = two(p.start),
    minute = two(p.minute),
    colon = 150;
  const h = Math.min(
    290,
    (W - colon) / (inkWidth(hour, "dots") + inkWidth(minute, "dots")),
  );
  // The digits are seven squares tall. The colon keeps to the same squares.
  const left = q.text(hour, 0, y, h, "dots");
  const right = q.text(minute, W, y, h, "dots", "right");
  for (const row of [1.6, 4.4])
    q.rect((left + W - right - h / 7) / 2, y + (row * h) / 7, h / 7, h / 7);
  y += h + 48;
  const bar = (W / 24) * 0.62,
    step = (W - bar) / 23;
  for (let i = 0; i < 24; i++) {
    const on = (i + 12 - p.start + 24) % 24 < p.hours;
    const tall = on ? 120 : 16;
    q.rect(i * step, y + 120 - tall, bar, tall);
  }
  y += 144;
  q.spread(["12", "18", "00", "06", "12"], y, W, 24, "mono");
  y += 64;
  q.rect(0, y, W, 9);
  y += 45;
  const tag = q.capsule(p.tag, 92, "wide", 0, W * 0.46);
  const room = W - tag.w - 50;
  q.text(p.lineOne, 0, y, 34, "mono", "left", room);
  q.text(p.lineTwo, 0, y + 58, 34, "mono", "left", room);
  tag.draw(W - tag.w, y);
  return [W, y + 92, rise(p.title, 34)];
}

const services = [
  [
    "Night service",
    "Runs when it runs",
    "Home",
    "Corner",
    "Harbour",
    "Last stop",
  ],
  ["Afternoon line", "No express trains", "Desk", "Window", "Park", "Sofa"],
  ["Coast to couch", "All stops, no hurry", "Salt", "Sand", "Stairs", "Rest"],
  ["Scenic route", "Takes a bit longer", "Bridge", "Bakery", "River", "Work"],
  ["Weekend line", "Not in service", "Bed", "Coffee", "Bench", "Bed"],
];
function transitPlan(r: Random, p: Tuning, look: Random) {
  const [headline, foot, lineOne, lineTwo, lineThree, lineFour] = pick(
    r,
    services,
  );
  return {
    headline,
    foot,
    lineOne,
    lineTwo,
    lineThree,
    lineFour,
    serial: 1 + Math.floor(r() * 9),
    stripes: pick(look, [2, 3, 4, 5]),
    route: pick<NonNullable<Tuning["route"]>>(look, ["Dip", "Climb"]),
    start: Math.floor(look() * 24),
    minute: Math.floor(look() * 60),
    ...p,
  };
}
function transit(q: Sheet, look: Random, p: ReturnType<typeof transitPlan>) {
  const { c } = q;
  const W = 1300,
    n = p.stripes,
    gap = n === 2 ? 12 : 9,
    thick = 80,
    w = (thick - (n - 1) * gap) / n;
  const climb = 150,
    down = p.route === "Dip";
  const Y0 = thick / 2 + 14 + (down ? 0 : climb),
    Y1 = thick / 2 + 14 + (down ? climb : 0);
  const a = pick(look, [380, 460]),
    b = pick(look, [800, 860]);
  const line = [
    [0, Y0],
    [a, Y0],
    [a + climb, Y1],
    [b, Y1],
    [b + climb, Y0],
    [W, Y0],
  ];
  const turn = Math.PI / 4,
    half = Math.tan(turn / 2);
  c.lineWidth = w;
  for (let k = 0; k < n; k++) {
    const offset = (k - (n - 1) / 2) * (w + gap);
    c.beginPath();
    c.moveTo(0, Y0 + offset);
    for (let i = 1; i < line.length - 1; i++) {
      const [from, at, to] = [line[i - 1], line[i], line[i + 1]];
      const unit = ([x, y]: number[], [X, Y]: number[]) => {
        const l = Math.hypot(X - x, Y - y);
        return [(X - x) / l, (Y - y) / l];
      };
      const u = unit(from, at),
        v = unit(at, to);
      // Each stripe turns about the same centre, so their gaps stay even.
      const way = Math.sign(u[0] * v[1] - u[1] * v[0]);
      const r = 90 - way * offset;
      // Move along the first leg until the offset legs meet.
      const meet = [
        at[0] - offset * u[1] - way * offset * half * u[0],
        at[1] + offset * u[0] - way * offset * half * u[1],
      ];
      const reach = r * half,
        pull = (4 / 3) * Math.tan(turn / 4) * r;
      const s = [meet[0] - u[0] * reach, meet[1] - u[1] * reach],
        e = [meet[0] + v[0] * reach, meet[1] + v[1] * reach];
      c.lineTo(s[0], s[1]);
      c.bezierCurveTo(
        s[0] + u[0] * pull,
        s[1] + u[1] * pull,
        e[0] - v[0] * pull,
        e[1] - v[1] * pull,
        e[0],
        e[1],
      );
    }
    c.lineTo(W, Y0 + offset);
    c.stroke();
  }
  const R = thick / 2 + 13;
  const stops = [
    [R, Y0],
    [a - 110, Y0],
    [(a + climb + b) / 2, Y1],
    [W - R, Y0],
  ];
  // Nothing of the line shows beyond the first and last stops.
  q.cut(() => {
    q.rect(-10, Y0 - R - 10, R + 10, 2 * R + 20);
    q.rect(W - R, Y0 - R - 10, R + 10, 2 * R + 20);
  });
  const words = [p.lineOne, p.lineTwo, p.lineThree, p.lineFour];
  stops.forEach(([x, y], i) => {
    const end = i === 0 || i === 3;
    q.cut(() => q.disc(x, y, R + 9));
    q.disc(x, y, R - 6.5, 13);
    if (end) q.disc(x, y, R * 0.42);
    const above = i === 2 && down;
    q.text(
      words[i],
      i === 0 ? 0 : i === 3 ? W : x,
      above ? y - R - 49 : y + R + 24,
      25,
      "mono",
      i === 0 ? "left" : i === 3 ? "right" : "centre",
      i === 2 ? b - a - climb - 20 : 180,
    );
  });
  let y = climb + thick + (down ? 98 : 142) + rise(p.headline, 100);
  y += q.fit(p.headline, 0, y, W, "wide", 160) + 34;
  q.spread(
    [
      p.foot,
      q.capsule("Line " + p.serial, 56, "mono"),
      two(p.start) + ":" + two(p.minute) + " dep.",
    ].map((v) =>
      typeof v === "string"
        ? v
        : { ...v, draw: (x: number, at: number) => v.draw(x, at - 14) },
    ),
    y + 14,
    W,
    28,
    "mono",
  );
  return [W, y + 56];
}

const lots = [
  ["Cut: by eye", "Sewn: twice", "Pressed: once", "Worn: daily"],
  ["Shell: heavy", "Lining: none", "Pockets: plenty", "Returns: rare"],
  ["Origin: workshop", "Shift: late", "Checked: yes", "Rushed: no"],
  ["Weather: any", "Wash: seldom", "Lend: never", "Repair: always"],
  ["Weight: honest", "Colour: fades", "Seams: strong", "Fit: roomy"],
];
function lotPlan(r: Random, p: Tuning, look: Random) {
  const [lineOne, lineTwo, lineThree, lineFour] = pick(r, lots);
  return {
    lineOne,
    lineTwo,
    lineThree,
    lineFour,
    number: String(1000 + Math.floor(r() * 9000)),
    batch: pick(r, ["A", "B", "C"]) + "/" + two(1 + Math.floor(r() * 40)),
    year: "2027",
    face: pick<NonNullable<Tuning["face"]>>(look, ["Wide", "Dots"]),
    ...p,
  };
}
function lot(q: Sheet, look: Random, p: ReturnType<typeof lotPlan>) {
  const W = 560,
    cap = 22;
  q.spread(["Lot", p.batch, p.year], 0, W, cap, "mono");
  let y = 52;
  y += q.fit(p.number, 0, y, W, p.face === "Dots" ? "dots" : "wide", 170) + 34;
  q.code(y, W, pick(look, [64, 84]));
  y += 118;
  for (const row of [p.lineOne, p.lineTwo, p.lineThree, p.lineFour]) {
    const colon = row.indexOf(":");
    const cells =
      colon < 0
        ? [row]
        : [row.slice(0, colon), row.slice(colon + 1)].map((v) => v.trim());
    q.rect(0, y, W, 4);
    y += 24;
    q.spread(cells, y, W, cap, "mono");
    y += cap + 22;
  }
  q.rect(0, y, W, 4);
  y += 32;
  ["Wash", "Bleach", "Iron", "Clean"].forEach((kind, i) =>
    q.laundry(i * 77, y, 62, kind),
  );
  q.data(W - 62, y, 10, 62);
  return [W, y + 62, rise(p.batch, cap)];
}

const offices = [
  ["NS", "Night shift", "Repair unit", "Division four"],
  ["FO", "Field office", "Weather desk", "Outdoors only"],
  ["SLO", "Slow office", "No meetings", "Back at two"],
  ["OK", "Quality desk", "Good enough", "Ship it"],
  ["TBC", "Next season", "Subject to", "Change"],
  ["HQ", "Head office", "Second floor", "Ring twice"],
];
function stripPlan(r: Random, p: Tuning, look: Random) {
  const [letters, lineOne, lineTwo, lineThree] = pick(r, offices);
  return {
    letters,
    lineOne,
    lineTwo,
    lineThree,
    slices: pick(look, [7, 8, 9, 11]),
    weight: pick(look, [58, 66, 72]),
    end: pick<NonNullable<Tuning["end"]>>(look, ["Code", "Planet", "Checker"]),
    ...p,
  };
}
function strip(q: Sheet, look: Random, p: ReturnType<typeof stripPlan>) {
  const H = 190,
    grid = 24,
    ratio = p.weight / 100;
  const pitch = H / (p.slices - 1 + ratio);
  let x = 0;
  for (const letter of p.letters) {
    const w = "IJ1".includes(letter.toUpperCase()) ? 80 : 212;
    for (let j = 0; j < p.slices; j++)
      for (const [a, b] of spans(letter, "wide", (j + 0.5) / p.slices)) {
        // Snap the ends, so one bar lines up with the next.
        const from = Math.round(a * grid) / grid,
          to = Math.max(from + 1 / grid, Math.round(b * grid) / grid);
        q.rect(x + from * w, j * pitch, (to - from) * w, pitch * ratio);
      }
    x += w + 28;
  }
  x += 18;
  const words = [p.lineOne, p.lineTwo, p.lineThree];
  words.forEach((s, i) => q.text(s, x, i * 76, 38, "mono"));
  x += Math.max(...words.map((s) => inkWidth(s, "mono"))) * 38 + 48;
  if (p.end === "Code") q.data(x, 0, 10, H);
  else if (p.end === "Checker") q.checker(x, 0, 5, 5, H / 5);
  else
    q.body(x, 0, H, {
      dash: pick<NonNullable<Tuning["dash"]>>(look, [
        "Dashes",
        "Dots",
        "Lines",
      ]),
      phase: pick(look, [0.1, 0.4, 0.6]),
      side: pick(look, [1, -1]),
      scatter: 60,
    });
  return [x + H, H, rise(p.lineOne, 38)];
}

const cuts = [
  ["Measure again", "The first one was wrong", "Scale 1:1"],
  ["Cut on the line", "Not near it, on it", "Scale 1:1"],
  ["Half a size up", "Allow for shrinkage", "1 cm = 1 cm"],
  ["Room to grow", "Seam allowance included", "Size 1/1"],
  ["Close enough", "Said nobody in the shop", "+/- 0"],
];
function rulerPlan(r: Random, p: Tuning, look: Random) {
  const [headline, foot, tag] = pick(r, cuts);
  return {
    headline,
    foot,
    tag,
    length: pick(look, [12, 18, 24, 30, 36]),
    division: pick<NonNullable<Tuning["division"]>>(look, [
      "Halves",
      "Quarters",
      "Fifths",
    ]),
    mark: pick<Glyphs>(look, ["Arrows", "Checker", "Globe", "Bars", "Moon"]),
    ...p,
  };
}
function ruler(q: Sheet, _: Random, p: ReturnType<typeof rulerPlan>) {
  const W = 1300,
    n = p.length;
  // Fine divisions crowd a long ruler, so it falls back to halves.
  const parts =
    n > 24 ? 2 : p.division === "Halves" ? 2 : p.division === "Fifths" ? 5 : 4;
  const every = n > 36 ? 12 : n > 12 ? 6 : 3;
  q.rect(0, 0, W, 7);
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * (W - 7),
      big = i % every === 0;
    q.rect(x, 0, big ? 7 : 5, big ? 74 : i % 3 === 0 ? 50 : 34);
    if (big)
      q.text(
        String(i),
        i === n ? W - 18 : x + 18,
        46,
        26,
        "mono",
        i === n ? "right" : "left",
      );
    for (let j = 1; i < n && j < parts; j++)
      q.rect(
        x + (j / parts / n) * (W - 7) + 1,
        0,
        3,
        j * 2 === parts ? 24 : 17,
      );
  }
  let y = 120 + rise(p.headline, 100);
  y += q.fit(p.headline, 0, y, W, "wide", 160) + 40;
  const tag = q.capsule(p.tag, 58, "mono", 5);
  q.spread(
    [
      p.foot,
      q.mark(p.mark, 34),
      { w: tag.w, draw: (x, at) => tag.draw(x, at - 14) },
    ],
    y + 14,
    W,
    30,
    "mono",
  );
  return [W, y + 58];
}

const make = <P>(
  plan: (r: Random, p: Tuning, look: Random) => P,
  draw: (q: Sheet, look: Random, p: P) => number[],
) => ({
  plan,
  size: (c: Pen, look: Random, p: Tuning, r: Random) =>
    draw(new Sheet(c, look), look, plan(r, p, look)),
});
const layouts = {
  notice: make(noticePlan, notice),
  calendar: make(calendarPlan, calendar),
  world: make(worldPlan, world),
  timecard: make(timecardPlan, timecard),
  transit: make(transitPlan, transit),
  lot: make(lotPlan, lot),
  strip: make(stripPlan, strip),
  ruler: make(rulerPlan, ruler),
};
// The words follow the seed. The companion keeps them and changes the rest.
const streams = (seed: number, alternate: boolean) =>
  [
    mulberry32(seed + 7601),
    mulberry32(seed * 7 + (alternate ? 40127 : 911)),
  ] as const;
export function lockupPlan(
  kind: Lockup,
  seed: number,
  alternate: boolean,
  p: Tuning,
) {
  const [r, look] = streams(seed, alternate);
  return layouts[kind].plan(r, p, look);
}
const ignore = () => {};
// Takes the same calls and draws nothing. Only the size matters.
const measure = {
  save: ignore,
  restore: ignore,
  beginPath: ignore,
  closePath: ignore,
  moveTo: ignore,
  lineTo: ignore,
  quadraticCurveTo: ignore,
  bezierCurveTo: ignore,
  fillRect: ignore,
  strokeRect: ignore,
  clearRect: ignore,
  translate: ignore,
  rotate: ignore,
  scale: ignore,
  transform: ignore,
  stroke: ignore,
  roundRect: ignore,
  arc: ignore,
  fill: ignore,
  label: ignore,
};
export function drawLockup(
  c: Pen,
  kind: Lockup,
  seed: number,
  alternate: boolean,
  p: Tuning,
) {
  const run = (pen: Pen) => {
    const [r, look] = streams(seed, alternate);
    return layouts[kind].size(pen, look, p, r);
  };
  const [w, body, top = 0] = run({
    ...measure,
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    globalCompositeOperation: "source-over",
  });
  const h = body + top;
  const [W, H] = dimensions(kind);
  const k = Math.min(W / w, H / h);
  c.save();
  c.translate((W - w * k) / 2, (H - h * k) / 2 + top * k);
  c.scale(k, k);
  run(c);
  c.restore();
}
