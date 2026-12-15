import assert from "node:assert/strict";
import { test } from "node:test";
import { taskAction, changeTasks } from "./taskActions.ts";
import type { Task } from "./taskFields.ts";
import { directEdit } from "./edits.ts";

const rows: Task[] = [
  { key: "1", title: "Buy ice", stage: 0, owner: "You", day: 2 },
  { key: "2", title: "Unload the van", stage: 2, owner: "Stef", day: 3 },
  { key: "3", title: "Print maps", stage: 1, owner: "You", day: 4 },
];
const state = { added: [], hidden: [], updates: { "2": { cost: "2.56" } }, next: 4, day: 0 };
const action = (prompt: string) => {
  const parsed = taskAction(prompt);
  assert.ok(parsed, prompt);
  return changeTasks(parsed, rows, state).patch;
};

test("task commands resolve explicit names, respect quoted subjects and never rewrite source records", () => {
  const before = structuredClone({ rows, state });
  assert.deepEqual(action("Add a task called Buy ice due Thursday").added?.[0], {
    key: "mine-4",
    title: "Buy ice",
    day: 3,
    stage: 0,
    owner: "You",
  });
  assert.equal(action('Add task: "Plan for Friday"').added?.[0].title, "Plan for Friday");
  assert.equal(action("Assign Buy ice to stef").updates?.["1"].owner, "Stef");
  assert.equal(action("Assign all tasks to me").updates?.["2"].cost, "2.56");
  assert.equal(action("Move Print maps to Sunday").updates?.["3"].day, 6);
  assert.equal(action("Mark Buy ice done").updates?.["1"].stage, 2);
  assert.equal(action("Reopen task Unload the van").updates?.["2"].stage, 1);
  assert.deepEqual(action("Archive completed tasks").hidden, ["2"]);
  assert.throws(() => action('Mark "everything" done'), /No matching/);
  assert.throws(() => action("Assign ice to Mara"), /No matching/);
  assert.throws(
    () => changeTasks(taskAction("Mark Buy ice as done")!, [rows[0], { ...rows[0], key: "4" }], state),
    /Several/,
  );
  assert.deepEqual({ rows, state }, before);
  for (const normal of [
    "Add a task board",
    "Move gallery to the top",
    "Mark the first field as required",
    "Add a date field called Deadline",
    "Make a site for an event on Sunday",
  ])
    assert.equal(taskAction(normal), undefined, normal);
});

test("the task demo distinguishes its linked data views from separate components", () => {
  let design = directEdit("Try the live demo", null)!.design;
  const run = (text: string) => {
    design = directEdit(text, design)!.design;
    return design.parts[0];
  };
  assert.equal(run("Show one task at a time").settings.variant, "focus");
  assert.equal(design.parts[0].settings.fields, undefined);
  assert.equal(run("Add a chart").settings.breakdown, "owner");
  assert.equal(run("Show progress").settings.breakdown, "status");
  assert.equal(run("Rename it to Harvest Fair").title, "Harvest Fair");
  assert.equal(design.name, "Harvest Fair");
  const deadline = run("Add due dates").settings.fields?.[0];
  assert.equal(deadline?.type, "date");
  assert.equal(run("Sort tasks by due date").settings.order?.by, deadline?.key);
  run("Make it look like a terminal");
  assert.equal(design.theme.style, "terminal");
  run("Make it playful");
  assert.equal(design.theme.style, "memphis");
  assert.equal(design.parts.length, 1);
  run("Add a bar chart");
  assert.equal(design.parts.length, 2);
});
