import { salesSchema } from "./sales/schema.ts";
import { preserveHeroLinks } from "./feature.ts";
import { sourceIds, tracksRows } from "./rowKeys.ts";
import { collectionVariants } from "./sets/index.ts";
import { taskSettings, validTaskSettings } from "./taskSchema.ts";
import { z } from "./schema.ts";
import { readableTheme, visible } from "./colors.ts";
import { elements, extraKinds, isExtra, metadata, validField } from "./elements.ts";
import { heroLayouts, newStyles, patterns } from "./directions.ts";
export { patterns } from "./directions.ts";
import { assetIds } from "./images.ts";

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
  ...newStyles,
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
  "tall",
  "condensed",
  "wide",
  "rounded",
  "outfit",
  "editorial",
  "fine",
  "book",
  "plex",
  "bitmap",
  "block",
  "script",
  "syne",
  "news",
  "tech",
  "chunk",
  "ornate",
  "bodoni",
  "stencil",
  "swash",
  "elite",
  "soft",
  "sora",
  "alegreya",
] as const;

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
  ...extraKinds,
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
const alignment = z.enum(["left", "center", "right"]);
const themeSchema = z.strictObject({
  align: z.enum(["left", "center", "right", "auto", "alternate"]).optional(),
  mobilealign: alignment.optional(),
  style: z.enum(styles),
  ...colors,
  pattern: z.enum(patterns).optional(),
  heading: font.optional(),
  headingColor: color.optional(),
  body: font.optional(),
  spacing: number(0, 144).optional(),
  radius: number(0, 64).optional(),
  width: number(320, 2200).optional(),
  motion: z.boolean().optional(),
  size: number(12, 32).optional(),
});

export const itemSchema = z.strictObject({
  rowId: z
    .string()
    .regex(/^r[1-9]\d?$|^r[0-9a-f]{16}$/)
    .optional(),
  title: z.string().trim().min(1).max(160),
  text: z.string().trim().max(900).optional(),
  tag: z.string().trim().max(45).optional(),
  meta: z.string().trim().max(65).optional(),
  image: image.optional(),
});

export const variants = {
  ...collectionVariants,
  button: ["dialog", "reveal", "jump"],
  navbar: ["bar", "pill", "numbered", "toolbar", "line", "flag", "tabs", "stitch"],
  sidebar: ["plain", "numbered", "boxed"],
  hero: [...heroLayouts],
  gallery: ["grid", "masonry", "slider", "list"],
  cards: ["grid", "list", "stack"],
  products: ["grid", "list"],
  reservation: ["slots", "list"],
  menu: ["columns", "list", "board"],
  masthead: ["classic", "editorial", "banner"],
  team: ["grid", "list"],
  article: ["plain", "columns", "dropcap"],
  faq: ["plain", "bands", "index"],
  form: ["contact", "subscribe", "booking"],
  pricing: ["monthly", "annual"],
  image: ["wide", "inset", "print"],
  dashboard: ["bars", "line"],
  links: ["plain", "numbered", "buttons", "directory"],
  timeline: ["plain", "numbered", "rail"],
  guestbook: ["wall", "ledger", "postcards"],
  schedule: ["agenda", "grid", "route"],
  table: ["rows", "ledger", "cards"],
  playlist: ["tracks", "albums", "console"],
  tabs: ["tabs", "rail", "stack"],
  tasks: ["list", "tiles", "meter"],
  calculator: ["keypad", "machine", "pocket"],
  stats: ["row", "ledger", "tokens"],
  quote: ["pull", "broadside", "aside"],
  ticker: ["crawl", "bulletin", "ribbon"],
  footer: ["simple", "mast", "links"],
  countdown: ["inline", "blocks", "rings"],
  poll: ["options", "tiles", "ballot"],
  collage: ["mosaic", "frames", "bands"],
  filmstrip: ["negatives", "contact", "sidebar"],
  compare: ["slider", "dissolve", "aperture"],
  hotspots: ["pins", "legend", "cards"],
  lookbook: ["spread", "catalog", "cover"],
  bento: ["mixed", "rows", "matrix"],
  stories: ["portrait", "wide", "journal"],
  swatches: ["bands", "dots", "chart"],
  specimen: ["sample", "scale", "glyph"],
  drawing: ["blank", "grid", "sketchbook"],
  polaroids: ["scattered", "line", "contact"],
  showreel: ["theater", "monitor", "stage"],
  customizer: ["options", "rows", "split"],
  ticket: ["stub", "wallet", "pass"],
  seating: ["theater", "aisle", "pods"],
  specs: ["table", "cards", "options"],
  estimate: ["items", "cards", "invoice"],
  coupon: ["dashed", "badge", "strip"],
  fundraiser: ["bar", "dial", "steps"],
  hours: ["list", "panels", "ledger"],
  locations: ["rows", "directory", "trail"],
  testimonials: ["carousel", "quotes", "column"],
  logos: ["strip", "tiles", "ledger"],
  features: ["split", "tabbed", "poster"],
  process: ["steps", "outline", "ribbon"],
  press: ["headlines", "tiles", "digest"],
  changelog: ["timeline", "cards", "log"],
  glossary: ["dictionary", "alphabet", "tiles"],
  directory: ["list", "cards", "rolodex"],
  reviews: ["cards", "ledger", "feature"],
  jobs: ["board", "tiles", "brief"],
  resume: ["journal", "rail", "blocks"],
  trend: ["area", "steps", "columns"],
  donut: ["circle", "slices", "share"],
  heatmap: ["cells", "dots", "bars"],
  ranking: ["bars", "podium", "index"],
  progress: ["bars", "rings", "ticks"],
  gauge: ["ring", "needle", "battery"],
  radar: ["web", "compass", "petal"],
  scatter: ["dots", "stems", "labels"],
  waterfall: ["bridge", "stream", "ledger"],
  funnel: ["stages", "stacks", "ladder"],
  calendar: ["month", "agenda", "diary"],
  scoreboard: ["match", "versus", "strip"],
  stopwatch: ["digital", "dial", "splits"],
  timer: ["focus", "ring", "banner"],
  clocks: ["cards", "analog", "list"],
  converter: ["standard", "rail", "card"],
  tip: ["split", "receipt", "tab"],
  notes: ["paper", "rows", "pinboard"],
  habits: ["week", "cards", "streaks"],
  board: ["columns", "list", "swimlanes"],
  budget: ["grid", "ledger", "bars"],
  code: ["lines", "terminal", "proof"],
  piano: ["keys", "pads", "bars"],
  sequencer: ["grid", "machine", "lanes"],
  quiz: ["choices", "letters", "spotlight"],
  flashcards: ["card", "ticket", "deck"],
  survey: ["steps", "numbered", "notebook"],
  memory: ["cards", "coins", "tiles"],
  wheel: ["spinner", "stage", "disc"],
  breathing: ["orb", "wave", "petals"],
  rating: ["stars", "scale", "words"],
  reactions: ["buttons", "tally", "ribbon"],
  recipe: ["ingredients", "cards", "checklist"],
  itinerary: ["list", "timeline", "tickets"],
  map: ["pins", "route", "atlas"],
  weather: ["cards", "list", "highlight"],
  divider: ["rule", "bloom", "ribbon"],
  wordcloud: ["cloud", "index", "chips"],
  orbit: ["system", "axis", "circles"],
  terminal: ["console", "split", "prompts"],
  envelope: ["fold", "seal", "telegram"],
  bookshelf: ["spines", "covers", "library"],
  postcard: ["photo", "stamp", "frame"],
  scratch: ["stars", "foil", "coin"],
} satisfies Partial<Record<Kind, string[]>>;

export const sectionIcons = [
  "star",
  "disc",
  "flower",
  "waves",
  "bolt",
  "heart",
  "camera",
  "compass",
  "none",
] as const;
export const settingsSchema = z.strictObject({
  ...colors,
  density: z.enum(["compact", "comfortable", "roomy"]).optional(),
  scope: z.enum(["all", "open", "mine", "mine-open"]).optional(),
  ...taskSettings,
  sales: salesSchema.optional(),
  measure: z.enum(["hours", "points", "cost"]).optional(),
  font: font.optional(),
  size: number(12, 160).optional(),
  height: number(44, 960).optional(),
  width: number(120, 2000).optional(),
  spacing: number(0, 144).optional(),
  radius: number(0, 64).optional(),
  columns: number(1, 6).optional(),
  mobile: number(1, 2).optional(),
  align: alignment.optional(),
  mobilealign: alignment.optional(),
  destination: z.string().min(1).max(22).optional(),
  sticky: z.boolean().optional(),
  side: z.enum(["left", "right"]).optional(),
  feature: z.enum(["event", "bag"]).optional(),
  focalX: number(0, 100).optional(),
  focalY: number(0, 100).optional(),
  crop: z.enum(["wide", "square", "portrait", "original"]).optional(),
  variant: z.string().min(1).max(16).optional(),
  filter: z.boolean().optional(),
  search: z.boolean().optional(),
  motion: z.boolean().optional(),
  icon: z.enum(sectionIcons).optional(),
  date: z.iso.date().optional(),
  bins: number(1, 20).optional(),
  unit: z.string().trim().min(1).max(22).optional(),
  featureTarget: z
    .string()
    .regex(/^(?:schedule|products)(?:-[1-9]\d{0,5})?$/)
    .optional(),
  shortcutRank: number(1, 999999).optional(),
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
  ...extraKinds.filter((k) => elements[k].rows),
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
    if (settings.sales && kind !== "crm") invalid("Sales settings belong to a CRM.");
    if (!validTaskSettings(settings)) invalid("Check task fields, order and grouping.");
    if ((settings.measure || settings.grouping || settings.fields || settings.order) && kind !== "workspace")
      invalid("Task fields belong to a workspace.");
    if (settings.breakdown && kind !== "workspace") invalid("Only a workspace has a workload chart.");
    if (settings.scope && kind !== "workspace") invalid("Only a workspace has a task filter.");
    if (kind !== "histogram" && (settings.bins !== undefined || settings.unit !== undefined))
      invalid("These scale settings belong to a histogram.");
    if (settings.date && kind !== "countdown") invalid("Unknown date target.");
    if (
      (settings.focalX !== undefined || settings.focalY !== undefined) &&
      !["hero", "article", "image"].includes(kind)
    )
      invalid("Focal points are available for single photos.");
    if (settings.feature && kind !== "hero") invalid("A live detail belongs in the hero.");
    if (
      settings.featureTarget &&
      (!settings.feature ||
        settings.featureTarget.split("-")[0] !== (settings.feature === "event" ? "schedule" : "products"))
    )
      invalid("This live detail needs a matching section.");
    if (settings.crop && !["hero", "article", "image", "gallery", "cards", "products"].includes(kind))
      invalid("This layout has no crop.");
    if (
      (settings.search !== undefined || settings.filter !== undefined) &&
      !["gallery", "cards", "table", "products"].includes(kind)
    )
      invalid("This part has no filters.");
    if (kind === "countdown" && !settings.date) invalid("Missing countdown date.");
    if (kind === "tabs" && new Set(part.items.map((i) => i.title)).size !== part.items.length)
      invalid("Each tab needs a distinct title.");
    const ids = part.items.map((r) => r.rowId).filter(Boolean);
    if (new Set(ids).size !== ids.length) invalid("Check row identifiers.");
    if (isExtra(kind)) {
      const type = metadata[kind];
      if (type && part.items.some((row) => !validField(type, row.meta)))
        invalid("Invalid " + type + " for " + kind + ".");
      if (kind === "scatter" && part.items.some((row) => !validField("number", row.tag)))
        invalid("Each point needs two values.");
      if (!elements[kind].rows && part.items.length) invalid("Unexpected items.");
      if (["compare", "scoreboard", "fundraiser", "wheel"].includes(kind) && part.items.length < 2)
        invalid("Add at least two items.");
      if (kind === "radar" && part.items.length < 3) invalid("A radar chart needs three values.");
      if (
        kind === "quiz" &&
        part.items.some(
          (r) => !r.text || (!r.tag && !r.meta) || ![r.tag, r.meta].some((v) => v && v !== r.text),
        )
      )
        invalid("A quiz needs an answer and a different option.");
      if (kind === "flashcards" && part.items.some((r) => !r.text))
        invalid("Each flashcard needs a reverse.");
      if (kind === "calendar" && part.items.some((r) => !z.iso.date().safeParse(r.meta).success))
        invalid("Use ISO dates in calendar rows.");
    }
    if (requiredItems.has(kind) && !part.items.length) invalid("This section needs content.");
    if (kind === "image" && !part.image) invalid("Missing picture.");
  });

export const MAX_SECTIONS = 32;
export const designSchema = z
  .strictObject({
    version: z.literal(1),
    edition: z.literal("atlas").optional(),
    // Opt in only new branded layouts. Existing snapshots retain their original
    // presentation and changing to another named theme restores its full style.
    siteStyle: z.enum(styles).optional(),
    name: word,
    theme: themeSchema,
    parts: z.array(partSchema).min(1).max(MAX_SECTIONS),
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
export function validateEdit(design: Design, focus: string, note?: string, prior?: Design | null): Edit {
  const result = readDesign(design);
  if (!result || (focus !== "page" && !result.parts.some((part) => part.id === focus))) {
    throw new FluidError("That change didn’t fit the page. Try a smaller edit.");
  }
  if (prior) preserveHeroLinks(result, prior);
  // Keys are scoped to a section. Leave existing v1 snapshots alone.
  for (const part of result.parts) {
    if (
      tracksRows(part) &&
      !prior?.parts.some((p) => p.id === part.id) &&
      !part.items.some((row) => row.rowId)
    ) {
      const ids = sourceIds(part.items);
      // Keep the schema's canonical property order so a second parse
      // doesn't look like a change to the editor's undo stack.
      part.items = part.items.map((row, i) => itemSchema.parse({ ...row, rowId: ids[i] }));
    }
  }
  // Preserve an explicit foreground-only edit by adjusting the paper. For
  // changes to the background, keep the paper and correct the foreground.
  const color = readableTheme(result.theme);
  if (color.ink !== color.requested) {
    if (prior && prior.theme.background === result.theme.background && prior.theme.ink !== result.theme.ink) {
      result.theme.background = visible(color.requested, color.background);
    } else result.theme.ink = color.ink;
    note = [note, "I adjusted the contrast to keep text readable."].filter(Boolean).join(" ");
  }
  if (byteLength(result) > MAX_DESIGN_BYTES) throw new FluidError("That change made the design too large.");
  return { design: result, focus, note };
}
