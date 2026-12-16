import assert from "node:assert/strict";
import { test } from "node:test";
import { darkMode } from "./colors.ts";
import { FluidError, readDesign, type Design } from "./design.ts";
import { directEdit } from "./edits.ts";
import { suggestions, trialCommand } from "./suggestions.ts";
import {
  openStages,
  stageId,
  stageLabel,
  moveTo,
  newOpportunity,
  validateWorkflow,
} from "./sales/pipeline.ts";
import { makeDraft, updateDraft } from "./sales/drafts.ts";
import { applyRecordField } from "./sales/recordFields.ts";
import { salesAction } from "./sales/actions.ts";
import { calendarAnchor, inPeriod, periods, type Period } from "./sales/period.ts";
import { adjustedPrice, numberFromWords, priceChange } from "./sales/pricing.ts";
import { changeStage, dateInMonth, live, newDeal, offsetDay, overdue, starterDeals } from "./sales/data.ts";
import { dashboard, highlighted } from "./sales/dashboard.ts";
import {
  marginOf,
  marginLabel,
  histogram,
  commission,
  csv,
  groups,
  inSlice,
  matches,
  series,
  sorted,
  summarize,
  value,
  weighted,
} from "./sales/metrics.ts";
import { suggestionsForCrm, visibleColumns } from "./sales/options.ts";
import { salesSchema, type Sales } from "./sales/schema.ts";

const day = "2026-05-10";
const edit = (text: string, base: Design | null = null) => {
  const next = directEdit(text, base);
  assert.ok(next, text + " should run locally");
  assert.ok(readDesign(next.design), text);
  return next.design;
};
const start = () => edit(trialCommand("crm"));
const sales = (d: Design) => d.parts[0].settings.sales ?? {};
const stages = (...prompts: string[]) => prompts.reduce((d, p) => edit(p, d), start());

test("Relay starts immediately from a blank page and adapts the existing app in place", () => {
  for (const input of [
    "Try the live demo",
    "Open a CRM",
    "Build a modern sales CRM",
    "I need a sales pipeline",
    "Give me an interactive sales tracker",
  ]) {
    const page = edit(input);
    assert.equal(page.parts[0].kind, "crm", input);
    assert.equal(page.parts.length, 1);
    assert.equal(page.parts[0].title, "Relay");
    assert.doesNotMatch(JSON.stringify(page), /northstar|Leah Wong|48,000/i);
  }
  assert.equal(edit("Try the task demo").parts[0].kind, "workspace");
  const d = start();
  const scope = suggestions("group deals", d);
  assert.ok(scope.find((x) => x.text === "Group deals by owner"));
  for (const text of suggestionsForCrm({}, "overview")) {
    assert.equal(salesAction(text), undefined, text);
    const next = edit(text, d);
    assert.equal(next.parts.length, 1);
    assert.equal(next.parts[0].id, d.parts[0].id);
  }
  const page = stages("Show open deals", "Switch to dark mode", "Group deals by owner");
  assert.equal(sales(page).scope, "open");
  assert.equal(sales(page).group, "owner");
  assert.equal(page.parts[0].settings.variant, "pipeline");
  assert.equal(darkMode(page.theme), true);
  assert.equal(sales(edit("Show all deals", page)).scope, "all");
});

test("A custom field drives the same CRM table, board, chart and sort with no executable formulas", () => {
  const priority = stages("Add a priority field", "Group deals by priority", "Chart deals by priority");
  const config = sales(priority),
    field = config.fields![0];
  assert.equal(field.type, "choice");
  assert.equal(field.key, config.group);
  assert.equal(field.key, config.dimension);
  assert.equal(config.metric, "count");
  const table = edit("Add a number field called Seats", priority);
  const key = sales(table).fields![1].key;
  const chart = sales(edit("Chart seats by owner", edit("Sort by Seats descending", table)));
  assert.deepEqual(chart.order, { by: key, desc: true });
  assert.equal(chart.metric, key);
  const data = starterDeals(day).deals.slice(0, 3);
  data[0].values[key] = "2";
  data[2].values[key] = "12";
  data[2].values[field.key] = "High";
  assert.deepEqual(sorted(data, chart), [data[2], data[0], data[1]]);
  assert.deepEqual(groups(data, field.key, chart, true), ["High", "Medium", "Low", "Unset"]);
  assert.equal(
    series(data, chart, key, "owner", day).reduce((n, i) => n + i.total, 0),
    14,
  );
  assert.throws(() => edit("Chart priority by owner", priority), FluidError);
  assert.throws(() => edit("Group deals by Seats", table), FluidError);
  const removed = sales(edit("Remove priority field", table));
  assert.equal(removed.group, undefined);
  assert.equal(removed.dimension, undefined);
  assert.equal(removed.fields?.length, 1);
  assert.equal(salesSchema.safeParse({ ...removed, group: field.key }).success, false);
});

test("Workspace configuration rejects private values, orphaned fields and invalid arithmetic", () => {
  for (const data of [
    { columns: ["amount", "amount"] },
    { metric: "commission" },
    { columns: ["profit"] },
    { order: { by: "cost", desc: true } },
    { goal: -1 },
    { rate: 10001 },
    { rate: 4.1 },
    { query: "Acme" },
    { records: [] },
    { filters: {} },
    { notes: "text" },
    { fields: [] },
    { group: "constructor" },
    { metric: "__proto__" },
  ]) {
    const d = start();
    Object.assign(d.parts[0].settings, { sales: data });
    assert.equal(readDesign(d), null, JSON.stringify(data));
  }
  const wrong = edit("Try the task demo");
  wrong.parts[0].settings.sales = { sidebar: true };
  assert.equal(readDesign(wrong), null);
  assert.throws(() => stages("Calculate 100.1% commission"), FluidError);
  assert.throws(() => stages("Set the sales goal to $0"), FluidError);
  assert.throws(() => stages("Chart commission by owner"), FluidError);
  for (const s of ["$2,4", "123c", "-1", "Infinity", "1e6", "1/3", "3.4.5", "1,00,000"])
    assert.ok(Number.isNaN(numberFromWords(s)), s);
  assert.equal(numberFromWords("$1,205.44"), 1205.44);
  assert.equal(numberFromWords("1.5 million"), 1500000);
});

test("Measures use integer cents per row and immediately recompute after a stage change", () => {
  const d = stages(
    "Calculate 8.25% commission",
    "Track cost and profit",
    "Chart commission by owner",
    "Set the sales goal to $2.5m",
  );
  const s = sales(d);
  assert.equal(s.goal, 2500000);
  assert.equal(s.rate, 825);
  assert.equal(s.metric, "commission");
  assert.ok(["commission", "profit", "cost"].every((key) => visibleColumns(s).some((k) => k === key)));
  const initial = starterDeals(day).deals;
  const row = { ...initial[0], amount: 10050, cost: 12200, probability: 25 };
  assert.equal(commission(row, s), 829);
  assert.equal(commission(changeStage(row, "Lost"), s), 0);
  assert.equal(weighted(row), 2513);
  assert.equal(value(row, "profit", s), -2150);
  const before = summarize(initial);
  assert.equal(initial.length, 48);
  assert.ok(initial.every((d) => d.amount > 0 && d.cost > 0 && d.cost < d.amount));
  assert.equal(new Set(initial.map((d) => d.id)).size, 48);
  assert.equal(new Set(initial.map((d) => d.company)).size, 24);
  assert.equal(before.pipeline, 48700000);
  assert.equal(before.forecast, 24680000);
  assert.equal(before.rate, 74);
  assert.equal(before.revenue, 86800000);
  assert.equal(initial.filter((d) => overdue(d, day)).length, 2);
  const closed = changeStage(initial[0], "Won");
  const after = summarize([closed, ...initial.slice(1)]);
  assert.equal(after.revenue, before.revenue + closed.amount);
  assert.equal(after.forecast, before.forecast - weighted(initial[0]));
  assert.equal(after.pipeline, before.pipeline - closed.amount);
  assert.equal(after.amount, before.amount);
  const removed = sales(edit("Remove commission", d));
  assert.equal(removed.rate, undefined);
  assert.equal(removed.metric, undefined);
  assert.equal(visibleColumns(removed).includes("commission"), false);
});

test("Filters and chart drill-downs partition rows correctly across months and year boundaries", () => {
  assert.equal(offsetDay("2024-02-28", 1), "2024-02-29");
  assert.equal(dateInMonth("2025-01-01", -1), "2024-12-01");
  for (const asOf of ["2026-01-01", "2027-12-31", "2028-02-29"]) {
    const rows = starterDeals(asOf).deals;
    const config: Sales = { rate: 800, costs: true };
    for (const metric of ["amount", "weighted", "count", "won", "commission", "profit"] as const) {
      for (const key of ["stage", "owner", "month", "region", "source"] as const) {
        const entries = series(rows, config, metric, key, asOf);
        for (const entry of entries) {
          const sampled = rows.filter((d) => inSlice(d, config, entry.slice));
          assert.equal(entry.count, sampled.length);
          assert.equal(
            entry.total,
            sampled.reduce((n, d) => n + value(d, metric, config), 0),
          );
        }
        assert.equal(
          entries.reduce((a, e) => a + e.total, 0),
          rows.reduce((a, d) => a + value(d, metric, config), 0),
        );
      }
    }
    assert.deepEqual(
      rows.filter((d) => matches(d, { scope: "open" }, { query: "" }, asOf)),
      rows.filter(live),
    );
    assert.deepEqual(
      rows.filter((d) => matches(d, { scope: "open" }, { query: "Northstar", min: 4800000 }, asOf)),
      [rows[0]],
    );
    assert.equal(series(rows, {}, "won", "month", asOf).length, 12);
  }
});

test("Recognized private commands remain separate from design instructions", () => {
  assert.deepEqual(salesAction("Move Northstar to Won"), {
    type: "update",
    company: "Northstar",
    field: "stage",
    value: "Won",
  });
  assert.deepEqual(salesAction("Set Lakeside’s probability to 45%"), {
    type: "update",
    company: "Lakeside",
    field: "probability",
    value: "45%",
  });
  assert.deepEqual(salesAction("Add a deal for Ridge worth $50k"), {
    type: "add",
    company: "Ridge",
    amount: "$50k",
  });
  assert.deepEqual(salesAction("Show deals over $50k"), { type: "amount", value: "$50k", exclusive: true });
  assert.deepEqual(salesAction("Find Lakeview"), { type: "find", value: "Lakeview" });
  assert.deepEqual(salesAction("Undo deal change"), { type: "undo" });
  assert.deepEqual(salesAction("Edit the deal for Lakeview"), {
    type: "open",
    company: "Lakeview",
    remove: false,
  });
  for (const text of [
    "Set the sales goal to $200k",
    "Show only open deals",
    "Sort deals by value",
    "Add a deal value column",
  ])
    assert.equal(salesAction(text), undefined);
});

test("Explicit CSV download quotes multiline entries and leaves arithmetic cells numeric", () => {
  const rows = [
    {
      ...newDeal("1", day),
      company: "=CMD()",
      contact: '"Alex", Jr',
      notes: "  +formula\nline",
      amount: 550,
      cost: 700,
    },
  ];
  const file = csv(rows, { costs: true, rate: 800 });
  assert.ok(file.includes('"\'=CMD()"'));
  assert.ok(file.includes('"""Alex"", Jr"'));
  assert.ok(file.includes('"\'  +formula\nline"'));
  assert.ok(file.endsWith(",0.44,7,-1.5"));
});

test("Dashboard rearrangements retain the same CRM and the last panel cannot be hidden", () => {
  const home = stages(
    "Pin follow-ups to the dashboard",
    "Show the team leaderboard",
    "Put deals before charts",
    "Move charts to the top",
  );
  assert.deepEqual(dashboard(sales(home)), ["charts", "tasks", "kpis", "deals", "owners"]);
  assert.equal(home.parts.length, 1);
  const focused = edit("Show only the charts", home);
  assert.deepEqual(dashboard(sales(focused)), ["charts"]);
  assert.throws(() => edit("Hide charts", focused), FluidError);
  assert.deepEqual(dashboard(sales(edit("Reset the dashboard", home))), ["kpis", "charts", "deals"]);
  assert.equal(edit("Show follow-ups", home).parts[0].settings.variant, "followups");
  assert.equal(edit("Show deals", home).parts[0].settings.variant, "table");
  assert.equal(salesSchema.safeParse({ panels: ["kpis", "kpis"] }).success, false);
});

test("Flags follow the record, dates and status without persisting affected IDs", () => {
  const records = starterDeals(day).deals;
  const matches = (text: string) => records.filter((d) => highlighted(d, sales(stages(text)).highlight, day));
  const rule = sales(stages("Flag open deals over $40k")).highlight;
  assert.deepEqual(rule, { type: "amount", open: true, limit: 4000000, comparison: "above" });
  assert.ok(highlighted(records[0], rule, day));
  assert.ok(!highlighted(changeStage(records[0], "Won"), rule, day));
  assert.ok(!highlighted({ ...records[0], amount: 4000000 }, rule, day));
  assert.equal(matches("Flag open deals over $40k").length, 5);
  assert.equal(matches("Highlight overdue follow-ups").length, 2);
  assert.equal(matches("Flag deals closing in 10 days").length, 2);
  assert.equal(matches("Highlight deals below 40% probability").length, 5);
  assert.throws(() => stages("Flag deals over 150% probability"), FluidError);
  assert.throws(() => stages("Flag deals closing in 400 days"), FluidError);
  assert.equal(sales(stages("Flag open deals over $40k", "Remove highlights")).highlight, undefined);
});

test("A CRM histogram groups these deal values, includes the top edge and can drill into every bin", () => {
  const view = stages("Add a histogram of deal values with 8 bins", "Use 6 bins");
  assert.equal(view.parts.length, 1);
  assert.equal(view.parts[0].settings.variant, "forecast");
  const settings = sales(view);
  assert.equal(settings.metric, "amount");
  assert.equal(settings.plot, "histogram");
  assert.equal(settings.bins, 6);
  const all = starterDeals(day).deals;
  for (const records of [
    all,
    all.slice(0, 1),
    [],
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((amount) => ({ ...all[0], amount })),
    [1, 1, 1].map((amount) => ({ ...all[0], amount })),
  ]) {
    for (const bins of [2, 3, 6, 9, 12]) {
      const items = histogram(records, { bins }, "amount");
      assert.equal(new Set(items.map((i) => i.id)).size, items.length);
      assert.equal(
        items.reduce((t, d) => t + d.total, 0),
        records.length,
      );
      for (const item of items)
        assert.equal(records.filter((d) => inSlice(d, settings, item.slice)).length, item.count);
      for (const d of records) assert.equal(items.filter((i) => inSlice(d, settings, i.slice)).length, 1);
    }
  }
  const hist = histogram(all, settings, "amount");
  assert.equal(hist[0].name, "$6,000 to under $16,000");
  assert.equal(hist.at(-1)?.name, "$56,000 to $66,000");
  assert.throws(() => edit("Use 40 bins", view), FluidError);
  assert.equal(edit("Chart deals by owner", view).parts[0].settings.sales?.plot, "bars");
});

test("Sales instructions can compose local edits while preserving the user's preferred view", () => {
  const d = start();
  for (const [phrase, mode] of [
    ["Go to the deals table", "table"],
    ["Take me to follow-ups", "followups"],
    ["Show me a list of customers", "accounts"],
    ["Back to the dashboard", "overview"],
    ["Show the board grouped by owner", "pipeline"],
    ["Show the pipeline board", "pipeline"],
    ["Open our sales pipeline", "pipeline"],
    ["Show me the sales pipeline board grouped by owner", "pipeline"],
  ]) {
    assert.equal(edit(phrase, d).parts[0].settings.variant, mode);
  }
  const first = edit("Add a priority field, then group by it", d);
  const next = edit("Group by owner and show only open deals", first);
  assert.equal(sales(first).group, sales(first).fields?.[0].key);
  assert.equal(sales(next).scope, "open");
  assert.equal(sales(next).group, "owner");
  assert.equal(next.parts[0].settings.variant, "pipeline");
  const request = edit("Add a priority field and calculate 8% commission", d);
  assert.equal(sales(request).rate, 800);
  assert.equal(sales(request).fields?.length, 1);
  assert.equal(sales(d).fields, undefined);
  assert.equal(sales(stages("Our quota is 1.5 million")).goal, 1500000);
  assert.equal(sales(stages("What would commission be at 12%?")).rate, 1200);
  assert.deepEqual(sales(stages("Sort deals by close date, soonest first")).order, {
    by: "close",
    desc: false,
  });
  assert.equal(sales(stages("Make the table show 25 rows")).pageSize, 25);
  assert.throws(() => stages("Show 1001 deals per page"), FluidError);
  const dual = visibleColumns(sales(stages("Add contact and region columns", "Add a notes column")));
  for (const name of ["contact", "region", "notes"] as const) assert(dual.includes(name));
  const pie = sales(stages("Show revenue by region as a pie chart"));
  assert.deepEqual([pie.metric, pie.dimension, pie.plot], ["won", "region", "donut"]);
  assert.equal(sales(stages("Compare owners by revenue")).dimension, "owner");
  assert.equal(sales(stages("Add a column for discount")).fields?.[0].type, "number");
  assert.equal(stages("Rename the app to Orbit CRM").parts[0].title, "Orbit CRM");
  assert.equal(stages("Make it denser").parts[0].settings.density, "compact");
});
test("An empty calendar selects a day in the requested period across leap days and year boundaries", () => {
  for (const today of ["2024-02-29", "2025-01-01", "2026-04-01", "2026-08-31", "2026-12-31"]) {
    for (const range of Object.keys(periods) as Period[]) {
      const day = calendarAnchor(range, today);
      assert(inPeriod(day, range, today), today + " " + range + " opened " + day);
      if (inPeriod(today, range, today)) assert.equal(day, today);
    }
  }
  assert.equal(calendarAnchor("lastquarter", "2026-01-06"), "2025-10-01");
  assert.equal(calendarAnchor("nextquarter", "2026-12-30"), "2027-01-01");
  assert.equal(calendarAnchor("q2", "2026-12-30"), "2026-04-01");
});

test("Explicit deal owners replace a rep's scope while preserving requested outcomes", () => {
  for (const [prompt, scope] of [
    ["Show Noah's deals", "all"],
    ["Show deals owned by Noah", "all"],
    ["Show Noah’s open deals", "open"],
    ["Show won opportunities for Noah", "won"],
    ["Show Noah’s lost deals", "lost"],
  ]) {
    const q = salesAction(prompt);
    assert(q?.type === "query", prompt);
    assert.equal(q.scope, scope, prompt);
    assert.equal(q.filters.owner, "Noah Ellis", prompt);
  }
  const region = salesAction("Filter to Europe");
  assert(region?.type === "query");
  assert.equal(region.scope, undefined);
});

test("Facet and period queries run against the same live rows, including at year boundaries", () => {
  const day = "2026-12-30";
  const { deals } = starterDeals(day);
  function select(phrase: string) {
    const q = salesAction(phrase);
    assert.ok(q?.type === "query", phrase);
    return deals.filter((d) => matches(d, { scope: q.scope }, q.filters, day));
  }
  const emea = deals.filter((d) => d.region === "Europe");
  for (const phrase of ["Filter to Europe", "Filter by region Europe", "Find deals in Europe"]) {
    assert.deepEqual(select(phrase), emea);
  }
  assert.deepEqual(
    select("Show Maya’s deals"),
    deals.filter((d) => d.owner === "Maya Chen"),
  );
  assert.deepEqual(
    select("Show deals owned by Noah"),
    deals.filter((d) => d.owner === "Noah Ellis"),
  );
  assert.deepEqual(
    select("What's closing this quarter?"),
    deals.filter((d) => live(d) && d.close.startsWith("2026-1")),
  );
  assert.deepEqual(
    select("Forecast next quarter"),
    deals.filter((d) => live(d) && d.close.slice(0, 7) >= "2027-01" && d.close.slice(0, 7) <= "2027-03"),
  );
  assert.deepEqual(
    select("Show follow-ups for today"),
    deals.filter((d) => d.due === day),
  );
  assert.deepEqual(
    select("Show deals closing next week"),
    deals.filter((d) => live(d) && d.close >= "2027-01-04" && d.close <= "2027-01-10"),
  );
  const each = deals[0];
  assert(matches(each, {}, { query: "", min: each.amount, max: each.amount }, day));
  assert(!matches(each, {}, { query: "", max: each.amount - 1 }, day));
  assert(!matches(each, {}, { query: "", max: 0 }, day));
  assert.equal(salesAction("Change Layers' value to $40k")?.type, "update");
  assert.equal(salesAction("Add a follow-up for Northstar tomorrow")?.type, "followup");
  assert.equal(salesAction("Delete the Northstar deal")?.type, "open");
});

test("A calculated field is a validated expression over live rows, with consistent aggregates and units", () => {
  const fields = stages(
    "Calculate MRR as deal value / 12",
    "Add a number field called Seats",
    "Add a formula column called Per seat = deal value / Seats",
  );
  const s = sales(edit("Chart MRR by owner", fields));
  const [mrr, seats, perSeat] = s.fields!;
  assert.deepEqual(s.formulas, [
    { key: mrr.key, op: "divide", base: "amount", operand: 12 },
    { key: perSeat.key, op: "divide", base: "amount", operand: seats.key },
  ]);
  assert.equal(s.metric, mrr.key);
  const rows = starterDeals(day).deals;
  const m = series(rows, s, mrr.key, "owner", day);
  assert.equal(value(rows[0], mrr.key, s), 400000);
  assert.equal(
    m.reduce((n, row) => n + row.total, 0),
    rows.reduce((n, d) => n + Math.round(d.amount / 12), 0),
  );
  assert.equal(histogram(rows, s, perSeat.key).length, 0);
  rows[0].values[seats.key] = "8";
  rows[1].values[seats.key] = "0";
  const group = series(rows, s, perSeat.key, "owner", day);
  assert.equal(group.length, 1);
  assert.equal(group[0].total, 600000);
  assert.deepEqual(
    rows.filter((d) => inSlice(d, s, group[0].slice)),
    [rows[0]],
  );
  assert.equal(histogram(rows, s, perSeat.key)[0].count, 1);
  assert.match(csv(rows.slice(0, 1), s), /"MRR \(USD\)","Seats","Per seat \(USD\)"[\s\S]+,4000,8,6000$/);
  assert.throws(() => edit("Remove Seats field", fields), /used in/);
  assert.throws(() => edit("Calculate Seats as deal value * 12", fields), FluidError);
  assert.throws(() => edit("Calculate Monthly as deal value / 0", fields), FluidError);
  assert.throws(() => edit("Calculate Monthly as deal value / MRR", fields), FluidError);
  const changed = sales(edit("Calculate MRR as deal value divided by 24", fields));
  assert.equal(changed.fields?.length, 3);
  assert.equal(value(rows[0], mrr.key, changed), 200000);
  assert.equal(
    salesSchema.safeParse({ ...s, formulas: [{ ...s.formulas![0], operand: mrr.key }] }).success,
    false,
  );
  assert.equal(salesSchema.safeParse({ ...s, formulas: [{ ...s.formulas![0], operand: 0 }] }).success, false);
  assert.equal(
    salesSchema.safeParse({ ...s, formulas: [{ ...s.formulas![0], op: "script" }] }).success,
    false,
  );
  const more = sales(
    stages(
      "Calculate tax as 5% of deal value",
      "Calculate Net as deal value minus 10%",
      "Calculate bonus as Profit × 10%",
    ),
  );
  assert.equal(value(rows[0], more.fields![0].key, more), 240000);
  assert.equal(value(rows[0], more.fields![1].key, more), 4320000);
  assert.equal(value(rows[0], more.fields![2].key, more), Math.round((rows[0].amount - rows[0].cost) / 10));
});

test("Planning preserves the CRM identity and permits only structured display commands", async () => {
  const { prepare, applyOperations } = await import("./server/compose.ts");
  const { wantsApp } = await import("./server/applications.ts");
  const base = start();
  const intro = prepare("An adaptive B2B sales pipeline for a small software team", null, "page");
  assert.equal(intro.choices[0], "crm");
  assert.ok(intro.instructions.includes("adapt="));
  assert(wantsApp("My ideal CRM"));
  assert(!wantsApp("Marketing homepage for our CRM"));
  assert.doesNotMatch(
    prepare("Arrange it for my team", base, "page").input,
    /northstar|Layers|Fern & Co|Leah Wong/i,
  );
  const op = (command: string) => ({
    op: "edit",
    target: base.parts[0].id,
    set: ["adapt=" + command],
    rows: [],
  });
  const page = applyOperations(base, {
    ops: [op("Group by owner"), op("Calculate MRR as value / 12"), op("Chart MRR by source")],
    note: "",
  });
  assert.equal(page.design.parts[0].id, base.parts[0].id);
  assert.equal(sales(page.design).group, "owner");
  assert.equal(sales(page.design).dimension, "source");
  assert.equal(sales(page.design).metric, sales(page.design).fields?.[0].key);
  for (const attempt of [
    "Move Northstar to Won",
    "Assign Northstar to Iris",
    "Export CSV",
    "Add a deal for Taylor",
    "Remove everything",
    "Delete the CRM",
  ]) {
    assert.throws(() => applyOperations(base, { ops: [op(attempt)], note: "" }));
  }
  assert.throws(() =>
    applyOperations(base, {
      ops: [
        { ...op("Show dashboard"), rows: [{ title: "Unknown", text: "", tag: "", meta: "", image: "" }] },
      ],
      note: "",
    }),
  );
});

test("The dashboard and Forecast have separate measures, dimensions and styles", () => {
  const a = stages(
    "Add a histogram of deal values to the dashboard",
    "Use 9 bins",
    "Chart revenue by region",
  );
  const cfg = sales(a);
  assert.equal(cfg.homeChart?.metric, "amount");
  assert.equal(cfg.homeChart?.plot, "histogram");
  assert.equal(cfg.homeChart?.bins, 9);
  assert.equal(cfg.metric, "won");
  assert.equal(cfg.dimension, "region");
  assert.equal(cfg.plot, "bars");
  const b = edit("Chart average deal size by owner on the dashboard", a);
  assert.equal(sales(b).homeChart?.metric, "average");
  assert.equal(sales(b).homeChart?.dimension, "owner");
  assert.equal(sales(b).dimension, "region");
  const c = stages(
    "Calculate 8% commission",
    "Chart commission by owner on my dashboard",
    "Remove commission",
  );
  assert.equal(sales(c).homeChart, undefined);
  for (const bad of [
    { metric: "commission" },
    { metric: "profit" },
    { metric: "winRate", plot: "donut" },
    { metric: "count", plot: "histogram" },
    { dimension: "unsafe" },
  ]) {
    assert.equal(salesSchema.safeParse({ homeChart: bad }).success, false);
  }
});
test("BI measures report actual averages, proportions and open values independently of the view", () => {
  const rows = starterDeals(day).deals;
  for (const [phrase, key] of Object.entries({
    "revenue by rep": "won",
    "sales by region": "won",
    "deals by source": "count",
    "monthly revenue trend": "won",
    "pipeline by stage": "pipeline",
    "average deal size": "average",
    "win rate by owner": "winRate",
  })) {
    assert.equal(sales(stages(phrase)).metric, key);
  }
  for (const m of ["average", "winRate", "pipeline", "expected"] as const) {
    const data = series(rows, {}, m, "owner", day);
    for (const point of data) {
      const group = rows.filter((d) => inSlice(d, {}, point.slice));
      assert.equal(group.length, point.count);
      assert.ok(group.every((d) => d.owner === point.id));
      if (m === "winRate") assert.ok(group.every((d) => !live(d)));
      if (m === "pipeline" || m === "expected") assert.ok(group.every(live));
      const t = summarize(group);
      assert.equal(
        point.total,
        m === "winRate"
          ? t.rate
          : m === "average"
            ? Math.round(t.amount / group.length)
            : m === "pipeline"
              ? t.pipeline
              : t.forecast,
      );
    }
  }
});

test("Custom pipeline stages retain stable groups, chart slices, exports and deal probabilities", () => {
  const base = starterDeals(day).deals;
  const deal = base.find((d) => d.company === "Northstar" && live(d))!;
  const config = sales(
    stages(
      "Rename the Proposal stage to Quoted",
      "Add a stage called Negotiation at 90%",
      "Move Negotiation stage before Quoted",
      "Set the probability for Quoted to 75%",
    ),
  );
  const steps = openStages(config);
  assert.deepEqual(
    steps.map((v) => [v.label, v.chance]),
    [
      ["Discovery", 20],
      ["Qualified", 50],
      ["Negotiation", 90],
      ["Quoted", 75],
    ],
  );
  assert.equal(stageLabel(stageId(deal, config), config), "Quoted");
  assert.equal(deal.probability, 80);
  assert.equal(newOpportunity("new", day, config, steps[3]).probability, 75);
  const sent = moveTo(deal, "Negotiation", config, day);
  assert.equal(stageId(sent, config), steps[2].id);
  assert.equal(weighted(sent), 4320000);
  assert.equal(sent.close, deal.close);
  const rows = [sent, ...base.filter((d) => d.id !== sent.id)];
  assert.deepEqual(groups(rows, "stage", config), [...steps.map((v) => v.id), "Won", "Lost"]);
  const item = series(rows, config, "amount", "stage", day).find((v) => v.name === "Negotiation")!;
  assert.equal(item.total, deal.amount);
  assert.deepEqual(
    rows.filter((d) => inSlice(d, config, item.slice)),
    [sent],
  );
  const renamed = { workflow: steps.map((s) => (s.id === steps[2].id ? { ...s, label: "Review" } : s)) };
  assert.deepEqual(
    rows.filter((d) => inSlice(d, renamed, item.slice)),
    [sent],
  );
  assert.equal(matches(sent, renamed, { query: "review" }, day), true);
  assert.equal(matches(sent, renamed, { query: "quoted" }, day), false);
  assert.match(csv([sent], renamed), /"Review",48000/);
  assert.equal(inSlice(deal, config, { key: "pipelineStep", name: steps[2].id }), true);
  assert.equal(inSlice(sent, config, { key: "pipelineStep", name: "Proposal" }), false);
  const won = moveTo(sent, "Won", config, day);
  assert.deepEqual([won.stage, won.probability, won.step, won.close], ["Won", 100, undefined, day]);
  assert.equal(moveTo(won, "Negotiation", config, day).probability, 90);
  const merged = updateDraft({ ...makeDraft(deal, false), value: sent }, won);
  assert.ok(merged.conflicts.includes("stage"));
  assert.equal(stageId(merged.draft.value, config), steps[2].id);
  assert.equal(merged.draft.value.probability, 90);
  for (const label of ["Won", "proposal", "Qualified", "Lost", "closed won", "", "x".repeat(29), "<tag>"]) {
    assert.throws(
      () => validateWorkflow(steps.map((s, i) => (i === 2 ? { ...s, label } : s))),
      FluidError,
      label,
    );
  }
  assert.throws(() => validateWorkflow([...steps, steps[0]]), FluidError);
  assert.throws(() => validateWorkflow(steps.slice(1)), FluidError);
  assert.throws(() => validateWorkflow(steps.map((s) => ({ ...s, chance: 101 }))), FluidError);
});

test("Stage settings and private moves are distinct even when their wording overlaps", () => {
  const s = sales(stages("Add a stage called Legal review at 95% before Proposal"));
  const key = s.workflow?.find((v) => v.label === "Legal review")?.id;
  assert.ok(key);
  assert.equal(salesAction("Set the probability for Legal review to 80%", s), undefined);
  assert.equal(salesAction("Move Legal review stage after Proposal", s), undefined);
  assert.equal(salesAction("Rename the Proposal stage to Quote", s), undefined);
  assert.deepEqual(salesAction("Move Northstar to Legal review", s), {
    type: "update",
    field: "stage",
    company: "Northstar",
    value: "Legal review",
  });
  assert.deepEqual(salesAction("Set the probability for Northstar to 30%", s, true), {
    type: "update",
    field: "probability",
    company: "Northstar",
    value: "30%",
  });
  assert.deepEqual(salesAction("Add a deal for Fig worth $12k in Legal review", s), {
    type: "add",
    company: "Fig",
    amount: "$12k",
    stage: "Legal review",
    review: true,
  });
  for (const query of [
    "Show Legal review deals",
    "Find deals in Legal review",
    "List deals with stage Legal review",
  ]) {
    const action = salesAction(query, s);
    assert.ok(action?.type === "query", query);
    assert.equal(action.filters.status, key);
  }
});

test("Pinned views retain their own presentation without ever reintroducing removed fields or rolled-back rates", async () => {
  const { layoutForPin, pinView } = await import("./sales/pins.ts");
  const config = sales(
    stages("Calculate 8% commission", "Add a priority field", "Chart commission by priority"),
  );
  const [v] = pinView([], "  Week    one ", "forecast", config, { query: "Fictional account" });
  assert.equal(v.name, "Week one");
  assert.throws(() => pinView([v], "week one", "overview", {}, { query: "" }), FluidError);
  const change = layoutForPin(v, { ...config, rate: 1000 });
  assert.equal(change.metric, "commission");
  assert.equal({ ...config, rate: 1000, ...change }.rate, 1000);
  for (const key of ["workflow", "formulas", "rate", "costs", "fields", "goal"])
    assert(!Object.hasOwn(v.settings, key));
  assert.throws(() => layoutForPin(v, {}), FluidError);
  const [withStatus] = pinView([], "Offer", "table", {}, { query: "", status: "step_ba671fc5ed42" });
  assert.throws(() => layoutForPin(withStatus, {}), FluidError);
  assert.deepEqual(salesAction("Pin this report as Account review"), { type: "pin", name: "Account review" });
  assert.deepEqual(salesAction("Load saved view Account review"), { type: "recall", name: "Account review" });
});

test("Sales reps are private record changes. Queries resolve unique first names and unambiguous full names", async () => {
  const { addMember, removeMember } = await import("./sales/team.ts");
  const { owners } = await import("./sales/data.ts");
  const { ownerFor } = await import("./sales/query.ts");
  const team = addMember(owners, " Sam  Brown  ");
  assert.equal(team.length, 5);
  assert.equal(ownerFor("sam", team), "Sam Brown");
  assert.equal(ownerFor("Sam", addMember(team, "Sam Ellis")), undefined);
  assert.equal(ownerFor("sam brown", addMember(team, "Sam Ellis")), "Sam Brown");
  for (const value of ["Sam Brown", "Me", "Europe", "Won", "", "x".repeat(41), "<script>"]) {
    assert.throws(() => addMember(team, value), FluidError);
  }
  assert.deepEqual(salesAction("Add a team member named Sam Brown"), {
    type: "addMember",
    name: "Sam Brown",
  });
  assert.deepEqual(salesAction("Remove sales rep Sam Brown"), { type: "removeMember", name: "Sam Brown" });
  const action = salesAction("Show Sam’s deals", {}, true, team);
  assert.ok(action?.type === "query");
  assert.equal(action.filters.owner, "Sam Brown");
  assert.deepEqual(
    salesAction("Add a deal for Amber worth $80k assigned to Sam Brown in Proposal", {}, true, team),
    { type: "add", company: "Amber", owner: "Sam Brown", amount: "$80k", stage: "Proposal", review: true },
  );
  const row = { ...newDeal("new", day), owner: "Sam Brown" };
  assert.throws(() => removeMember(team, "Sam", [row]), FluidError);
  assert.throws(() => removeMember(team, "Sam", [], row), FluidError);
  assert.throws(() => removeMember(team, "Iris", []), FluidError);
  assert.deepEqual(removeMember(team, "Sam", []), owners);
});

test("Sales answers use existing measures and the same date, owner and region filters as the live table", () => {
  const records = starterDeals(day).deals;
  for (const [prompt, metric, by, owner, scope] of [
    ["What's our win rate?", "winRate", "owner", undefined, "all"],
    ["How much did we close this month?", "won", "owner", undefined, "won"],
    ["What’s my pipeline worth?", "pipeline", "stage", "Maya Chen", "open"],
    ["What’s Iris’s pipeline worth?", "pipeline", "stage", "Iris Park", "open"],
    ["Where do our deals come from?", "count", "source", undefined, "all"],
    ["How much commission will I make?", "commission", "stage", "Maya Chen", "retained"],
    ["Which region is performing best?", "won", "region", undefined, "won"],
    ["How many open deals does Noah have?", "count", "stage", "Noah Ellis", "open"],
    ["How many open deals do I have?", "count", "stage", "Maya Chen", "open"],
    ["Who's the top rep?", "won", "owner", undefined, "won"],
  ] as const) {
    const action = salesAction(prompt);
    assert.ok(action?.type === "query", prompt);
    assert.deepEqual(action.filters.question, { metric, by }, prompt);
    assert.equal(action.scope, scope);
    assert.equal(action.filters.owner, owner);
    const base = records.filter((d) => matches(d, { scope }, action.filters, day));
    if (prompt.endsWith("this month?"))
      assert.ok(base.length && base.every((d) => d.close.startsWith("2026-05")));
    const points = series(base, { rate: 800 }, metric, by, day);
    assert.ok(points.length > 0);
    for (const point of points)
      assert.equal(base.filter((d) => inSlice(d, { rate: 800 }, point.slice)).length, point.count);
  }
  assert.deepEqual(salesAction("Show deals worth more than $30,000 in Asia Pacific"), {
    type: "amount",
    value: "$30,000",
    filters: { region: "Asia Pacific" },
    exclusive: true,
  });
  assert.equal(salesAction("What's on my calendar this week?")?.type, "query");
});

test("Time groups retain year boundaries, labels, bar counts and exact values", () => {
  for (const day of ["2027-01-01", "2028-02-29", "2029-04-01", "2030-12-31"]) {
    const rows = starterDeals(day).deals;
    for (const key of ["quarter", "year"] as const) {
      const config = sales(stages("Chart revenue by " + key));
      assert.equal(config.dimension, key);
      const data = series(rows, config, "won", key, day);
      assert.equal(
        data.reduce((sum, d) => sum + d.count, 0),
        25,
      );
      assert.equal(
        data.reduce((sum, d) => sum + d.total, 0),
        86800000,
      );
      assert.equal(new Set(data.map((d) => d.name)).size, data.length);
      for (const point of data) {
        const filtered = rows.filter((d) => inSlice(d, config, point.slice));
        assert.equal(filtered.length, point.count);
        assert.equal(summarize(filtered).revenue, point.total);
        assert.ok(filtered.every((d) => d.stage === "Won" && point.name.endsWith(d.close.slice(0, 4))));
      }
    }
  }
});

test("Margin is calculated from the matching dollars and never averages row percentages", () => {
  const a = { ...newDeal("a", day), amount: 10000, cost: 5000 };
  const b = { ...newDeal("b", day), amount: 90000, cost: 108000 };
  const z = { ...newDeal("zero", day), amount: 0, cost: 1234 };
  const rows = [a, b, z];
  assert.equal(marginOf(rows), -13);
  assert.equal(marginLabel([z]), "—");
  assert.equal(marginLabel([a]), "50%");
  assert.equal(marginLabel([b]), "-20%");
  const table = sales(stages("Calculate profit margin %"));
  assert.ok(table.costs && visibleColumns(table).includes("margin"));
  const s = sales(stages("Chart profit margin by owner"));
  assert.equal(s.metric, "margin");
  const [point] = series(rows, s, "margin", "owner", day);
  assert.equal(point.total, -13);
  assert.equal(point.count, 2);
  assert.deepEqual(
    rows.filter((d) => inSlice(d, s, point.slice)),
    [a, b],
  );
  const [header, first, second, zero] = csv(rows, s).split("\r\n");
  assert.ok(header.endsWith('"Profit margin (%)"'));
  assert.ok(first.endsWith(",50") && second.endsWith(",-20") && zero.endsWith(',""'));
  for (const trial of [
    { columns: ["margin"] },
    { order: { by: "margin", desc: true } },
    { metric: "margin", plot: "donut", costs: true },
  ])
    assert.equal(salesSchema.safeParse(trial).success, false);
});

test("What-if projections use the same cents and probabilities without changing the book", async () => {
  const { projectOpen, simulationRequest } = await import("./sales/simulation.ts");
  const { deals } = starterDeals(day);
  const before = structuredClone(deals);
  const target = deals[0].id;
  const rate = simulationRequest("What if we win 70% of our pipeline?");
  assert.deepEqual(rate, { type: "simulate", chance: 70, discount: 0 });
  assert.equal(projectOpen(deals, rate!).projected, 34090000);
  const requests = [
    ["What if Northstar closes?", 100, 0, 25640000],
    ["What if Northstar falls through?", 0, 0, 20840000],
    ["What if we lose Northstar?", 0, 0, 20840000],
    ["What if we close the Northstar deal at a 10% discount?", 100, 10, 25160000],
    ["What if we offer a 10% discount to Northstar?", undefined, 10, 24296000],
  ] as const;
  for (const [phrase, chance, discount, projected] of requests) {
    const request = { type: "simulate" as const, company: "Northstar", chance, discount };
    assert.deepEqual(salesAction(phrase), request);
    const result = projectOpen(deals, { ...request, target });
    assert.deepEqual(result, {
      count: 14,
      applied: 1,
      scope: 4800000,
      total: 48700000,
      current: 24680000,
      projected,
      delta: projected - 24680000,
    });
  }
  assert.equal(projectOpen(deals, { target: "removed", discount: 50, chance: 100 }).applied, 0);
  assert.equal(projectOpen(deals, { target: deals[2].id, discount: 50, chance: 0 }).delta, 0);
  assert.equal(salesAction("What if we win Northstar?")?.type, "simulate");
  assert.equal(salesAction("We won Northstar")?.type, "update");
  assert.deepEqual(deals, before);
});
test("Active chart, language and flag rules keep the same semantics in the initial CRM", () => {
  const a = stages("Make the chart bigger");
  assert.equal(a.parts[0].settings.variant ?? "overview", "overview");
  assert.ok(sales(a).largeChart);
  assert.equal(sales(stages("Make the chart bigger", "Restore chart size")).largeChart, false);
  assert.equal(sales(stages("Use a bar chart")).homeChart?.plot, "bars");
  const font = start();
  assert.notEqual(edit("Change the font", font).theme.heading, font.theme.heading);
  assert.equal(salesAction("text should be bigger"), undefined);
  assert.equal(salesAction("text Northstar tomorrow")?.type, "unsupported");
  assert.equal(salesAction("calculate ARR")?.type, "unsupported");
  const stale = sales(stages("Flag stale deals"));
  const data = starterDeals(day).deals;
  const rows = [
    ...data,
    { ...data[4], next: "" },
    { ...data[5], completed: true },
    { ...data[7], close: offsetDay(day, -2) },
  ];
  const risk = rows.filter((r) => highlighted(r, stale.highlight, day));
  assert.equal(risk.length, 5);
  assert.deepEqual(
    risk,
    rows.filter((r) => matches(r, {}, { query: "", stalled: true }, day)),
  );
  assert.equal(sales(stages("Flag high-value deals")).highlight?.type, "amount");
});

test("Batch owners are always explicit and matching is limited to named sales fields", () => {
  assert.deepEqual(salesAction("Assign all Europe deals to Iris"), {
    type: "assignGroup",
    owner: "Iris Park",
    group: "matching",
    scope: "all",
    filters: { query: "", region: "Europe" },
  });
  assert.deepEqual(salesAction("Give the selected deals to me"), {
    type: "assignGroup",
    owner: "Maya Chen",
    group: "selected",
    scope: "all",
    filters: { query: "" },
  });
  assert.equal(salesAction("Assign all Europe deals to Casey")?.type, "unsupported");
  assert.equal(
    salesAction("Assign all Europe deals to Iris", {}, false, ["Iris Park", "Iris Jones"])?.type,
    "unsupported",
  );
  assert.equal(salesAction("Assign all imaginary deals to Maya")?.type, "unsupported");
  assert.equal(salesAction("Assign Northstar to Iris")?.type, "update");
});

test("Reactive flags use the same units as input, formulas and financial reports", () => {
  const rows = starterDeals(day).deals;
  const design = stages(
    "Add a number field called Seats",
    "Calculate MRR as deal value / 12",
    "Track cost and profit",
    "Calculate 8% commission",
  );
  const [seats] = sales(design).fields!;
  const threshold = edit("Flag deals with Seats over 10", design);
  const rule = sales(threshold).highlight!;
  assert.deepEqual(rule, { type: "metric", key: seats.key, limit: 10, comparison: "above", open: false });
  assert.equal(highlighted(rows[0], rule, day, sales(threshold)), false);
  const populated = { ...rows[0], values: { [seats.key]: "11" } };
  assert.equal(highlighted(populated, rule, day, sales(threshold)), true);
  const matches = (prompt: string, d = rows[0]) => {
    const config = sales(edit(prompt, design));
    return highlighted(d, config.highlight, day, config);
  };
  assert.equal(matches("Flag deals where Seats is below 1"), false);
  assert.equal(
    matches("Flag deals where Seats is below 1", { ...rows[0], values: { [seats.key]: "0" } }),
    true,
  );
  assert.equal(matches("Highlight MRR at least $4000"), true);
  assert.equal(matches("Highlight MRR over $4,000"), false);
  assert.equal(matches("Flag deals with commission over $3800"), true);
  assert.equal(matches("Flag open deals with profit margin below 80%"), true);
  assert.equal(matches("Flag profit below -5000", { ...rows[0], cost: 6000000 }), true);
  assert.throws(() => edit("Flag seats above $600", design), FluidError);
  assert.throws(() => edit("Flag untracked above 1", design), FluidError);
  assert.equal(sales(edit("Remove Seats field", threshold)).highlight, undefined);
  const stale = structuredClone(threshold);
  sales(stale).fields!.shift();
  assert.equal(readDesign(stale), null);
});

test("Deal changes respect field definitions and never write to computed columns", () => {
  const config = sales(
    stages(
      "Add a number field called Seats",
      "Add a date field called Renewal",
      "Add a checkbox called Signed",
      "Add a priority field",
      "Calculate MRR as deal value / 12",
      "Track cost and profit",
    ),
  );
  const d = starterDeals(day).deals[0];
  const change = (text: string) => {
    const action = salesAction(text, config, true);
    assert.ok(action?.type === "recordField", text);
    assert.equal(action.company, "Northstar");
    const { record } = applyRecordField(d, config, action, day, numberFromWords);
    return action.key.startsWith("f") ? Object.values(record.values)[0] : record;
  };
  assert.equal(change("Set Northstar’s Seats to 12"), "12");
  assert.equal(change("Change Seats for Northstar to 0"), "0");
  assert.equal(change("Set Renewal on Northstar to tomorrow"), "2026-05-11");
  assert.equal(change("Mark Northstar as Signed"), "yes");
  assert.equal(change("Uncheck Northstar Signed"), "no");
  assert.equal(change("Make Northstar high priority"), "High");
  assert.equal(change("Set Northstar priority to medium"), "Medium");
  assert.deepEqual(change("Set Northstar's cost to $4.3k"), { ...d, cost: 430000 });
  assert.deepEqual(change("Change region for Northstar to europe"), { ...d, region: "Europe" });
  assert.deepEqual(change("Set Northstar’s lead source to referral"), { ...d, source: "Referral" });
  assert.deepEqual(change("Update Northstar email to demo@example.org"), { ...d, email: "demo@example.org" });
  assert.deepEqual(change("Change Northstar’s contact to Anne Lee"), { ...d, contact: "Anne Lee" });
  for (const bad of [
    "Set Seats for Northstar to $90",
    "Set Northstar MRR to 100",
    "Set Northstar Renewal to 2027-02-29",
    "Set Northstar priority to maybe",
    "Change Northstar Source to Maybe",
    "Set Northstar email to wrong",
  ])
    assert.throws(() => change(bad), FluidError, bad);
  assert.deepEqual(d.values, {});
});

test("Naming the app with ‘call it’ never places a call or masks a contact request", () => {
  for (const phrase of [
    "Call it Pipeline HQ",
    "Call this workspace Pipeline HQ",
    "Call the sales app Pipeline HQ",
  ]) {
    assert.equal(salesAction(phrase), undefined);
    const d = stages(phrase);
    assert.equal(d.name, "Pipeline HQ");
    assert.equal(d.parts[0].title, "Pipeline HQ");
  }
  assert.equal(salesAction("Call Leah")?.type, "unsupported");
  assert.equal(salesAction("Call Northstar tomorrow")?.type, "unsupported");
});

test("A proposed price rounds once like the forecast and keeps percentages separate from odds", () => {
  for (const [input, expected] of [
    ["Give Northstar a 10% discount", 4320000],
    ["Increase Northstar by 10%", 5280000],
    ["Take $500 off the Northstar deal", 4750000],
    ["Apply a 2.75 percent discount to Northstar", 4668000],
    ["Raise the value of Northstar by $1.25k", 4925000],
    ["Cut Northstar's deal value by $15,000", 3300000],
    ["Discount Northstar by 100%", 0],
  ] as const) {
    const action = salesAction(input, {}, true);
    assert.ok(action?.type === "reprice", input);
    assert.equal(action.company, "Northstar");
    assert.equal(adjustedPrice(4800000, action), expected);
  }
  assert.equal(adjustedPrice(105, priceChange("Discount Sample by 50%")!), 53);
  for (const amount of ["101%", "$48,000.01", "3.748%", "$30,00", "10", "$-100", "0%", "$0.00"]) {
    assert.throws(
      () => adjustedPrice(4800000, { type: "reprice", company: "Northstar", lower: true, amount }),
      FluidError,
    );
  }
  assert.equal(priceChange("Increase Northstar's win probability by 10%"), undefined);
  assert.equal(salesAction("Raise all prices by 5%")?.type, "unsupported");
  assert.equal(salesAction("Increase font size by 10%"), undefined);
});

test("Natural CRM prompts distinguish a rep, a group and an account from presentation settings", () => {
  for (const [input, expected] of [
    ["How much revenue did Maya close?", ["won", "source", "Maya Chen", "won"]],
    ["How many deals have we won?", ["count", "owner", undefined, "won"]],
    ["How many opportunities has Noah lost this quarter?", ["count", "source", "Noah Ellis", "lost"]],
  ] as const) {
    const q = salesAction(input);
    assert.ok(q?.type === "query" && q.filters.question);
    assert.deepEqual([q.filters.question.metric, q.filters.question.by, q.filters.owner, q.scope], expected);
  }
  assert.deepEqual(
    salesAction("How many deals did I win?"),
    salesAction("How many opportunities has Maya won?"),
  );
  assert.deepEqual(salesAction("Show only my won deals"), {
    type: "query",
    filters: { query: "", owner: "Maya Chen" },
    mode: "table",
    scope: "won",
  });
  assert.deepEqual(salesAction("Tell me which rep owns Northstar"), { type: "open", company: "Northstar" });
  assert.deepEqual(salesAction("Mark Northstar as a win"), {
    type: "update",
    field: "stage",
    company: "Northstar",
    value: "Won",
  });
  const reminder = salesAction("Remind me to follow up with Northstar in two days");
  assert.deepEqual(reminder, {
    type: "followup",
    company: "Northstar",
    text: "Follow up with Northstar",
    offset: 2,
  });
  assert.deepEqual(salesAction("Schedule a meeting for Northstar in 2 weeks"), {
    type: "followup",
    company: "Northstar",
    offset: 14,
    text: "Meeting with Northstar",
  });
  for (const input of [
    "Send Northstar a follow-up tomorrow",
    "Drop all deals for now",
    "Schedule a meeting for Northstar at 3pm",
  ])
    assert.equal(salesAction(input)?.type, "unsupported", input);
  assert.equal(sales(stages("Make this a sales manager dashboard")).role, "lead");
  assert.equal(sales(stages("Rename the first stage to Prospect")).workflow?.[0].label, "Prospect");
  assert.throws(() => stages("Rename the seventh stage to Negotiation"), FluidError);
  assert.equal(sales(stages("Apply a 5 percent commission on every deal")).rate, 500);
  assert.equal(sales(stages("Compute commission at 12%")).rate, 1200);
  assert.equal(sales(stages("Rank accounts by deal count")).accountOrder, "count");
  assert.equal(sales(stages("Give me a pie chart showing where deals come from")).dimension, "source");
  assert.equal(stages("Make this easier to scan").parts[0].settings.density, "roomy");
  assert.equal(stages("Open the deals spreadsheet").parts[0].settings.variant, "table");
});

test("A requested sort reveals its field and removing that field clears the sort", () => {
  for (const [phrase, key] of [
    ["Rank deals by probability", "probability"],
    ["Sort by expected revenue", "weighted"],
  ] as const) {
    const sorted = stages(phrase);
    assert.equal(sales(sorted).order?.by, key);
    assert.ok(visibleColumns(sales(sorted)).includes(key));
  }
  assert.equal(sales(stages("Rank deals by probability", "Hide probability column")).order, undefined);
  assert.deepEqual(sales(stages("Rank deals by probability", "Hide owner column")).order, {
    by: "probability",
    desc: true,
  });
});
