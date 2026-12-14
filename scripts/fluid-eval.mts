// Explicit live tests or local replays of synthetic briefs. Never print headers, SDK errors or environment.
import { isDeepStrictEqual } from "node:util";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { insert, start } from "../lib/fluid/catalog.ts";
import { applyOperations, prepare } from "../lib/fluid/server/compose.ts";
import {
  price,
  requestModel,
  modelIds,
  TemporaryFailure,
  type Provider,
  type Usage,
} from "../lib/fluid/server/providers.ts";
import { type Design, FluidError, readDesign } from "../lib/fluid/design.ts";

const replay = process.argv.includes("--replay");
if (replay === process.argv.includes("--live"))
  throw Error("Choose --replay for saved results or --live to use real provider credits.");
const base = start("Independent Radio", "studio");
insert(base, "navbar");
insert(base, "hero", { title: "After dark", text: "College radio on 90.1 FM" });
insert(base, "guestbook");
const scenarios: [string, string, Design | null, string[]][] = [
  [
    "radio",
    "Give me a ’90s college radio fan site with show artwork and a guestbook.",
    null,
    ["hero", "guestbook"],
  ],
  ["coast", "Make a calm editorial portfolio for a coastal photographer.", null, ["gallery"]],
  ["data", "Build a compact dashboard of my listening habits with sample data.", null, ["dashboard"]],
  [
    "edit",
    "Rewrite just the hero text as a haiku about a late-night DJ. Keep the title.",
    base,
    ["navbar", "guestbook", "hero"],
  ],
  [
    "restyle",
    "Give the whole site a 1990s look without changing the content or sections.",
    base,
    ["navbar", "guestbook", "hero"],
  ],
  ["record", "Make a record shop with a gritty photocopied zine feel.", null, []],
  [
    "architecture",
    "Give my architecture studio a minimal site with numbered project links.",
    null,
    ["navbar"],
  ],
  ["festival", "Design a loud summer festival poster that doubles as a schedule.", null, ["schedule"]],
  ["kitchen", "Build a warm handwritten recipe book I can search.", null, []],
  ["journal", "Turn this into a quiet independent literary journal.", base, []],
  [
    "unfamiliar",
    "A Bauhaus-inspired open day for a ceramics kiln in Kyoto. Give the workshops real names and a two-day timetable.",
    null,
    ["schedule"],
  ],
];
scenarios.push(
  [
    "bakery",
    "Create a cozy Parisian bakery with a pastry menu, opening hours and a table reservation picker.",
    null,
    ["menu", "hours", "reservation"],
  ],
  [
    "shop",
    "Create a streetwear storefront with an interactive product grid, cart and discount coupon.",
    null,
    ["products", "coupon"],
  ],
  [
    "music",
    "Build a tiny neon music studio with a piano, a drum sequencer and a playable playlist.",
    null,
    ["piano", "sequencer", "playlist"],
  ],
  [
    "wedding",
    "Design an art deco wedding invitation in an envelope with a countdown to June 20, 2028. Center everything.",
    null,
    ["envelope", "countdown"],
  ],
  [
    "study",
    "A space-themed study deck for children with a planet orbit diagram, flashcards and a multiple-choice quiz.",
    null,
    ["orbit", "flashcards", "quiz"],
  ],
  [
    "travel",
    "Plan a weekend by the sea with an interactive route map, itinerary and a flip postcard.",
    null,
    ["map", "itinerary", "postcard"],
  ],
  [
    "developer",
    "Give me a cyberpunk developer portfolio with a working simulated terminal and a changelog.",
    null,
    ["terminal", "changelog"],
  ],
  [
    "metrics",
    "Show our quarterly subscriptions in a donut chart, a trend line and a weekly activity heatmap.",
    null,
    ["donut", "trend", "heatmap"],
  ],
  ["90s", "Give me a 90s-esque website.", null, []],
  [
    "pets",
    "A fun dog walking service with a right-aligned hero, centered on mobile, service pricing and reviews.",
    null,
    ["hero", "reviews"],
  ],
  [
    "film",
    "Design an indie movie theater with showtimes, a seat picker and a physical-looking ticket.",
    null,
    ["seating", "ticket"],
  ],
  [
    "cafe",
    "A minimalist espresso bar in Kyoto with a menu and reservation picker.",
    null,
    ["menu", "reservation"],
  ],
  [
    "cafe2",
    "A cheeky all-night coffee diner on Route 9 with milkshakes and neon signs, a menu and opening hours.",
    null,
    ["menu", "hours"],
  ],
  [
    "cafe3",
    "A quiet plant-filled neighborhood cafe that hosts a Sunday reading circle. Show a menu and a bookshelf.",
    null,
    ["menu", "bookshelf"],
  ],
  [
    "photo2",
    "A moody monochrome concert photographer portfolio with a filmstrip and contact form.",
    null,
    ["filmstrip", "form"],
  ],
  [
    "photo3",
    "A bright experimental photography portfolio about wildflowers with an asymmetrical photo collage.",
    null,
    ["collage"],
  ],
  [
    "newspaper",
    "A print newspaper about the environment with a masthead, two reported stories and a pull quote.",
    null,
    ["masthead", "article", "quote"],
  ],
);
const keys = {
  CLAUDE_API_KEY: process.env.CLAUDE_API_KEY,
  CHATGPT_API_KEY: process.env.CHATGPT_API_KEY,
  JEV_API_KEY: process.env.JEV_API_KEY,
};
const dir = process.env.OUT || "output/fluid/eval";
if (!replay) await mkdir(dir, { recursive: true });
for (const provider of ["claude", "openai", "jev"] as Provider[]) {
  if (process.env.ONLY && process.env.ONLY !== provider) continue;
  for (const [id, prompt, design, kinds] of scenarios) {
    if (
      (provider === "jev" && id !== "restyle") ||
      (process.env.CASES && !process.env.CASES.split(",").includes(id))
    )
      continue;
    const path = dir + "/" + provider + "-" + id + ".json";
    // Use a fresh seed per new creation, just like the editor. Preserve the
    // synthetic seed locally so a planner input can be reconstructed.
    const variation = design ? "" : crypto.randomUUID();
    const input = { prompt, design, focus: design ? "hero" : "", variation };
    const startTime = Date.now();
    let usage: Usage | undefined;
    let raw: unknown;
    const transport: typeof fetch = async (url, init) => {
      const r = await fetch(url, init);
      if (r.ok) {
        const body = await r.clone().json();
        raw = (
          body.output?.flatMap((entry: { content?: unknown[] }) => entry.content ?? []) ?? body.content
        )?.find((chunk: { text?: string }) => chunk.text)?.text;
      } else {
        const err = await r
          .clone()
          .json()
          .catch(() => null);
        console.error(id, provider, r.status, err?.error?.type, err?.error?.code, err?.error?.param);
      }
      return r;
    };
    let result: Design | undefined, error: string | undefined;
    try {
      if (replay) {
        const record = JSON.parse(await readFile(path, "utf8"));
        if (record.prompt !== prompt || record.stats.id !== id || record.stats.provider !== provider)
          throw new Error("Mismatched fixture");
        // Jev's bounded selector has no patch payload. Revalidate its stored result.
        const restored =
          provider === "jev"
            ? readDesign(record.result)
            : applyOperations(
                design,
                JSON.parse(record.raw),
                prepare(prompt, design, input.focus, record.variation).choices,
              ).design;
        if (!restored) throw new Error("Missing design");
        result = restored;
      } else {
        const { edit } = await requestModel(
          provider,
          keys,
          input,
          prepare(prompt, design, input.focus, variation),
          AbortSignal.timeout(35000),
          (u) => {
            usage = u ?? undefined;
          },
          transport,
        );
        result = edit.design;
      }
      const parts = result.parts;
      if (!kinds.every((k) => parts.some((part) => part.kind === k))) error = "Missing component";
      if (
        id === "record" &&
        !(
          result.theme.style === "xerox" &&
          result.parts.some(
            (p) =>
              (p.kind === "products" || (["gallery", "cards"].includes(p.kind) && p.settings.filter)) &&
              new Set(p.items.map((t) => t.tag)).size > 1 &&
              p.items.some((t) => t.image),
          )
        )
      )
        error = "Missing record selection";
      if (
        id === "architecture" &&
        (!result.parts.some((p) => p.settings.variant === "numbered") ||
          result.parts.filter((p) => p.kind === "article").length < 2)
      )
        error = "Unnumbered navigation";
      if (
        id === "festival" &&
        (![
          "poster",
          "pop",
          "memphis",
          "disco",
          "construct",
          "basement",
          "brutal",
          "race",
          "sunset",
          "comic",
        ].includes(result.theme.style) ||
          !result.parts.some((p) => p.kind === "schedule" && new Set(p.items.map((t) => t.tag)).size > 1))
      )
        error = "Missed poster style";
      if (
        id === "pets" &&
        !result.parts.some(
          (p) =>
            p.kind === "hero" &&
            (p.settings.align ?? result?.theme.align) === "right" &&
            (p.settings.mobilealign ?? result?.theme.mobilealign) === "center",
        )
      )
        error = "Wrong responsive alignment";
      if (id === "wedding" && result.theme.style !== "gold") error = "Missed art deco";
      if (id === "unfamiliar" && result.theme.style !== "bauhaus") error = "Missed Bauhaus";
      if (id === "kitchen" && !result.parts.some((p) => p.settings.search)) error = "Missing search";
      if (
        id === "journal" &&
        (!["journal", "margins", "gazette", "library", "ink", "gallery", "noir", "luxe"].includes(
          result.theme.style,
        ) ||
          result.parts.filter((p) => p.kind === "article" && p.text).length < 2)
      )
        error = "Missed journal style";
      if (
        id === "edit" &&
        (result.parts[1].title !== "After dark" ||
          result.parts[1].text === base.parts[1].text ||
          !isDeepStrictEqual(
            result.parts.filter((p) => p.kind !== "hero"),
            base.parts.filter((p) => p.kind !== "hero"),
          ))
      )
        error = "Target drift";
      if (
        id === "restyle" &&
        (!["orbital", "arcade", "vapor", "y2k", "xerox"].includes(result.theme.style) ||
          JSON.stringify(result.parts.map((p) => p.title)) !== JSON.stringify(base.parts.map((p) => p.title)))
      )
        error = "Restyle drift";
    } catch (e) {
      error =
        e instanceof TemporaryFailure || e instanceof FluidError
          ? e.message
          : e instanceof Error
            ? e.name
            : "Other error";
    }
    if (replay) {
      console.log(JSON.stringify({ id, provider, mode: "replay", pass: !error, error }));
      if (error) process.exitCode = 1;
      continue;
    }
    const ms = Date.now() - startTime;
    const stats = {
      id,
      provider,
      model: modelIds[provider],
      ms,
      usage,
      nanoUSD: usage ? price(provider, usage) : null,
      dollars: usage ? price(provider, usage) / 1e9 : undefined,
      error,
    };
    console.log(
      JSON.stringify({ ...stats, style: result?.theme.style, kinds: result?.parts.map((p) => p.kind) }),
    );
    await writeFile(path, JSON.stringify({ stats, prompt, variation, raw, result }, null, 2));
  }
}
