import { compositions, isComposition } from "./compositions.ts";
import { collectionStyles } from "./sets/index.ts";
import type { Design, Part, Style, Kind } from "./design.ts";
import { hasEdition, preferredCover, direction } from "./directions.ts";

type Edge = "left" | "center" | "right";
const centralized = new Set([
  "button",
  "quote",
  "countdown",
  "calculator",
  "poll",
  "masthead",
  "ticket",
  "divider",
  "envelope",
  "postcard",
  "scratch",
  "memory",
  "breathing",
  "timer",
  "stopwatch",
  "piano",
  "flashcards",
  "scoreboard",
  "testimonials",
  "coupon",
  "rating",
  "reactions",
  "wheel",
  "seating",
  "swatches",
  "wordcloud",
]);
const editorial = new Set([
  "article",
  "code",
  "faq",
  "directory",
  "jobs",
  "timeline",
  "glossary",
  "press",
  "terminal",
  "resume",
  "changelog",
  "table",
]);
const analytical = new Set([
  "workspace",
  "dashboard",
  "stats",
  "metrics",
  "board",
  "tasks",
  "notes",
  "calendar",
  "budget",
  "habits",
  "sequencer",
  "clocks",
]);
function placement(design: Design, part: Part): Edge {
  const { kind } = part;
  const { style, align } = design.theme;
  const look = direction(style);
  const index = design.parts
    .filter((p) => !["sidebar", "navbar", "footer", "ticker", "divider"].includes(p.kind))
    .indexOf(part);
  if (align === "alternate" && index >= 0) return index % 2 === 0 ? "left" : "right";
  if (align && align !== "auto" && align !== "alternate") return align;
  if (kind === "hero") {
    const layout = part.settings.variant ?? preferredCover(style, hasEdition(design));
    if (isComposition(layout)) return compositions[layout].desktop;
    // A photo can sit on the left without making multiple lines of copy
    // start at a different position. Explicit alignments still win.
    if (design.siteStyle===style && layout==="reverse" && (part.text?.length??0)>65) return "left";
    if (
      hasEdition(design) &&
      (part.text?.length ?? 0) > 125 &&
      !["center", "frame", "monument", "panorama", "badge"].includes(layout ?? "")
    )
      return "left";
    if (layout === "cover")
      return style === "cinema" ? "center" : style === "kitchen" || style === "coast" ? "right" : "left";
    if (
      layout === "center" ||
      layout === "badge" ||
      layout === "monument" ||
      layout === "frame" ||
      layout === "panorama"
    )
      return "center";
    if (layout === "reverse" || layout === "diptych" || layout === "print" || layout === "vinyl")
      return "right";
    if (!part.image && layout !== "console" && layout !== "spine") return "center";
    if (["cafe", "desert", "y2k", "patisserie", "market", "space"].includes(style)) return "right";
    if (
      [
        "vapor",
        "cloud",
        "petal",
        "resort",
        "candy",
        "orbital",
        "diner",
        "lavender",
        "spa",
        "memphis",
        "garden",
        "matcha",
        "bubble",
      ].includes(style)
    )
      return "center";
    return "left";
  }
  if (design.parts.some((p) => p.kind === "dashboard") && kind !== "navbar") return "left";
  if (kind === "navbar")
    return ["organic", "classic", "soft"].includes(look?.treatment ?? "") ? "center" : "left";
  if (centralized.has(kind)) return "center";
  if (hasEdition(design)) {
    // Use a consistent reading edge for dense lists. A grid of artwork or
    // plans can balance its heading over the full set of tracks.
    if (["schedule", "menu", "hours", "table", "faq"].includes(kind)) return "left";
    if (["team", "gallery", "products", "cards", "pricing"].includes(kind) && part.items.length > 1)
      return part.settings.variant === "list" ||
        ["press", "signal", "console"].includes(look?.treatment ?? "")
        ? "left"
        : "center";
  }
  if (editorial.has(kind) || analytical.has(kind) || kind === "sidebar") return "left";
  if (["signal", "console", "frame", "press"].includes(look?.treatment ?? ""))
    return index % 3 === 2 ? "right" : "left";
  if (look?.treatment === "raw" || look?.treatment === "sport" || look?.treatment === "graphic")
    return index % 2 === 1 ? "right" : "center";
  if (style === "index" || style === "signal" || style === "xerox") return "left";
  return "center";
}

// Resolve the composition once from saved design data. CSS switches between
// these two placements against the available inline size, without a rerender.
function narrowPlacement(design: Design, part: Part): Edge {
  const { style } = design.theme;
  if (part.kind === "hero") {
    const layout = part.settings.variant ?? preferredCover(style, hasEdition(design));
    if (isComposition(layout)) return compositions[layout].small;
    if (["console", "spine", "window", "splitband", "stack"].includes(layout ?? "") || style === "index")
      return "left";
    if (layout === "cover" && style !== "cinema") return "left";
    if ((layout === "print" || layout === "reverse") && part.title.length < 32) return "right";
  }
  if (editorial.has(part.kind) || analytical.has(part.kind) || part.kind === "sidebar") return "left";
  if (
    !centralized.has(part.kind) &&
    ["signal", "frame", "console"].includes(direction(style)?.treatment ?? "")
  )
    return "left";
  return "center";
}
export function alignment(design: Design, part: Part) {
  const { theme } = design;
  const desktop = part.settings.align ?? placement(design, part);
  const fixed =
    theme.align && theme.align !== "alternate" && theme.align !== "auto" ? theme.align : undefined;
  const automatic = narrowPlacement(design, part);
  const reading = hasEdition(design) && part.kind === "hero" && part.text && automatic === "right";
  const small =
    part.settings.mobilealign ??
    theme.mobilealign ??
    part.settings.align ??
    fixed ??
    (reading ? "center" : automatic);
  return { desktop, small };
}

// A single reading edge ties a sequence of section titles together. Keep
// this independent of the alignment of controls, charts and text within it.
export function headingAlignment(design: Design, part: Part) {
  const { theme, parts } = design;
  if (
    !hasEdition(design) ||
    !parts.some((item) => item.kind === "hero") ||
    (theme.align && theme.align !== "auto") ||
    part.settings.align
  )
    return;
  const treatment = direction(theme.style)?.treatment;
  const dense = parts.some(
    (item) =>
      analytical.has(item.kind) ||
      editorial.has(item.kind) ||
      ["menu", "schedule", "hours"].includes(item.kind),
  );
  const desktop =
    dense || ["signal", "frame", "press", "console", "sport", "raw"].includes(treatment ?? "")
      ? "left"
      : "center";
  return { desktop, small: part.settings.mobilealign ?? theme.mobilealign ?? desktop };
}

// Explicit element commands bypass inference and still get a fitting starting
// treatment. Adding another element never changes an existing theme.
const initialStyles: Record<Kind, Style> = {
  ...collectionStyles,
  navbar: "studio",
  sidebar: "blueprint",
  hero: "studio",
  article: "journal",
  gallery: "coast",
  cards: "market",
  faq: "moss",
  guestbook: "orbital",
  form: "garden",
  pricing: "cloud",
  schedule: "poster",
  dashboard: "slate",
  table: "index",
  playlist: "jazz",
  tabs: "basement",
  tasks: "wire",
  calculator: "dotmatrix",
  stats: "signal",
  quote: "library",
  ticker: "xerox",
  footer: "ink",
  countdown: "disco",
  image: "aurora",
  timeline: "desert",
  links: "swiss",
  poll: "lavender",
  button: "gold",
  collage: "xerox",
  filmstrip: "noir",
  compare: "museum",
  hotspots: "margins",
  lookbook: "luxe",
  bento: "bauhaus",
  stories: "petal",
  swatches: "gallery",
  specimen: "swiss",
  drawing: "toy",
  polaroids: "margins",
  showreel: "night",
  products: "sneakers",
  menu: "bistro",
  customizer: "cafe",
  reservation: "resort",
  ticket: "cinema",
  seating: "cinema",
  specs: "construct",
  estimate: "index",
  coupon: "brutal",
  fundraiser: "sunset",
  hours: "cafe",
  locations: "alpine",
  testimonials: "lavender",
  team: "ink",
  logos: "swiss",
  features: "gallery",
  process: "construct",
  press: "gazette",
  changelog: "wire",
  glossary: "library",
  directory: "marine",
  reviews: "patisserie",
  jobs: "swiss",
  resume: "index",
  trend: "signal",
  donut: "pop",
  heatmap: "wire",
  ranking: "race",
  progress: "matcha",
  gauge: "cyber",
  radar: "terminal",
  scatter: "gallery",
  waterfall: "blueprint",
  funnel: "aurora",
  calendar: "petal",
  scoreboard: "court",
  stopwatch: "race",
  timer: "matcha",
  clocks: "blueprint",
  converter: "cloud",
  tip: "diner",
  notes: "margins",
  habits: "moss",
  board: "lavender",
  budget: "slate",
  code: "terminal",
  piano: "jazz",
  sequencer: "vapor",
  quiz: "arcade",
  flashcards: "varsity",
  survey: "candy",
  memory: "arcade",
  wheel: "comic",
  breathing: "spa",
  rating: "pop",
  reactions: "bubble",
  recipe: "kitchen",
  itinerary: "safari",
  map: "alpine",
  weather: "glacier",
  masthead: "gazette",
  divider: "ink",
  wordcloud: "memphis",
  orbit: "space",
  terminal: "terminal",
  envelope: "gold",
  bookshelf: "library",
  postcard: "marine",
  scratch: "y2k",
};
export function starterStyle(kind: Kind): Style {
  return initialStyles[kind];
}
