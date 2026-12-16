import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { insert, start } from "./catalog.ts";
import { couponCode, parsePrice, formatPrice, cartTotals } from "./price.ts";
import { surfaceColors, contrast, readableTheme } from "./colors.ts";
import { FluidError, readDesign, styles, type Design } from "./design.ts";
import { direction, newStyles, originalPalettes } from "./directions.ts";
import { alignment } from "./alignment.ts";
import { metadata, extraKinds } from "./elements.ts";
import { directEdit } from "./edits.ts";
import { palettes } from "./palettes.ts";
import { applyOperations, prepare } from "./server/compose.ts";
import { closestStarter } from "./server/alternative.ts";
import { generate } from "./server/router.ts";
import { requestModel } from "./server/providers.ts";
import { serve } from "./server/service.ts";
import { sqlite } from "./server/sqlite.ts";
import { Store } from "./server/storage.ts";

const visitor = "2".repeat(64);
const request = (prompt: string, design: Design | null = null) =>
  new Request("https://fluid.example/edit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, design, id: crypto.randomUUID(), focus: "" }),
  });
const patch = (target: string, set: string[], op = "add", rows: unknown[] = []) => ({
  op,
  target,
  set,
  rows,
});
const keys = { CLAUDE_API_KEY: "fake", CHATGPT_API_KEY: "fake" };

test("protect the shipped palette, typography, cover, navigation and alignment defaults for v1 seeds", () => {
  // Preserve old style IDs if retuning the catalog. Introduce a fresh direction
  // or renderer version instead of changing the look of published seeds.
  const entries = styles.slice(0, 66).map((style) => {
    const design = start("Snapshot", style);
    // Match the shipped wire format, before new pages opted into Atlas.
    delete design.edition;
    const parts = [
      insert(design, "navbar"),
      insert(design, "hero", { image: "cup" }),
      insert(design, "gallery"),
      insert(design, "article"),
    ];
    return [
      style,
      direction(style) ?? originalPalettes[style as keyof typeof originalPalettes],
      parts.map((p) => alignment(design, p)),
    ];
  });
  assert.ok(newStyles.length >= 54);
  assert.equal(
    createHash("sha256").update(JSON.stringify(entries)).digest("hex"),
    "09528bf1e8c5fc76e8de174675cbb1ca5a00d1bf2f1bbbaf97682f5b1d43135d",
  );
});
test("color readability across all palette combinations and light-on-light edits", () => {
  for (const style of styles)
    for (const palette of palettes) {
      const { ink, background } = readableTheme({
        style,
        background: palette.colors[0],
        ink: palette.colors[1],
      });
      assert.ok(contrast(background, ink) >= 4.5);
    }
  const initial = start("Studio", "studio");
  insert(initial, "navbar");
  const result = directEdit("Make the page background black", initial)!;
  assert.equal(result.design.theme.background, "#000000");
  assert.equal(result.design.theme.ink, "#ffffff");
  assert.match(result.note!, /contrast/);
  const ink = directEdit("Make the page text white", initial)!;
  assert.equal(ink.design.theme.background, "#000000");
  assert.equal(ink.design.theme.ink, "#ffffff");
});
test("normalize recoverable model output and keep invalid references outside the schema", () => {
  const before = start("Mine", "studio");
  const bar = insert(before, "navbar");
  const page = applyOperations(before, {
    note: "",
    ops: [
      patch("page", ["size=89", "radius=102", "width=200"], "edit"),
      patch("navbar", ["title=Mine", "height=9999"]),
      patch("hero", ["title=" + "i".repeat(95), "image=imaginary", "spacing=75"]),
      patch("products", [], "add", [
        { title: "Book", meta: "$2,350.00", tag: "Books", image: "imaginary", text: "First edition" },
      ]),
    ],
  }).design;
  assert.deepEqual(page.theme, { ...before.theme, size: 32, radius: 64, width: 320 });
  assert.equal(page.parts.length, 3);
  assert.equal(page.parts[0].id, bar.id);
  assert.equal(page.parts[0].settings.height, 960);
  assert.equal(page.parts[1].title.length, 90);
  assert.equal(page.parts[1].image, undefined);
  assert.equal(parsePrice(page.parts[2].items[0].meta)?.amount, 2350);
  assert.equal(page.parts[2].items[0].image, undefined);
  const clean = applyOperations(page, {
    note: "",
    ops: [patch("page", ["size="], "edit"), patch("hero", ["spacing=", "image="], "edit")],
  }).design;
  assert.equal(clean.theme.size, undefined);
  assert.equal(clean.parts[1].settings.spacing, undefined);
  for (const key of [
    "image=https://unsafe.test/",
    "height=Infinity",
    "height=-1",
    "height=NaN",
    "style=bad",
    "onclick=",
  ]) {
    assert.throws(() => applyOperations(before, { note: "", ops: [patch("hero", [key])] }));
  }
});
test("validate every typed widget field, aggregate full weeks and repair abbreviated numbers", () => {
  for (const key of extraKinds) {
    if (!metadata[key]) continue;
    const design = start();
    const part = insert(design, key);
    assert.ok(readDesign(design), key);
    part.items[0].meta = key === "clocks" ? "Mars/Olympus" : "not a value";
    assert.equal(readDesign(design), null, key);
  }
  const rows = ["1,2,3,4,5,6,7", "4 6 3 8 5 2 7 = 35", "12k"].map((meta, i) => ({
    title: "Week " + i,
    meta,
    text: "",
    tag: "",
    image: "",
  }));
  const result = applyOperations(null, { ops: [patch("heatmap", [], "add", rows)], note: "" });
  assert.equal(result.design.parts[0].items.length, 15);
  assert.equal(
    result.design.parts[0].items.reduce((n, row) => n + Number(row.meta), 0),
    12063,
  );
});

test("forty deterministic edits leave every daily AI slot available, with two alternative looks per new page", async () => {
  const { db, sql } = sqlite();
  try {
    let generation = 0;
    const run = (prompt: string) =>
      serve(request(prompt), visitor, db, keys, async () => {
        generation++;
        return { provider: "example", edit: directEdit("Add a hero", null)! };
      });
    for (let i = 0; i < 40; i++) {
      const result = await run("Add a quiz; then use the Bauhaus theme");
      assert.equal(result.status, 200);
      const data = await result.json();
      assert.deepEqual(data.usage, { route: "direct", calls: [] });
    }
    assert.equal(generation, 0);
    for (let i = 0; i < 25; i++) {
      const response = await run("Create a warm coffee shop");
      const data = await response.json();
      assert.equal(response.status, 200);
      assert.equal(data.looks.length, 2);
      const versions = [data.design.theme, ...data.looks];
      assert.equal(new Set(versions.map((t) => t.style)).size, 3);
      for (const theme of versions) assert.ok(readDesign({ ...data.design, theme }));
    }
    assert.equal((await run("Give me a record store")).status, 429);
    assert.equal((await run("Add a guestbook")).status, 200);
    assert.equal(generation, 25);
  } finally {
    sql.close();
  }
});

test("provider access errors fail over, refusals stop, explanations and billed failures reach the editor", async () => {
  const { db, sql } = sqlite();
  try {
    const run = (fail: boolean) =>
      serve(request("Create a playful record store"), visitor, db, keys, (input, store, keys, signal) =>
        generate(input, store, keys, signal, async (provider, keys, input, prepared, signal, settle) => {
          if (provider === "openai" && !fail)
            return requestModel(
              provider,
              keys,
              input,
              prepared,
              signal,
              settle,
              async () => new Response(null, { status: 403 }),
            );
          settle({ input: 190, output: 345 });
          if (fail) throw new FluidError("Unable to apply that edit");
          return { provider, edit: directEdit("Add a playlist", null)! };
        }),
      );
    const ok = await run(false);
    assert.equal(ok.status, 200);
    const saved = await ok.json();
    assert.equal(saved.looks.length, 2);
    assert.equal(saved.usage.calls.length, 2);
    assert.equal(saved.usage.calls[0].ok, false);
    assert.equal(saved.usage.calls[1].ok, true);
    const failed = await run(true);
    assert.equal(failed.status, 422);
    const body = await failed.json();
    assert.equal(body.usage.calls.length, 1);
    assert.equal(body.usage.calls[0].ok, false);
    assert.equal(body.usage.calls[0].tokens.input, 190);
    assert.equal(sql.prepare("SELECT count(*) n FROM requests WHERE accepted=1").get()?.n, 2);
    await assert.rejects(
      requestModel(
        "claude",
        keys,
        { prompt: "Create a page", focus: "", design: null },
        prepare("Create a page", null, ""),
        new AbortController().signal,
        () => {},
        async () =>
          Response.json({
            content: [{ type: "text", text: JSON.stringify({ ops: [], note: "Reason for this request" }) }],
          }),
      ),
      /Reason for this request/,
    );
  } finally {
    sql.close();
  }
});
test("usage report distinguishes open reservations, missing samples and measured charges", async () => {
  const { db, sql } = sqlite();
  try {
    const store = new Store(db);
    await store.hold("openai", "build", 9000);
    const report = () => sql.prepare(readFileSync("scripts/fluid-usage.sql", "utf-8")).get()!;
    assert.equal(report().open_holds, 1);
    assert.equal(report().unknown_cost, 1);
    assert.equal(report().known_estimated_usd, null);
    await new Store(db, store.now + 310000).cleanup();
    assert.equal(report().open_holds, 0);
    assert.equal(report().unknown_cost, 1);
    assert.equal(sql.prepare("SELECT charge FROM attempts").get()?.charge, 9000);
  } finally {
    sql.close();
  }
});

test("cart and plan amounts keep prefix and suffix currencies without converting or inventing prices", () => {
  for (const input of ["¥480", "€12.50", "12 kr", "৳1,350", "USD 12", "₹400", "£4"]) {
    assert.equal(formatPrice(parsePrice(input)), input);
  }
  assert.equal(formatPrice(parsePrice("€12.50 / month"), 12), "€150.00");
  assert.equal(formatPrice(parsePrice(undefined)), "—");
  const prices = ["¥480", "€12.50", undefined].map(parsePrice);
  assert.equal(cartTotals(prices, { 0: 2 }), "¥960");
  assert.equal(cartTotals(prices, { 0: 1, 1: 2 }), "¥480 + €25.00");
  assert.equal(cartTotals(prices, { 0: 1, 2: 1 }), "—");
});
test("contrast holds on inverse buttons, field edges and captions for every theme with custom overrides", () => {
  for (const style of styles)
    for (const p of [
      undefined,
      ...palettes,
      { colors: ["#777777", "#787878", "#777777"] },
      { colors: ["#757575", "#121212", "#888888"] },
    ]) {
      const { background, ink } = readableTheme({ style, background: p?.colors[0], ink: p?.colors[1] });
      const surface = surfaceColors(
        background,
        ink,
        p?.colors[2] ??
          direction(style)?.palette[2] ??
          originalPalettes[style as keyof typeof originalPalettes][2],
      );
      for (const bg of [background, surface["--soft"], surface["--wash"]]) {
        for (const fg of [ink, surface["--muted"], surface["--strong"]])
          assert.ok(contrast(fg, bg) >= 4.5, [style, fg, bg].join(" "));
        assert.ok(contrast(surface["--field"], bg) >= 3);
      }
      assert.ok(contrast(surface["--accent-inv"], ink) >= 3);
      assert.ok(contrast(surface["--accent-inv"], surface["--on-accent-inv"]) >= 4.5);
    }
});

test("several additions sharing a position keep the specified editorial order", () => {
  const base = start("Test", "studio");
  insert(base, "hero");
  insert(base, "guestbook");
  const after = (title: string) => patch("article", ["after=hero", "title=" + title]);
  const result = applyOperations(base, { ops: [after("First"), after("Second")], note: "" });
  assert.deepEqual(
    result.design.parts.map((part) => part.title),
    [base.parts[0].title, "First", "Second", base.parts[1].title],
  );
  assert.throws(() => applyOperations(base, { ops: [patch("article", ["after=missing"])], note: "" }));
});

test("price annotations, ISO suffixes and default recipe presentation survive the patch boundary", () => {
  const rows = ["$14.00 · 3 left", "$118 USD", "€7 EUR", "1,300 BDT"].map((meta, i) => ({
    title: "Item " + i,
    meta,
    text: "First edition",
    tag: "Records",
    image: "",
  }));
  const result = applyOperations(null, {
    ops: [patch("products", [], "add", rows), patch("recipe", ["variant=plain"])],
    note: "",
  });
  const [products, recipe] = result.design.parts;
  assert.equal(products.items[0].meta, "$14.00");
  assert.equal(products.items[0].text, "First edition\n\n3 left");
  assert.equal(recipe.settings.variant, undefined);
  const prices = products.items.map((r) => parsePrice(r.meta));
  assert.equal(cartTotals(prices, { 1: 2, 2: 1 }, 10), "$212.40 USD + €6.30 EUR");
  assert.equal(parsePrice("$13 EUR"), undefined);
  assert.equal(parsePrice("CAD 98 USD"), undefined);
  assert.equal(parsePrice("$14.00 · 3 left"), undefined);
});

test("labels stay separate from quantities and tag-only menu groups are folded into rows", () => {
  const row = { title: "", tag: "", meta: "", image: "", text: "" };
  const result = applyOperations(null, {
    note: "",
    ops: [
      patch("menu", [], "add", [
        { ...row, tag: "Coffee" },
        { ...row, title: "House drip", meta: "$3" },
      ]),
      patch("reservation", ["variant=list"], "add", [{ ...row, title: "11:15", meta: "45 min" }]),
      patch("heatmap", [], "add", [{ ...row, title: "Monday", meta: "25 active" }]),
      patch("trend", [], "add", [{ ...row, title: "Jan", meta: "1,205 new subscribers" }]),
    ],
  }).design;
  const [menu, slots, week, line] = result.parts;
  assert.equal(menu.items.length, 1);
  assert.equal(menu.items[0].tag, "Coffee");
  assert.equal(slots.settings.variant, "list");
  assert.equal(week.items[0].meta, "25");
  assert.equal(line.items[0].meta, "1205");
  assert.equal(line.items[0].text, "1,205 new subscribers");
  assert.throws(() =>
    applyOperations(null, {
      note: "",
      ops: [patch("trend", [], "add", [{ ...row, title: "Jan", meta: "75 to 127" }])],
    }),
  );
});

test("a known presentation for another widget falls back without accepting unknown fonts or layouts", () => {
  const ops = [patch("page", ["font=hand"], "edit"), patch("lookbook", ["variant=spine"])];
  const edit = applyOperations(null, { note: "", ops });
  assert.equal(edit.design.theme.heading, "hand");
  assert.equal(edit.design.parts[0].settings.variant, undefined);
  assert.match(edit.note!, /layout/);
  for (const key of ["font=bad", "variant=http://example.org", "variant=unknown"]) {
    assert.throws(() => applyOperations(null, { note: "", ops: [patch("lookbook", [key])] }));
  }
});

test("commercial codes stay distinct from code blocks and checkout instructions", () => {
  for (const text of [
    "FIFTEEN",
    "Enter FIFTEEN at checkout.",
    "Apply FIFTEEN for 15% off",
    "Use code FIFTEEN at checkout.",
    "The code is FIFTEEN.",
    "Promo code: FIFTEEN",
  ])
    assert.equal(couponCode(text), "FIFTEEN");
  for (const text of [
    "Enter your discount at checkout.",
    "Use the code shown above",
    "The code is below",
    "Enter the code at checkout.",
  ])
    assert.equal(couponCode(text), text);
  for (const prompt of [
    "Build a shop with a coupon. The code is FIFTEEN.",
    "Add a promo code to my storefront",
    "Create a product page with a discount code",
  ]) {
    const { choices } = prepare(prompt, null, "page");
    assert.ok(choices.includes("coupon"));
    assert.ok(!choices.includes("code") && !choices.includes("terminal"));
  }
  const both = prepare("A shop with a discount code and a code block for developers", null, "page");
  assert.ok(both.choices.includes("coupon") && both.choices.includes("code"));
});

test("only an unusable first build may use an independent starter with the failed attempt on its receipt", async () => {
  const { db, sql } = sqlite();
  try {
    let requests = 0;
    const prompt =
      "Design a bold streetwear shop in cobalt blue with a filterable product grid, a cart, and a coupon for 15% off. The code is FIFTEEN.";
    const rejected = [patch("products", ["title=Unverified output", "script=invalid"])];
    const run = (ops: unknown[], design: Design | null = null) =>
      serve(request(prompt, design), visitor, db, { CHATGPT_API_KEY: "fake" }, (input, store, keys, signal) =>
        generate(input, store, keys, signal, async (provider, keys, input, prepared, signal, settle) =>
          requestModel(provider, keys, input, prepared, signal, settle, async () => {
            requests++;
            return Response.json({
              usage: { input_tokens: 123, output_tokens: 80 },
              output: [{ content: [{ type: "output_text", text: JSON.stringify({ ops, note: "" }) }] }],
            });
          }),
        ),
      );
    const response = await run(rejected);
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(requests, 1);
    assert.equal(data.provider, "example");
    assert.match(data.note, /built-in example/);
    assert.equal(data.usage.calls.length, 1);
    assert.equal(data.usage.calls[0].ok, false);
    assert.equal(data.usage.calls[0].nanoUSD, 52300);
    const design = readDesign(data.design)!;
    assert.ok(design);
    assert.equal(design.theme.background, "#0847cc");
    assert.equal(design.parts.find((p) => p.kind === "products")?.settings.filter, true);
    assert.equal(design.parts.find((p) => p.kind === "coupon")?.text, "FIFTEEN");
    assert.equal(design.parts.find((p) => p.kind === "coupon")?.title, "Save 15%");
    assert.doesNotMatch(JSON.stringify(data), /Unverified output/);
    assert.equal((await run(rejected, design)).status, 422);
    assert.equal((await run([])).status, 422);
    assert.equal(requests, 3);
    const radio = closestStarter(
      "Make a college radio site with a playlist, genre-filtered gallery and guestbook. Do not add a sidebar.",
    );
    assert.ok(!radio.design.parts.some((p) => p.kind === "sidebar"));
    assert.equal(radio.design.parts.find((p) => p.kind === "gallery")?.settings.filter, true);
  } finally {
    sql.close();
  }
});

test("planner auto alignment removes section overrides without changing the page setting", () => {
  const before = start("The drop", "brutal");
  const hero = insert(before, "hero", {
    settings: { variant: "ticket", align: "left", mobilealign: "right" },
  });
  const edit = applyOperations(before, {
    note: "",
    ops: [
      patch("page", ["align=auto", "mobilealign=auto"], "edit"),
      patch(hero.id, ["align=auto", "mobilealign=auto"], "edit"),
    ],
  });
  assert.equal(edit.design.theme.align, "auto");
  assert.equal(edit.design.theme.mobilealign, undefined);
  assert.deepEqual(readDesign(JSON.parse(JSON.stringify(edit.design)))?.parts[0].settings, {
    variant: "ticket",
  });
  assert.equal(hero.settings.align, "left");
  assert.throws(() =>
    applyOperations(before, { note: "", ops: [patch(hero.id, ["align=unknown"], "edit")] }),
  );
});
