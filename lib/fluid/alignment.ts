import type { Design, Part, Style, Kind } from "./design.ts";
import { direction } from "./directions.ts";
import { elements, isExtra } from "./elements.ts";

type Edge = "left" | "center" | "right";
const centralized = new Set([
  "button",
  "quote",
  "countdown",
  "calculator",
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
    const layout = part.settings.variant ?? look?.hero;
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
  if (kind === "navbar")
    return ["organic", "classic", "soft"].includes(look?.treatment ?? "") ? "center" : "left";
  if (centralized.has(kind)) return "center";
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
    const layout = part.settings.variant ?? direction(style)?.hero;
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
  const small =
    part.settings.mobilealign ??
    theme.mobilealign ??
    part.settings.align ??
    fixed ??
    narrowPlacement(design, part);
  return { desktop, small };
}

// Explicit element commands bypass inference and still get a fitting starting
// treatment. Adding another element never changes an existing theme.
export function starterStyle(kind: Kind): Style {
  const favorite: Partial<Record<Kind, Style>> = {
    gallery: "coast",
    playlist: "jazz",
    dashboard: "slate",
    poll: "lavender",
    pricing: "cloud",
    schedule: "poster",
    quote: "library",
    guestbook: "orbital",
    tasks: "wire",
    article: "journal",
    stats: "signal",
    lookbook: "luxe",
    filmstrip: "noir",
    swatches: "gallery",
    specimen: "swiss",
    polaroids: "margins",
    bento: "bauhaus",
    drawing: "toy",
    menu: "bistro",
    reservation: "resort",
    ticket: "cinema",
    products: "market",
    seating: "noir",
    locations: "alpine",
    hours: "cafe",
    masthead: "gazette",
    terminal: "terminal",
    envelope: "gold",
    postcard: "marine",
    bookshelf: "library",
    orbit: "space",
    wordcloud: "memphis",
    piano: "jazz",
    sequencer: "vapor",
    timer: "matcha",
    budget: "slate",
    clocks: "blueprint",
    code: "terminal",
    notes: "margins",
    flashcards: "varsity",
    memory: "arcade",
    breathing: "spa",
    recipe: "kitchen",
    itinerary: "safari",
    map: "alpine",
    weather: "glacier",
    wheel: "comic",
    scoreboard: "court",
    ranking: "race",
    calendar: "petal",
    quiz: "toy",
    reviews: "patisserie",
    resume: "index",
    jobs: "swiss",
    press: "gazette",
  };
  const groups: Record<string, Style> = {
    visual: "museum",
    shop: "sneakers",
    people: "cloud",
    charts: "signal",
    tools: "aurora",
    play: "candy",
    print: "ink",
  };
  return favorite[kind] ?? (isExtra(kind) ? groups[elements[kind].group] : "studio");
}
