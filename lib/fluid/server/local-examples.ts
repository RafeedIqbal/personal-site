import { applicationExample, communityExample, nameStarter, starterBrief } from "./starter.ts";
import { setShopContent, showcase } from "../showcase.ts";
import { insert, start, music } from "../catalog.ts";
import { FluidError, validateEdit, type Design, type Style, type Kind } from "../design.ts";
import type { ImageId } from "../images.ts";
import { colorIdea, namedDirection, themeCandidates } from "./brief.ts";
import { applyPalette } from "../palettes.ts";
import { configure, detectStyle, directEdit, mentions } from "../edits.ts";
import type { Generator } from "./router.ts";

// Repeatable local examples for browser tests and offline development. Never bundled into the Worker.
function example(prompt: string, prior: Design | null): Design {
  const { subject, name } = !prior ? starterBrief(prompt) : { subject: prompt, name: undefined };
  const design = nameStarter(makeExample(subject, prior), name);
  if (!prior) {
    const omitted = mentions(subject)
      .filter(({ index }) =>
        /\b(?:no|without|omit|exclude|skip|(?:do not|don['’]t) (?:add|include|use|show)) (?:a |an |the |any )?$/i.test(
          subject.slice(0, index),
        ),
      )
      .map(({ kind }) => kind);
    design.parts = design.parts.filter((p) => !omitted.includes(p.kind));
  }
  return design;
}

function makeExample(prompt: string, prior: Design | null): Design {
  const s = prompt.toLowerCase();
  if (prior) {
    // Creative generation is unavailable in the portable edition. An
    // unfamiliar instruction must never replace a working UI by accident.
    const style = detectStyle(s) ?? namedDirection(s);
    const restyle = /\b(?:restyle|redesign|retheme|style|look|theme|vibe|aesthetic)\b/.test(s);
    if (
      restyle &&
      !/\b(?:keep|same|without changing|don['’]t change) (?:the )?(?:style|theme|look)\b/.test(s)
    )
      return {
        ...prior,
        theme: {
          style: style ?? themeCandidates(s, prior)[0],
          align: prior.theme.align,
          mobilealign: prior.theme.mobilealign,
        },
      };
    const design = structuredClone(prior);
    if (/^(?:(?:please|can you|could you) )?(?:add|insert|include|create|give me|bring in)\b/.test(s)) {
      const workspace = prior.parts.some((p) => p.kind === "workspace");
      const changes = mentions(s).filter(
        ({ kind, index }) =>
          !(workspace && (kind === "workspace" || kind === "tasks")) &&
          !/\b(?:without|omit|avoid|no|not|instead of) (?:a |the )?$/.test(s.slice(0, index)),
      );
      for (const { kind } of changes) configure(insert(design, kind), s);
      if (JSON.stringify(design) !== JSON.stringify(prior)) return design;
    }
    throw new FluidError(
      prior.parts.some((p) => p.kind === "workspace")
        ? "That edit needs AI. Try “Add a priority field”, “Group tasks by person” or “Show team workload”."
        : "That edit needs AI. Open Explore to try a component, view or theme.",
    );
  }
  const style = detectStyle(s) ?? themeCandidates(s, prior)[0];
  const app = communityExample(s) ?? applicationExample(s);
  if (app) return app;
  const sample = sampleFor(s);
  if (sample) return sample;
  const d = start("Found Objects", style);
  const swatch = colorIdea(s);
  if (swatch && style !== "orbital") applyPalette(d.theme, swatch);
  const nav = () => insert(d, "navbar");
  switch (style) {
    case "signal":
      d.name = "Stereo Log";
      insert(d, "sidebar");
      insert(d, "dashboard");
      insert(d, "table");
      return d;
    case "y2k":
      return showcase("y2k");
    case "orbital":
      d.name = "Planet Nova";
      if (/\b(navbar|nav bar|navigation)\b/.test(s)) nav();
      insert(d, "hero", {
        title: "Planet Nova",
        text: "College radio for the night shift. Find us at 91.7 FM, every night from nine until sunrise.",
        image: "nightwave",
      });
      insert(d, "gallery", {
        title: "On the dial",
        label: "Gallery",
        items: music,
        settings: { filter: true, crop: "square" },
      });
      insert(d, "playlist");
      insert(d, "guestbook");
      break;
    case "coast":
      d.name = "Ada West";
      nav();
      insert(d, "hero", {
        title: "Between tides",
        text: "A photographic record of the changing coast, from the drift line to the cliffs.",
        image: "cove",
        settings: /full[- ]width/.test(s)
          ? {
              variant: "cover",
              align: /right[- ]align/.test(s) ? "right" : undefined,
              mobilealign: /center it on phones/.test(s) ? "center" : undefined,
            }
          : { variant: "stack" },
      });
      if (/filmstrip/.test(s)) insert(d, "filmstrip", { title: "Shore studies" });
      else
        insert(d, "gallery", {
          title: "Shore studies",
          label: "Gallery",
          settings: { variant: "masonry", crop: "original" },
        });
      insert(d, "article", {
        title: "About Ada",
        text: "I photograph the edges of islands, often revisiting the same shore each winter. These pictures were made on foot over six years.",
      });
      break;
    case "index":
      d.name = "Mesa Office";
      nav().settings.variant = "numbered";
      insert(d, "hero", {
        title: "An office for architecture",
        image: "courtyard",
        settings: /full[- ]width/.test(s)
          ? {
              variant: "cover",
              align: /right[- ]align/.test(s) ? "right" : undefined,
              mobilealign: /center it on phones/.test(s) ? "center" : undefined,
            }
          : { variant: "stack" },
      });
      insert(d, "article", {
        title: "Garden rooms",
        text: "A series of shaded colonnades around a planted court.",
        image: "glass",
      });
      insert(d, "article", {
        title: "North block",
        text: "A screen of precast concrete brings daylight deep into a city workshop.",
        image: "facade",
      });
      break;
    case "poster":
      d.name = "Sun Sound";
      nav();
      insert(d, "hero", {
        title: "Sun Sound",
        text: "Two days in the orchard. July 17 and 18.",
        image: "rays",
        settings: { variant: "poster" },
      });
      insert(d, "schedule");
      break;
    case "xerox":
      d.name = "Dust Press";
      nav();
      insert(d, "hero", {
        title: "Dust Press",
        text: "Rare cuts and singles from the back room. New stock every Friday.",
        image: "concert",
      });
      insert(d, "gallery", { title: "Fresh wax", label: "Records", items: music });
      break;
    case "kitchen":
      d.name = "Kitchen window";
      nav();
      insert(d, "hero", {
        title: "Kitchen window",
        text: "Weeknight recipes from my mother’s little green notebook.",
        image: "pasta",
      });
      insert(d, "cards");
      break;
    case "journal":
      d.name = "The Margin";
      nav();
      insert(d, "hero", {
        title: "The Margin",
        text: "An independent journal of essays and short fiction.",
      });
      insert(d, "article", {
        title: "A table by the window",
        image: "reading",
        text: "On the first morning of winter the woman at the counter put a small vase of almond blossom on every table. Outside the bakery it was still dark. One by one, the regulars came in and took their ordinary places.\n\nI sat with my book open, listening to a page turn across the room. The baker brushed flour from his apron and went to the door.",
      });
      break;
    default:
      nav();
      insert(d, "hero", {
        title: "Found Objects",
        text: "A small collection of useful and curious things.",
        image: "studio",
      });
      insert(d, "cards");
      insert(d, "article");
  }
  for (const { kind } of mentions(s))
    if (!d.parts.some((p) => p.kind === kind) && !["image", "article"].includes(kind)) insert(d, kind);
  insert(d, "footer", { title: d.name });
  return d;
}
export const localExamples: Generator = async ({ prompt, design, focus, planned }) => {
  const direct = planned ? null : directEdit(prompt, design, focus);
  return {
    edit:
      direct ??
      validateEdit(
        example(prompt, design),
        "page",
        "Local example. Creative generation needs a configured API key.",
      ),
    provider: direct ? "direct" : "example",
  };
};
type Example = [RegExp, Style, string, string, ImageId, Kind[]];
const examples: Example[] = [
  [
    /pastry|bakery|cupcake|pâtiss|patisser/i,
    "patisserie",
    "Butter & Fold",
    "Morning pastries, fruit tarts and a little table in the sun.",
    "pastry",
    ["menu", "hours", "reservation"],
  ],
  [
    /diner|milkshake/,
    "diner",
    "Lucky Star",
    "Hot coffee, cold shakes and all-day breakfast on Route 9.",
    "neon",
    ["menu", "hours"],
  ],
  [
    /coffee|café|cafe|espresso|matcha/,
    "cafe",
    "Little Fern",
    "A neighborhood coffee counter with a reading shelf and sunny seats.",
    "latte",
    ["menu", "hours"],
  ],
  [
    /supper|restaurant|bistro|pizza|sushi/,
    "bistro",
    "The long table",
    "A small menu that changes with the seasons.",
    "bistro",
    ["menu", "reservation", "hours"],
  ],
  [
    /ceramic|pottery|kiln/,
    "museum",
    "Kiln days",
    "Visit the workshop. Make a bowl and see how a glaze is mixed.",
    "pottery",
    ["lookbook", "schedule"],
  ],
  [
    /clothing|fashion|streetwear|shoe|sneaker/,
    "sneakers",
    "Day Shift",
    "An everyday uniform cut for movement.",
    "trainers",
    ["products", "coupon"],
  ],
  [
    /dog|pupp|pet |cat /,
    "toy",
    "Good company",
    "Long walks, short visits and new friends for the neighborhood pack.",
    "puppy",
    ["pricing", "reviews"],
  ],
  [
    /wedding|invitation|save the date/,
    "petal",
    "Jamie & Rae",
    "Join us for supper in the garden. Doors open at four.",
    "aisle",
    ["envelope", "countdown"],
  ],
  [
    /\bspace\b|solar system|planets|astronomy/,
    "space",
    "Orbital school",
    "Take a tour of the inner solar system. Then test what you remember.",
    "galaxy",
    ["orbit", "flashcards", "quiz"],
  ],
  [
    /developer|coding|programmer|software engineer/,
    "terminal",
    "Sam Rivera",
    "I build small, useful tools for the web. Try a command to explore my work.",
    "coding",
    ["terminal", "changelog"],
  ],
  [
    /movie|cinema|theat(er|re)/,
    "cinema",
    "Screen One",
    "Independent films in the old assembly hall. Matinees every Sunday.",
    "cinema",
    ["schedule", "seating", "ticket"],
  ],
  [
    /festival|concert|workshop/,
    "poster",
    "Sun Sound",
    "Two days in the orchard. July 17 and 18.",
    "concert",
    ["schedule", "ticket"],
  ],
  [
    /piano|music studio|drum machine|sequencer/,
    "vapor",
    "Pocket sounds",
    "Lay down a beat, then try a melody over it.",
    "mixer",
    ["piano", "sequencer", "playlist"],
  ],
  [
    /travel|\btrip\b|itinerary|weekend|sailing|island/,
    "marine",
    "Post from the coast",
    "Start at the farmers’ market and walk to the water.",
    "sail",
    ["map", "itinerary", "postcard"],
  ],
  [
    /gym|tennis|league|fitness|basketball/,
    "court",
    "Courtside",
    "Friendly matches, open practice and a weekend league.",
    "tennis",
    ["scoreboard", "ranking", "calendar"],
  ],
  [
    /garden|wildflower|floral|botan|plant /,
    "garden",
    "Field studies",
    "A notebook of plants from the neighborhood gardens.",
    "daisy",
    ["collage", "glossary"],
  ],
  [
    /photo|camera|filmstrip/,
    "noir",
    "Low light",
    "Photographs from the hours after sunset.",
    "concert",
    ["filmstrip", "form"],
  ],
  [
    /newspaper|news site|magazine/,
    "gazette",
    "The Day Book",
    "Stories from the edge of the city.",
    "city",
    ["masthead", "article", "quote", "article"],
  ],
  [
    /focus timer|planner|productivity|kanban/,
    "slate",
    "Today's desk",
    "A little space to plan the day.",
    "workstation",
    ["board", "timer", "notes"],
  ],
  [
    /metric|charts?|analytics|data viz/,
    "signal",
    "Quarterly report",
    "An overview of the quarter using sample data.",
    "screen",
    ["donut", "trend", "heatmap"],
  ],
  [
    /meditation|meditate|yoga|wellness|\bspa\b/,
    "spa",
    "Open spaces",
    "A short breathing practice before the day starts.",
    "leaf",
    ["breathing", "habits"],
  ],
  [
    /arcade|memory game|games? room/,
    "arcade",
    "Flip club",
    "Find the pairs and challenge a friend.",
    "pulse",
    ["memory", "scoreboard"],
  ],
  [
    /portfolio|designer|agency|print studio/,
    "gallery",
    "Studio Parallel",
    "Identity and type for independent publishers.",
    "folio",
    ["bento", "specimen", "form"],
  ],
  [
    /shop|ecommerce|storefront/,
    "market",
    "Open edition",
    "Small-run prints from our shared workshop.",
    "bloom",
    ["products", "hours"],
  ],
];
function sampleFor(s: string) {
  if (/(?:90['’]?s|college radio|record shop|recipe book|architect|coastal photo)/.test(s)) return;
  const match = examples.find(
    ([pattern, base]) => pattern.test(s) && !(base === "poster" && /photograph|portfolio|filmstrip/.test(s)),
  );
  if (!match) return;
  const [, base, title, text, image, sections] = match;
  const style = namedDirection(s) ?? (s.includes("minimal") ? "ink" : base);
  const d = start(title, style);
  const swatch = colorIdea(s);
  if (swatch) applyPalette(d.theme, swatch);
  if (/raspberry pink and butter yellow/.test(s))
    Object.assign(d.theme, { background: "#fff2ab", ink: "#54112c", accent: "#b41650" });
  if (/cobalt blue/.test(s))
    Object.assign(d.theme, { background: "#0847cc", ink: "#ffffff", accent: "#dbff43" });
  if (base === "cinema" && /velvet/.test(s))
    Object.assign(d.theme, { background: "#400916", ink: "#fff9e4", accent: "#f9c674" });
  if (base === "noir" && /monochrome/.test(s))
    Object.assign(d.theme, { background: "#101010", ink: "#ffffff", accent: "#e0e0e0" });
  if (/center (?:the|every)|centered (?:site|page)/.test(s)) d.theme.align = "center";
  if (/alternating/.test(s)) d.theme.align = "alternate";
  if (sections.includes("board") || sections.includes("donut")) insert(d, "sidebar");
  else if (!/instruments first/.test(s) && !sections.includes("masthead") && !sections.includes("envelope")) {
    insert(d, "navbar");
    const hero = insert(d, "hero", { title, text, image });
    if (/right[- ]aligned hero/.test(s)) hero.settings.align = "right";
    if (/center(?:ed)? (?:the hero |it )?on (?:mobile|phones?)/.test(s)) hero.settings.mobilealign = "center";
  }
  for (const kind of sections) insert(d, kind);
  for (const { kind } of mentions(s))
    if (
      !d.parts.some((p) => p.kind === kind) &&
      !["article", "image", "links", "stories", "hero"].includes(kind)
    )
      insert(d, kind);
  const find = (kind: Kind) => d.parts.find((p) => p.kind === kind);
  if (base === "noir")
    find("filmstrip")!.items = [
      { title: "First light", image: "beams" },
      { title: "House lights down", image: "crowd" },
      { title: "Encore", image: "encore" },
      { title: "Still ringing", image: "fan" },
    ];
  if (base === "cafe" && /reading circle/.test(s)) {
    Object.assign(find("hero")!, {
      image: "leaf",
      text: "Coffee under the ferns. Bring a book to the Sunday reading circle at ten.",
    });
  }
  setShopContent(d, base);
  if (base === "toy") {
    if (/monthly/.test(s)) {
      find("pricing")!.title = "Monthly walks";
    }
    find("pricing")!.items = [
      { title: "A quick visit", meta: "15", text: "A 15 minute check-in." },
      { title: "Park loop", meta: "24", text: "30 minutes at the park." },
    ];
    find("reviews")!.title = "From the neighborhood";
    find("reviews")!.items = [
      { title: "Rae", text: "Pip waits by the door when he hears the leash.", meta: "5" },
      { title: "Sam", text: "Our first walk went beautifully.", meta: "5" },
    ];
  }
  if (base === "petal") {
    Object.assign(find("envelope")!, { title, text });
    const date =
      /\b\d{4}-\d{2}-\d{2}\b/.exec(s) ??
      /\b(?:january|february|march|april|may|june|july|august|september|october|november|december) \d{1,2},? \d{4}\b/.exec(
        s,
      );
    if (date && Number.isFinite(Date.parse(date[0])))
      find("countdown")!.settings.date = new Date(Date.parse(date[0] + (date[0].includes("-") ? "" : " UTC")))
        .toISOString()
        .slice(0, 10);
  }
  if (base === "gazette") {
    Object.assign(find("masthead")!, { title, text });
    const articles = d.parts.filter((p) => p.kind === "article");
    Object.assign(articles[0], {
      title: "The last ferry",
      image: "sail",
      text: "At dusk, only the captain could make out the lights on the opposite shore. We waited together at the rail until the town came into view.",
    });
    Object.assign(articles[1], {
      title: "Green streets",
      image: "canopy",
      text: "Volunteers have planted two dozen young trees in the schoolyard. The pupils will follow their growth through the seasons.",
    });
  }
  if (base === "space") {
    const planets = find("orbit")!.items;
    find("flashcards")!.items = planets;
    find("quiz")!.items = [
      { title: "Which planet has the shortest year?", text: "Mercury", meta: "Venus", tag: "Mars" },
      { title: "Which is the red planet?", text: "Mars", meta: "Earth", tag: "Mercury" },
    ];
  }
  if (base === "museum") {
    find("schedule")!.items = [
      { title: "Throw a bowl", tag: "Saturday", meta: "10:00" },
      { title: "Handles and spouts", tag: "Saturday", meta: "14:00" },
      { title: "Glaze mixing", tag: "Sunday", meta: "11:00" },
    ];
  }
  if (base === "cinema") {
    Object.assign(find("ticket")!, {
      title: "Between tides",
      items: [
        { title: "Screen", meta: "One" },
        { title: "Doors", meta: "14:30" },
        { title: "Date", meta: "Sunday" },
      ],
    });
    find("schedule")!.items = [
      { title: "Between tides", meta: "14:30", tag: "Sunday" },
      { title: "Radio nights", meta: "19:00", tag: "Sunday" },
      { title: "The last tram", meta: "18:30", tag: "Monday" },
    ];
  }
  if (base === "garden") {
    find("collage")!.items = [
      { title: "Rose", image: "rose" },
      { title: "Daisy", image: "daisy" },
      { title: "Lily", image: "lily" },
      { title: "Blossom", image: "blossom" },
    ];
  }
  insert(d, "footer", { title });
  return d;
}
