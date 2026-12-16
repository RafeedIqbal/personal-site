import { darkMode } from "./colors.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { insert, start } from "./catalog.ts";
import { kinds, readDesign, type Edit } from "./design.ts";
import { directEdit } from "./edits.ts";
import { images } from "./images.ts";
import { applyOperations, prepare } from "./server/compose.ts";
import { localExamples } from "./server/local-examples.ts";
import { sqlite } from "./server/sqlite.ts";
import { Store, budget, sha256 } from "./server/storage.ts";
import { generate } from "./server/router.ts";
import {
  price,
  Refusal,
  requestModel,
  TemporaryFailure,
  type Input,
  type Provider,
} from "./server/providers.ts";
import { serve } from "./server/service.ts";
import worker from "../../worker/index.ts";

function edit(prompt: string, state?: Edit) {
  const next = directEdit(prompt, state?.design ?? null, state?.focus);
  assert.ok(next, "Expected direct edit for " + prompt);
  return next;
}
const registered = (part: string, set: string[] = []) => ({ op: "add", target: part, set, rows: [] });
const ops = (...ops: unknown[]) => ({ ops, note: "" });
const visitor = "a".repeat(64);
function make(method: string, path: string, body?: unknown) {
  return new Request("https://fluid.example" + path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

test("one page keeps component identity through ten incremental edits, including a restored target", () => {
  let state = edit("Add a navbar");
  const original = structuredClone(state);
  state = edit("Add a sidebar.", state);
  const originalBar = state.design.parts[1];
  state = edit("Make just the navbar 64px tall and navy.", state);
  assert.deepEqual(state.design.parts[0].settings, { background: "#000080", height: 64 });
  assert.deepEqual(state.design.parts[1], originalBar);
  assert.deepEqual(original.design.parts[0].settings, {});
  state = edit("Put the sidebar on the right.", state);
  state = edit("Add a guestbook", state);
  state = edit("Call the guestbook Sign my wall", state);
  state = edit("Use a serif for headings. Keep the body as it is.", state);
  state = edit("Add a gallery", state);
  state = edit("Use three gallery columns on desktop and one on phones.", state);
  const photos = state.design.parts.at(-1)!.items;
  state = edit("Move the second image to the top of the gallery.", state);
  assert.equal(state.design.theme.heading, "serif");
  assert.equal(state.design.theme.body, undefined);
  assert.equal(state.design.parts[1].settings.side, "right");
  assert.equal(state.design.parts[2].title, "Sign my wall");
  assert.equal(state.design.parts[3].settings.columns, 3);
  assert.equal(state.design.parts[3].settings.mobile, 1);
  assert.deepEqual(state.design.parts[3].items, [photos[1], photos[0], ...photos.slice(2)]);
  state = edit("Remove the sidebar.", state);
  assert.ok(!state.design.parts.some((p) => p.kind === "sidebar"));
  const resumed: Edit = JSON.parse(JSON.stringify(edit("Make the navbar teal and 88px high", state)));
  const navy = edit("Make it navy", resumed);
  assert.deepEqual(navy.design.parts[0].settings, { height: 88, background: "#000080" });
  assert.throws(() => edit("Make it navy", navy), /already/);
  assert.throws(() => edit("Make it larger", { ...state, focus: "page" }), /Which part/);
});
test("approved substitutes keep the source gallery and explanatory note", () => {
  const initial = edit("Add a gallery.");
  const slide = edit("Make this a 3D carousel.", initial);
  assert.deepEqual(slide.design.parts[0].items, initial.design.parts[0].items);
  assert.match(slide.note!, /3D/);
  assert.equal(slide.design.parts[0].settings.variant, "slider");
  const pages = edit("Add separate Home, Gallery and Guestbook pages");
  assert.deepEqual(
    pages.design.parts.map((p) => p.kind),
    ["navbar", "hero", "gallery", "guestbook"],
  );
  assert.match(pages.note!, /one page/);
  assert.match(edit("Add a form that sends email to an external service").note!, /doesn’t send/);
  assert.match(edit("Use the font Rosy Custom Sans", initial).note!, /built-in/);
  assert.equal(edit("Use a wide coastal photograph for the hero", initial).design.parts[0].image, "cove");
  const dark = edit("Switch to dark mode but keep the header white.", pages);
  assert.equal(dark.design.theme.style, pages.design.theme.style);
  assert.ok(darkMode(dark.design.theme));
  assert.equal(dark.design.parts[0].settings.background, "#ffffff");
});
test("every v1 part validates and its static assets resolve", () => {
  for (const kind of kinds) {
    const d = start();
    insert(d, kind);
    assert.ok(readDesign(d), kind);
  }
  for (const asset of Object.values(images)) {
    assert.ok(asset.alt && asset.width && asset.height && asset.tags);
    assert.ok(existsSync("public" + asset.src), asset.src);
  }
});
test("a whole candidate must validate, including IDs, keys, version and embedded assets", () => {
  const before = edit("Add a navbar").design;
  const copy = structuredClone(before);
  for (const broken of [
    registered("unknown"),
    registered("hero", ["image=https://invalid.test/p.jpg"]),
    registered("form", ["action=send"]),
    registered("hero", ["background=url(bad)"]),
    registered("hero", ["width=-1"]),
    registered("hero", ["__proto__=x"]),
    { ...registered("missing"), op: "remove" },
    { ...registered("navbar"), op: "move", set: ["before=navbar"] },
    { ...registered("hero"), events: { click: "bad" } },
    registered("hero", ["variant=unknown"]),
  ]) {
    assert.throws(() => applyOperations(before, ops(registered("gallery"), broken)));
    assert.deepEqual(before, copy);
  }
  assert.equal(readDesign({ ...before, version: 2 }), null);
  assert.equal(readDesign({ ...before, parts: [...before.parts, ...before.parts] }), null);
  assert.equal(readDesign({ ...before, parts: [{ ...before.parts[0], children: ["navbar"] }] }), null);
  assert.equal(readDesign({ ...before, prompts: ["private"] }), null);
  const result = applyOperations(before, ops(registered("article", ["title=<strong>Still text</strong>"])));
  assert.equal(result.design.parts[1].title, "<strong>Still text</strong>");
  assert.deepEqual(before, copy);
});
test("structured request uses a relevant subset, no stored history, no unrelated item content", () => {
  const d = start();
  insert(d, "hero", { text: "Hidden editorial body" });
  insert(d, "guestbook");
  const task = prepare("Rewrite guestbook copy", d, "guestbook");
  assert.ok(task.choices.includes("guestbook"));
  assert.ok(!task.choices.includes("calculator"));
  assert.doesNotMatch(task.input, /Hidden editorial body/);
  assert.ok(prepare("Timetable for a kiln workshop", null, "").choices.includes("schedule"));
  assert.throws(() => applyOperations(null, ops(registered("calculator")), task.choices));
});
test("direct edits skip providers, transient attempts settle separately, and refusals stop", async () => {
  const { db, sql } = sqlite();
  const store = new Store(db);
  const keys = { CLAUDE_API_KEY: "mock", CHATGPT_API_KEY: "mock" };
  const signal = new AbortController().signal;
  const input: Input = { prompt: "Build a design studio website", design: null, focus: "" };
  const calls: Provider[] = [];
  const request: typeof requestModel = async (provider, keys, input, prepared, signal, settle) => {
    calls.push(provider);
    settle({ input: 1000, output: 500 });
    if (calls.length === 1) throw new TemporaryFailure();
    return { provider, edit: edit("Add a navbar") };
  };
  await generate({ ...input, prompt: "Add a navbar." }, store, keys, signal, request);
  assert.equal(calls.length, 0);
  const result = await generate(input, store, keys, signal, request);
  assert.equal(new Set(calls).size, 2);
  assert.equal(result.provider, calls[1]);
  assert.deepEqual(
    sql
      .prepare("SELECT charge FROM attempts")
      .all()
      .map((r) => r.charge),
    [350000, 350000],
  );
  let refusals = 0;
  await assert.rejects(
    generate(input, store, keys, signal, async () => {
      refusals++;
      throw new Refusal();
    }),
    Refusal,
  );
  assert.equal(refusals, 1);
  for (const provider of ["openai", "claude"] as const) {
    const response =
      provider === "openai" ? { output: [{ content: [{ type: "refusal" }] }] } : { stop_reason: "refusal" };
    await assert.rejects(
      requestModel(
        provider,
        keys,
        input,
        prepare(input.prompt, null, ""),
        signal,
        () => {},
        async () => Response.json(response),
      ),
      Refusal,
    );
  }
  sql.close();
});
test("anonymous reservation is atomic, released on failure, across creations and resets at UTC midnight", async () => {
  const { db, sql } = sqlite();
  const store = new Store(db, Date.parse("2026-12-14T23:59:59Z"));
  const ids = Array.from({ length: 32 }, () => crypto.randomUUID());
  const results = await Promise.allSettled(ids.map((id) => store.reserve(visitor, id)));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 25);
  await assert.rejects(store.reserve(visitor, ids[0]), /already/);
  await store.finish(visitor, ids[0], false);
  await store.reserve(visitor, "another");
  for (const id of ids.slice(1, 25)) await store.finish(visitor, id, true);
  await store.finish(visitor, "another", true);
  await assert.rejects(store.reserve(visitor, "more"), /25/);
  await new Store(db, store.now + 2000).reserve(visitor, "tomorrow");
  await store.reserve("b".repeat(64), "someone-else");
  sql.close();
});
test("provider holds cannot oversubscribe, timed-out charges stay reserved, grants reset separately", async () => {
  const { db, sql } = sqlite();
  const store = new Store(db, Date.parse("2026-12-14"));
  const { limit } = budget("openai", store.now);
  assert.equal(limit, 139.5e9);
  assert.equal(budget("openai", Date.parse("2027-01-08")).limit, 180e9);
  assert.equal(budget("claude", store.now).limit, 180e9);
  assert.equal(budget("jev", store.now).limit, 5e9);
  assert.equal(price("jev", { input: 1e6, output: 20 }), 0.042e9);
  const held = await store.hold("openai", "build", limit);
  assert.ok(held);
  await store.settle(held, null, 20000, false);
  assert.equal(await store.hold("openai", "edit", 1), null);
  const other = await store.hold("claude", "build", 10000);
  assert.ok(other);
  await store.settle(other, 123, 800, true);
  assert.equal((await store.metrics("claude", "build")).used, 123);
  sql.close();
});
test("valid editing responses count once, failed and malformed submissions do not", async () => {
  const { db, sql } = sqlite();
  const input = { prompt: "Add a guestbook", design: null, focus: "", id: crypto.randomUUID() };
  const run = (b: unknown) => serve(make("POST", "/edit", b), visitor, db, {}, localExamples);
  assert.equal((await run({ ...input, token: "bad" })).status, 400);
  assert.equal((await run(input)).status, 200);
  assert.equal((await run(input)).status, 409);
  assert.equal((await run({ ...input, id: crypto.randomUUID(), prompt: "Remove the navbar" })).status, 422);
  assert.equal(sql.prepare("SELECT count(*) as n FROM requests").get()!.n, 1);
  const signal = new AbortController();
  signal.abort();
  const request = new Request(make("POST", "/edit", { ...input, id: crypto.randomUUID() }), {
    signal: signal.signal,
  });
  await serve(request, visitor, db, {}, localExamples);
  assert.equal(sql.prepare("SELECT count(*) as n FROM requests").get()!.n, 1);
  sql.close();
});
test("customized examples use the pictured design as the starting point for direct and creative changes", async () => {
  const { db, sql } = sqlite();
  let plans = 0;
  const request = (prompt: string) =>
    serve(
      make("POST", "/edit", { prompt, id: crypto.randomUUID(), design: null, focus: "" }),
      visitor,
      db,
      {},
      async (job) => {
        plans++;
        assert.equal(job.prompt, "make it a jazz club with event names inspired by the moon");
        assert.equal(job.focus, "page");
        assert.equal(job.design?.name, "Afterglow");
        assert.ok(job.design.parts.some((p) => p.kind === "sequencer"));
        return { edit: edit("Add a schedule", { design: job.design, focus: "page" }), provider: "example" };
      },
    );
  const start = "Start with the Vaporwave example";
  const first = await request(start + ", add a guestbook");
  assert.equal(first.status, 200);
  const page = await first.json();
  assert.equal(page.design.name, "Afterglow");
  assert.equal(page.focus, "page");
  assert.equal(page.usage.route, "direct");
  assert.ok(page.design.parts.some((p: { kind: string }) => p.kind === "guestbook"));
  assert.equal(plans, 0);
  const custom = await request(start + ", but make it a jazz club with event names inspired by the moon");
  assert.equal(custom.status, 200);
  assert.equal(plans, 1);
  const data = await custom.json();
  assert.equal(data.design.theme.style, "vapor");
  assert.ok(data.design.parts.some((p: { kind: string }) => p.kind === "schedule"));
  sql.close();
});

test("a lost response replays only the same edit, without saving plaintext or billing twice", async () => {
  const { db, sql } = sqlite();
  const input = {
    id: crypto.randomUUID(),
    recovery: "c".repeat(64),
    prompt: "Design a waterfront record shop",
    design: null,
    focus: "",
  };
  let generations = 0;
  const run = (body: unknown, current = visitor) =>
    serve(make("POST", "/edit", body), current, db, {}, async (task) => {
      generations++;
      assert.equal("recovery" in task, false);
      return {
        edit: edit("Add a hero"),
        provider: "openai",
        calls: [
          {
            provider: "openai",
            model: "example",
            ok: true,
            tokens: { input: 6, output: 3 },
            nanoUSD: 9,
            ms: 5,
          },
        ],
      };
    });
  try {
    const first = await run(input);
    assert.equal(first.status, 200);
    const stored = JSON.stringify(sql.prepare("SELECT * FROM edit_replies").all());
    assert.doesNotMatch(stored, /Welcome home|waterfront|openai/);
    assert.ok(!stored.includes(input.recovery));
    // The lost response may have included the first session cookie.
    const retried = await run(input, "d".repeat(64));
    assert.equal(retried.status, 200);
    assert.deepEqual(await retried.json(), await first.json());
    assert.equal((await run({ ...input, recovery: "f".repeat(64) })).status, 409);
    assert.equal((await run({ ...input, prompt: "A totally different page" })).status, 409);
    assert.equal(sql.prepare("SELECT count(*) as n FROM requests").get()!.n, 1);
    const future = new Store(db, Date.now() + 300_001);
    assert.equal(await future.recall(input.id), undefined);
    await future.cleanup();
    assert.equal(sql.prepare("SELECT count(*) as n FROM edit_replies").get()!.n, 0);
    assert.equal((await run(input)).status, 409);
    const direct = { ...input, id: crypto.randomUUID(), prompt: "Add a sidebar" };
    assert.deepEqual(await (await run(direct)).json(), await (await run(direct)).json());
    assert.equal(sql.prepare("SELECT count(*) as n FROM edit_replies").get()!.n, 0);
    assert.equal(generations, 1);
    const busy = { ...input, id: crypto.randomUUID() };
    await new Store(db).reserve(visitor, busy.id);
    assert.equal((await run(busy)).status, 425);
    assert.equal(generations, 1);
  } finally {
    sql.close();
  }
});

test("seed publication retry, creator deletion, independent versions, privacy and tombstones", async () => {
  const { db, sql } = sqlite();
  const token = "1".repeat(64);
  const first = { id: "b".repeat(32), proof: await sha256(token), design: edit("Add a gallery").design };
  const path = "/seeds/" + first.id;
  const run = (method: string, path: string, body?: unknown) =>
    serve(make(method, path, body), visitor, db, {});
  for (let i = 0; i < 2; i++) assert.equal((await run("POST", "/seeds", first)).status, 200);
  assert.equal((await run("POST", "/seeds", { ...first, design: edit("Add a sidebar").design })).status, 409);
  assert.equal((await run("POST", "/seeds", { ...first, id: "c".repeat(32) })).status, 200);
  const view = await run("GET", path);
  assert.match(view.headers.get("Cache-Control")!, /no-store/);
  assert.deepEqual(await view.json(), { design: first.design });
  assert.equal((await run("DELETE", path, { token: "0".repeat(64) })).status, 403);
  assert.equal((await run("GET", path)).status, 200);
  for (let i = 0; i < 2; i++) assert.equal((await run("DELETE", path, { token })).status, 200);
  assert.equal((await run("GET", path)).status, 404);
  assert.equal((await run("POST", "/seeds", first)).status, 409);
  assert.equal((await run("GET", "/seeds/" + "c".repeat(32))).status, 200);
  assert.equal(sql.prepare("SELECT snapshot FROM seeds WHERE id=?").get(first.id)!.snapshot, null);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM requests").get()!.n, 0);
  assert.equal((await worker.fetch(make("GET", path), { DB: db, FLUID_WORKER_KEY: "fake" })).status, 403);
  sql.close();
});

test("a photo edit only changes the requested reference, crop or order", () => {
  const initial = edit("Add a gallery");
  const hero = edit("Use a forest picture for the hero", initial);
  assert.equal(hero.design.parts[0].image, "mist");
  const items = hero.design.parts[1].items;
  const swap = edit("Swap the first two images in the gallery", hero);
  assert.deepEqual(swap.design.parts[1].items, [items[1], items[0], ...items.slice(2)]);
  const replaced = edit("Replace the second photo with a coastal shot", swap);
  assert.deepEqual(replaced.design.parts[1].items[1], { ...items[0], image: "cove" });
  const crop = edit("Make the gallery portrait crop", replaced);
  assert.equal(crop.design.parts[1].settings.crop, "portrait");
  const pattern = edit("Use a star pattern for the background", crop);
  assert.equal(pattern.design.theme.pattern, "stars");
  assert.deepEqual(pattern.design.parts, crop.design.parts);
  const mobile = edit("Use 2 columns on mobile for the gallery", pattern);
  assert.equal(mobile.design.parts[1].settings.mobile, 2);
  assert.equal(mobile.design.parts[1].settings.columns, undefined);
  assert.deepEqual(initial.design.parts[0].items, items);
});

test("prose encoded as titled rows becomes plain paragraphs. Other fields are still checked", () => {
  const article = {
    ...registered("article", ["title=The station"]),
    rows: [{ title: "In the beginning", text: "It started with a red phone.", image: "", tag: "", meta: "" }],
  };
  const result = applyOperations(null, ops(article));
  assert.equal(result.design.parts[0].text, "In the beginning\n\nIt started with a red phone.");
  assert.throws(() =>
    applyOperations(null, ops({ ...article, rows: [{ ...article.rows[0], image: "https://example.org" }] })),
  );
  for (const operation of [
    registered("calculator", ["variant=grid"]),
    registered("hero", ["sticky=true"]),
    registered("form", ["crop=wide"]),
  ]) {
    assert.throws(() => applyOperations(null, ops(operation)));
  }
  const design = start();
  insert(design, "dashboard", { items: [] });
  assert.equal(readDesign(design), null);
});

test("the original preview snapshot keeps its component versions, crops and artwork after catalog changes", () => {
  const first = JSON.parse(readFileSync("lib/fluid/fixtures/night-dial-v1.json", "utf8"));
  const design = readDesign(first);
  assert.deepEqual(design, first);
  const digest = (src: string) =>
    createHash("sha256")
      .update(readFileSync("public" + src))
      .digest("hex");
  assert.equal(digest(images.tape.src), "ccaff82aa103a6fdcb999f6c988932862887ff5810a6f03895b8ba5152bdad46");
  assert.equal(digest(images.bloom.src), "9d7dc558680fc5dd577331a4db9f46cddd8323e46bf1d701c47278d1eae45717");
  const fork = edit("Use a ceramic image for the hero", { design: design!, focus: "page" });
  assert.equal(fork.design.parts[1].image, "vessels");
  assert.equal(design!.parts[1].image, "tape");
  assert.equal(design!.parts[2].settings.crop, "square");
});

test("button actions are local and never accept external, missing or circular destinations", () => {
  const base = edit("Add a gallery");
  const next = edit("Add a button that links to the gallery", base);
  const button = next.design.parts.at(-1)!;
  assert.equal(button.kind, "button");
  assert.equal(button.settings.destination, "gallery");
  assert.throws(() => edit("Remove the gallery", next), /leads here/);
  for (const id of ["button", "article-9", "https://example.com", "javascript:alert(1)"]) {
    assert.throws(() =>
      applyOperations(base.design, ops(registered("button", ["variant=jump", "destination=" + id]))),
    );
  }
  const label = edit("Rename the button to Open photos", next);
  const blue = edit("Make the button navy", label);
  assert.equal(blue.design.parts.at(-1)?.settings.background, "#000080");
  assert.equal(blue.design.parts.at(-1)?.title, "Open photos");
  const inline = edit('Change the button to reveal "Hello"', blue);
  assert.equal(inline.design.parts.at(-1)?.settings.destination, undefined);
  assert.equal(inline.design.parts.at(-1)?.text, "Hello");
  const retargeted = edit("Point the button to the gallery", inline);
  assert.equal(retargeted.design.parts.length, 2);
  assert.deepEqual(retargeted.design.parts[1].settings, blue.design.parts[1].settings);
  assert.equal(retargeted.design.parts[1].title, "Open photos");
});

test("a journal leads with writing when an existing creation also has a guestbook", () => {
  const page = start("The Wire", "journal");
  insert(page, "navbar");
  const wall = insert(page, "guestbook");
  insert(page, "article", { title: "One" });
  insert(page, "article", { title: "Two" });
  assert.deepEqual(
    page.parts.map((part) => part.title),
    ["Home", "One", "Two", wall.title],
  );
  assert.equal(page.parts.at(-1), wall);
});
