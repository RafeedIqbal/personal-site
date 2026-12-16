import { single, type Design, type Part, type Item, type Kind, type Style } from "./design.ts";
import { newDescriptions } from "./directions.ts";
import { extraGuides, isExtra } from "./elements.ts";
import { preset } from "./presets.ts";
import { images, type ImageId } from "./images.ts";

export const catalog = {
  ...extraGuides,
  button:
    "Button title is its label. Use text for a dialog or inline reveal. A jump button needs destination=ID of a section (never a URL, button or navigation).",
  navbar: "Responsive navigation. Section links follow the page automatically.",
  sidebar: "Section index in a mobile drawer or desktop column.",
  hero: "Title, introductory text, art or photo and section shortcuts.",
  gallery: "Photos or art with captions, detail viewer, filters, search or slider.",
  article: "Long-form text with paragraphs. Use several for projects or journal entries.",
  cards: "A list or grid of services, recipes, products or stories. Search, tags and details.",
  faq: "Collapsible questions and answers.",
  guestbook: "Sign a local message wall.",
  form: "Contact, subscribe or booking form with a local preview only.",
  pricing:
    "Compare plans, switch billing and select a plan locally. Meta is monthly price or annual price with /year.",
  schedule:
    "List upcoming events. Day and time (meta), name (title), place and notes (text), optional category (tag).",
  dashboard: "Sample range selector and interactive chart. Supply 3 metric items with numeric meta.",
  table: "Searchable, sortable rows. Title, tag, meta and text.",
  playlist: "Playable original synth loops. Tracks use title, tag, image.",
  tabs: "Tabbed detail panels. Each item is a panel.",
  tasks: "Interactive local checklist. Each item starts as an unchecked task.",
  calculator: "Working four-function calculator.",
  stats: "Numbers or facts in a row. Each value goes in meta.",
  quote: "Place the quotation in text and only the short credit in title.",
  ticker: "One-line announcement with pause and resume.",
  footer: "Closing line and return to top.",
  countdown: "Countdown to a date (YYYY-MM-DD).",
  image: "Single photograph or illustration with optional caption.",
  timeline: "Chronological list of milestones or events. Put dates in meta.",
  links: "List of real page section links.",
  poll: "One-choice poll with a local result.",
} satisfies Record<Kind, string>;

export const music: Item[] = [
  {
    title: "After Hours",
    tag: "House",
    text: "Cass Prince digs out the 12-inch singles that still fill the dance floor at closing time.",
    image: "vinyl",
  },
  {
    title: "Peach Static",
    tag: "Indie",
    text: "New guitar bands and demos taped in the dorms. Hosted by Ren and Jo.",
    image: "bloom",
  },
  {
    title: "Soft Circuit",
    tag: "Electronic",
    text: "A trip through the synth stacks with DJ Zephyr.",
    image: "pulse",
  },
  {
    title: "Tape Exchange",
    tag: "Indie",
    text: "Unlabelled cassettes from the station mailbox, played in order.",
    image: "tape",
  },
  {
    title: "Second Wind",
    tag: "House",
    text: "Piano breaks, warm bass lines and a long ride home.",
    image: "rays",
  },
  {
    title: "Sea Change",
    tag: "Electronic",
    text: "Ambient records for the hour just before sunrise.",
    image: "waves",
  },
];

function pictures(ids: ImageId[]): Item[] {
  return ids.map((image) => ({
    title: images[image].alt,
    image,
    tag: images[image].tags.split(",")[0],
  }));
}

export const coast = pictures(["spray", "shore", "fjord", "cliff", "swell", "tideline"]);
export const architecture = pictures(["facade", "courtyard", "glass", "museum"]);
const recipes: Item[] = [
  {
    title: "Lemon chicken",
    meta: "35 min",
    tag: "Supper",
    image: "lemon",
    text: "Chicken, yellow tomatoes, a lemon and olive oil. Sear the chicken on both sides, add tomatoes and a splash of water, cover and cook through. Squeeze the lemon over the pan.",
  },
  {
    title: "Basil pasta salad",
    meta: "20 min",
    tag: "Lunch",
    image: "basil",
    text: "Toss cooked pasta with handfuls of spinach and fresh basil, quartered cherry tomatoes, black olives, olive oil and lemon juice. Eat outside.",
  },
  {
    title: "Slow Sunday sauce",
    meta: "1 hour",
    tag: "Staples",
    image: "tomato",
    text: "Soften one sliced onion in butter. Add two cans of whole tomatoes and a pinch of salt. Stir occasionally until thick and glossy.",
  },
  {
    title: "Butter noodles",
    meta: "15 min",
    tag: "Lunch",
    image: "pasta",
    text: "Toss spaghetti, softened butter and grated cheese with a ladle of hot pasta water until glossy. Finish with freshly ground pepper.",
  },
];
const events = [
  { title: "Lemon Club", tag: "Friday", meta: "16:30", text: "Orchard stage" },
  { title: "Pollen Radio", tag: "Friday", meta: "18:00", text: "East pavilion" },
  { title: "Electric Atlas", tag: "Friday", meta: "20:00", text: "Orchard stage" },
  { title: "Soft Harbour", tag: "Saturday", meta: "15:00", text: "East pavilion" },
  { title: "The Sunday Index", tag: "Saturday", meta: "19:00", text: "Orchard stage" },
  { title: "Wave Theory", tag: "Saturday", meta: "21:00", text: "East pavilion" },
];

function content(kind: Kind, style: Style): Partial<Part> {
  if (isExtra(kind)) return preset(kind);
  switch (kind) {
    case "navbar":
      return { title: "Home" };
    case "sidebar":
      return { title: "On this page" };
    case "hero":
      return { title: "Welcome home", text: "A little corner of the internet to call my own." };
    case "gallery": {
      const record = ["orbital", "signal", "xerox"].includes(style);
      const items = record
        ? music
        : style === "kitchen"
          ? recipes
          : style === "index"
            ? architecture
            : style === "garden"
              ? pictures(["bouquet", "rose", "petal", "lily", "blossom", "meadow"])
              : coast;
      return {
        title: "Gallery",
        items,
        settings: record ? { filter: true, crop: "square" } : { filter: false },
      };
    }
    case "image":
      return { title: "Photo", image: "cove" };
    case "article":
      return {
        title: "About",
        text: "This started as a place to collect the things I keep coming back to. I add something new whenever I find a story worth sharing.",
      };
    case "cards":
      return style === "kitchen"
        ? { title: "Recipes", items: recipes, settings: { search: true, filter: true } }
        : {
            title: "Field notes",
            items: [
              {
                title: "Between the trees",
                image: "mist",
                text: "The fog settled in before we reached the ridge. For half an hour the only sound was rain on the needles.",
              },
              {
                title: "A bright morning",
                image: "meadow",
                text: "By breakfast, yesterday’s clouds were well below us. We took the longer trail over the pass.",
              },
              {
                title: "The last light",
                image: "pines",
                text: "We stopped on the descent to watch the sun move from the treetops to the peaks.",
              },
            ],
          };
    case "faq":
      return {
        title: "Frequently asked questions",
        label: "FAQ",
        items: [
          {
            title: "Where should I start?",
            text: "Start at the top and explore the sections in any order.",
          },
          {
            title: "Can I come back later?",
            text: "You can bookmark a shared link and return to the same design.",
          },
          {
            title: "Can I make my own version?",
            text: "Use the prompt box to describe a change. You’ll get your own copy.",
          },
        ],
      };
    case "guestbook":
      return { title: "Guestbook", label: "Guestbook", text: "Leave a note before you go." };
    case "form":
      return { title: "Get in touch", label: "Contact" };
    case "pricing":
      return {
        title: "Plans",
        items: [
          { title: "Solo", meta: "9", text: "One workspace and a personal collection." },
          { title: "Studio", meta: "24", text: "Shared collections for a team of five." },
          { title: "Company", meta: "59", text: "Unlimited collections for every team." },
        ],
      };
    case "schedule":
      return { title: "Schedule", items: events };
    case "dashboard":
      return {
        title: "Listening history",
        items: [
          { title: "Minutes played", meta: "2310" },
          { title: "Tracks", meta: "649" },
          { title: "Artists", meta: "132" },
        ],
      };
    case "table":
      return {
        title: "Top tracks",
        items: music.map((item, i) => ({ ...item, text: "", meta: String(142 - 17 * i) })),
      };
    case "playlist":
      return { title: "Mixtape", items: music.slice(0, 4) };
    case "tabs":
      return { title: "Explore", items: music.slice(0, 3) };
    case "tasks":
      return { title: "To do", items: [{ title: "Take a walk" }, { title: "Read a chapter" }] };
    case "calculator":
      return { title: "Calculator" };
    case "stats":
      return {
        title: "In numbers",
        items: [
          { title: "Projects", meta: "28" },
          { title: "Cities", meta: "12" },
          { title: "Years", meta: "8" },
        ],
      };
    case "quote":
      return { title: "Field notes", text: "The path looks different every time you take it." };
    case "ticker":
      return { title: "What’s new", text: "Welcome in! Take a look around." };
    case "footer":
      return { title: "Thanks for stopping by." };
    case "countdown":
      return {
        title: "Countdown",
        settings: { date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) },
      };
    case "button":
      return { title: "Open a note", text: "Hello from this little corner of the internet." };
    case "links":
      return { title: "Explore" };
    case "timeline":
      return {
        title: "Timeline",
        items: [
          { title: "First sketch", meta: "January", text: "A pencil and a blank notebook." },
          { title: "Opening day", meta: "June", text: "We welcome our first visitors." },
        ],
      };
    case "poll":
      return {
        title: "What should we play next?",
        items: [{ title: "Indie" }, { title: "House" }, { title: "Jazz" }],
      };
  }
}

export function start(name = "Untitled", style: Style = "studio"): Design {
  return { version: 1, edition: "atlas", name, theme: { style, align: "auto" }, parts: [] };
}

// Edits operate on a private candidate. Stable keys keep form state attached across moves.
export function insert(
  design: Design,
  kind: Kind,
  props: Partial<Pick<Part, "title" | "text" | "label" | "image" | "items" | "settings">> = {},
) {
  const first = design.parts.find((p) => p.kind === kind);
  if (first && single.has(kind)) return first;
  let id: string = kind;
  for (let i = 2; design.parts.some((p) => p.id === id); i++) id = kind + "-" + i;
  const initial = content(kind, design.theme.style);
  const part: Part = {
    id,
    version: 1,
    kind,
    title: kind,
    items: [],
    ...initial,
    ...props,
    settings: { ...initial.settings, ...props.settings },
  };
  const order: Partial<Record<Kind, number>> = { navbar: 0, sidebar: 1, hero: 2, footer: 5 };
  // A journal's reading order starts with the articles even when transforming
  // an existing page with a guestbook or a contact form.
  if (design.theme.style === "journal") order.article = 3;
  const priority = (k: Kind) => order[k] ?? 4;
  const index = design.parts.findIndex((p) => priority(p.kind) > priority(kind));
  design.parts.splice(index < 0 ? design.parts.length : index, 0, part);
  return part;
}

export function target(design: Design, id: string) {
  return design.parts.find((part) => part.id === id);
}

export const libraryStyles: Record<Style, string> = {
  ...newDescriptions,
  studio: "clean modern sans, blue, split composition",
  orbital: "playful 1990s homepage, pixel stars, colorful planet, chunky controls",
  coast: "calm editorial photography, large landscape images, serif",
  index: "minimal architecture, numbers, generous space",
  xerox: "photocopied record zine, rough paper, ink and red",
  poster: "loud summer festival poster, bold type and vivid yellow",
  journal: "independent literary magazine, focused serif reading",
  kitchen: "warm handwritten recipe notebook, sage green",
  signal: "compact dark dashboard and violet charts",
  night: "quiet dark, fine lines and cool tones",
  garden: "organic botanical, dark green on pistachio",
  candy: "playful, bright pink and purple, rounded shapes",
};
