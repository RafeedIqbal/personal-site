import { z } from "zod";
import { assetIds } from "./images.ts";

// Avoid runtime code generation in both CSP-protected browsers and Workers.
z.config({ jitless: true });

export const styles = [
  "studio",
  "orbital",
  "coast",
  "index",
  "xerox",
  "poster",
  "journal",
  "kitchen",
  "signal",
  "night",
  "garden",
  "candy",
] as const;
export const fonts = [
  "sans",
  "serif",
  "grotesk",
  "mono",
  "hand",
  "pixel",
  "heavy",
  "classic",
  "system",
] as const;
export const patterns = ["plain", "stars", "grid", "dots", "sunset", "stripes", "paper"] as const;
export const kinds = [
  "navbar",
  "sidebar",
  "hero",
  "article",
  "gallery",
  "cards",
  "faq",
  "guestbook",
  "form",
  "pricing",
  "schedule",
  "dashboard",
  "table",
  "playlist",
  "tabs",
  "tasks",
  "calculator",
  "stats",
  "quote",
  "ticker",
  "footer",
  "countdown",
  "image",
  "timeline",
  "links",
  "poll",
  "button",
] as const;
export type Kind = (typeof kinds)[number];
export type Style = (typeof styles)[number];
export type Font = (typeof fonts)[number];

const color = z.string().regex(/^#[\da-f]{6}$/i);
const word = z.string().trim().min(1).max(90);
const text = z.string().trim().max(2400);
const image = z.enum(assetIds);
const font = z.enum(fonts);
const number = (min: number, max: number) => z.number().int().min(min).max(max);
const colors = { background: color.optional(), ink: color.optional(), accent: color.optional() };
const themeSchema = z.strictObject({
  style: z.enum(styles),
  ...colors,
  pattern: z.enum(patterns).optional(),
  heading: font.optional(),
  body: font.optional(),
  spacing: number(0, 144).optional(),
  radius: number(0, 64).optional(),
  width: number(320, 2200).optional(),
  motion: z.boolean().optional(),
  size: number(12, 32).optional(),
});

export const itemSchema = z.strictObject({
  title: z.string().trim().min(1).max(160),
  text: z.string().trim().max(900).optional(),
  tag: z.string().trim().max(45).optional(),
  meta: z.string().trim().max(65).optional(),
  image: image.optional(),
});

export const variants = {
  button: ["dialog", "reveal", "jump"],
  navbar: ["bar", "pill", "numbered", "toolbar"],
  sidebar: ["plain", "numbered", "boxed"],
  hero: ["split", "stack", "cover", "center", "poster", "banner"],
  gallery: ["grid", "masonry", "slider", "list"],
  cards: ["grid", "list", "stack"],
  article: ["plain", "columns", "dropcap"],
  faq: ["plain", "bands"],
  form: ["contact", "subscribe", "booking"],
  pricing: ["monthly", "annual"],
  image: ["wide", "inset"],
  dashboard: ["bars", "line"],
  links: ["plain", "numbered", "buttons"],
  timeline: ["plain", "numbered"],
} satisfies Partial<Record<Kind, string[]>>;

export const settingsSchema = z.strictObject({
  ...colors,
  font: font.optional(),
  size: number(12, 160).optional(),
  height: number(44, 960).optional(),
  width: number(120, 2000).optional(),
  spacing: number(0, 144).optional(),
  radius: number(0, 64).optional(),
  columns: number(1, 6).optional(),
  mobile: number(1, 2).optional(),
  align: z.enum(["left", "center", "right"]).optional(),
  destination: z.string().min(1).max(22).optional(),
  sticky: z.boolean().optional(),
  side: z.enum(["left", "right"]).optional(),
  crop: z.enum(["wide", "square", "portrait", "original"]).optional(),
  variant: z.string().min(1).max(16).optional(),
  filter: z.boolean().optional(),
  search: z.boolean().optional(),
  motion: z.boolean().optional(),
  icon: z.enum(["star", "disc", "flower", "waves", "bolt", "heart", "camera", "compass", "none"]).optional(),
  date: z.iso.date().optional(),
});
export type Settings = z.infer<typeof settingsSchema>;
const requiredItems = new Set<Kind>([
  "gallery",
  "cards",
  "pricing",
  "faq",
  "schedule",
  "table",
  "playlist",
  "tabs",
  "stats",
  "timeline",
  "poll",
  "dashboard",
]);
export const single = new Set<Kind>(["navbar", "sidebar", "footer", "hero"]);
export const partSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z]{2,15}(-[1-9]\d{0,5})?$/),
    version: z.literal(1),
    kind: z.enum(kinds),
    title: word,
    label: z.string().trim().max(45).optional(),
    text: text.optional(),
    image: image.optional(),
    items: z.array(itemSchema).max(32),
    settings: settingsSchema,
  })
  .superRefine((part, ctx) => {
    const { kind, settings } = part;
    const invalid = (message: string) => ctx.addIssue({ code: "custom", message });
    if (part.id.split("-")[0] !== kind) invalid("Invalid component identity.");
    if (settings.variant && !(variants as Partial<Record<Kind, string[]>>)[kind]?.includes(settings.variant))
      invalid("Unknown layout.");
    if (settings.sticky !== undefined && kind !== "navbar" && kind !== "sidebar")
      invalid("Only navigation can stay pinned.");
    if (settings.destination && (kind !== "button" || settings.variant !== "jump"))
      invalid("Unexpected destination.");
    if (kind === "button" && settings.variant !== "jump" && !part.text)
      invalid("This button needs a message.");
    if (settings.side && kind !== "sidebar") invalid("Only a sidebar can change sides.");
    if (settings.date && kind !== "countdown") invalid("Unknown date target.");
    if (settings.crop && !["hero", "article", "image", "gallery", "cards"].includes(kind))
      invalid("This layout has no crop.");
    if (
      (settings.search !== undefined || settings.filter !== undefined) &&
      !["gallery", "cards", "table"].includes(kind)
    )
      invalid("This part has no filters.");
    if (kind === "countdown" && !settings.date) invalid("Missing countdown date.");
    if (kind === "tabs" && new Set(part.items.map((i) => i.title)).size !== part.items.length)
      invalid("Each tab needs a distinct title.");
    if (requiredItems.has(kind) && !part.items.length) invalid("This section needs content.");
    if (kind === "image" && !part.image) invalid("Missing picture.");
  });

export const designSchema = z
  .strictObject({
    version: z.literal(1),
    name: word,
    theme: themeSchema,
    parts: z.array(partSchema).min(1).max(32),
  })
  .superRefine(({ parts }, ctx) => {
    const ids = new Set<string>();
    const seen = new Set<Kind>();
    for (const { id, kind } of parts) {
      if (ids.has(id) || (single.has(kind) && seen.has(kind))) {
        ctx.addIssue({ code: "custom", message: "A component was duplicated." });
      }
      ids.add(id);
      seen.add(kind);
    }
    for (const part of parts) {
      if (part.kind !== "button" || part.settings.variant !== "jump") continue;
      const destination = parts.find((target) => target.id === part.settings.destination);
      if (!destination || ["sidebar", "navbar", "button"].includes(destination.kind)) {
        ctx.addIssue({ code: "custom", message: "Button must point to a section on this page." });
      }
    }
  });
export type Design = z.infer<typeof designSchema>;
export type Theme = Design["theme"];
export type Part = Design["parts"][number];
export type Item = Part["items"][number];

export const MAX_PROMPT = 1600;
export const MAX_DESIGN_BYTES = 72_000;
export const byteLength = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
export const seedPattern = /^[a-f0-9]{32}$/;

export function readDesign(value: unknown) {
  const checked = designSchema.safeParse(value);
  return checked.success && byteLength(checked.data) <= MAX_DESIGN_BYTES ? checked.data : null;
}

export type Edit = { design: Design; focus: string; note?: string };
export class FluidError extends Error {
  status: number;
  constructor(message: string, status = 422) {
    super(message);
    this.status = status;
  }
}
export function validateEdit(design: Design, focus: string, note?: string): Edit {
  const result = readDesign(design);
  if (!result || (focus !== "page" && !result.parts.some((part) => part.id === focus))) {
    throw new FluidError("That change didn’t fit the page. Try a smaller edit.");
  }
  return { design: result, focus, note };
}
