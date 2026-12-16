import { amount, hundredths, workspaceRequest, initialTask, initialTasks } from "./workspace.ts";
import { mapRows } from "./rowKeys.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { insert, start } from "./catalog.ts";
import { kinds, styles, variants, readDesign, type Kind } from "./design.ts";
import { modeGallery, modesFor, modeLabel, currentMode, canShow } from "./modes.ts";
import { contrast, palette, readableTheme } from "./colors.ts";
import { direction, displayTheme, hasEdition, styleNames, heroLayouts, motifFor } from "./directions.ts";
import { trials, viewPrompt } from "./trials.ts";
import { trialCommand, addCommand, labelFor, suggestions } from "./suggestions.ts";
import { directEdit, namedStyle } from "./edits.ts";
import { applyOperations, prepare, coverOptions } from "./server/compose.ts";
import { closestStarter } from "./server/alternative.ts";
import { starterBrief, communityExample } from "./server/starter.ts";
import { localExamples } from "./server/local-examples.ts";
import { sqlite } from "./server/sqlite.ts";
import { Store } from "./server/storage.ts";
import { themeCandidates } from "./server/brief.ts";

test("the component count excludes modes and covers, and variants exceed 500 even without defaults", () => {
  const names = new Set(kinds.map(labelFor));
  assert.equal(names.size, kinds.length);
  assert.ok(names.size >= 300);
  assert.deepEqual(new Set(Object.keys(variants)), new Set(kinds));
  const nonHero = kinds.filter((kind) => kind !== "hero");
  const entries = new Set(modeGallery.map(({ kind, mode }) => kind + "-" + mode));
  assert.equal(entries.size, modeGallery.length);
  assert.ok(entries.size - nonHero.length >= 500);
  for (const k of nonHero) {
    const modes = modesFor(k);
    assert.ok(modes.length >= 2, k);
    for (const mode of modes) assert.ok(entries.has(k + "-" + mode), k);
  }
  assert.deepEqual(modesFor("hero"), heroLayouts);
  for (const id of heroLayouts) assert.ok(!entries.has("hero-" + id));
});

test("every advertised mode round trips through the typed add and change commands", () => {
  for (const k of kinds) {
    const page = start("Studio", "studio");
    const section = insert(page, k);
    if (k === "button") insert(page, "article");
    for (const mode of modesFor(k)) {
      const name = k === "hero" ? modeLabel(mode, "hero").toLowerCase() : mode;
      const add = addCommand(k) + " in " + name + " view";
      if (canShow(null, undefined, mode)) {
        const created = directEdit(add, null)?.design;
        assert.equal(created?.parts[0].kind, k, add);
        assert.equal(created?.parts[0].settings.variant, mode, add);
        assert.ok(readDesign(created));
      } else {
        assert.equal(mode, "jump");
        assert.throws(() => directEdit(add, null), /another section/);
      }
      const prompt =
        k === "hero" ? "Make the hero layout " + name : "Make the " + labelFor(k) + " variant " + mode;
      const changed = directEdit(prompt, page, section.id)?.design;
      assert.ok(changed, prompt);
      const next = changed.parts.find((p) => p.id === section.id)!;
      assert.equal(currentMode(changed, next), mode, prompt);
      assert.equal(next.settings.variant, mode, prompt);
      assert.deepEqual(next.items, section.items, prompt);
      assert.equal(next.kind, k);
      assert.ok(readDesign(changed));
    }
  }
});

test("every theme has a unique combination of typography, texture, navigation and composition without colors", () => {
  const covers = new Set<string>();
  const signatures = new Map<string, string>();
  for (const style of styles) {
    const theme = direction(style);
    const design = start("One design", style);
    const visual = displayTheme(design);
    const { background, ink } = readableTheme(visual);
    const defaults = palette(visual);
    const head = visual.heading ?? defaults[3],
      body = visual.body ?? defaults[4],
      pattern = visual.pattern ?? defaults[5];
    assert.ok(contrast(background, ink) >= 4.5, style);
    const hero = insert(design, "hero", { image: "cove" });
    const nav = insert(design, "navbar");
    covers.add(currentMode(design, hero));
    const config = [
      head,
      body,
      pattern,
      theme?.treatment,
      currentMode(design, hero),
      currentMode(design, nav),
      motifFor(style),
    ].join("/");
    assert.equal(signatures.get(config), undefined, style + " resembles " + signatures.get(config));
    signatures.set(config, style);
    const label = "Use the " + styleNames[style] + " theme";
    assert.equal(namedStyle(label), style, label);
    assert.equal(themeCandidates(label)[0], style, label);
  }
  assert.deepEqual(covers, new Set(heroLayouts));
  assert.ok(signatures.size >= 200);
  assert.ok(new Set(heroLayouts.map((id) => modeLabel(id, "hero"))).size >= 75);
});

test("the renderer leaves legacy seed typography intact even when a view changes", () => {
  const saved = start("Old event", "night");
  const hero = insert(saved, "hero");
  assert.equal(displayTheme(saved).heading, "syne");
  delete saved.edition;
  assert.equal(hasEdition(saved), false);
  assert.equal(displayTheme(saved).heading, undefined);
  const changed = directEdit("Make the hero layout open book", saved, hero.id)!.design;
  assert.equal(changed.edition, undefined);
  assert.equal(displayTheme(changed).heading, undefined);
  assert.equal(readDesign({ ...changed, edition: "custom" }), null);
});

test("classic covers change only for new pages, and explicit layout still wins", () => {
  for (const [style, legacy, atlas] of [
    ["candy", "split", "porthole"],
    ["poster", "split", "poster"],
    ["spa", "float", "inset"],
    ["toy", "stamp", "splitter"],
  ] as const) {
    const d = start("View", style);
    const hero = insert(d, "hero", { image: "cup" });
    assert.equal(currentMode(d, hero), atlas);
    delete d.edition;
    assert.equal(currentMode(d, hero), legacy);
    hero.settings.variant = "stack";
    assert.equal(currentMode(d, hero), "stack");
  }
});

test("free-form briefs offer relevant tools and a short menu of hero layouts", () => {
  const jobs: [string, Kind][] = [
    ["Plan my team's week", "workspace"],
    ["Track my billable hours", "timesheet"],
    ["An app for my music theory lessons", "eartrainer"],
    ["A desktop app with a file explorer", "treepicker"],
    ["A distraction-free app for drafting a novel", "writing"],
    ["Create a local discussion space for my neighbors", "forum"],
    ["A fresh tool for drawing geometric patterns", "symmetry"],
    ["A weekend visit by train", "railboard"],
    ["Interactive logic riddles", "lights"],
    ["A shop for rare books", "checkout"],
    ["A dashboard for daily shipments", "stockroom"],
    ["A darkroom for my travel photography", "duotone"],
  ];
  for (const [request, kind] of jobs) {
    const { choices, instructions } = prepare(request, null, "");
    assert.ok(choices.includes(kind), request + " needs " + kind);
    assert.ok(choices.length <= 28);
    assert.ok(instructions.length < 12000);
    assert.ok(!instructions.includes(heroLayouts.join("/")));
  }
  for (const id of heroLayouts) {
    const menu = coverOptions("Use a " + modeLabel(id, "hero") + " hero layout", ["studio"], null);
    assert.ok(menu.includes(id), id);
    assert.ok(menu.length <= 13, id);
  }
});

test("changing the presentation targets a single workspace and retains its rows", () => {
  const original = start("Street fair", "lantern");
  const left = insert(original, "workspace");
  const right = insert(original, "workspace");
  const command = "Make the live workspace variant calendar";
  assert.throws(() => directEdit(command, original), /Select the section/);
  const updated = directEdit(command, original, right.id)!.design;
  assert.deepEqual(updated.parts[0], left);
  assert.equal(updated.parts[1].settings.variant, "calendar");
  assert.equal(right.settings.variant, undefined);
  const patch = {
    op: "edit",
    target: right.id,
    set: ["variant=list", "scope=mine", "density=compact"],
    rows: [],
  };
  const final = applyOperations(updated, { ops: [patch], note: "" }).design;
  assert.equal(final.parts[1].settings.density, "compact");
  assert.equal(final.parts[1].settings.scope, "mine");
  assert.equal(final.parts[1].settings.variant, "list");
  assert.deepEqual(final.parts[1].items, right.items);
  assert.deepEqual(final.parts[0], left);
  assert.ok(suggestions("variant cal", final, right.id).some((opt) => opt.text === command));
});

test("the live app ideas use the local interpreter and keep the running section intact", () => {
  for (const [kind] of trials) {
    const command = trialCommand(kind);
    const first = directEdit(command, null);
    assert.ok(first, command);
    assert.deepEqual(
      first.design.parts.map((p) => p.kind),
      [kind],
    );
    const part = first.design.parts[0];
    for (const mode of modesFor(kind)) {
      if (mode === currentMode(first.design, part)) continue;
      const text = viewPrompt(mode);
      const changed = directEdit(text, first.design, first.focus);
      assert.ok(changed, command + " → " + text);
      assert.deepEqual(changed.design.parts, [{ ...part, settings: { ...part.settings, variant: mode } }]);
    }
  }
});

test("app requests in everyday language start with the activity in both planning and offline examples", async () => {
  const cases: [string, Kind][] = [
    ["Plan my team’s week", "workspace"],
    ["I need a workspace to manage my team's tasks", "workspace"],
    ["Make a dark project workspace in list view", "workspace"],
    ["Give me an app for managing tasks", "workspace"],
    ["Create a to-do app", "workspace"],
    ["Create an app to track my hours", "timesheet"],
    ["Build a dark app for writers", "writing"],
    ["Give me a space-themed app for writing short stories", "writing"],
    ["Create a weekly meal planner", "weekly"],
    ["I need a tool to plan my day", "daybook"],
    ["I need an interactive dashboard to track expenses", "budget"],
    ["A photo editor with adjustable exposure and contrast", "darkroom"],
    ["Make a generative art playground", "spirograph"],
    ["A handy tool to estimate a project", "estimate"],
    ["Make a music app where I can play different instruments", "drumkit"],
  ];
  const { db, sql } = sqlite();
  try {
    for (const [prompt, kind] of cases) {
      const { choices, instructions } = prepare(prompt, null, "");
      assert.ok(choices.includes(kind), prompt);
      assert.match(instructions, /working interface/, prompt);
      const { edit } = await localExamples(
        { prompt, design: null, focus: "" },
        new Store(db),
        {},
        new AbortController().signal,
      );
      assert.equal(edit.design.parts[0].kind, kind, prompt);
      if (prompt.includes("list view")) assert.equal(edit.design.parts[0].settings.variant, "list");
      assert.ok(readDesign(edit.design));
    }
    assert.doesNotMatch(
      prepare("A landing page for a project management app", null, "").instructions,
      /working interface/,
    );
  } finally {
    sql.close();
  }
});

test("workload projections and filters change presentation without rewriting the source", () => {
  const d = directEdit("Try the task demo", null)!.design;
  for (const [prompt, by] of [
    ["Show team workload", "owner"],
    ["Add a live task chart", "owner"],
    ["Show progress by status", "status"],
    ["Chart tasks by day", "day"],
    ["Show a chart of our tasks by due date", "day"],
    ["Plot my tasks by owner", "owner"],
  ]) {
    const preview = directEdit(prompt, d)!.design;
    assert.equal(preview.parts[0].settings.breakdown, by, prompt);
    assert.equal(preview.parts.length, 1);
    assert.equal(preview.parts[0].id, d.parts[0].id);
    assert.deepEqual(preview.parts[0].items, d.parts[0].items);
    const hide = directEdit("Hide workload chart", preview)!.design;
    assert.equal(hide.parts[0].settings.breakdown, undefined);
  }
  const plain = start();
  const item = insert(plain, "calculator");
  item.settings.breakdown = "owner";
  assert.equal(readDesign(plain), null);
});

test("short aesthetic requests keep the app and leave longer briefs for the planner", () => {
  const page = directEdit("Add a navbar then add a sidebar then add a guestbook", null)!.design;
  for (const [command, style] of [
    ["Give me a 90s-esque website", "orbital"],
    ["Make it ’90s", "orbital"],
    ["Make it look like the nineties", "orbital"],
    ["Make it retro", "orbital"],
    ["Make this feel more minimalist", "index"],
    ["Make the app cyberpunk", "cyber"],
    ["Give me an art deco feel", "gold"],
    ["Use a synthwave style", "vapor"],
  ]) {
    const changed = directEdit(command, page)!.design;
    assert.equal(changed.theme.style, style, command);
    assert.deepEqual(changed.parts, page.parts);
  }
  assert.equal(directEdit("Make it 90s and add a wall of photographs", page), null);
  assert.equal(directEdit("Give me a 90s-esque website for a community garden", null), null);
});

test("a prompt can add a private measure and reproject the same tasks without replacing data", () => {
  const base = directEdit("Try the task demo", null)!.design;
  for (const [prompt, measure] of [
    ["Add time estimates", "hours"],
    ["Give me estimates", ""],
    ["Track story points", "points"],
    ["Add a cost field to each task", "cost"],
    ["Track per-task hours", "hours"],
    ["Show estimated hours", "hours"],
    ["Add budget to all tasks", "cost"],
  ]) {
    if (!measure) {
      assert.equal(workspaceRequest(prompt), undefined);
      continue;
    }
    const next = directEdit(prompt, base)!.design;
    assert.equal(next.parts[0].settings.measure, measure, prompt);
    assert.deepEqual(next.parts[0].items, base.parts[0].items);
    assert.equal(next.parts[0].id, base.parts[0].id);
    const hidden = directEdit("Hide " + measure, next)!.design;
    assert.equal(hidden.parts[0].settings.measure, undefined);
  }
  const hours = directEdit("Chart hours by person then group tasks by owner", base)!.design;
  const { measure, grouping, breakdown } = hours.parts[0].settings;
  assert.deepEqual([measure, grouping, breakdown], ["hours", "owner", "owner"]);
  const calendar = directEdit("group my tasks by due date", hours)!.design;
  assert.equal(calendar.parts[0].settings.variant, "calendar");
  const costs = directEdit("Chart costs by day", calendar)!.design;
  assert.equal(costs.parts[0].settings.measure, "cost");
  assert.equal(costs.parts[0].settings.breakdown, "day");
  assert.deepEqual(costs.parts[0].items, base.parts[0].items);
  const points = directEdit("Chart points by status", costs)!.design;
  const back = directEdit("Group tasks by status", points)!.design;
  assert.equal(back.parts[0].settings.grouping, "status");
  assert.equal(back.parts[0].settings.variant, "board");
  assert.equal(back.parts[0].settings.measure, "points");
  const projected = applyOperations(base, {
    ops: [
      {
        op: "edit",
        target: base.parts[0].id,
        set: ["measure=cost", "breakdown=status", "grouping=owner"],
        rows: [],
      },
    ],
    note: "",
  });
  assert.equal(projected.design.parts[0].settings.measure, "cost");
  assert.equal(projected.design.parts[0].settings.grouping, "owner");
  assert.deepEqual(projected.design.parts[0].items, base.parts[0].items);
  const d = start();
  insert(d, "calculator").settings.measure = "hours";
  assert.equal(readDesign(d), null);
  for (const prompt of [
    "add an hours section",
    "add opening hours",
    "add a cost breakdown",
    "add an hours chart to my dashboard",
    "show hours and a map",
  ]) {
    assert.equal(workspaceRequest(prompt), undefined, prompt);
  }
});
test("task hours and cost totals retain decimal precision and reject invalid values", () => {
  assert.equal(amount(hundredths(".1")! + hundredths("0,20")!, "cost"), "$0.30");
  assert.equal(amount(hundredths("1.5")!, "hours"), "1.5 h");
  assert.equal(amount(100004555, "cost"), "$1,000,045.55");
  assert.equal(amount(250040, "points"), "2,500.4 pt");
  assert.equal(hundredths(""), 0);
  assert.equal(hundredths("0."), 0);
  assert.equal(hundredths("999999.99"), 99999999);
  for (const invalid of ["1.239", "-2", "1000000", "NaN", "1e8", ".", "3+2", "0x10", "1,00.0"])
    assert.equal(hundredths(invalid), null);
});

test("a generated workspace can supply initial values without relabeling them in a later view", () => {
  const t = initialTask(
    { title: "Inspect the telescope", text: "Owner: Mara", tag: "Done", meta: "Mon · 1 h" },
    4,
  );
  assert.deepEqual(t, {
    title: "Inspect the telescope",
    owner: "Mara",
    stage: 2,
    day: 0,
    hours: "1",
  });
  const other = initialTask(
    {
      title: "Call for volunteers",
      text: "Ira",
      tag: "In progress",
      meta: "Thursday · 1.5 hrs · $1,000.20 · 4 pts",
    },
    0,
  );
  assert.equal(other.day, 3);
  assert.equal(other.stage, 1);
  assert.equal(other.hours, "1.5");
  assert.equal(other.cost, "1000.20");
  assert.equal(other.points, "4");
  const blank = initialTask({ title: "Meet the group", tag: "Incomplete", meta: "Tue · 12:00" }, 0);
  assert.equal(blank.stage, 0);
  assert.equal(blank.day, 1);
  assert.equal(blank.hours, undefined);
});

test("task keys survive a row insertion and distinguish repeated titles and punctuation", () => {
  const rows = [{ title: 'Hang "lanterns" 🌙' }, { title: "Hang lanterns" }, { title: 'Hang "lanterns" 🌙' }];
  const first = initialTasks(rows);
  const second = initialTasks([{ title: "Register crew" }, rows[1], rows[0], rows[2]]);
  assert.equal(second[2].key, first[0].key);
  assert.equal(second[1].key, first[1].key);
  assert.equal(new Set(second.map((t) => t.key)).size, 4);
  for (const { key } of second) assert.match(key, /^[a-z0-9_-]+$/);
});

test("direct renames preserve private rows even when labels trade places or get reused later", () => {
  const rows = (...titles: string[]) => titles.map((title) => ({ title }));
  const initial = mapRows(rows("Stalls", "Light"), 1);
  const renamed = mapRows(rows("Light", "Stalls"), 2, initial, true);
  assert.deepEqual(renamed.keys, initial.keys);
  const reordered = mapRows(rows("stalls", "Light", "Light"), 3, renamed);
  assert.deepEqual(reordered.keys.slice(0, 2), [initial.keys[1], initial.keys[0]]);
  assert.equal(new Set(reordered.keys).size, 3);
  const removed = mapRows(rows("Stalls"), 4, reordered);
  const replacement = mapRows(rows("Stalls", "Light"), 5, removed);
  assert.notEqual(replacement.keys[1], initial.keys[0]);
  assert.equal(replacement.keys[0], initial.keys[1]);
});

test("workspace projections respect assignment and open status in conversational requests", () => {
  const d = directEdit("Try the task demo", null)!.design;
  const original = d.parts[0];
  const result = (prompt: string, variant: string) =>
    applyOperations(
      d,
      { note: "", ops: [{ op: "edit", target: original.id, set: ["variant=" + variant], rows: [] }] },
      ["workspace"],
      prompt,
    ).design.parts[0];
  const projected = result(
    "I’m on the move today. Turn this board into a compact weekly calendar of my assignments. Keep the same tasks.",
    "calendar",
  );
  assert.equal(projected.settings.scope, "mine");
  assert.deepEqual(projected.items, original.items);
  assert.equal(
    result("Use high contrast but show just one unfinished task at a time.", "focus").settings.scope,
    "open",
  );
  assert.equal(
    result("Give me a list of incomplete tasks assigned to me", "list").settings.scope,
    "mine-open",
  );
  assert.equal(result("Make a board and don't limit it to my tasks", "board").settings.scope, undefined);
  assert.equal(
    result("Show a chart of all my tasks and use a calendar", "calendar").settings.scope,
    undefined,
  );
  assert.equal(
    result("Put the board on a calendar and keep all my tasks", "calendar").settings.scope,
    undefined,
  );
  assert.equal(result('Call the calendar "My assignments"', "calendar").settings.scope, undefined);
  assert.equal(
    directEdit("A compact calendar of my open tasks", d)!.design.parts[0].settings.scope,
    "mine-open",
  );
});

test("offline and fallback starters keep the requested identity, controls and connections", async () => {
  const { db, sql } = sqlite();
  try {
    const samples: [string, string, Kind[]][] = [
      [
        "Give me a handmade 90s-esque neighborhood website with a top navbar, sidebar directory, a local events guide, and a guestbook. Call it Garden Gate.",
        "Garden Gate",
        ["navbar", "sidebar", "hero", "directory", "schedule", "guestbook", "footer"],
      ],
      [
        "I want a single-screen studio called Loops & Light for designing looped spirograph patterns with a working drum machine. Use a playful Swiss poster approach. No landing page, just the controls.",
        "Loops & Light",
        ["spirograph", "sequencer"],
      ],
      [
        "Make a team workspace named Launch Week with a weekly calendar, time estimates and a chart of hours by person.",
        "Launch Week",
        ["workspace"],
      ],
      [
        "Make a 90s neighborhood website called “Black Radio” with no sidebar.",
        "Black Radio",
        ["navbar", "hero", "bulletin", "footer"],
      ],
    ];
    for (const [prompt, name, parts] of samples) {
      const offline = await localExamples(
        { prompt, design: null, focus: "" },
        new Store(db),
        {},
        new AbortController().signal,
      );
      for (const edit of [offline.edit, closestStarter(prompt)]) {
        const d = edit.design;
        assert.ok(readDesign(d));
        assert.equal(d.name, name, prompt);
        assert.deepEqual(
          d.parts.map((p) => p.kind),
          parts,
          prompt,
        );
        if (parts.includes("hero")) {
          assert.equal(d.parts.find((p) => p.kind === "hero")?.title, name);
          assert.equal(d.theme.style, "orbital");
        }
        if (parts.includes("workspace")) {
          const p = d.parts[0];
          assert.equal(p.title, name);
          assert.equal(p.settings.variant, "calendar");
          assert.equal(p.settings.measure, "hours");
          assert.equal(p.settings.breakdown, "owner");
          assert.ok(p.items.length);
        }
      }
    }
    assert.equal(communityExample("Create a neighborhood bakery website with an order form"), undefined);
    assert.equal(starterBrief("Name the button Continue").name, undefined);
    assert.equal(starterBrief("Make it a retro website called Blue Moon with a ticker.").name, "Blue Moon");
    assert.ok(
      closestStarter("Make a project workspace with separate business hours.").design.parts.some(
        (p) => p.kind === "hours",
      ),
    );
  } finally {
    sql.close();
  }
});
