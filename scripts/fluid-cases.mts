// Locked before the live run. These synthetic prompts are separate from
// development fixtures and the public, browser-to-browser comparison.
import { isDeepStrictEqual } from "node:util";
import { insert, start } from "../lib/fluid/catalog.ts";
import { type Design, type Kind, type Part, type Style, readDesign } from "../lib/fluid/design.ts";
import { fromRows } from "../lib/fluid/distribution.ts";
import type { Task } from "../lib/fluid/server/providers.ts";

export const baseline = start("Workshop FM", "studio");
insert(baseline, "navbar");
insert(baseline, "hero", { title: "Open frequencies", text: "Local arts and talk every Tuesday." });
insert(baseline, "guestbook", { title: "Your requests" });

export type Check = { label: string; matches: (design: Design) => boolean };
type Brief = {
  id: string;
  task: Task;
  prompt: string;
  checks: Check[];
};
function check(label: string, matches: Check["matches"]): Check {
  return { label, matches };
}
function section(kind: Kind, min = 0) {
  return check(kind + (min ? " ≥ " + min + " rows" : ""), (d) =>
    d.parts.some((p) => p.kind === kind && p.items.length >= min),
  );
}
function copy(fragment: string) {
  return check("Mentions “" + fragment + "”", (d) =>
    [
      d.name,
      ...d.parts.flatMap((p) => [
        p.title,
        p.text,
        p.label,
        ...p.items.flatMap((i) => [i.title, i.text, i.meta]),
      ]),
    ]
      .join(" ")
      .toLowerCase()
      .includes(fragment.toLowerCase()),
  );
}
function pictures(count: number) {
  return check(
    count + " unique images",
    (d) =>
      new Set(d.parts.flatMap((p) => [p.image, ...p.items.map((i) => i.image)]).filter(Boolean)).size >=
      count,
  );
}
function keep(...kinds: Kind[]) {
  return check("Unchanged " + kinds.join(" + "), (d) =>
    kinds.every((k) =>
      isDeepStrictEqual(
        d.parts.find((p) => p.kind === k),
        baseline.parts.find((p) => p.kind === k),
      ),
    ),
  );
}
function content(p: Part) {
  return [p.kind, p.id, p.title, p.label, p.text, p.image, p.items];
}
function style(id: string, prompt: string, ...allowed: Style[]): Brief {
  return {
    id,
    task: "restyle",
    prompt,
    checks: [
      check("Style · " + allowed.join(" / "), (d) => allowed.includes(d.theme.style)),
      check("Sections, order, copy and images intact", (d) =>
        isDeepStrictEqual(d.parts.map(content), baseline.parts.map(content)),
      ),
    ],
  };
}
function series(kind: Kind, numbers: number[]) {
  return check(kind + " · " + numbers.join(", "), (d) =>
    d.parts.some((p) => p.kind === kind && isDeepStrictEqual(fromRows(p.items).values, numbers)),
  );
}
export const cases: Brief[] = [
  {
    id: "bakery",
    task: "build",
    prompt:
      "A warm one-page site for Ember Oven, a Danish bakery. Add a pastry menu with at least four options, opening hours and a table reservation picker.",
    checks: [copy("Ember Oven"), section("menu", 4), section("hours"), section("reservation")],
  },
  {
    id: "cinema",
    task: "build",
    prompt:
      "Design a printed program for the Lyric Cinema. Give me showtimes for three films, a seat picker and a physical-looking ticket.",
    checks: [copy("Lyric"), section("schedule", 3), section("seating"), section("ticket")],
  },
  {
    id: "shop",
    task: "build",
    prompt:
      "Make a storefront for Tin Box, a small toy maker. Show four toys in a product grid with a cart, a discount coupon and a collapsible FAQ.",
    checks: [copy("Tin Box"), section("products", 4), section("coupon"), section("faq", 2)],
  },
  {
    id: "board",
    task: "build",
    prompt:
      "I need a project management app for an animation team, with a Kanban board I can switch to a list. Start with at least five tasks. No landing page.",
    checks: [
      section("workspace", 5),
      check("No marketing hero", (d) => !d.parts.some((p) => p.kind === "hero")),
    ],
  },
  {
    id: "wildlife",
    task: "photo",
    prompt:
      "Build a wildlife photography portfolio for Teo Park, with a photo gallery featuring at least four animals and a contact form.",
    checks: [copy("Teo Park"), section("gallery", 4), pictures(4), section("form")],
  },
  {
    id: "jazz",
    task: "photo",
    prompt:
      "Design a moody concert photographer portfolio. Start with a hero called “In the wings”, add a three-shot filmstrip and a testimonial quote.",
    checks: [
      check("Exact headline", (d) => d.parts.some((p) => p.kind === "hero" && p.title === "In the wings")),
      section("filmstrip", 3),
      pictures(3),
      section("quote"),
    ],
  },
  {
    id: "homes",
    task: "photo",
    prompt:
      "Architectural photography for Reed Studio. Use a navigation bar, an editorial hero and a gallery with at least five different building photos and captions.",
    checks: [copy("Reed Studio"), section("navbar"), section("hero"), section("gallery", 5), pictures(5)],
  },
  {
    id: "garden",
    task: "photo",
    prompt:
      "A bright experimental photo zine about wildflowers, with an asymmetrical photo collage, a short article on pollinators and a guestbook.",
    checks: [section("collage"), pictures(3), section("article"), section("guestbook")],
  },
  {
    id: "trends",
    task: "data",
    prompt:
      "Create a compact transit dashboard. Show weekday ridership in a line chart with these five samples in order: 78, 80, 89, 86, 95. Put a weekly activity heatmap below.",
    checks: [series("trend", [78, 80, 89, 86, 95]), section("heatmap")],
  },
  {
    id: "sectors",
    task: "data",
    prompt:
      "I need a donut chart showing our audience shares: mobile 52, desktop 33, tablet 15. Also add a searchable table of the same three devices.",
    checks: [
      series("donut", [52, 33, 15]),
      section("table", 3),
      check("Each device appears in the table", (d) =>
        d.parts.some(
          (p) =>
            p.kind === "table" &&
            ["mobile", "desktop", "tablet"].every((key) =>
              p.items.some((row) => [row.title, row.text, row.tag].join(" ").toLowerCase().includes(key)),
            ),
        ),
      ),
    ],
  },
  {
    id: "waits",
    task: "data",
    prompt:
      "Build a histogram of wait times with this data in minutes: 2, 3, 3, 4, 7, 8, 12, 15, 19. Use 4 bins.",
    checks: [
      series("histogram", [2, 3, 3, 4, 7, 8, 12, 15, 19]),
      check("4 bins", (d) => d.parts.some((p) => p.kind === "histogram" && Number(p.settings.bins) === 4)),
    ],
  },
  {
    id: "ops",
    task: "data",
    prompt:
      "Build a logistics dashboard with three KPIs, a searchable shipment table with four deliveries, and a ranking of our three best routes. Use sample data.",
    checks: [section("dashboard", 3), section("table", 4), section("ranking", 3)],
  },
  {
    id: "tagline",
    task: "edit",
    prompt:
      "Rewrite just the hero description. Mention the phrase ‘live from Detroit’. Keep the title and the rest of the page.",
    checks: [
      check("Exact phrase + original headline", (d) =>
        d.parts.some(
          (p) =>
            p.kind === "hero" && p.title === "Open frequencies" && /live from detroit/i.test(p.text ?? ""),
        ),
      ),
      keep("navbar", "guestbook"),
      check("No added sections", (d) => d.parts.length === 3),
    ],
  },
  {
    id: "faq",
    task: "edit",
    prompt:
      "Add three collapsible FAQ entries about tuning in, submitting songs and volunteering. Don't change the existing page.",
    checks: [section("faq", 3), keep("navbar", "hero", "guestbook")],
  },
  {
    id: "swap",
    task: "edit",
    prompt:
      "Replace the guestbook with a contact form titled “Request a song”. Leave everything else in place.",
    checks: [
      check("Exact form title", (d) =>
        d.parts.some((p) => p.kind === "form" && p.title === "Request a song"),
      ),
      keep("navbar", "hero"),
      check("Guestbook gone", (d) => !d.parts.some((p) => p.kind === "guestbook")),
    ],
  },
  {
    id: "air",
    task: "edit",
    prompt:
      "Put a schedule of four radio shows between the hero and guestbook, including an evening program called After Hours.",
    checks: [
      section("schedule", 4),
      copy("After Hours"),
      keep("navbar", "hero", "guestbook"),
      check(
        "Correct order",
        (d) => d.parts.map((p) => p.kind).join(",") === "navbar,hero,schedule,guestbook",
      ),
    ],
  },
  style("swiss", "Give the site the look of a Swiss grid typographic poster.", "swiss"),
  style("retro", "Give this a playful 1990s homepage vibe.", "orbital"),
  style("y2k", "I want the shiny Y2K aesthetic.", "y2k"),
  style("modernism", "Apply a geometric Bauhaus style.", "bauhaus"),
];
// A second, separately reported experiment breaks the initial tied build
// pass rates using six new briefs. It only compares the two tied efforts.
export const builds: Brief[] = [
  {
    id: "festival",
    task: "build",
    prompt:
      "Build a late-90s site for a local punk festival called Side Door. Give it a headline, a schedule of four gigs and a guestbook.",
    checks: [copy("Side Door"), section("hero"), section("schedule", 4), section("guestbook")],
  },
  {
    id: "mixtapes",
    task: "build",
    prompt:
      "Make a Y2K homepage called MiniDisc Diary. Include a playlist with three tracks and a poll about the next mixtape.",
    checks: [copy("MiniDisc Diary"), section("playlist", 3), section("poll", 2)],
  },
  {
    id: "studio",
    task: "build",
    prompt:
      "Create a one-page dance school website with the headline “Take the floor”, our weekly class schedule, three membership options and an FAQ.",
    checks: [
      check("Requested headline", (d) =>
        d.parts.some((p) => p.kind === "hero" && p.title === "Take the floor"),
      ),
      section("schedule", 3),
      section("pricing", 3),
      section("faq", 2),
    ],
  },
  {
    id: "campers",
    task: "build",
    prompt:
      "Build a website for Camp Meridian with three upcoming hikes, a checklist of gear to pack and answers to three common questions. Use moss green and ivory.",
    checks: [copy("Camp Meridian"), section("schedule", 3), section("packing", 3), section("faq", 3)],
  },
  {
    id: "merch",
    task: "build",
    prompt:
      "I sell colourful woven scarves under the name Loom. Build a one-page shop, show four products with prices and a shopping cart. Include a small newsletter sign-up form.",
    checks: [copy("Loom"), section("products", 4), section("checkout"), section("form")],
  },
  {
    id: "clubhouse",
    task: "build",
    prompt:
      "Build an interactive chess club website called File and Rank with a navigation bar, a hero and three upcoming meetups. Add a guestbook.",
    checks: [
      copy("File and Rank"),
      section("navbar"),
      section("hero"),
      section("schedule", 3),
      section("guestbook"),
    ],
  },
];
export function sample(brief: Brief, round: number) {
  const design = brief.task === "edit" || brief.task === "restyle" ? structuredClone(baseline) : null;
  return {
    prompt: brief.prompt,
    design,
    focus: design ? "hero" : "",
    variation: design ? "" : "fluid-provider-v1/" + brief.id + "/" + round,
  };
}
export function judge(brief: Brief, design: unknown) {
  const page = readDesign(design);
  return { valid: !!page, checks: brief.checks.map((c) => !!page && c.matches(page)) };
}
