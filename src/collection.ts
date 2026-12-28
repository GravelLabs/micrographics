import { z } from "zod";
import { micrographic, type Micrographic } from "./recipe";
import { exportKey } from "./vector";

export const savedEntry = z.strictObject({
  mark: micrographic,
  ink: z.string().regex(/^#[a-f0-9]{6}$/i),
});

export function fromQuery(p: URLSearchParams) {
  let tuning: unknown;
  let source: unknown;
  const symbol = p.get("source");
  if (symbol !== null) {
    if (symbol.length > 512) return;
    try {
      source = JSON.parse(symbol);
    } catch {
      return;
    }
  }
  const controls = p.get("tuning");
  if (controls) {
    if (controls.length > 512) return;
    try {
      tuning = JSON.parse(controls);
    } catch {
      return;
    }
  }
  const mark = {
    ...(source !== undefined ? { source } : {}),
    ...(tuning !== undefined ? { tuning } : {}),
    kind: p.get("kind"),
    seed: Number(p.get("seed")),
    alternate: p.has("alternate"),
  };
  const parsed = savedEntry.safeParse({
    mark,
    ink: p.has("ink") ? "#" + p.get("ink") : "#244be6",
  });
  return parsed.success ? parsed.data : undefined;
}
export function href(mark: Micrographic, ink: string) {
  const params = new URLSearchParams();
  params.set("kind", mark.kind);
  params.set("seed", String(mark.seed));
  if (mark.alternate) params.set("alternate", "1");
  if (mark.source) params.set("source", JSON.stringify(mark.source));
  if (mark.tuning) params.set("tuning", JSON.stringify(mark.tuning));
  params.set("ink", ink.slice(1));
  return "/micrographics?" + params.toString();
}

export const fileName = (m: Micrographic, ink: string) =>
  `tabi-${exportKey(m)}-${ink.slice(1)}.svg`;
