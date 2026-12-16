import sharp from "sharp";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { insert, start } from "./catalog.ts";
import { darkMode, readableTheme, contrast, visibleAccent, palette } from "./colors.ts";
import { showcase } from "./showcase.ts";
import {workspaceExamples} from "./sales/appearance.ts";
import { trials } from "./trials.ts";
import { modeGallery } from "./modes.ts";
import { alignment } from "./alignment.ts";
import { kinds, styles, readDesign, validateEdit, patterns, fonts, type Design } from "./design.ts";
import { direction, exampleCommand, heroLayouts, styleNames, originalPalettes } from "./directions.ts";
import { extraKinds, elements } from "./elements.ts";
import { assetIds, images, rendition, photoWidths } from "./images.ts";
import { directEdit } from "./edits.ts";
import { suggestions, addCommand } from "./suggestions.ts";
import { themeCandidates, shortlist, colorIdea, openingIdea } from "./server/brief.ts";
import { palettes } from "./palettes.ts";
import { applyOperations, prepare } from "./server/compose.ts";
import { price, reportedUsage } from "./server/meter.ts";
import { generate } from "./server/router.ts";
import { localExamples } from "./server/local-examples.ts";
import { imagePlaces } from "./pictures.ts";
import { starters } from "./starters.ts";
import { TemporaryFailure, type Input } from "./server/providers.ts";
import { sqlite } from "./server/sqlite.ts";
import { Store } from "./server/storage.ts";
import { totals, dollars, type Receipt } from "./usage.ts";

function run(prompt: string, design: Design | null = null) {
  const result = directEdit(prompt, design);
  assert.ok(result, prompt);
  return result.design;
}

test("every catalog item can be requested by its completion or planned in a larger brief", () => {
  assert.ok(kinds.length >= 300);
  const starters = new Set<string>();
  for (const k of kinds) {
    const prompt = addCommand(k);
    const design = run(prompt);
    assert.deepEqual(
      design.parts.map((p) => p.kind),
      [k],
      prompt,
    );
    assert.ok(shortlist("Build a new site. " + prompt, null).includes(k), k);
    assert.ok(readDesign(design));
    starters.add(design.theme.style);
  }
  assert.deepEqual(starters, new Set(styles));
  for (const k of extraKinds) {
    const part = run(addCommand(k)).parts[0];
    const rows = part.items.map((r) => ({
      title: r.title,
      text: r.text ?? "",
      meta: r.meta ?? "",
      image: r.image ?? "",
      tag: r.tag ?? "",
    }));
    assert.equal(rows.length > 0, elements[k].rows, k);
    const result = applyOperations(null, {
      ops: [{ op: "add", target: k, set: ["title=New section"], rows }],
      note: "",
    });
    assert.equal(result.design.parts[0].items.length, rows.length, k);
  }
  const menu = run("Add a restaurant menu");
  const before = structuredClone(menu);
  assert.equal(run("Add a drawing pad", menu).theme.style, menu.theme.style);
  assert.deepEqual(menu, before);
});
test("Explore sheets match catalog order and every tile in a category has a distinct render", async () => {
  const location = "public/fluid/previews/";
  const digest = createHash("sha256")
    .update(JSON.stringify([kinds, styles, heroLayouts, modeGallery, trials.map(([kind]) => kind),workspaceExamples.map(e=>e.prompt)]))
    .digest("hex");
  assert.equal(
    readFileSync(location + "order.sha256", "utf8").trim(),
    digest,
    "Run scripts/fluid-previews.mts",
  );
  for (const [section, list] of Object.entries({
    elements: kinds,
    themes: styles,
    covers: heroLayouts,
    variants: modeGallery,
    workspace: workspaceExamples,
    trials,
  })) {
    const seen = new Set<string>();
    for (let i = 0; i < Math.ceil(list.length / 12); i++) {
      const buffer = readFileSync(location + section + "-" + i + ".webp");
      const { data, info } = await sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      assert.equal(info.width, 384 * 4);
      assert.equal(info.height, 216 * 3);
      const stride = info.width * info.channels;
      // Compare actual pixels. Reusing a sprite under another name must not
      // be able to pass a file signature or index-only check.
      for (let t = 0; t < Math.min(12, list.length - i * 12); t++) {
        const tile = createHash("sha256");
        const origin = Math.floor(t / 4) * 216 * stride + (t % 4) * 384 * info.channels;
        for (let row = 0; row < 216; row++) {
          const offset = origin + row * stride;
          tile.update(data.subarray(offset, offset + 384 * info.channels));
        }
        const hash = tile.digest("hex");
        assert.ok(!seen.has(hash), "Duplicate preview in " + section + " at " + (i * 12 + t));
        seen.add(hash);
      }
    }
  }
});
test("all theme examples have their own interactive site and open without inference", () => {
  const pages = new Set<string>();
  const sets = new Set<string>();
  for (const style of styles) {
    const prompt = exampleCommand(style);
    const result = run(prompt);
    assert.equal(result.theme.style, style);
    assert.equal(result.parts.find((p) => p.kind === "hero")?.title, result.name);
    assert.ok(result.parts.length >= 4);
    assert.ok(suggestions(prompt.slice(0, -3), null).some((s) => s.text === prompt));
    assert.equal(directEdit(prompt + " with custom hand-painted art", null), null);
    pages.add(result.name);
    sets.add(result.parts.map((p) => p.kind).join("-"));
  }
  assert.equal(pages.size, styles.length);
  assert.ok(sets.size >= 55);
});
test("themes, cover layouts, patterns and responsive photographs are real choices", () => {
  assert.ok(styles.length >= 200 && heroLayouts.length >= 75 && patterns.length >= 19 && fonts.length >= 33);
  const design = run("Add a hero");
  const palettes = new Set<string>(),
    wide = new Set<string>(),
    compact = new Set<string>();
  for (const style of styles) {
    const after = run(
      "Use the " + styleNames[style] + " theme",
      style === "studio" ? run("Add a playlist") : design,
    );
    assert.equal(after.theme.style, style);
    const data = direction(style)?.palette ?? originalPalettes[style as keyof typeof originalPalettes];
    palettes.add(data.slice(0, 3).join());
    const page = start("Composition", style);
    const hero = insert(page, "hero", { image: "leaf", text: undefined });
    const { desktop, small } = alignment(page, hero);
    wide.add(desktop);
    compact.add(small);
    hero.text = "A longer paragraph needs a consistent starting edge on small screens.";
    assert.notEqual(alignment(page, hero).small, "right", style);
    hero.settings.mobilealign = "right";
    assert.equal(alignment(page, hero).small, "right", style);
    const menu = suggestions(
      "Use the " + styleNames[style].slice(0, 2),
      style === "studio" ? run("Add a playlist") : design,
    );
    assert.ok(menu.every((s) => s.type !== "theme" || s.colors?.length === 3));
  }
  assert.equal(palettes.size, styles.length);
  assert.equal(wide.size, 3);
  assert.equal(compact.size, 3);
  for (const layout of heroLayouts)
    assert.equal(run("Make the hero layout " + layout, design).parts[0].settings.variant, layout);
  for (const name of patterns) assert.equal(run("Use a " + name + " pattern", design).theme.pattern, name);
  assert.ok(assetIds.length >= 256);
  for (const id of assetIds) {
    const file = images[id].src;
    if (file.endsWith(".jpg")) assert.ok(existsSync("public" + file.replace("/v1/", "/v1/small/")), id);
    if (!file.endsWith(".svg")) {
      for (const width of photoWidths)
        assert.ok(existsSync("public" + rendition(id, width)), id + " " + width);
    }
  }
});
test("alignment can be global, automatic, alternating or scoped to a section and width", () => {
  const d = start("Press", "gazette");
  insert(d, "navbar");
  insert(d, "hero", { image: "hall" });
  insert(d, "gallery");
  const right = run("Right-align the hero on desktop and center it on phones", d);
  assert.deepEqual(alignment(right, right.parts[1]), { desktop: "right", small: "center" });
  assert.deepEqual(right.parts[2], d.parts[2]);
  const center = run("Center the page", right);
  assert.deepEqual(alignment(center, center.parts[1]), { desktop: "center", small: "center" });
  const alt = run("Alternate section alignment", center);
  assert.equal(alignment(alt, alt.parts[1]).desktop, "left");
  assert.equal(alignment(alt, alt.parts[2]).desktop, "right");
  const mobile = run("Center the page on mobile", alt);
  assert.deepEqual(alignment(mobile, mobile.parts[2]), { desktop: "right", small: "center" });
  const auto = run("Use automatic alignment", mobile);
  assert.equal(auto.theme.align, "auto");
  assert.deepEqual(auto.parts, d.parts);
  const patch = applyOperations(auto, {
    ops: [{ op: "edit", target: "page", set: ["align=right", "mobilealign=center"], rows: [] }],
    note: "",
  });
  assert.deepEqual(alignment(patch.design, patch.design.parts[2]), { desktop: "right", small: "center" });
  assert.equal(readDesign({ ...d, theme: { ...d.theme, mobilealign: "huge" } }), null);
});
test("suggestions stay contextual, preserve earlier clauses and omit complete commands", () => {
  const nav = run("Add a navbar");
  assert.equal(suggestions("add a nav", null)[0]?.text, "Add a navbar");
  assert.deepEqual(suggestions("add a nav", nav), []);
  assert.deepEqual(suggestions("", nav), []);
  assert.deepEqual(suggestions("Add a quiz", nav), []);
  assert.deepEqual(suggestions("first line\nad", nav), []);
  assert.ok(suggestions("Give me a 90", null)[0]?.text.includes("90s"));
  assert.ok(suggestions("Create a ba", null)[0]?.text.includes("bakery"));
  assert.equal(suggestions("Use the Bau", nav)[0]?.colors?.length, 3);
  assert.ok(suggestions("make the nav", nav).some((s) => s.text.includes("sticky")));
  assert.equal(suggestions("Add a menu, then add a sid", nav)[0]?.text, "Add a menu, then add a sidebar");
  assert.ok(suggestions("add a dr", nav).every((r) => r.text.toLowerCase().startsWith("add a dr")));
  assert.ok(suggestions("remove", run("Add a sidebar", nav)).every((r) => r.text.startsWith("Remove")));
});
test("autocompleted edits work locally and respond to existing overrides and selected duplicates", () => {
  assert.equal(run("Add a résumé").parts[0].kind, "resume");
  assert.equal(directEdit("Make a résumébuilder site", null), null);
  for (const name of ["section links", "logo wall"]) {
    const page = run("Add a " + name);
    const changed = run("Make the " + name + " navy", page);
    assert.equal(changed.parts[0].settings.background, "#000080");
    assert.equal(directEdit("Make the " + name + " border navy", page), null);
    assert.ok(!suggestions("make the " + name, changed).some((s) => s.text.endsWith(" navy")));
  }
  const page = start("Two galleries", "studio");
  insert(page, "gallery");
  const second = insert(page, "gallery");
  const offered = (prefix: string, focus = "") => suggestions(prefix, page, focus).map((s) => s.text);
  assert.ok(!offered("make the gallery").includes("Make the gallery searchable"));
  assert.ok(offered("make the gallery", second.id).includes("Make the gallery searchable"));
  assert.ok(!offered("switch").includes("Switch to light mode"));
  assert.ok(!offered("use auto").includes("Use automatic alignment"));
  second.settings.mobilealign = "right";
  assert.ok(offered("use auto").includes("Use automatic alignment"));
  page.theme.motion = false;
  assert.equal(offered("turn")[0], "Turn on motion");
  assert.equal(run("Turn on motion", page).theme.motion, true);
});
test("a subject retrieves matching art and relevant controls, not a complete catalog", () => {
  const prompts = [
    ["A bakery with a pastry menu and a reservation picker", "menu", "croissant"],
    ["A streetwear shop with a cart and fashion lookbook", "products", "trainers"],
    ["An interactive trip planner for the beach", "itinerary", "sail"],
    ["A developer portfolio with a terminal", "terminal", "coding"],
    ["A night of jazz music with a piano", "piano", "trumpet"],
    ["A site for dog walkers", "pricing", "dog"],
  ] as const;
  const choices = new Set<string>();
  for (const [prompt, kind, image] of prompts) {
    const brief = prepare(prompt, null, "");
    assert.ok(brief.choices.includes(kind), kind);
    assert.ok(brief.choices.length < kinds.length / 2);
    assert.ok(brief.instructions.includes(image + " ("), image);
    const candidates = themeCandidates(prompt);
    choices.add(candidates[0]);
    assert.deepEqual(candidates, themeCandidates(prompt));
  }
  assert.ok(choices.size >= 4);
  assert.ok(prepare("Build an art deco wedding invitation", null, "").instructions.includes("style=gold"));
  assert.equal(themeCandidates("Swiss architectural posters")[0], "swiss");
});
test("shape aliases keep long captions and valid commerce settings without opening new fields", () => {
  const row = {
    title: "A summer dish",
    text: "Mix and serve",
    meta: "a".repeat(90),
    tag: "Lunch",
    image: "basil",
  };
  const patch = (target: string, set: string[], rows: unknown[]) =>
    applyOperations(null, { ops: [{ op: "add", target, set, rows }], note: "" }).design.parts[0];
  const card = patch("cards", ["crop=landscape"], [row]);
  assert.equal(card.settings.crop, "wide");
  assert.equal(card.items[0].text, row.meta + "\n\n" + row.text);
  assert.equal(card.items[0].meta, undefined);
  assert.ok(
    patch("products", ["filter=true", "search=true", "variant=list"], [{ ...row, meta: "35" }]).settings
      .filter,
  );
  for (const k of ["quiz", "calendar", "compare", "scoreboard", "radar", "flashcards"])
    assert.throws(() => patch(k, [], [{ title: "Unknown", text: "", meta: "", tag: "", image: "" }]));
  const quote = patch("quote", ["title=“A quiet room with a river view.” — The editor", "text="], []);
  assert.equal(quote.title, "The editor");
  assert.equal(quote.text, "“A quiet room with a river view.”");
  const second = patch("quote", ["title=“From the river to the sky.”", "text=— The editor"], []);
  assert.equal(second.title, "The editor");
  assert.equal(second.text, "“From the river to the sky.”");
  assert.equal(patch("filmstrip", ["variant=default"], []).settings.variant, undefined);
  assert.ok(!shortlist("A print newspaper with two reported stories", null).includes("stories"));
  assert.ok(shortlist("A print newspaper with a photo story viewer", null).includes("stories"));
  assert.throws(() => patch("masthead", [], [row]));
  assert.throws(() => patch("products", ["variant=code"], []));
  assert.throws(() => patch("menu", ["image=https://example.org/image"], []));
});
test("photo suggestions use tags and descriptions beyond catalog categories and share a stable instruction prefix", () => {
  const repair = prepare(
    "Build a one-page site for Lanternfish Repair Night, a volunteer fix-it market held after dark, in deep teal and warm amber. Include a searchable stall directory, a repair cost estimator, opening hours and a short FAQ.",
    null,
    "",
  );
  for (const asset of ["tools", "neon", "candle"])
    assert.ok(repair.instructions.includes(asset + " ("), asset);
  const building = prepare("Build a page celebrating the spherical glass entrance", null, "");
  assert.ok(building.instructions.includes("museum ("));
  const alternative = prepare(
    "Make a minimalist dark bakery site with a cake gallery",
    null,
    "",
    "alternative",
  );
  assert.equal(repair.instructions.slice(0, 3000), alternative.instructions.slice(0, 3000));
  assert.ok(!repair.instructions.includes("Lanternfish"));
});
test("OpenAI reports inclusive input, Claude reports cache usage separately, Jev output is free", () => {
  const openai = reportedUsage("openai", {
    input_tokens: 1000,
    output_tokens: 100,
    input_tokens_details: {
      cached_tokens: 100,
      cache_write_tokens: 500,
      cache_write_tokens_details: { ttl_12h_tokens: 200 },
    },
    output_tokens_details: { reasoning_tokens: 44 },
  });
  assert.deepEqual(openai, {
    input: 1000,
    output: 100,
    cached: 100,
    write: 300,
    longWrite: 200,
    reasoning: 44,
  });
  assert.equal(price("openai", openai!), 400 * 100 + 100 * 10 + 300 * 125 + 200 * 250 + 100 * 500);
  const claude = reportedUsage("claude", {
    input_tokens: 400,
    output_tokens: 100,
    cache_read_input_tokens: 100,
    cache_creation_input_tokens: 500,
    cache_creation: { ephemeral_1h_input_tokens: 200 },
  });
  assert.deepEqual(claude, { input: 1000, output: 100, cached: 100, write: 300, longWrite: 200 });
  assert.equal(price("claude", claude!), 400 * 100 + 100 * 10 + 300 * 125 + 200 * 200 + 100 * 500);
  assert.equal(price("jev", { input: 1000, output: null }), 42000);
  assert.equal(price("openai", { input: 300000, output: 10 }), 60007500);
  assert.equal(price("claude", { input: 110000, output: 10 }), 55025000);
  assert.equal(
    reportedUsage("openai", {
      input_tokens: 300,
      output_tokens: 2,
      input_tokens_details: { cached_tokens: 500 },
    }),
    undefined,
  );
  assert.equal(reportedUsage("claude"), undefined);
  assert.equal(dollars(0), "$0");
  assert.equal(dollars(42), "$0.000000042");
  assert.equal(dollars(1000000), "$0.001000");
});
test("direct edits cost zero, both provider attempts settle, unknown usage stays separate from holds", async () => {
  const { db, sql } = sqlite();
  try {
    const store = new Store(db);
    const credentials = { CLAUDE_API_KEY: "mock", CHATGPT_API_KEY: "mock" };
    const signal = new AbortController().signal;
    const input: Input = { prompt: "Build an interactive museum homepage", design: null, focus: "" };
    const direct = await generate({ ...input, prompt: "Add a calendar" }, store, credentials, signal);
    assert.equal(direct.provider, "direct");
    assert.equal(direct.calls.length, 0);
    let tries = 0;
    const result = await generate(
      input,
      store,
      credentials,
      signal,
      async (provider, _keys, _input, _prepared, _signal, report) => {
        report({ input: 1200, output: 500, cached: 200 });
        if (!tries++) throw new TemporaryFailure();
        return { provider, edit: { design: run("Add a line chart"), focus: "page" } };
      },
    );
    assert.deepEqual(
      result.calls.map((c) => c.ok),
      [false, true],
    );
    const receipt: Receipt = { route: result.provider, calls: result.calls };
    const usage = totals([receipt, { route: "direct", calls: [] }]);
    assert.equal(usage.input, 2400);
    assert.equal(usage.output, 1000);
    assert.equal(usage.cached, 400);
    assert.equal(usage.direct, 1);
    assert.equal(usage.nanoUSD, 704000);
    assert.equal(usage.missing, false);
    assert.equal(totals([receipt, null]).missing, true);
    await assert.rejects(
      generate(input, store, credentials, signal, async () => {
        throw new TemporaryFailure();
      }),
    );
    const totalsQuery = readFileSync("scripts/fluid-usage.sql", "utf8");
    const rows = sql.prepare(totalsQuery).all();
    assert.equal(rows.length, 2);
    assert.deepEqual(
      rows.map((r) => [r.input_tokens, r.output_tokens, r.unknown_cost, r.known_estimated_usd]),
      [
        [1200, 500, 1, 0.000352],
        [1200, 500, 1, 0.000352],
      ],
    );
    assert.ok(!JSON.stringify(rows).includes("museum"));
    assert.ok(!JSON.stringify(usage).includes(input.prompt));
    assert.equal(sql.prepare("SELECT count(*) AS n FROM usage_samples WHERE nano_usd IS NULL").get()!.n, 2);
  } finally {
    sql.close();
  }
});

test("a rejected request releases its reservation without recording invented counts", async () => {
  const { db, sql } = sqlite();
  try {
    const store = new Store(db);
    const input = { prompt: "Design a houseplant catalog", design: null, focus: "" };
    const keys = { CHATGPT_API_KEY: "test", CLAUDE_API_KEY: "test" };
    let rejected = false;
    const result = await generate(
      input,
      store,
      keys,
      AbortSignal.timeout(4000),
      async (provider, _keys, _input, _prepared, _signal, report) => {
        if (!rejected) {
          rejected = true;
          report(null);
          throw new TemporaryFailure();
        }
        report({ input: 21, output: 30 });
        return { provider, edit: { design: run("Add a gallery"), focus: "page" } };
      },
    );
    assert.equal(result.calls[0].tokens, null);
    assert.equal(result.calls[0].nanoUSD, null);
    assert.equal(sql.prepare("SELECT charge FROM attempts WHERE ok = 0").get()!.charge, 0);
    assert.ok(totals([{ route: result.provider, calls: result.calls }]).missing);
  } finally {
    sql.close();
  }
});

test("new color directions respect explicit requests, permit variation and survive serialization", () => {
  const initial = run("Add a hero");
  const colors = new Set();
  let d = initial;
  for (const chip of palettes) {
    const key = "Use the " + chip.label + " palette";
    const styled = run(key, initial);
    assert.deepEqual([styled.theme.background, styled.theme.ink, styled.theme.accent], chip.colors);
    assert.deepEqual(initial.parts, styled.parts);
    assert.deepEqual(JSON.parse(JSON.stringify(styled)), readDesign(styled));
    assert.ok(
      suggestions(key.slice(0, -2), initial).some((s) => s.text === key),
      key,
    );
    d = run("Try another palette", d);
    colors.add(d.theme.background);
  }
  assert.equal(colors.size, 48);
  assert.equal(colorIdea("Make this green with a purple accent"), undefined);
  assert.equal(colorIdea("A cyberpunk home page"), undefined);
  const words = "A print shop offering hand-bound books";
  const variation = "564c8272-d951-45e6-9054-9525a5155874";
  assert.ok(!JSON.stringify(prepare(words, null, "", variation)).includes(variation));
  assert.ok(new Set(Array.from({ length: 10 }, (_, i) => colorIdea(words, String(i))?.label)).size >= 5);
  assert.deepEqual(prepare(words, null, "", variation), prepare(words, null, "", variation));
  assert.ok(
    new Set(Array.from({ length: 20 }, (_, i) => themeCandidates(words, null, String(i))[0])).size >= 4,
  );
  assert.deepEqual(themeCandidates(words, d, "first"), themeCandidates(words, d, "second"));
  assert.equal(themeCandidates("A Bauhaus poster", null, "independent")[0], "bauhaus");
  const fresh = run("Try another theme", d);
  assert.notEqual(fresh.theme.style, d.theme.style);
  assert.deepEqual(fresh.parts, d.parts);
  assert.notEqual(
    run("Try another hero layout", fresh).parts[0].settings.variant,
    fresh.parts[0].settings.variant,
  );
});

test("chained commands are atomic, incomplete phrases go to the planner and titles use ink", () => {
  const original = run("Add a navbar, then add a hero; add a FAQ section");
  for (const prompt of [
    "Delete the last question in the FAQ",
    "Remove the logo from the navbar",
    "Make the hero navy and change the headline to Hello",
    "Make the page navy and add snow",
    "Center the hero; create a weekly dispatch about sailing",
  ]) {
    assert.equal(directEdit(prompt, original), null, prompt);
  }
  assert.equal(original.parts[1].settings.align, undefined);
  const next = run("Make the hero title red", original);
  assert.equal(next.parts[1].settings.ink, "#d92026");
  assert.equal(next.parts[1].settings.background, undefined);
  const withQuiz = run("Add a quiz, then use the Bauhaus theme\ncenter the page", original);
  assert.equal(withQuiz.parts.at(-1)?.kind, "quiz");
  assert.equal(withQuiz.theme.style, "bauhaus");
  assert.equal(withQuiz.theme.align, "center");
  assert.equal(run("Remove the FAQ section", original).parts.length, 2);
  assert.equal(
    run("Remove the hero photo", run("Use a coastal photograph for the hero", original)).parts[1].image,
    undefined,
  );
});
test("completions mix styles and palette families, prioritize edits and search by color", () => {
  const nav = run("Add a navbar");
  const matches = (input: string) => suggestions(input, nav).map((r) => r.text);
  const b = matches("Use the b");
  assert.ok(b.some((t) => t.endsWith(" theme")) && b.some((t) => t.endsWith(" palette")));
  assert.ok(matches("green palette").includes("Use the Juniper palette"));
  assert.ok(matches("dark palette").includes("Use the Blackberry palette"));
  assert.ok(matches("palette").includes("Use the Burnt sugar palette"));
  assert.equal(matches("dark")[0], "Switch to dark mode");
  assert.ok(suggestions("coffee", nav).every((s) => s.type !== "idea"));
});

test("starter prompts have distinct offline designs, with explicit device and content choices", async () => {
  const examples: Record<string, string[]> = {
    saturn: ["playlist", "guestbook", "gallery"],
    pastry: ["menu", "reservation", "hours"],
    cove: ["filmstrip"],
    trainers: ["products", "coupon"],
    cinema: ["schedule", "ticket", "seating"],
    mixer: ["piano", "sequencer", "playlist"],
    sail: ["map", "itinerary", "postcard"],
    pages: ["masthead", "article", "quote"],
    beams: ["filmstrip", "form"],
    puppy: ["pricing", "reviews"],
    galaxy: ["quiz", "orbit", "flashcards"],
    leaf: ["bookshelf", "menu"],
  };
  const themes = new Set();
  const { db, sql } = sqlite();
  try {
    for (const [name, key, prompt] of starters) {
      const result = await localExamples(
        { prompt, design: null, focus: "" },
        new Store(db),
        {},
        new AbortController().signal,
      );
      const d = result.edit.design;
      themes.add(d.theme.style);
      for (const kind of examples[key]) {
        assert.ok(
          d.parts.some((p) => p.kind === kind),
          name + " · " + kind,
        );
      }
      if (key === "beams") {
        assert.ok(!d.parts.some((p) => p.kind === "itinerary"));
        assert.ok(!shortlist(prompt, null).includes("itinerary"));
      }
      if (key === "mixer") assert.equal(d.parts[0].kind, "piano");
      if (key === "cove" || key === "puppy")
        assert.deepEqual(
          alignment(
            d,
            d.parts.find((p) => p.kind === "hero")!,
          ),
          { desktop: "right", small: "center" },
        );
    }
    assert.equal(themes.size, starters.length);
    const radio = await localExamples(
      {
        prompt: "A 90s college radio site without a footer. Do not add a sidebar.",
        design: null,
        focus: "",
      },
      new Store(db),
      {},
      new AbortController().signal,
    );
    assert.ok(radio.edit.design.parts.some((p) => p.kind === "playlist"));
    assert.ok(!radio.edit.design.parts.some((p) => ["sidebar", "footer"].includes(p.kind)));
    const flowers = prepare("An experimental photography portfolio about wildflowers", null, "");
    for (const image of ["rose", "lily", "daisy", "blossom"])
      assert.ok(flowers.instructions.includes(image + " ("));
  } finally {
    sql.close();
  }
});

test("all library images are direct edits, with distinct targets for repeated parts", () => {
  const d = start("A walk", "gallery");
  for (const kind of [
    "hero",
    "article",
    "image",
    "gallery",
    "gallery",
    "filmstrip",
    "postcard",
    "polaroids",
    "collage",
  ] as const)
    insert(d, kind);
  const places = imagePlaces(d);
  assert.equal(places.length, d.parts.length + 1);
  for (const key of assetIds) {
    const standalone = run(places.at(-1)!.prompt(key));
    assert.equal(standalone.parts[0].image, key);
    const updated = run(places[0].prompt(key), d);
    assert.equal(updated.parts[0].image, key);
    assert.deepEqual(updated.parts.slice(1), d.parts.slice(1));
  }
  for (const place of places.filter((p) => p.part)) {
    const result = directEdit(place.prompt("daisy"), d)!;
    assert.equal(result.focus, place.id);
    const changed = result.design.parts.find((p) => p.id === place.id)!;
    assert.equal(place.group ? changed.items.at(-1)?.image : changed.image, "daisy");
  }
  assert.equal(
    suggestions("Add a photo of a dai", d, "gallery-2")[0].text,
    "Add the Daisy image to gallery 2",
  );
  assert.equal(suggestions("hero image of a dog", d)[0].text, "Use the Dog image for the hero");
  assert.equal(d.parts[0].image, undefined);
});

test("everyday section edits are local, reversible and target the right duplicate", () => {
  const d = run("Add a hero; then add a gallery; then add a guestbook");
  const original = structuredClone(d);
  const previous = directEdit("Move the gallery up", d)!;
  assert.deepEqual(
    previous.design.parts.map((p) => p.id),
    ["gallery", "hero", "guestbook"],
  );
  const restored = directEdit("Move the hero before the gallery", previous.design)!;
  assert.deepEqual(restored.design, d);
  const duplicate = directEdit("Duplicate the gallery", d)!;
  assert.equal(duplicate.focus, "gallery-2");
  assert.equal(duplicate.design.parts[2].kind, "gallery");
  assert.throws(() => directEdit("Duplicate the hero", d), /only once/);
  const renamed = directEdit('Change the gallery title to "Rooms & windows"', duplicate.design, "gallery-2")!;
  assert.equal(renamed.design.parts[2].title, "Rooms & windows");
  assert.equal(renamed.design.parts[1].title, d.parts[1].title);
  const headline = directEdit("Change the headline to Welcome to Montréal!", d)!;
  assert.equal(headline.design.parts[0].title, "Welcome to Montréal!");
  assert.equal(run("Make the text bigger", d).theme.size, 18);
  assert.equal(run("Make the navbar sticky", d).parts[0].settings.sticky, true);
  assert.throws(() => run("Move the hero up", d), /first/);
  assert.deepEqual(d, original);
});

test("a subject can vary its opening and colors while a named theme stays fixed", () => {
  const seeds = Array.from({ length: 40 }, (_, i) => String(i));
  const prompt = "A streetwear shop in cobalt blue";
  const lead = (words: string, seed: string) => themeCandidates(words, null, seed)[0];
  assert.equal(new Set(seeds.map((seed) => lead(prompt, seed))).size, 6);
  assert.ok(new Set(seeds.map((seed) => openingIdea(prompt, seed))).size > 6);
  for (const subject of [
    "jazz club",
    "matcha cafe",
    "tennis club",
    "motorsport racing",
    "patisserie",
    "diner",
  ]) {
    assert.ok(new Set(seeds.map((seed) => lead(subject, seed))).size >= 4, subject);
  }
  for (const seed of seeds) {
    assert.equal(lead("A Bauhaus streetwear shop", seed), "bauhaus");
    assert.equal(lead("A shop with the Streetwear theme", seed), "sneakers");
    assert.ok(
      prepare(prompt, null, "", seed).instructions.includes(
        "Set style=" + lead(prompt, seed) + " on the page.",
      ),
    );
    assert.equal(openingIdea("A coffee shop with a hero and gallery", seed), "");
    assert.equal(openingIdea("A restaurant site with only a menu", seed), "");
    assert.equal(openingIdea("A bookstore website with the Swiss grid theme", seed), "");
  }
});

test("light and dark modes keep each theme, page, pattern, and brand pair intact", () => {
  for (const style of styles) {
    const initial = validateEdit(showcase(style), "page").design;
    for (const page of [initial, run("Remix the colors", initial)]) {
      const dark = darkMode(page.theme);
      const next = dark ? "Switch to light mode" : "Switch to dark mode";
      const back = dark ? "Switch to dark mode" : "Switch to light mode";
      const changed = run(next, page);
      const { background, ink } = readableTheme(changed.theme);
      assert.equal(changed.theme.style, style);
      assert.equal(darkMode(changed.theme), !dark, style);
      assert.ok(contrast(background, ink) >= 4.5, style);
      const swatch = changed.theme.accent ?? palette(changed.theme)[2];
      assert.ok(contrast(background, visibleAccent(background, ink, swatch)) >= 3, style);
      assert.deepEqual(changed.parts, page.parts, style);
      assert.deepEqual(run(next, changed), changed, style);
      const restored = run(back, changed);
      assert.deepEqual(readableTheme(restored.theme), readableTheme(page.theme), style);
      assert.deepEqual(
        { ...restored.theme, background: undefined, ink: undefined },
        { ...page.theme, background: undefined, ink: undefined },
        style,
      );
    }
  }
  const custom = showcase("y2k");
  Object.assign(custom.theme, { pattern: "grid", background: "#ffecfa", ink: "#120c23", accent: "#b12b73" });
  const dark = run("Go dark", custom);
  const switches = suggestions("switch to", dark).map((s) => s.text);
  assert.ok(switches.includes("Switch to light mode") && !switches.includes("Switch to dark mode"));
  assert.deepEqual(run("Make it light", dark).theme, custom.theme);
  assert.equal(run("Use the Night theme", dark).theme.style, "night");
});

test("an explicit bottom placement keeps charts after closing content and before the footer", () => {
  const design = start();
  for (const kind of ["hero", "faq", "footer"] as const) insert(design, kind);
  const kinds = (prompt: string) => run(prompt, design).parts.map((p) => p.kind);
  assert.deepEqual(kinds("Add a histogram"), ["hero", "histogram", "faq", "footer"]);
  for (const suffix of ["at the bottom", "on the bottom"]) {
    assert.deepEqual(kinds("Add a histogram " + suffix), ["hero", "faq", "histogram", "footer"]);
  }
});
