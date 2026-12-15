import { darkMode } from "./colors.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { sqlite } from "./server/sqlite.ts";
import { Store } from "./server/storage.ts";
import { localExamples } from "./server/local-examples.ts";
import { directEdit } from "./edits.ts";
import { readDesign, type Design, type Item } from "./design.ts";
import { applyOperations, prepare } from "./server/compose.ts";
import { mapRows } from "./rowKeys.ts";
import { groupLabels, groupName, orderTasks, type Task } from "./taskFields.ts";
import { suggestions } from "./suggestions.ts";

const edit = (prompt: string, page: Design | null = null) => {
  const result = directEdit(prompt, page);
  assert.ok(result, prompt);
  return result.design;
};
const demo = () => edit("Try the live demo");
const patch = (page: Design, set: string[], input: Item[] = [], prompt = "") =>
  applyOperations(
    page,
    {
      ops: [
        {
          op: "edit",
          target: "workspace",
          set,
          rows: input.map(({ title, tag, text, image, meta }) => ({
            title,
            tag: tag ?? "",
            text: text ?? "",
            meta: meta ?? "",
            image: image ?? "",
          })),
        },
      ],
      note: "",
    },
    ["workspace"],
    prompt,
  ).design;

test("generated rows keep their original work through rewrites and reject invalid source mappings", () => {
  const d = demo();
  const source = d.parts[0].items;
  assert.equal(new Set(source.map((row) => row.rowId)).size, source.length);
  const base = mapRows(source, 1);
  const rows = [
    { ...source[1], title: "Rig the awning" },
    { ...source[0], title: "Try out the lights" },
    { title: source[1].title },
  ];
  const result = patch(d, ["sources=2,1,0"], rows);
  const out = result.parts[0].items;
  assert.equal(out[0].rowId, source[1].rowId);
  assert.equal(out[1].rowId, source[0].rowId);
  assert.ok(!source.some((row) => row.rowId === out[2].rowId));
  const next = mapRows(out, 2, base);
  assert.equal(next.keys[0], base.keys[1]);
  assert.equal(next.keys[1], base.keys[0]);
  assert.ok(!base.keys.includes(next.keys[2]));
  for (const invalid of ["1,1,2", "1,2", "99,1,0", "1,2,x", "2,1,", "1,-1,2", "2,1,0,4"])
    assert.throws(() => patch(d, ["sources=" + invalid], rows), invalid);
  const renamed = patch(
    d,
    [],
    source.map((r, i) => (i === 2 ? { ...r, title: "Give out maps" } : r)),
    "Rename the third task to Give out maps",
  );
  assert.equal(renamed.parts[0].items[2].rowId, source[2].rowId);
  const replacement = patch(
    d,
    [],
    source.map((r, i) => (i === 2 ? { ...r, title: "Give out maps" } : r)),
    "Replace the third task",
  );
  assert.notEqual(replacement.parts[0].items[2].rowId, source[2].rowId);
  const before = structuredClone(d);
  for (const row of before.parts[0].items) delete row.rowId;
  delete before.edition;
  assert.ok(readDesign(before));
  const converted = patch(before, ["sources=2,1,0"], rows);
  assert.equal(mapRows(converted.parts[0].items, 2, mapRows(before.parts[0].items, 1)).keys[0], base.keys[1]);
  const mixed = structuredClone(d);
  mixed.parts[0].items.unshift({ title: "Prepare spare badges" });
  assert.ok(readDesign(mixed));
  const mapped = mapRows(mixed.parts[0].items, 3, base);
  assert.equal(new Set(mapped.sources).size, mapped.sources.length);
  assert.deepEqual(mapped.keys.slice(1), base.keys);
  const invalid = structuredClone(d);
  invalid.parts[0].items[1].rowId = source[0].rowId;
  assert.equal(readDesign(invalid), null);
});

test("field definitions are constrained to safe metadata, grouping and ordering targets", () => {
  const initial = demo();
  const added = patch(initial, ["field=choice|Area|Front of house|Kitchen|Stage", "sort=Area"]);
  const settings = added.parts[0].settings;
  const field = settings.fields![0];
  assert.ok(field.key);
  assert.equal(field.key, settings.order?.by);
  assert.match(prepare("Change the project columns", added, "workspace").instructions, /field=choice/);
  const grouped = patch(added, ["grouping=" + field.key, "breakdown=" + field.key]);
  assert.equal(grouped.parts[0].settings.breakdown, field.key);
  assert.deepEqual(patch(grouped, ["removefield=Area"]).parts[0].settings, initial.parts[0].settings);
  for (const bad of [
    "field=choice|Area|East|east",
    "field=choice|Area|East",
    "field=text|Task",
    "field=script|Hidden",
    "field=text|API key",
    "field=number|Credit card",
    "field=checkbox|Signature|yes",
    "sort=missing key",
    "grouping=faaaabbbbccccdddd",
  ]) {
    assert.throws(() => patch(initial, [bad]), bad);
  }
  for (const data of [
    { ...field, values: ["Hidden"] },
    { ...field, options: ["Test"] },
    { ...field, label: "\u003cinvalid>" },
    { ...field, key: "__proto__" },
  ]) {
    const invalid = structuredClone(added);
    invalid.parts[0].settings.fields![0] = data as typeof field;
    assert.equal(readDesign(invalid), null);
  }
  const free = edit("Add a text field called Instructions", added);
  assert.throws(() => edit("Group by Instructions", free), /dropdown or checkbox/);
  const ads = suggestions("Group tasks by A", added, "workspace");
  assert.ok(ads.some((s) => s.text === "Group tasks by Area"));
});

test("project controls sort numerically, keep blanks last and never rewrite the public tasks", () => {
  let d = demo();
  const before = structuredClone(d);
  for (const prompt of [
    "Add a priority field",
    "Add a checkbox called Booked",
    "Add a number field called Cases",
    "Add a notes field",
    "Add due time",
    "Add a date field called Delivery",
  ])
    d = edit(prompt, d);
  const [priority, booked, amount, notes, time, delivery] = d.parts[0].settings.fields!;
  assert.deepEqual(
    [priority, booked, amount, notes, time, delivery].map((f) => f.type),
    ["choice", "checkbox", "number", "text", "time", "date"],
  );
  assert.throws(() => edit("Add a location field", d), /six custom/);
  const actions = ["Group by Priority", "Chart tasks by Booked", "Sort tasks by Cases descending"];
  for (const prompt of actions) d = edit(prompt, d);
  const { fields, order, grouping, breakdown } = d.parts[0].settings;
  assert.equal(grouping, priority.key);
  assert.equal(breakdown, booked.key);
  assert.deepEqual(order, { by: amount.key, desc: true });
  const tasks: Task[] = ["2", "", "10", "0"].map((n, i) => ({
    key: String(i),
    title: "Task",
    day: i,
    stage: 0,
    owner: "Alex",
    values: { [amount.key]: n, [booked.key]: i ? "yes" : "no" },
  }));
  assert.deepEqual(
    orderTasks(tasks, order, fields!).map((t) => t.key),
    ["2", "0", "3", "1"],
  );
  assert.deepEqual(
    orderTasks(tasks, { by: amount.key, desc: false }, fields!).map((t) => t.key),
    ["3", "0", "2", "1"],
  );
  assert.deepEqual(groupLabels(tasks, priority.key, fields!), ["High", "Medium", "Low", "Unset"]);
  assert.equal(groupName(tasks[1], booked.key, fields!), "Yes");
  assert.equal(tasks[0].key, "0");
  assert.deepEqual(before.parts[0].items, d.parts[0].items);
});

test("ordinary workspace requests resolve locally and a repeated projection succeeds", () => {
  let d = demo();
  for (const text of [
    "make it dark",
    "filter to my tasks",
    "bigger",
    "track time",
    "chart by person",
    "Who has the most work?",
    "Sort by due date",
  ])
    d = edit(text, d);
  assert.equal(d.theme.style, demo().theme.style);
  assert.ok(darkMode(d.theme));
  assert.equal(d.theme.size, 18);
  const settings = d.parts[0].settings;
  assert.equal(settings.scope, "mine");
  assert.equal(settings.measure, "hours");
  assert.equal(settings.breakdown, "owner");
  assert.equal(settings.order?.by, "day");
  const repeat = directEdit("Chart hours by person", d);
  assert.match(repeat!.note!, /already/);
  assert.deepEqual(repeat!.design, d);
});

test("named custom fields take precedence over aliases and respect choice order", () => {
  let current = edit("Add a date field called Deadline", demo());
  current = edit("Add a Priority dropdown: Low, Medium, High", current);
  current = edit("Sort tasks by Deadline", current);
  const [deadline, priority] = current.parts[0].settings.fields!;
  assert.equal(current.parts[0].settings.order?.by, deadline.key);
  current = edit("Sort tasks by priority highest first", current);
  assert.deepEqual(current.parts[0].settings.order, { by: priority.key, desc: true });
  const standard = edit("Sort tasks by priority highest first", demo());
  assert.equal(standard.parts[0].settings.order?.desc, false);
});

test("the portable editor leaves the current app intact on unfamiliar requests", async () => {
  const design = demo();
  const original = structuredClone(design);
  const { db, sql } = sqlite();
  try {
    const send = (prompt: string) =>
      localExamples({ prompt, design, focus: "" }, new Store(db), {}, new AbortController().signal);
    await assert.rejects(send("Show only tasks with overdue certifications"), /needs AI/);
    await assert.rejects(send("Could everyone edit their tickets together?"), /needs AI/);
    assert.deepEqual(design, original);
    const { edit } = await send("Add a navbar then add a guestbook");
    assert.deepEqual(
      edit.design.parts.map((p) => p.kind),
      ["navbar", "workspace", "guestbook"],
    );
    assert.deepEqual(edit.design.parts[1].items, original.parts[0].items);
  } finally {
    sql.close();
  }
});
