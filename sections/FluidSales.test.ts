import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";

const app = (page: Page) => page.locator("[data-part=crm] .rs");
const text = (page: Page) => page.locator(".fluid-composer textarea");
const btn = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const field = (page: Page, name: string | RegExp) =>
  app(page).getByLabel(name, { exact: typeof name === "string" });
const count = (page: Page) => app(page).locator(".rs-records .rs-count");
const input = (page: Page, name: string | RegExp) => {
  const dialog = page.getByRole("dialog");
  if (name === "Notes") return dialog.getByRole("textbox", { name });
  if (name === "Stage" || name === "Owner" || name === "Field type")
    return dialog.getByRole("combobox", { name, exact: true });
  return dialog.getByLabel(name, { exact: typeof name === "string" });
};
const mode = async (page: Page, view: string) => expect(app(page)).toHaveAttribute("data-view", view);
const submit = async (page: Page, phrase: string) => {
  const box = text(page);
  await box.fill(phrase);
  await box.press("Enter");
  await expect(box, phrase).toHaveValue("");
  await expect(btn(page, "Send prompt")).toBeVisible();
};
const start = async (page: Page) => {
  await page.goto("/fluid/demo");
  await mode(page, "overview");
  await expect(btn(page, "Group deals by owner")).toBeEnabled();
};
const checkA11y = async (page: Page) => {
  const checks = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    checks.violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary])]),
  ).toEqual([]);
};
const privateStorage = async (page: Page) =>
  page.evaluate(async () => {
    const req = indexedDB.open("fluid");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction("drafts").objectStore("drafts").getAll();
    const rows = await new Promise<unknown>((resolve, reject) => {
      tx.onsuccess = () => resolve(tx.result);
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return JSON.stringify([rows, sessionStorage, localStorage]);
  });

test("The live demo starts instantly on the blank canvas, previews then keeps a real deal across views", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await page.goto("/fluid");
  await expect(app(page)).toHaveCount(0);
  await btn(page, "Try live demo").click();
  await mode(page, "overview");
  const selected = field(page, /^Select Northstar · Enterprise/);
  await selected.check();
  await field(page, /^Stage for Northstar · Enterprise/).selectOption("Won");
  const kpis = app(page).locator(".rs-kpis");
  for (const value of ["$439,000", "$208,400", "$916,000"]) await expect(kpis).toContainText(value);
  await btn(page, "Group deals by owner").click();
  await mode(page, "pipeline");
  await expect(field(page, "Group deals by")).toHaveValue("owner");
  await btn(page, "Cancel preview").click();
  await mode(page, "overview");
  await expect(selected).toBeChecked();
  await btn(page, "Group deals by owner").click();
  await btn(page, "Apply preview").click();
  await mode(page, "pipeline");
  await field(page, /^Move Northstar · Enterprise/).selectOption("Iris Park");
  await submit(page, "Switch to dark mode");
  await expect(app(page)).toHaveAttribute("data-dark", "true");
  await btn(page, "Undo").click();
  await expect(app(page)).toHaveAttribute("data-dark", "false");
  await expect(field(page, /^Move Northstar · Enterprise/)).toHaveValue("Iris Park");
  await btn(page, "Overview").click();
  await expect(kpis).toContainText("$916,000");
  await expect(selected).toBeChecked();
  await expect(app(page).locator("tbody tr").first()).toContainText("Iris");
  await btn(page, "Undo record change").click();
  await expect(app(page).locator("tbody tr").first()).toContainText("Maya");
  await expect(kpis).toContainText("$916,000");
  expect(calls).toEqual([]);
});

test("Edit a deal without losing an unfinished form, change the schema, then save into all reports", async ({
  page,
}) => {
  await start(page);
  await btn(page, /^Northstar.*Enterprise/).click();
  const notes = "Pending quote only in session 9403";
  await input(page, "Notes").fill(notes);
  await input(page, "Deal value (USD)").fill("53450.25");
  await btn(page, "Keep draft").click();
  await submit(page, "Add a priority field");
  await submit(page, "Calculate 8% commission");
  await submit(page, "Track cost and profit");
  await submit(page, "Switch to dark mode");
  await btn(page, /^Resume draft/).click();
  await expect(input(page, "Notes")).toHaveValue(notes);
  await expect(input(page, "Deal value (USD)")).toHaveValue("53450.25");
  await input(page, /Priority/).selectOption("High");
  await input(page, "Cost (USD)").fill("8250");
  await expect(page.getByRole("dialog")).toContainText("$4,276.02");
  await expect(page.getByRole("dialog")).toContainText("$45,200.25");
  await checkA11y(page);
  await btn(page, "Save changes").click();
  await expect(btn(page, /^Resume draft/)).toHaveCount(0);
  await expect(field(page, /^Priority for Northstar · Enterprise/)).toHaveValue("High");
  await submit(page, "Group deals by priority");
  await expect(field(page, /^Move Northstar · Enterprise/)).toHaveValue("High");
  await submit(page, "Chart commission by priority");
  await mode(page, "forecast");
  await expect(field(page, "Chart measure")).toHaveValue("commission");
  await field(page, "Chart style").selectOption("donut");
  await app(page).locator(".rs-ring-list button").filter({ hasText: "High" }).click();
  await expect(count(page)).toHaveText("1");
  await expect(app(page).locator(".rs-subtotal")).toContainText("$4,276.02");
  await expect(app(page).locator(".rs-subtotal")).toContainText("$45,200.25");
  await btn(page, "Clear filters").click();
  await expect(count(page)).toHaveText("48");
  const saved = await privateStorage(page);
  expect(saved).toContain("Priority");
  expect(saved).not.toContain(notes);
  expect(saved).not.toMatch(/Pending quote|53450\.25|Northstar|Leah Wong/);
});

test("The CRM can change data using plain language without sharing account names or values", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await start(page);
  await submit(page, "Add a deal for Teal Bay worth $62k");
  await expect(count(page)).toHaveText("49");
  await submit(page, "Assign Teal Bay to Noah");
  await submit(page, "Set Teal Bay’s probability to 75%");
  await expect(app(page).locator(".rs-kpis")).toContainText("$293,300");
  await submit(page, "Set Teal Bay’s value to $62,415.80");
  await submit(page, "Move Teal Bay to Won");
  await expect(app(page).locator(".rs-kpis")).toContainText("$930,415.80");
  await submit(page, "Find Teal Bay");
  await mode(page, "table");
  await expect(count(page)).toHaveText("1");
  await expect(field(page, "Search deals")).toHaveValue("Teal Bay");
  await expect(app(page).locator("tbody tr")).toContainText("Noah");
  await submit(page, "Calculate 5% commission");
  await expect(app(page).locator(".rs-subtotal")).toContainText("$3,120.79");
  await submit(page, "Undo deal change");
  await expect(field(page, /^Stage for Teal/)).toHaveValue("Discovery");
  await text(page).fill("Show all deals");
  await expect(count(page)).toHaveText("49");
  await btn(page, "Cancel preview").click();
  await expect(count(page)).toHaveText("1");
  await submit(page, "Show all deals");
  await expect(count(page)).toHaveText("49");
  await submit(page, "Show deals over $62,400");
  await expect(count(page)).toHaveText("3");
  await submit(page, "Clear filters");
  await expect(count(page)).toHaveText("49");
  const saved = await privateStorage(page);
  expect(saved).toContain("commission");
  expect(saved).not.toMatch(/Teal Bay|\b62415\b|62,415|62,400/);
  expect(calls).toEqual([]);
});

test("Selections survive filtering, apply only to matching records and export exactly those rows", async ({
  page,
}) => {
  await start(page);
  await btn(page, "Deals").first().click();
  await field(page, /^Select Northstar · Enterprise/).check();
  await field(page, /^Select Layers · Team/).check();
  await expect(app(page).locator(".rs-batch")).toContainText("2 selected");
  await btn(page, "Filters").click();
  await input(page, "Stage").selectOption("Proposal");
  await btn(page, "Apply filters").click();
  await expect(count(page)).toHaveText("4");
  await expect(app(page).locator(".rs-batch")).toContainText("1 selected");
  const download = page.waitForEvent("download");
  await btn(page, "Export selected").click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain("Northstar");
  expect(csv).not.toContain("Layers");
  await field(page, "Set stage for selected deals").selectOption("Won");
  await expect(count(page)).toHaveText("3");
  await btn(page, "Clear filters").click();
  await expect(field(page, /^Select Layers · Team/)).toBeChecked();
  await expect(field(page, /^Stage for Layers · Team/)).toHaveValue("Qualified");
  await expect(field(page, /^Stage for Northstar · Enterprise/)).toHaveValue("Won");
  await btn(page, "Columns").click();
  await btn(page, "Weighted value").click();
  await btn(page, "Apply columns").click();
  await expect(app(page).locator("td[data-col=weighted]").first()).toHaveText(/48,000/);
  await btn(page, "Add field").click();
  await input(page, "Field name").fill("Review");
  await input(page, "Field type").selectOption("checkbox");
  await page.getByRole("dialog").getByRole("button", { name: "Add field", exact: true }).click();
  const reviewed = field(page, /^Review for Layers · Team/);
  await reviewed.check();
  await submit(page, "Group deals by review");
  await expect(field(page, /^Move Layers · Team/)).toHaveValue("Yes");
  await submit(page, "Chart deals by Review");
  await expect(field(page, "Chart measure")).toHaveValue("count");
  await expect(app(page).locator(".rs-reports")).toContainText("Review");
});

test("A stored draft cannot overwrite a record that changed elsewhere, and follow-ups use that same row", async ({
  page,
}) => {
  await start(page);
  await btn(page, /^Northstar.*Enterprise/).click();
  await input(page, "Notes").fill("Needs another call");
  await btn(page, "Keep draft").click();
  await field(page, /^Stage for Northstar · Enterprise/).selectOption("Qualified");
  await btn(page, /^Resume draft/).click();
  await btn(page, "Save changes").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("record changed");
  await btn(page, "Discard draft").click();
  await btn(page, /^Follow-ups/).click();
  const done = field(page, "Complete Review the final quote for Northstar");
  await done.check();
  await expect(done).toBeChecked();
  await expect(btn(page, /^Follow-ups/)).toContainText("1");
  await btn(page, "Accounts").click();
  await btn(page, "Next accounts").click();
  await btn(page, /^Northstar/).click();
  await expect(input(page, /^Stage for Northstar · Enterprise/)).toHaveValue("Qualified");
  await btn(page, "New deal for Northstar").click();
  await expect(input(page, "Company")).toHaveValue("Northstar");
  await input(page, "Deal name").fill("Second order");
  await input(page, "Deal value (USD)").fill("1200");
  await btn(page, "Create deal").click();
  await btn(page, "Overview").click();
  await expect(count(page)).toHaveText("49");
  await expect(btn(page, /^Northstar.*Second order/)).toBeVisible();
  await btn(page, /^Follow-ups/).click();
  await expect(done).toBeChecked();
});

test("The dashboard and flags are configurable through both preview and direct controls", async ({
  page,
}) => {
  const api: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    api.push(r.request().url());
    return r.abort();
  });
  await start(page);
  const dash = app(page).locator(".rs-main");
  await btn(page, "More ideas").click();
  const ideas = page.getByRole("dialog", { name: "Adapt your CRM" });
  await ideas.getByRole("button", { name: "Pin follow-ups to the dashboard" }).click();
  await expect(dash.locator(".rs-next + .rs-kpis")).toBeVisible();
  await btn(page, "Apply preview").click();
  const due = field(page, "Complete Review the final quote for Northstar");
  await due.click();
  await expect(due).toHaveCount(0);
  await submit(page, "Show the team leaderboard");
  await submit(page, "Move the team leaderboard to the top");
  await expect(dash.locator(".rs-team + .rs-next")).toBeVisible();
  await submit(page, "Flag open deals over $40k");
  const alerts = dash.locator(".rs-watch");
  await expect(alerts).toContainText("5 matches");
  await btn(page, "Only flagged").click();
  await expect(count(page)).toHaveText("5");
  await field(page, /^Stage for Northstar · Enterprise/).selectOption("Won");
  await expect(alerts).toContainText("4 matches");
  await expect(count(page)).toHaveText("4");
  await btn(page, "Show unflagged too").click();
  await expect(count(page)).toHaveText("48");
  await btn(page, "Edit highlight rule").click();
  const modal = page.getByRole("dialog");
  await modal.getByRole("combobox", { name: "Rule", exact: true }).selectOption("overdue");
  await btn(page, "Move Next follow-ups up").click();
  await modal.getByRole("button", { name: "Charts", exact: true }).click();
  await btn(page, "Apply changes").click();
  await expect(dash.locator(".rs-next + .rs-team")).toBeVisible();
  await expect(dash.locator(".rs-reports")).toHaveCount(0);
  await expect(alerts).toContainText("1 match");
  await btn(page, "Only flagged").click();
  await expect(count(page)).toHaveText("1");
  await submit(page, "Remove highlights");
  await expect(count(page)).toHaveText("48");
  await submit(page, "Reset the dashboard");
  await expect(dash.locator(".rs-kpis + .rs-reports + .rs-records")).toBeVisible();
  await expect(app(page).locator(".rs-kpis")).toContainText("$916,000");
  expect(api).toEqual([]);
});

test("A live histogram uses CRM rows and the same filters and selection as the table", async ({ page }) => {
  await start(page);
  await submit(page, "Add a histogram of deal values");
  await mode(page, "forecast");
  const graph = app(page).locator(".rs-chart");
  const bars = graph.locator(".rs-point[data-bars=true]");
  await expect(bars).toHaveCount(6);
  await expect(field(page, "Chart style")).toHaveValue("histogram");
  await expect(graph.locator(".rs-graph")).toBeVisible();
  expect((await graph.locator(".rs-graph").boundingBox())!.height).toBeGreaterThan(125);
  const high = graph.getByRole("button", { name: /^\$56,000 to \$66,000/ });
  await high.click();
  await expect(count(page)).toHaveText("5");
  await expect(high).toHaveAttribute("aria-pressed", "true");
  await field(page, /^Select Cobalt · Regional/).check();
  await btn(page, "Clear filters").click();
  await field(page, "Histogram bins").selectOption("8");
  await expect(bars).toHaveCount(8);
  await expect(field(page, /^Select Cobalt · Regional/)).toBeChecked();
  await field(page, "Search deals").fill("Regional expansion");
  await expect(count(page)).toHaveText("1");
  await expect(bars).toHaveCount(1);
  await expect(graph.getByRole("button", { name: /^\$65,000/ })).toBeVisible();
  await submit(page, "Set the amount for Cobalt to $41,000");
  await expect(graph.getByRole("button", { name: /^\$41,000/ })).toBeVisible();
  await field(page, "Search deals").clear();
  await field(page, "Chart style").selectOption("bars");
  await field(page, "Chart measure").selectOption("weighted");
  await field(page, "Chart grouping").selectOption("month");
  expect(await graph.locator(".rs-point>span:visible").count()).toBeGreaterThan(5);
  await expect(graph.locator(".rs-hits")).toBeVisible();
  await checkA11y(page);
});

test("All pipeline columns are reachable on narrow phones, including renamed stages", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await start(page);
  await field(page, "Sales view").selectOption("pipeline");
  const columns = app(page).getByRole("group", { name: "Pipeline columns" });
  const active = app(page).locator(".rs-lane:visible h3");
  await expect(columns.getByRole("button")).toHaveCount(5);
  for (const button of await columns.getByRole("button").all()) {
    await expect(button).toBeInViewport({ ratio: 0.98 });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
  }
  await expect(active).toHaveText("Lost");
  await btn(page, "Edit stages").click();
  const name = "Procurement and legal review";
  await input(page, "Stage 3").fill(name);
  await btn(page, "Save stages").click();
  const select = field(page, "Visible pipeline column");
  await expect(select).toBeInViewport({ ratio: 0.98 });
  await select.selectOption({ label: name + " (4)" });
  await expect(active).toHaveText(name);
  await expect(app(page).locator(".rs-lane:visible")).toContainText("Northstar");
  await expect(columns.getByRole("button")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("The CRM adapts to small touch screens with navigable lanes, safe filters and keyboard-accessible dialogs", async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  const view = field(page, "Sales view");
  await view.selectOption("pipeline");
  const visible = app(page).locator(".rs-lane:visible");
  await expect(visible).toHaveCount(1);
  await expect(visible.locator("h3")).toHaveText("Discovery");
  await btn(page, /^Proposal 4/).click();
  await expect(visible.locator("h3")).toHaveText("Proposal");
  await field(page, /^Stage for Northstar · Enterprise/).selectOption("Qualified");
  await expect(visible.locator("h3")).toHaveText("Qualified");
  await expect(visible).toContainText("Northstar");
  await btn(page, /^Discovery 5/).click();
  await expect(visible.locator("h3")).toHaveText("Discovery");
  await field(page, "Group deals by").selectOption("owner");
  await expect(visible).toContainText("Maya Chen");
  await view.selectOption("overview");
  await btn(page, "Customize dashboard").click();
  const modal = page.getByRole("dialog");
  await modal.getByRole("combobox", { name: "Rule", exact: true }).selectOption("amount");
  await modal.getByRole("spinbutton", { name: "Threshold (USD)" }).fill("49000");
  await btn(page, "Team leaderboard").click();
  await btn(page, "Next follow-ups").click();
  if (browserName === "chromium") await checkA11y(page);
  await btn(page, "Apply changes").click();
  await btn(page, "More ideas").click();
  await modal.getByRole("button", { name: "Add a histogram of deal values" }).click();
  await btn(page, "Apply preview").click();
  await mode(page, "forecast");
  await expect(field(page, "Chart style")).toHaveValue("histogram");
  await view.selectOption("overview");
  await expect(app(page).locator(".rs-next")).toBeVisible();
  for (const width of [768, 390, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 601 : 820 });
    const widthDelta = await page.evaluate(() =>
      Math.max(
        ...[
          document.documentElement,
          ...document.querySelectorAll<HTMLElement>(".rs, .rs-main, .rs-panel, .rs-watch, .fluid-stage"),
        ].map((el) => el.scrollWidth - el.clientWidth),
      ),
    );
    expect(widthDelta).toBeLessThanOrEqual(1);
  }
  await btn(page, "New deal").click();
  await input(page, "Company").fill("Mosaic");
  await page.keyboard.press("Escape");
  await expect(btn(page, /Resume draft · Mosaic/)).toBeVisible();
  if (browserName === "chromium") await checkA11y(page);
});

test("Compound changes undo together and queries never put names, dates or notes in saved design history", async ({
  page,
}) => {
  const api: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    api.push(route.request().method());
    return route.abort();
  });
  await start(page);
  await submit(page, "Add a priority field, then group by it");
  await mode(page, "pipeline");
  await expect(field(page, "Group deals by")).toContainText("Priority");
  await btn(page, "Undo").click();
  await mode(page, "overview");
  await expect(field(page, /^Priority for/)).toHaveCount(0);
  await submit(page, "Group by owner and show only open deals");
  await mode(page, "pipeline");
  await expect(field(page, "Group deals by")).toHaveValue("owner");
  await expect(app(page).locator(".rs-tags")).toContainText("Open deals");
  await submit(page, "Show all deals");
  await submit(page, "Show revenue by region as a pie chart");
  await expect(field(page, "Chart style")).toHaveValue("donut");
  await expect(field(page, "Chart measure")).toHaveValue("won");
  await submit(page, "Filter by region Europe");
  await mode(page, "table");
  await expect(app(page).locator(".rs-tags")).toContainText("Europe");
  await expect(field(page, "Search deals")).toHaveValue("");
  await submit(page, "Show Maya's deals");
  await expect(app(page).locator(".rs-tags")).toContainText("Maya Chen");
  await submit(page, "Clear filters");
  await expect(count(page)).toHaveText("48");
  await submit(page, "Make the table show 25 rows");
  await expect(app(page).locator("tbody tr")).toHaveCount(25);
  await submit(page, "New deal: Blackbird, $50k, proposal stage");
  await expect(count(page)).toHaveText("49");
  await expect(field(page, /^Stage for Blackbird/)).toHaveValue("Proposal");
  await submit(page, "Add a note to Blackbird: Await revised private agreement");
  await submit(page, "Add a follow-up for Blackbird tomorrow: Call before noon");
  await mode(page, "followups");
  await expect(field(page, /^Complete Call before noon for Blackbird/)).toBeVisible();
  await submit(page, "Open the Blackbird deal");
  await expect(input(page, "Notes")).toHaveValue("Await revised private agreement");
  await btn(page, "Cancel").click();
  await submit(page, "Delete the Blackbird deal");
  await expect(page.getByRole("dialog")).toContainText("Blackbird");
  await btn(page, "Remove deal").click();
  await expect(field(page, /^Complete Call before noon for Blackbird/)).toHaveCount(0);
  await btn(page, "Dismiss record notice").click();
  await btn(page, "Undo record change").click();
  await expect(field(page, /^Complete Call before noon for Blackbird/)).toBeVisible();
  expect(await privateStorage(page)).not.toMatch(
    /Maya['’]s|Blackbird|private agreement|Call before noon|Filter by region Europe/i,
  );
  expect(api).toEqual([]);
});

test("Computed columns operate on live data across the form, list, analytics and CSV", async ({ page }) => {
  await start(page);
  await submit(page, "Calculate MRR as deal value / 12");
  await mode(page, "table");
  const first = app(page).locator("tbody tr").first();
  await expect(first.locator(".rs-computed")).toHaveText("$4,000");
  await btn(page, "Add field").click();
  await input(page, "Field name").fill("Setup fee");
  await input(page, "Field type").selectOption("calculation");
  await input(page, "Calculation").fill("Deal value × 5%");
  await page.getByRole("dialog").getByRole("button", { name: "Add field", exact: true }).click();
  await expect(first.locator(".rs-computed")).toHaveText(["$4,000", "$2,400"]);
  await btn(page, /^Northstar.*Enterprise/).click();
  await input(page, "Deal value (USD)").fill("60000");
  await expect(page.getByRole("dialog")).toContainText("$5,000");
  await expect(page.getByRole("dialog")).toContainText("$3,000");
  await btn(page, "Save changes").click();
  await submit(page, "Chart MRR by owner");
  await mode(page, "forecast");
  await expect(app(page).locator(".rs-reports")).toContainText("MRR by owner");
  await expect(app(page).locator(".rs-hits button").first()).toHaveAccessibleName(/\$/);
  await expect(first.locator(".rs-computed")).toHaveText(["$5,000", "$3,000"]);
  const download = page.waitForEvent("download");
  await submit(page, "Export to CSV");
  const saved = await readFile(await (await download).path(), "utf8");
  expect(saved.split("\r\n")[1]).toMatch(/,5000,3000$/);
  await submit(page, "Add a histogram of MRR");
  await expect(field(page, "Chart style")).toHaveValue("histogram");
  await expect(app(page).locator(".rs-hits button").first()).toHaveAccessibleName(/^\$/);
  await checkA11y(page);
});

test("Three job perspectives rearrange one set of deals and even keep a pending form", async ({ page }) => {
  const api: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    api.push(route.request().method());
    return route.abort();
  });
  await start(page);
  await submit(page, "Set Northstar value to $60k");
  await btn(page, /^Northstar.*Enterprise/).click();
  await input(page, "Notes").fill("Not ready to save");
  await btn(page, "Keep draft").click();
  await btn(page, "Plan my day as a sales rep").click();
  await btn(page, "Apply preview").click();
  await expect(app(page).locator(".rs-tags")).toContainText("My open deals");
  await expect(app(page).locator(".rs-next")).toContainText("Northstar");
  await expect(app(page).locator(".rs-watch")).toContainText("Overdue");
  await btn(page, "Build my team dashboard").click();
  await btn(page, "Apply preview").click();
  await expect(app(page).locator(".rs-team")).toContainText("Team leaderboard");
  await expect(app(page).locator(".rs-kpis")).toContainText("$499,000");
  await btn(page, "Show the finance view").click();
  await btn(page, "Apply preview").click();
  await mode(page, "forecast");
  await expect(app(page).locator(".rs-goal")).toContainText("$1,124,400");
  await expect(app(page).locator(".rs-records")).toContainText("Profit");
  await btn(page, /^Resume draft/).click();
  await expect(input(page, "Notes")).toHaveValue("Not ready to save");
  await expect(input(page, "Deal value (USD)")).toHaveValue("60000");
  await btn(page, "Save changes").click();
  await btn(page, "Undo record change").click();
  await checkA11y(page);
  expect(api).toEqual([]);
});

test("An unsupported request naming a record cannot silently fall through to a provider", async ({
  page,
}) => {
  const api: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    api.push(route.request().method());
    return route.abort();
  });
  await start(page);
  await submit(page, "Switch to dark mode");
  await submit(page, "Add a deal for Private Glassworks worth $35k");
  const box = text(page);
  for (const phrase of [
    "Compose a client summary of Private Glassworks for the auditors",
    "Could we prepare a renewal memo for Leah Wong",
    "Tell me more about apricot@example.org",
  ]) {
    await box.fill(phrase);
    await box.press("Enter");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Nothing was sent");
    await expect(box).toHaveValue(phrase);
  }
  expect(api).toEqual([]);
  expect(await privateStorage(page)).not.toMatch(/Glassworks|apricot|Leah Wong/);
});

test("Metrics show their contributing records without rewriting the dashboard or Forecast", async ({
  page,
}) => {
  await start(page);
  for (const [label, total, size] of [
    ["Open pipeline", "$487,000", 14],
    ["Weighted pipeline", "$246,800", 14],
    ["Win rate", "74%", 34],
    ["Revenue won", "$868,000", 25],
  ] as const) {
    await app(page).locator(".rs-kpi").filter({ hasText: label }).click();
    const list = page.getByRole("dialog", { name: label });
    await expect(list.locator(".rs-detail-total")).toContainText(total);
    await expect(list.locator(".rs-detail-row")).toHaveCount(size);
    if (label === "Open pipeline") await checkA11y(page);
    await page.keyboard.press("Escape");
    await expect(count(page)).toHaveText("48");
    await expect(field(page, "Chart style")).toHaveValue("line");
    await mode(page, "overview");
  }
  const ring = app(page).locator(".rs-ring-list");
  await ring.getByRole("button", { name: /Proposal/ }).click();
  await expect(count(page)).toHaveText("4");
  await expect(app(page).locator(".rs-filter-caption")).toHaveText("Filtered metrics · 4 of 48 deals");
  await expect(ring.getByRole("button", { name: /Qualified/ })).toBeVisible();
  await btn(page, "Clear selection · Proposal").click();
  await expect(count(page)).toHaveText("48");
  await submit(page, "Add a histogram of deal values to the dashboard");
  await expect(field(page, "Chart style")).toHaveValue("histogram");
  await submit(page, "Win rate by owner");
  await mode(page, "forecast");
  await expect(field(page, "Chart measure")).toHaveValue("winRate");
  await expect(app(page).locator(".rs-reports h3").first()).toHaveText("Win rate by owner");
  await app(page).locator(".rs-hits button").first().click();
  await expect(app(page).locator(".rs-goal strong")).toHaveText("$1,114,800");
  await btn(page, "Clear filters").click();
  await submit(page, "Show the dashboard");
  await expect(field(page, "Chart style")).toHaveValue("histogram");
  await submit(page, "Show only won deals");
  await submit(page, "Show the dashboard");
  await expect(app(page).locator(".rs-kpi").last()).toContainText("Outcome filter active");
  await expect(app(page).locator(".rs-kpi").last()).not.toContainText("100%");
});

test("Toolbar, keyboard and typed undo traverse private changes and design edits in order", async ({
  page,
}) => {
  await start(page);
  const north = field(page, /^Stage for Northstar · Enterprise/);
  await submit(page, "Set Northstar’s value to $59,246.80");
  await expect(app(page).locator(".rs-kpis")).toContainText("$498,246.80");
  await submit(page, "Switch to dark mode");
  await north.selectOption("Won");
  await btn(page, "Deals").first().click();
  await mode(page, "table");
  await submit(page, "undo");
  await expect(north).toHaveValue("Proposal");
  await expect(app(page)).toHaveAttribute("data-dark", "true");
  await mode(page, "table");
  await btn(page, "Undo").click();
  await expect(app(page)).toHaveAttribute("data-dark", "false");
  await expect(app(page).locator("tbody tr").first()).toContainText("$59,246.80");
  await text(page).press("Control+z");
  await expect(app(page).locator("tbody tr").first()).toContainText("$48,000");
  await submit(page, "redo");
  await expect(app(page).locator("tbody tr").first()).toContainText("$59,246.80");
  await btn(page, "Redo").click();
  await expect(app(page)).toHaveAttribute("data-dark", "true");
  await btn(page, "Overview").click();
  await text(page).press("Control+Shift+z");
  await expect(north).toHaveValue("Won");
  await submit(page, "undo");
  await submit(page, "Move Northstar to Qualified");
  await expect(btn(page, "Redo")).toHaveAttribute("aria-disabled", "true");
  await expect(north).toHaveValue("Qualified");
  expect(await privateStorage(page)).not.toMatch(/Northstar|59,246|\b59246\b|Leah Wong/);
});
test("An inline text edit undoes as one entry, even when navigating between tabs", async ({ page }) => {
  await start(page);
  await submit(page, "Add a text field called Details");
  const target = field(page, /^Details for Northstar/);
  await target.pressSequentially("Private X144");
  await expect(target).toHaveValue("Private X144");
  await btn(page, "Pipeline").click();
  await mode(page, "pipeline");
  await btn(page, "Undo").click();
  await btn(page, "Deals").first().click();
  await expect(target).toHaveValue("");
  await submit(page, "redo");
  await expect(target).toHaveValue("Private X144");
  await submit(page, "undo");
  await submit(page, "undo");
  await expect(target).toHaveCount(0);
  await submit(page, "redo");
  await expect(target).toHaveValue("");
  await submit(page, "redo");
  await expect(target).toHaveValue("Private X144");
  expect(await privateStorage(page)).not.toContain("X144");
});

test("Extra columns scroll with company names pinned and stay usable when the viewport narrows", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 940 });
  await start(page);
  for (const command of [
    "Track cost and profit",
    "Add contact and region columns",
    "Add a priority field",
    "Calculate 8% commission",
    "Add a checkbox called Signed",
  ])
    await submit(page, command);
  const table = app(page).locator(".rs-table");
  const first = table.locator("tbody tr").first();
  const name = first.locator("[data-col=company]");
  const full = app(page).locator(".rs-table-scroll");
  await expect(table.locator("thead")).toBeVisible();
  await expect(btn(page, "Previous columns")).toBeEnabled();
  expect(await full.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(400);
  const startX = (await name.boundingBox())!.x;
  for (let n = 0; n < 4 && (await full.evaluate((el) => el.scrollLeft > 1)); n++)
    await btn(page, "Previous columns").click();
  await expect.poll(() => full.evaluate((el) => el.scrollLeft)).toBeLessThan(1);
  await btn(page, "Next columns").click();
  await expect.poll(() => full.evaluate((el) => el.scrollLeft)).toBeGreaterThan(50);
  expect(Math.abs((await name.boundingBox())!.x - startX)).toBeLessThan(1);
  await field(page, /^Priority for Northstar/).selectOption("High");
  await field(page, /^Signed for Northstar/).check();
  await checkA11y(page);
  await page.setViewportSize({ width: 390, height: 845 });
  await expect(table.locator("thead")).toBeHidden();
  await expect(field(page, /^Priority for Northstar/)).toHaveValue("High");
  await expect(field(page, /^Signed for Northstar/)).toBeChecked();
  await expect.poll(() => full.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await checkA11y(page);
});

test.describe("Calendar day for a west-coast visitor", () => {
  test.use({ timezoneId: "America/Los_Angeles" });
  test("A late-night win stays booked on the local day. Follow-ups advance without rewriting the rows", async ({
    page,
  }) => {
    // 11:59 PM, December 31 in Los Angeles.
    await page.clock.install({ time: new Date("2028-01-01T07:59:00Z") });
    await start(page);
    await expect(app(page).locator(".rs-reports").first()).toContainText("Jan 2027 – Dec 2027");
    await field(page, /^Stage for Northstar · Enterprise/).selectOption("Won");
    await btn(page, /^Northstar.*Enterprise/).click();
    await expect(input(page, "Close date")).toHaveValue("2027-12-31");
    await btn(page, "Cancel").click();
    await page.clock.fastForward(70000);
    await btn(page, /^Northstar.*Enterprise/).click();
    await expect(input(page, "Close date")).toHaveValue("2027-12-31");
    await btn(page, "Cancel").click();
    await field(page, /^Stage for Layers · Team/).selectOption("Won");
    await btn(page, /^Layers.*Team rollout/).click();
    await expect(input(page, "Close date")).toHaveValue("2028-01-01");
    await expect(input(page, "Follow-up date")).toHaveValue("2027-12-31");
  });
});

test("Reviewing a stale draft merges only its edited fields and asks before overwriting a conflict", async ({
  page,
}) => {
  await start(page);
  await btn(page, /^Northstar.*Enterprise/).click();
  await input(page, "Deal value (USD)").fill("58430.20");
  await input(page, "Notes").fill("This unsubmitted note stays in the session");
  await btn(page, "Keep draft").click();
  await submit(page, "Assign Northstar to Noah");
  await submit(page, "Set Northstar value to $51,000");
  await btn(page, /^Resume draft/).click();
  await btn(page, "Review merged draft").click();
  const modal = page.getByRole("dialog");
  await expect(modal.getByRole("alert")).toContainText("value");
  await expect(input(page, "Deal value (USD)")).toHaveValue("58430.20");
  await expect(input(page, "Owner")).toHaveValue("Noah Ellis");
  await expect(input(page, "Notes")).toHaveValue("This unsubmitted note stays in the session");
  await btn(page, "Save changes").click();
  const row = app(page).locator("tbody tr").first();
  await expect(row).toContainText("Noah");
  await expect(row).toContainText("$58,430.20");
  await btn(page, "Undo").click();
  await expect(row).toContainText("$51,000");
  await expect(row).toContainText("Noah");
  await submit(page, "Switch to dark mode");
  expect(await privateStorage(page)).not.toContain("unsubmitted note");
});

test("Shorthand data requests stay local and review the company, stage, amount and owner", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await start(page);
  await submit(page, "New deal for Glasshouse $50,000 in proposal owned by Noah");
  await expect(input(page, "Company")).toHaveValue("Glasshouse");
  await expect(input(page, "Deal value (USD)")).toHaveValue("50000");
  await expect(input(page, "Stage")).toHaveValue("Proposal");
  await expect(input(page, "Owner")).toHaveValue("Noah Ellis");
  await btn(page, "Create deal").click();
  await expect(count(page)).toHaveText("49");
  await submit(page, "Glasshouse belongs to Iris now");
  await submit(page, "Bump Glasshouse to 70%");
  await submit(page, "Push Glasshouse to next month");
  await submit(page, "Remind me to call Glasshouse tomorrow");
  await submit(page, "Complete the Glasshouse follow-up");
  await submit(page, "Open Glasshouse");
  await expect(input(page, "Owner")).toHaveValue("Iris Park");
  await expect(input(page, "Probability (%)")).toHaveValue("70");
  await expect(input(page, "Next step")).toHaveValue("Call Glasshouse");
  await btn(page, "Cancel").click();
  await submit(page, "Glasshouse won");
  await submit(page, "Find Glasshouse");
  await expect(field(page, /^Stage for Glasshouse/)).toHaveValue("Won");
  await submit(page, "Delete Glasshouse");
  await expect(page.getByRole("dialog", { name: "Remove this deal?" })).toBeVisible();
  await btn(page, "Keep deal").click();
  await btn(page, "Cancel").click();
  await submit(page, "Show all deals");
  await submit(page, "Open deals over 40k");
  await expect(app(page).locator(".rs-tags")).toContainText("Over $40,000");
  await expect(app(page).locator(".rs-tags")).not.toContainText(".01");
  await submit(page, "Clear filters");
  await submit(page, "Top five deals");
  await expect(count(page)).toHaveText("5");
  await submit(page, "Deals between 20k and 50k");
  await expect(app(page).locator(".rs-tags")).toContainText("At least $20,000");
  await expect(app(page).locator(".rs-tags")).toContainText("At most $50,000");
  expect(await privateStorage(page)).not.toMatch(/Glasshouse|call Glasshouse/i);
  expect(calls).toEqual([]);
});

test("A live CRM calendar supports date navigation and edits follow-ups and deals in place", async ({
  page,
}) => {
  await start(page);
  await submit(page, "Add a calendar");
  await mode(page, "calendar");
  await expect(page.locator("[data-part]")).toHaveCount(1);
  const today = app(page).locator('.rs-days button[aria-current="date"]');
  await expect(today).toHaveAttribute("aria-pressed", "true");
  const day = await today.getAttribute("data-day");
  await today.press("ArrowRight");
  await expect(today).toHaveAttribute("aria-pressed", "false");
  await expect(app(page).locator(".rs-days [aria-pressed=true]")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(today).toHaveAttribute("aria-pressed", "true");
  const agenda = app(page).locator(".rs-agenda");
  await expect(agenda).toContainText("Layers");
  await agenda
    .locator(".rs-event")
    .filter({ hasText: "Layers" })
    .getByRole("button", { name: "Mark done" })
    .click();
  await field(page, "Calendar events").selectOption("due");
  await expect(agenda.getByRole("button", { name: "Completed" })).toHaveAttribute("aria-pressed", "true");
  await checkA11y(page);
  await btn(page, "Next month").click();
  await btn(page, "Today").click();
  await expect(today).toHaveAttribute("aria-pressed", "true");
  await field(page, "Calendar events").selectOption("close");
  await btn(page, "Add a deal on this date").click();
  await expect(input(page, "Close date")).toHaveValue(day!);
  await btn(page, "Cancel").click();
  await submit(page, "Switch to dark mode");
  await page.setViewportSize({ width: 320, height: 650 });
  await checkA11y(page);
  await field(page, "Sales view").selectOption("followups");
  await expect(field(page, /^Complete Send implementation plan for Layers/)).toBeChecked();
  await submit(page, "Show the follow-up calendar");
  await expect(field(page, "Calendar events")).toHaveValue("due");
});
test("Pipeline funnel uses current and later stages with live drill-down and reversal", async ({ page }) => {
  await start(page);
  await submit(page, "Add a funnel");
  const funnel = app(page).locator(".rs-funnel");
  await expect(funnel.locator("button")).toHaveCount(3);
  await expect(funnel.locator("button").first()).toContainText("$487,000");
  const qualified = funnel.getByRole("button", { name: /Qualified/ });
  await qualified.click();
  await expect(count(page)).toHaveText("9");
  await expect(qualified).toContainText("$338,000");
  await field(page, /^Stage for Northstar · Enterprise/).selectOption("Won");
  await expect(count(page)).toHaveText("8");
  await expect(qualified).toContainText("$290,000");
  await submit(page, "undo");
  await expect(count(page)).toHaveText("9");
  await qualified.click();
  await expect(count(page)).toHaveText("48");
  await submit(page, "Move funnel below charts");
  await expect(app(page).locator(".rs-reports+.rs-funnel")).toHaveCount(1);
  await checkA11y(page);
  await submit(page, "Hide the funnel");
  await expect(funnel).toHaveCount(0);
});

test("Changing pipeline stages keeps identifiers, drill-downs, existing records and their forecasts", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    requests.push(r.request().url());
    return r.abort();
  });
  await start(page);
  await submit(page, "Rename the Proposal stage to Quoted");
  await mode(page, "pipeline");
  const lane = (name: string) =>
    app(page)
      .locator(".rs-lane")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  await expect(lane("Quoted")).toContainText("Northstar");
  await submit(page, "Add a stage called Negotiation at 90%");
  await submit(page, "Set the probability for Quoted to 75%");
  await submit(page, "Move Negotiation stage before Quoted");
  await expect(app(page).locator(".rs-lane-head h3")).toHaveText([
    "Discovery",
    "Qualified",
    "Negotiation",
    "Quoted",
    "Won",
    "Lost",
  ]);
  await btn(page, /^Northstar.*Enterprise/).click();
  await expect(input(page, "Probability (%)")).toHaveValue("80");
  await btn(page, "Cancel").click();
  await submit(page, "Move Northstar to Negotiation");
  await expect(lane("Negotiation")).toContainText("Northstar");
  await submit(page, "undo");
  await expect(lane("Quoted")).toContainText("Northstar");
  await submit(page, "redo");
  await expect(lane("Negotiation")).toContainText("Northstar");
  await btn(page, "Edit stages").click();
  await expect(btn(page, "Remove Negotiation stage")).toBeDisabled();
  await input(page, "Stage 3").fill("Review");
  await btn(page, "Move Negotiation later").click();
  await btn(page, "Save stages").click();
  await expect(lane("Review")).toContainText("Northstar");
  await submit(page, "Show Review deals");
  await expect(count(page)).toHaveText("1");
  await btn(page, /^Northstar.*Enterprise/).click();
  await expect(input(page, "Probability (%)")).toHaveValue("90");
  await btn(page, "Cancel").click();
  await submit(page, "Clear filters");
  await submit(page, "Add a funnel");
  const last = app(page).locator(".rs-funnel-step").last();
  await expect(last).toContainText("Review");
  await expect(last).toContainText("$48,000");
  await last.click();
  await expect(count(page)).toHaveText("1");
  await submit(page, "Rename the Review stage to Legal");
  await expect(lane("Legal")).toContainText("Northstar");
  await submit(page, "Clear filters");
  await submit(page, "Build my team dashboard");
  await submit(page, "Show Legal deals");
  const stage = field(page, /^Stage for Northstar · Enterprise/);
  await stage.selectOption({ label: "Quoted" });
  await expect(count(page)).toHaveText("0");
  await submit(page, "Show Quoted deals");
  await btn(page, /^Northstar.*Enterprise/).click();
  await expect(input(page, "Probability (%)")).toHaveValue("75");
  await btn(page, "Cancel").click();
  expect(requests).toEqual([]);
});
test("The stage editor validates its own changes and supports keyboard access on narrow screens", async ({
  page,
}) => {
  await start(page);
  await submit(page, "Show the pipeline");
  await page.setViewportSize({ width: 360, height: 750 });
  await btn(page, "Edit stages").click();
  await btn(page, "Add stage").click();
  await expect(input(page, "Stage 4")).toBeFocused();
  await input(page, "Stage 4").fill("Won");
  await btn(page, "Save stages").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("reserved");
  await input(page, "Stage 4").fill("Intake");
  await input(page, "Win probability for stage 4").fill("15");
  await expect(input(page, "Stage 4")).toBeInViewport({ ratio: 0.98 });
  await expect(input(page, "Win probability for stage 4")).toBeInViewport({ ratio: 0.98 });
  await expect(btn(page, "Save stages")).toBeInViewport({ ratio: 0.98 });
  await checkA11y(page);
  for (let i = 4; i > 1; i--) await btn(page, "Move stage " + i + " earlier").click();
  await btn(page, "Save stages").click();
  await btn(page, "New deal").click();
  await expect(input(page, "Stage").locator("option:checked")).toHaveText("Intake");
  await expect(input(page, "Probability (%)")).toHaveValue("15");
  await btn(page, "Cancel").click();
  await checkA11y(page);
});

test("The role switcher and workspace gallery preview the same live deals with all seven views", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    requests.push(r.request().url());
    return r.abort();
  });
  await start(page);
  await field(page, /^Select Northstar · Enterprise/).check();
  await submit(page, "Set Northstar value to $60k");
  await btn(page, "Switch role").click();
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("48 deals");
  await expect(modal).toContainText("your selection");
  await modal.getByRole("button", { name: /^Sales rep/ }).click();
  await expect(app(page).locator(".rs-next")).toContainText("Northstar");
  await btn(page, "Apply preview").click();
  await btn(page, "Switch role · Sales rep").click();
  await modal.getByRole("button", { name: /^Finance/ }).click();
  await btn(page, "Cancel preview").click();
  await expect(app(page).locator(".rs-next")).toContainText("Northstar");
  const explore = async () => {
    await btn(page, "Explore elements and styles").click();
    await expect(modal.locator(".fluid-browser")).toHaveAttribute("data-category", "Workspace");
    await expect(modal.locator(".fluid-sample-card")).toHaveCount(19);
  };
  await explore();
  await modal.getByRole("button", { name: "Grove", exact: true }).click();
  await btn(page, "Apply preview").click();
  await expect(app(page)).toHaveAttribute("data-rail", "ink");
  await explore();
  await modal.getByRole("button", { name: "Sales lead", exact: true }).click();
  await btn(page, "Apply preview").click();
  await expect(app(page).locator(".rs-kpis")).toContainText("$499,000");
  for (const [view, name] of Object.entries({
    pipeline: "Pipeline",
    forecast: "Forecast",
    accounts: "Accounts",
    followups: "Follow-ups",
    calendar: "Calendar",
    table: "Deals",
    overview: "Overview",
  })) {
    await explore();
    await modal.getByRole("button", { name, exact: true }).click();
    await btn(page, "Apply preview").click();
    await mode(page, view);
    await expect(page.locator("[data-part]")).toHaveCount(1);
  }
  await expect(app(page).locator(".rs-batch")).toContainText("1 selected");
  await btn(page, "Show selected").click();
  await expect(count(page)).toHaveText("1");
  await expect(field(page, /^Select Northstar · Enterprise/)).toBeChecked();
  await expect(app(page).locator(".rs-kpis")).toContainText("$60,000");
  await submit(page, "Clear selection");
  await expect(count(page)).toHaveText("48");
  expect(requests).toEqual([]);
});

test("Pinned views preserve private queries and see new rates, records and selections across layouts", async ({
  page,
}) => {
  const hits: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    hits.push(r.request().url());
    return r.abort();
  });
  await start(page);
  await expect(page.locator(".fr-entry")).toHaveCount(1);
  expect((await page.locator(".fr-entry").boundingBox())!.height).toBeLessThan(82);
  await submit(page, "Calculate 8% commission");
  await field(page, /^Select Northstar · Enterprise/).check();
  await field(page, "Search deals").fill("Enterprise expansion");
  await expect(count(page)).toHaveText("1");
  await submit(page, "Chart commission by owner");
  await btn(page, "Pin or manage views").click();
  const name = "Regional review 9743";
  await input(page, "View name").fill(name);
  await btn(page, "Pin current view").click();
  await expect(btn(page, name)).toBeVisible();
  await submit(page, "Clear filters");
  await submit(page, "Group deals by owner");
  await submit(page, "Save this view as Owner board 754");
  await submit(page, "Set Northstar value to $60k");
  await submit(page, "Calculate 10% commission");
  await submit(page, "Show the finance view");
  await btn(page, name).click();
  await mode(page, "forecast");
  await expect(field(page, "Chart measure")).toHaveValue("commission");
  await expect(field(page, "Chart grouping")).toHaveValue("owner");
  await expect(field(page, "Search deals")).toHaveValue("Enterprise expansion");
  await expect(app(page).locator(".rs-subtotal")).toContainText("$6,000 commission at 10%");
  await expect(field(page, /^Select Northstar · Enterprise/)).toBeChecked();
  await submit(page, "Open saved view Owner board 754");
  await mode(page, "pipeline");
  await expect(field(page, "Search deals")).toHaveValue("");
  await expect(field(page, "Group deals by")).toHaveValue("owner");
  await expect(app(page).locator(".rs-board")).toContainText("$60,000");
  await page.setViewportSize({ width: 320, height: 740 });
  await btn(page, "Manage views").click();
  await input(page, "View name").fill(name.toLowerCase());
  await btn(page, "Pin current view").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("already pinned");
  await btn(page, "Unpin " + name).click();
  await checkA11y(page);
  await btn(page, "Cancel").click();
  await expect(btn(page, name)).toHaveCount(0);
  await btn(page, "Owner board 754").click();
  const saved = await privateStorage(page);
  // A draft timestamp or UUID may contain the digits from the private view name.
  expect(saved).not.toContain(name);
  expect(saved).not.toMatch(/Regional review|board 754|Northstar|Enterprise expansion/);
  await page.reload();
  await mode(page, "overview");
  await expect(btn(page, "Owner board 754")).toHaveCount(0);
  expect(hits).toEqual([]);
});

test("A new sales rep reaches assignments, filters, the board and leaderboard without leaving this tab", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  await start(page);
  await submit(page, "Add a team member named Sam Brown");
  await submit(page, "Group deals by owner");
  await expect(app(page).locator(".rs-lane")).toHaveCount(5);
  await submit(page, "Assign Northstar to Sam");
  const sam = app(page)
    .locator(".rs-lane")
    .filter({ has: page.getByRole("heading", { name: "Sam Brown" }) });
  await expect(sam).toContainText("Northstar");
  await btn(page, "Manage team").click();
  await expect(btn(page, "Remove Sam Brown from team")).toBeDisabled();
  await input(page, "New sales rep").fill("Luna James");
  await btn(page, "Add to team").click();
  await expect(btn(page, "Remove Luna James from team")).toBeEnabled();
  await checkA11y(page);
  await btn(page, "Done").click();
  await expect(app(page).locator(".rs-lane")).toHaveCount(6);
  await submit(page, "undo");
  await expect(app(page).locator(".rs-lane")).toHaveCount(5);
  await submit(page, "Build my team dashboard");
  await expect(app(page).locator(".rs-team button").filter({ hasText: "Sam Brown" })).toContainText(
    "$48,000",
  );
  await submit(page, "Show Sam’s deals");
  await expect(count(page)).toHaveText("1");
  await btn(page, /^Northstar.*Enterprise/).click();
  await expect(input(page, "Owner")).toHaveValue("Sam Brown");
  await input(page, "Owner").selectOption("Noah Ellis");
  await btn(page, "Save changes").click();
  await expect(count(page)).toHaveText("0");
  await submit(page, "Remove sales rep Sam Brown");
  await expect(count(page)).toHaveText("48");
  await btn(page, "Filters").click();
  await expect(input(page, "Owner")).not.toContainText("Sam Brown");
  expect(await privateStorage(page)).not.toMatch(/Sam Brown|Luna James|Northstar/i);
  expect(calls).toEqual([]);
});

test("Asking a sales question shows a live, inspectable answer that changes with the records", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  await start(page);
  const answer = app(page).getByRole("region", { name: "Live answer" });
  await submit(page, "What's our win rate?");
  await expect(answer).toContainText("74%");
  await expect(answer).toContainText("25 won out of 34 closed");
  await answer.getByRole("button", { name: /Iris Park/ }).click();
  await expect(count(page)).toHaveText("9");
  await expect(answer.getByRole("button", { name: /Iris Park/ })).toHaveAttribute("aria-pressed", "true");
  await field(page, "Break down by").selectOption("region");
  await expect(count(page)).toHaveText("48");
  await expect(answer).toContainText("Europe");
  await submit(page, "What’s my pipeline worth?");
  await expect(answer).toContainText("$135,500");
  await expect(answer).toContainText("$84,100 weighted");
  await expect(count(page)).toHaveText("5");
  await submit(page, "Set Northstar's value to $60k");
  await expect(answer).toContainText("$147,500");
  await expect(answer).toContainText("$93,700 weighted");
  await submit(page, "Group deals by owner");
  await expect(answer).toContainText("$147,500");
  await submit(page, "Move Northstar to Won");
  await expect(answer).toContainText("$87,500");
  await submit(page, "How much commission will I make?");
  await field(page, "Rate (%)").fill("8");
  await btn(page, "Calculate").click();
  await expect(answer).toContainText("potential at 8%");
  await expect(answer).toContainText("$7,000 potential");
  await page.setViewportSize({ width: 320, height: 620 });
  await checkA11y(page);
  await btn(page, "Dismiss live answer").click();
  await expect(answer).toHaveCount(0);
  await submit(page, "How many open deals do I have?");
  await expect(answer.locator("strong")).toHaveText("4");
  await submit(page, "Show all deals");
  await expect(answer).toHaveCount(0);
  await expect(count(page)).toHaveText("48");
  expect(await privateStorage(page)).not.toMatch(
    /Northstar|Maya Chen|how many open deals|pipeline worth|will I make|147,500/i,
  );
  expect(calls).toEqual([]);
});

test("Ambiguous close requests wait for an outcome, and a cancel never changes the pipeline", async ({
  page,
}) => {
  await start(page);
  await submit(page, "Close the Northstar deal");
  await expect(page.getByRole("dialog")).toContainText("How did this deal close?");
  await btn(page, "Cancel").click();
  await expect(app(page).locator(".rs-kpis")).toContainText("$487,000");
  await submit(page, "We closed Northstar");
  await btn(page, "Cancel").click();
  await submit(page, "Northstar closed");
  await btn(page, "Mark as won").click();
  await expect(app(page).locator(".rs-kpis")).toContainText("$916,000");
  await submit(page, "Undo deal change");
  await submit(page, "Log a call with Northstar");
  await submit(page, "Schedule a call with Northstar tomorrow");
  await submit(page, "Show me Northstar");
  await expect(input(page, "Stage")).toHaveValue("Proposal");
  await expect(input(page, "Notes")).toHaveValue(/Call logged/);
  await page.keyboard.press("Escape");
  await submit(page, "New lead: Dahlia Co");
  await expect(input(page, "Company")).toHaveValue("Dahlia Co");
  await page.keyboard.press("Escape");
  expect(await privateStorage(page)).not.toMatch(/Northstar|Dahlia Co|Call logged/);
});

test("A comparison switches to the clicked period and the pinned calculation responds to later wins", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    requests.push(r.request().url());
    return r.abort();
  });
  await page.clock.setFixedTime(new Date("2026-12-16T12:00:00.000Z"));
  await start(page);
  await btn(page, "More ideas").click();
  await btn(page, "Compare this quarter to last quarter").click();
  const answer = app(page).getByRole("region", { name: "Live answer" });
  await expect(answer.locator("strong")).toHaveText("$300,000");
  await expect(count(page)).toHaveText("7");
  await expect(answer.locator(".rs-result-delta")).toContainText("+$68,000");
  await submit(page, "Save this view as Quarterly sales");
  await answer.getByRole("button", { name: /Iris Park · Last quarter/ }).click();
  await expect(field(page, "Period shown")).toHaveValue("lastquarter");
  await expect(answer.locator("strong")).toHaveText("$232,000");
  await expect(app(page).locator(".rs-subtotal")).toContainText("$35,000");
  await field(page, "Compare against").selectOption("nextyear");
  await expect(answer.locator(".rs-result-delta")).toContainText("Next year · $0");
  await btn(page, "Swap periods").click();
  await expect(answer.locator("strong")).toHaveText("$0");
  await expect(answer.locator(".rs-result-delta")).toContainText("−$232,000");
  await submit(page, "Clear filters");
  await submit(page, "Move Northstar to Won");
  await btn(page, "Quarterly sales").click();
  await expect(answer.locator("strong")).toHaveText("$348,000");
  await expect(count(page)).toHaveText("8");
  await submit(page, "Show all deals");
  await submit(page, "Bar chart of won revenue by quarter");
  await expect(app(page)).toContainText("Revenue won by quarter");
  await btn(page, /^Q4 2026, \$348,000/).click();
  await expect(count(page)).toHaveText("8");
  await expect(app(page).locator(".rs-subtotal")).toContainText("$348,000");
  await submit(page, "Show Iris's won deals this year");
  await expect(app(page).locator(".rs-tags")).toContainText("Iris Park");
  await expect(app(page).locator(".rs-tags")).toContainText("This year");
  await submit(page, "Open deals over 50k in Europe");
  await expect(app(page).locator(".rs-tags")).toContainText("Europe");
  await expect(app(page).locator(".rs-tags")).toContainText("Over $50,000");
  await submit(page, "Set a sales target of $900k for this quarter");
  await expect(app(page).locator(".rs-goal")).toContainText("$900,000");
  await expect(app(page).locator(".rs-goal")).toContainText("This quarter");
  expect(await privateStorage(page)).not.toMatch(/Quarterly sales|Northstar|Iris Park|Iris's/);
  expect(requests).toEqual([]);
});

test("Expanding a chart preserves its active measure, grouping, filters and histogram buckets", async ({
  page,
}) => {
  await start(page);
  const panel = app(page).locator(".rs-reports .rs-panel").first();
  await expect(panel).toContainText("Revenue won by month");
  await submit(page, "Make the chart bigger");
  await mode(page, "overview");
  await expect(field(page, "Chart measure")).toHaveValue("won");
  await expect(panel).toContainText("$868,000");
  await field(page, "Chart measure").selectOption("amount");
  await field(page, "Chart grouping").selectOption("owner");
  await expect(panel).toContainText("by owner");
  await btn(page, "Restore chart size").click();
  await expect(field(page, "Chart grouping")).toHaveCount(0);
  await btn(page, "Expand chart").click();
  await expect(field(page, "Chart measure")).toHaveValue("amount");
  await expect(field(page, "Chart grouping")).toHaveValue("owner");
  await field(page, "Chart style").selectOption("histogram");
  await field(page, "Histogram bins").selectOption("7");
  const bins = panel.locator(".rs-point[data-bars=true]");
  await expect(bins).toHaveCount(7);
  const first = panel.locator(".rs-hits button").first();
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  const rows = await count(page).innerText();
  await submit(page, "Make the chart smaller");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(count(page)).toHaveText(rows);
  await btn(page, "Expand chart").click();
  await expect(field(page, "Histogram bins")).toHaveValue("7");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await checkA11y(page);
});

test("Partial account names cannot reopen another deal, even with an active opportunity", async ({
  page,
}) => {
  await start(page);
  await text(page).fill("Reopen Northstar");
  await text(page).press("Enter");
  await expect(page.getByText(/More than one closed deal matches/)).toBeVisible();
  await expect(btn(page, /Northstar · Growth plan/)).toBeVisible();
  await btn(page, "Cancel").click();
  await expect(app(page).locator(".rs-kpis")).toContainText("$487,000");
  await submit(page, "Reopen Northstar · Growth plan");
  await expect(app(page).locator(".rs-kpis")).toContainText("$530,000");
  await expect(app(page).locator(".rs-kpis")).toContainText("$825,000");
  await submit(page, "Undo deal change");
  await expect(app(page).locator(".rs-kpis")).toContainText("$487,000");
});
test("A rep can request another owner and open empty periods on the right calendar", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-16T12:00:00Z"));
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    calls.push(route.request().method());
    return route.abort();
  });
  await start(page);
  const tags = app(page).locator(".rs-tags");
  await submit(page, "Plan my day as a sales rep");
  await expect(tags).toContainText("My open deals");
  await submit(page, "Show Noah's deals");
  await mode(page, "table");
  await expect(tags).toContainText("Noah Ellis");
  await expect(tags).not.toContainText("My open deals");
  await expect(count(page)).toHaveText("11");
  await submit(page, "Show Noah’s won deals");
  await expect(count(page)).toHaveText("6");
  await submit(page, "undo");
  await expect(count(page)).toHaveText("11");
  const selected = app(page).locator(".rs-days button[aria-pressed=true]");
  for (const [request, day] of [
    ["Show deals last year on the calendar", "2025-01-01"],
    ["Show open deals Q1 on the calendar", "2026-01-01"],
    ["Show open deals last quarter on the calendar", "2026-07-01"],
    ["Show open deals next year on the calendar", "2027-01-03"],
  ]) {
    await submit(page, request);
    await mode(page, "calendar");
    await expect(selected).toHaveAttribute("data-day", day);
  }
  expect(calls).toEqual([]);
});

test("Team scope, attention flags and named months stay attached to the same deal book", async ({ page }) => {
  await start(page);
  await submit(page, "Show my deals in the pipeline");
  await mode(page, "pipeline");
  await expect(app(page)).toContainText("Maya Chen");
  await expect(app(page)).not.toContainText("Noah Ellis");
  await submit(page, "Show all deals");
  await submit(page, "Flag stale deals");
  await submit(page, "Show only flagged");
  await mode(page, "table");
  await expect(count(page)).toHaveText("2");
  await submit(page, "Show unflagged too");
  await expect(count(page)).toHaveText("48");
  await submit(page, "Flag deals over $40k and show only flagged");
  await expect(app(page).locator(".rs-watch")).toContainText("Deals over $40,000");
  await expect(count(page)).not.toHaveText("48");
  await submit(page, "Clear filters");
  await submit(page, "Stop highlighting");
  await expect(app(page).locator(".rs-watch")).toHaveCount(0);
  await submit(page, "Go to January 2027");
  await mode(page, "calendar");
  await expect(app(page).locator(".rs-days button[aria-pressed=true]")).toHaveAttribute(
    "data-day",
    "2027-01-01",
  );
});

test("A forecast scenario stays hypothetical while actual deal edits, filters and pins stay live", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await start(page);
  await field(page, /^Select Northstar · Enterprise/).check();
  await submit(page, "What if Northstar closes?");
  const panel = app(page).getByRole("region", { name: "Forecast scenario" });
  const amount = panel.locator("strong");
  await expect(amount).toHaveText("$256,400");
  await expect(panel).toContainText("+$9,600");
  await expect(panel).toContainText("$1,124,400");
  await field(page, "Discount").press("ArrowRight");
  await expect(amount).toHaveText("$255,920");
  await field(page, "Win probability").press("Home");
  await expect(amount).toHaveText("$208,400");
  await expect(panel).toContainText("−$38,400");
  await panel.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(amount).toHaveText("$246,800");
  await submit(page, "What if we close Northstar with a 10% discount?");
  await expect(amount).toHaveText("$251,600");
  await submit(page, "Save this view as Private scenario");
  await submit(page, "Set Northstar value to $60k");
  await expect(amount).toHaveText("$262,400");
  await submit(page, "Switch to dark mode");
  await expect(panel).toContainText("+$6,000");
  await submit(page, "Group deals by owner");
  await mode(page, "pipeline");
  await expect(amount).toHaveText("$262,400");
  await submit(page, "What if we win 70% of our pipeline?");
  await expect(amount).toHaveText("$349,300");
  await submit(page, "Open saved view Private scenario");
  await expect(amount).toHaveText("$262,400");
  await expect(field(page, /^Select Northstar · Enterprise/)).toBeChecked();
  await field(page, "Search deals").fill("Layers");
  await expect(panel).toContainText("filtered out");
  await field(page, "Search deals").clear();
  await expect(amount).toHaveText("$262,400");
  await page.setViewportSize({ width: 360, height: 780 });
  await checkA11y(page);
  await btn(page, "Close scenario").click();
  await submit(page, "Show the dashboard");
  await expect(app(page).locator(".rs-kpis")).toContainText("$499,000");
  await expect(app(page).locator(".rs-kpis")).toContainText("$256,400");
  await expect(app(page).locator(".rs-kpis")).toContainText("$868,000");
  expect(calls).toEqual([]);
  expect(await privateStorage(page)).not.toMatch(/Northstar|Private scenario/);
});

test("The default five columns fit on a tablet without losing room for interactive stages", async ({
  page,
}) => {
  await start(page);
  const panel = app(page).locator(".rs-table-scroll");
  for (const width of [820, 1024, 1100]) {
    await page.setViewportSize({ width, height: 924 });
    await expect(panel.locator("thead")).toBeVisible();
    await expect.poll(() => panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await expect(btn(page, "Next columns")).toHaveCount(0);
    const overflow = await panel
      .locator("tbody tr")
      .first()
      .locator("td")
      .evaluateAll((cells) => cells.map((el) => el.scrollWidth - el.clientWidth));
    expect(overflow.every((n) => n <= 1)).toBe(true);
  }
  await submit(page, "Add an email column");
  await expect(btn(page, "Previous columns")).toBeEnabled();
});

test("Ambiguous deal numbers wait for units, and explicit odds never overwrite money", async ({ page }) => {
  await start(page);
  await submit(page, "Bump Northstar to 70");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Which value did you mean?");
  await expect(dialog).toContainText("$48,000");
  await expect(dialog).toContainText("80%");
  await btn(page, "Cancel").click();
  const kpis = app(page).locator(".rs-kpis");
  await expect(kpis).toContainText("$487,000");
  await expect(kpis).toContainText("$246,800");
  await submit(page, "Lower Northstar to 70");
  await btn(page, "Set probability to 70%").click();
  await expect(kpis).toContainText("$242,000");
  await submit(page, "Change Northstar’s odds to 60");
  await expect(kpis).toContainText("$237,200");
  await submit(page, "Set Northstar’s win probability to 90 percent");
  await expect(kpis).toContainText("$251,600");
  await submit(page, "Bump Northstar’s likelihood to 85");
  await expect(kpis).toContainText("$249,200");
  await expect(kpis).toContainText("$487,000");
  await submit(page, "Raise Northstar to 60");
  await btn(page, "Set deal value to $60,000").click();
  await expect(kpis).toContainText("$499,000");
  await submit(page, "Reopen Layers");
  await expect(dialog).toContainText("More than one closed deal matches");
  await dialog.getByRole("button", { name: /Layers · Services agreement/ }).click();
  await expect(kpis).toContainText("$516,000");
  await expect(kpis).toContainText("$851,000");
  await submit(page, "Undo deal change");
  await expect(kpis).toContainText("$868,000");
});
test("A scheduled reminder outside the current filters is visible from the confirmation", async ({
  page,
}) => {
  await start(page);
  await submit(page, "Plan my day as a sales rep");
  await submit(page, "Remind me to call Layers tomorrow");
  await mode(page, "followups");
  const notice = app(page).locator(".rs-notice");
  await expect(notice).toContainText("Scheduled a follow-up for Layers. Outside the current filters.");
  await notice.getByRole("button", { name: "View deal" }).click();
  await expect(input(page, "Company")).toHaveValue("Layers");
  await expect(input(page, "Next step")).toHaveValue("Call Layers");
  await page.keyboard.press("Escape");
  await submit(page, "Clear filters");
  await expect(app(page).locator(".rs-tags")).toContainText("My open deals");
  await btn(page, "Show entire team").click();
  await expect(app(page)).toContainText("Call Layers");
});

test("Undo and redo restore both private and public parts of CRM queries as one action", async ({ page }) => {
  await start(page);
  await submit(page, "Calculate 8% commission");
  await submit(page, "deals in Europe");
  await expect(count(page)).toHaveText("12");
  await submit(page, "undo");
  await expect(count(page)).toHaveText("48");
  await expect(app(page).locator("thead")).toContainText("Commission");
  await submit(page, "redo");
  await expect(count(page)).toHaveText("12");
  await submit(page, "Show me Noah's open deals");
  await expect(count(page)).toHaveText("3");
  const tags = app(page).locator(".rs-tags");
  await expect(tags).toContainText("Noah Ellis");
  await expect(tags).toContainText("Open deals");
  await submit(page, "undo");
  await expect(tags).not.toContainText("Noah");
  await expect(tags).toContainText("Europe");
  await expect(count(page)).toHaveText("12");
  await submit(page, "redo");
  await expect(count(page)).toHaveText("3");
  await submit(page, "Plan my day as a sales rep");
  await expect(tags).not.toContainText("Noah");
  await expect(tags).toContainText("My open deals");
  await expect(count(page)).toHaveText("5");
  await expect(app(page).locator(".rs-kpis")).toContainText("$135,500");
  await submit(page, "undo");
  await mode(page, "table");
  await expect(tags).toContainText("Noah Ellis");
  await expect(count(page)).toHaveText("3");
  await submit(page, "redo");
  await expect(tags).not.toContainText("Noah");
  await expect(count(page)).toHaveText("5");
  await submit(page, "Build my team dashboard");
  await expect(count(page)).toHaveText("48");
  await submit(page, "Find Northstar");
  await expect(field(page, "Search deals")).toHaveValue("Northstar");
  await expect(count(page)).toHaveText("3");
  await submit(page, "undo");
  await expect(field(page, "Search deals")).toHaveValue("");
  await expect(count(page)).toHaveText("48");
  await submit(page, "redo");
  await expect(field(page, "Search deals")).toHaveValue("Northstar");
  await submit(page, "Show all deals");
  await expect(count(page)).toHaveText("48");
  await submit(page, "undo");
  await expect(field(page, "Search deals")).toHaveValue("Northstar");
  expect(await privateStorage(page)).not.toMatch(/Noah|Northstar|Europe/);
});
test("Changing from a filtered team board to sales rep clears incompatible drill-downs", async ({ page }) => {
  await start(page);
  await submit(page, "Build my team dashboard");
  const team = app(page).locator(".rs-team");
  await team.getByRole("button", { name: /Noah Ellis/ }).click();
  await expect(app(page).locator(".rs-tags")).toContainText("Noah Ellis");
  await btn(page, "Switch role · Sales lead").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Sales rep/ })
    .first()
    .click();
  await expect(btn(page, "Apply preview")).toBeVisible();
  await expect(count(page)).toHaveText("5");
  await btn(page, "Cancel preview").click();
  await expect(app(page).locator(".rs-tags")).toContainText("Noah Ellis");
  await submit(page, "Plan my day as a sales rep");
  await expect(count(page)).toHaveText("5");
  await submit(page, "undo");
  await expect(app(page).locator(".rs-tags")).toContainText("Noah Ellis");
  await submit(page, "redo");
  await field(page, "Search deals").fill("Northstar");
  await expect(count(page)).toHaveText("1");
  await btn(page, "Clear filters").click();
  await expect(count(page)).toHaveText("5");
});
test("Navigation stays compact on tall screens even when a search returns no deals", async ({ page }) => {
  await start(page);
  for (const width of [820, 390]) {
    await page.setViewportSize({ width, height: 1180 });
    for (const [request, view] of [
      ["Show accounts", "accounts"],
      ["Show the deals calendar", "calendar"],
      ["Show all deals", "table"],
      ["Show follow-ups", "followups"],
    ]) {
      await submit(page, request);
      await mode(page, view);
      await field(page, "Search deals").fill("No such deal xyz");
      const band = app(page).locator(".rs-aside");
      await expect.poll(() => band.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(86);
      await field(page, "Search deals").clear();
    }
  }
});

test("Using a deliberate suggestion applies it and handles the first click, Escape stays reversible", async ({
  page,
}) => {
  await start(page);
  await btn(page, "Calculate 8% commission").click();
  await expect(btn(page, "Apply preview")).toBeVisible();
  await btn(page, "Pipeline").click();
  await mode(page, "pipeline");
  await expect(text(page)).toHaveValue("");
  await btn(page, "Deals").click();
  await mode(page, "table");
  await expect(app(page).locator("thead")).toContainText("Commission");
  await btn(page, "Undo").click();
  await expect(app(page).locator("thead")).not.toContainText("Commission");
  await btn(page, "Calculate 8% commission").click();
  await expect(btn(page, "Apply preview")).toBeVisible();
  await btn(page, /Northstar.*Enterprise/)
    .first()
    .click();
  await expect(input(page, "Company")).toHaveValue("Northstar");
  await expect(page.getByRole("dialog")).toContainText("$3,840");
  await page.keyboard.press("Escape");
  await expect(text(page)).toHaveValue("");
  await btn(page, "Switch to dark mode").click();
  await expect(app(page)).toHaveAttribute("data-dark", "true");
  await field(page, "Search deals").focus();
  await page.keyboard.press("Escape");
  await expect(app(page)).toHaveAttribute("data-dark", "false");
  await expect(text(page)).toHaveValue("");
});
test("The first change in a suggested layout can be undone independently of the layout", async ({ page }) => {
  await start(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await btn(page, "Group deals by owner").click();
  await expect(btn(page, "Apply preview")).toBeVisible();
  const stage = field(page, /^Stage for Northstar · Enterprise/);
  await stage.selectOption("Won");
  await expect(text(page)).toHaveValue("");
  await expect(stage).toHaveValue("Won");
  await mode(page, "pipeline");
  await submit(page, "undo");
  await expect(stage).toHaveValue("Proposal");
  await mode(page, "pipeline");
  await submit(page, "undo");
  await mode(page, "overview");
  await expect(stage).toHaveValue("Proposal");
});

test("Returning to Relay offers the last adapted layout with a fresh sample book", async ({ page }) => {
  await start(page);
  await btn(page, "Deals").first().click();
  await mode(page, "table");
  await expect.poll(() => privateStorage(page)).not.toContain("Relay");
  await submit(page, "Add a priority field");
  await submit(page, "Set Northstar value to $60k");
  await page.reload();
  await mode(page, "overview");
  await page.setViewportSize({ width: 320, height: 685 });
  const resume = btn(page, "Use saved layout");
  await expect(resume).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Saved workspace" })).toContainText(
    "Fresh sample data",
  );
  await checkA11y(page);
  await btn(page, "Start fresh").click();
  await expect(resume).toHaveCount(0);
  await page.reload();
  await resume.click();
  await mode(page, "table");
  await btn(page, /^Northstar.*Enterprise/).click();
  await expect(input(page, "Deal value (USD)")).toHaveValue("48000");
  await expect(input(page, /Priority/)).toBeVisible();
  await expect(resume).toHaveCount(0);
});

test("Column paging aligns whole fields on wide sheets and leaves dates readable", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 945 });
  await start(page);
  for (const command of [
    "Track cost and profit",
    "Add contact and region columns",
    "Calculate 8% commission",
    "Add a date field called Renewal",
  ])
    await submit(page, command);
  const date = field(page, /^Renewal for Northstar/);
  await expect(date).toBeVisible();
  expect((await date.boundingBox())!.width).toBeGreaterThan(142);
  await date.fill("2027-09-06");
  const edges = () =>
    app(page)
      .locator(".rs-table-scroll")
      .evaluate((el) => {
        const cells = Array.from(el.querySelectorAll("th"), (node) => node.getBoundingClientRect());
        const right = el.getBoundingClientRect().right;
        const after = cells[1].right;
        return Math.max(
          ...cells
            .slice(2)
            .map((cell) =>
              Math.max(
                0,
                Math.min(cell.right - right, right - cell.left),
                Math.min(cell.right - after, after - cell.left),
              ),
            ),
        );
      });
  for (const width of [1280, 1491, 1002]) {
    await page.setViewportSize({ width, height: 945 });
    for (const direction of ["Previous columns", "Next columns"]) {
      const next = btn(page, direction);
      for (let step = 0; step < 6; step++) {
        const room = await app(page)
          .locator(".rs-table-scroll")
          .evaluate(
            (el, back) => (back ? el.scrollLeft : el.scrollWidth - el.clientWidth - el.scrollLeft),
            direction.startsWith("Previous"),
          );
        if (room <= 1) break;
        await next.click();
        await expect.poll(edges).toBeLessThan(1.5);
      }
    }
    await expect(date).toHaveValue("2027-09-06");
  }
  await checkA11y(page);
});

test("Phone working views leave room for the first record, suggestions and pinned multi-select", async ({
  page,
}) => {
  await start(page);
  await expect(text(page)).toHaveAccessibleName("Ask Fluid to change your workspace");
  const hint = page.locator(".fluid-short-hint");
  for (const width of [320, 410, 430, 375]) {
    await page.setViewportSize({ width, height: 667 });
    await expect(hint).toHaveText(width < 410 ? "Ask…" : "Ask Fluid…", { useInnerText: true });
    expect(await hint.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await submit(page, "Plan my day as a sales rep");
  await submit(page, "Move Northstar to Won");
  await submit(page, "Show follow-ups");
  const task = app(page).locator(".rs-activity").first();
  await expect(task).toBeVisible();
  const row = (await task.boundingBox())!;
  expect(row.y + row.height).toBeLessThan(578);
  await btn(page, "More ideas").click();
  await page.keyboard.press("Escape");
  await submit(page, "Build my team dashboard");
  await expect(app(page).locator(".rs-record-notice")).toHaveCount(0);
  await submit(page, "Show all deals");
  await field(page, /^Select Northstar · Enterprise/).check();
  await app(page).locator(".rs-table tbody tr").nth(5).scrollIntoViewIfNeeded();
  await expect(app(page).locator(".rs-batch")).toBeInViewport({ ratio: 0.95 });
  await expect(btn(page, "Clear selection")).toBeVisible();
  await checkA11y(page);
});

test("A spoken bulk assignment shows affected rows before moving them once and supports one undo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 768 });
  const hits: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    hits.push(route.request().url());
    return route.abort();
  });
  await start(page);
  await submit(page, "Show my open deals");
  await submit(page, "Assign all Europe deals to Iris");
  const dialog = page.getByRole("dialog", { name: "Review assignment" });
  await expect(dialog).toContainText("outside the current view");
  await expect(dialog).toContainText("Layers");
  await expect(dialog).toContainText("Noah Ellis → Iris Park");
  await expect(dialog).not.toContainText("Northstar");
  await checkA11y(page);
  await btn(page, "Cancel").click();
  await submit(page, "Assign all deals in Europe to Iris Park");
  await expect(dialog).toContainText("Noah Ellis → Iris Park");
  await btn(page, /^Assign \d+ deal/).click();
  await expect(app(page).locator(".rs-record-notice")).toContainText("to Iris Park");
  await submit(page, "Show all deals");
  const row = app(page).locator("tr").filter({ hasText: "Team rollout" }).first();
  await expect(row).toContainText("Iris");
  await expect(row).toContainText("$32,500");
  await submit(page, "Undo deal change");
  await expect(row).toContainText("Noah");
  expect(await privateStorage(page)).not.toContain("Iris");
  expect(hits).toEqual([]);
});

test("A live field can drive flags, filter results and threshold edits without AI", async ({ page }) => {
  const hits: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    hits.push(route.request().url());
    return route.abort();
  });
  await start(page);
  await submit(page, "Add a number field called Seats");
  await submit(page, "Flag deals with seats over 10");
  const flag = app(page).locator(".rs-watch");
  await expect(flag).toContainText("0 matches");
  const seats = field(page, /^Seats for Northstar/);
  await seats.fill("11");
  await expect(flag).toContainText("1 match · $48,000");
  await btn(page, "Only flagged").click();
  await expect(count(page)).toHaveText("1");
  await btn(page, "Edit highlight rule").click();
  const modal = page.getByRole("dialog");
  await expect(
    modal.getByRole("combobox", { name: "Rule", exact: true }).locator("option:checked"),
  ).toHaveText("Seats");
  await modal.getByLabel("Threshold", { exact: true }).fill("12");
  await btn(page, "Apply changes").click();
  await expect(flag).toContainText("0 matches");
  await btn(page, "Show unflagged too").click();
  await expect(seats).toHaveValue("11");
  await submit(page, "Calculate MRR as deal value / 12");
  await submit(page, "Flag deals with MRR over $3900");
  await expect(flag).toContainText("MRR over $3,900");
  await checkA11y(page);
  expect(hits).toEqual([]);
});

test("Prompt edits to custom fields recalculate a live report and remain private", async ({ page }) => {
  const hits: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    hits.push(route.request().url());
    return route.abort();
  });
  await start(page);
  for (const phrase of [
    "Add a number field called Seats",
    "Calculate Per Seat as deal value / Seats",
    "Add a priority field",
    "Add a checkbox called Signed",
    "Flag deals with seats over 10",
    "Set Northstar's seats to 12",
    "Make Northstar high priority",
    "Mark Northstar as Signed",
    "Set Northstar's contact to Demo Person 9942",
  ])
    await submit(page, phrase);
  const row = app(page).locator(".rs-table tbody tr").first();
  await expect(row).toContainText("$4,000");
  await expect(field(page, /^Seats for Northstar/)).toHaveValue("12");
  await expect(field(page, /^Priority for Northstar/)).toHaveValue("High");
  await expect(field(page, /^Signed for Northstar/)).toBeChecked();
  await expect(app(page).locator(".rs-watch")).toContainText("1 match");
  await submit(page, "Set Seats for Northstar to 8");
  await expect(row).toContainText("$6,000");
  await expect(app(page).locator(".rs-watch")).toContainText("0 matches");
  await submit(page, "Undo deal change");
  await expect(row).toContainText("$4,000");
  await btn(page, /^Northstar.*Enterprise/).click();
  await expect(input(page, "Contact")).toHaveValue("Demo Person 9942");
  await btn(page, "Cancel").click();
  await submit(page, "Group deals by priority");
  await expect(app(page).locator(".rs-lane").filter({ hasText: "High" }).first()).toContainText("Northstar");
  expect(hits).toEqual([]);
  expect(await privateStorage(page)).not.toMatch(/Northstar|Demo Person/);
});

async function spotlight(page: Page, selector: string) {
  const workspace = app(page);
  const guide = workspace.locator(".rs-tour");
  const target = workspace.locator(selector + "[data-tour-focus]");
  await expect(target).toBeVisible();
  await expect(guide.locator("h3")).toBeFocused();
  await expect(guide).toHaveAttribute("data-guiding", "");
  await expect
    .poll(() =>
      guide.evaluate((el) => {
        const within = (selector: string) => el.querySelector<HTMLElement>(selector)!;
        const stage = el.closest(".fluid-stage")!.getBoundingClientRect();
        const frame = within(".rs-tour-frame");
        const veil = getComputedStyle(within(".rs-tour-veil"));
        const ring = within(".rs-spotlight").getBoundingClientRect();
        const note = within(".rs-coach");
        const card = note.getBoundingClientRect();
        const inside = (b: DOMRect) =>
          b.width > 0 &&
          b.height > 0 &&
          b.left >= stage.left - 1 &&
          b.top >= stage.top - 1 &&
          b.right <= stage.right + 1 &&
          b.bottom <= stage.bottom + 1;
        const middle = document.elementFromPoint(ring.left + ring.width / 2, ring.top + ring.height / 2);
        const root = el.closest(".rs")!;
        const rail = getComputedStyle(root.querySelector(".rs-aside")!);
        const reduced = matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)").matches;
        let sharp = true;
        for (let node = middle; node && node !== root; node = node.parentElement) {
          if (getComputedStyle(node).filter.includes("blur(")) sharp = false;
        }
        return {
          sharp,
          visible: inside(card) && inside(ring) && frame.dataset.side !== "center",
          separate:
            ring.bottom <= card.top ||
            card.bottom <= ring.top ||
            ring.right <= card.left ||
            card.right <= ring.left,
          fits: note.scrollHeight <= note.clientHeight + 1 && note.scrollWidth <= note.clientWidth + 1,
          live: !!middle?.closest("[data-tour-focus]"),
          cutout: veil.clipPath !== "none",
          contrast: reduced
            ? rail.filter === "none" && !veil.backdropFilter?.includes("blur")
            : rail.filter.includes("blur") &&
              (!CSS.supports("backdrop-filter", "blur(1px)") || veil.backdropFilter.includes("blur")),
        };
      }),
    )
    .toEqual({ sharp: true, visible: true, separate: true, fits: true, live: true, cutout: true, contrast: true });
}

test("The walkthrough keeps a pending amount through pause, report, rotation and Escape", async ({
  page,
  browserName,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/fluid/demo?from=check#tour");
  const guide = app(page).locator(".rs-tour");
  await spotlight(page, "tr");
  if (browserName === "chromium") {
    await page.emulateMedia({ forcedColors: "active" });
    await spotlight(page, "tr");
    await page.emulateMedia({ forcedColors: "none" });
  }
  const amount = guide.getByRole("spinbutton");
  await amount.fill("53750");
  await btn(page, "Pause walkthrough").click();
  await expect(btn(page, "Resume tour")).toBeFocused();
  await expect(guide.locator(".rs-tour-veil")).toHaveCount(0);
  await expect(app(page).locator(".rs-aside")).toHaveCSS("filter", "none");
  await expect(app(page).locator("[data-tour-focus]")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await spotlight(page, "tr");
  await expect(amount).toHaveValue("53750");
  await btn(page, "Learn More").click();
  await expect(page.getByRole("dialog", { name: "Learn More about Fluid" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await spotlight(page, "tr");
  await expect(amount).toHaveValue("53750");
  await page.setViewportSize({ width: 812, height: 375 });
  await spotlight(page, "tr");
  await amount.press("Enter");
  await spotlight(page, '.rs-kpi[data-stat="open"]');
  await expect(guide).toContainText("$53,750");
  await expect(app(page).locator("[data-tour-focus]")).toContainText("$492,750");
  await app(page).locator("[data-tour-focus]").click();
  await expect(page.getByRole("dialog")).toContainText("Open pipeline");
  await page.keyboard.press("Escape");
  await spotlight(page, ".rs-kpi");
  await page.keyboard.press("Escape");
  await expect(guide).toHaveCount(0);
  await expect(page).toHaveURL(/\/fluid\/demo\?from=check$/);
  await expect(app(page).locator(".rs-records")).toContainText("$53,750");
});

test("Keyboard focus stays in the guide when the CRM replaces a view", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/fluid/demo#tour");
  const guide = app(page).getByRole("region", { name: "Live walkthrough" });
  const instruction = guide.getByRole("heading");
  await expect(instruction).toBeFocused();
  await guide.evaluate((tour) => {
    // A browser can drop focus to the body as the current control disappears.
    // Reproduce that timing without relying on the length of a rendering frame.
    tour.addEventListener("click", (event) => {
      const button = event.target;
      if (button instanceof HTMLButtonElement && button.matches(".rs-primary")) button.blur();
    });
    document.addEventListener("focusin", (event) => {
      const target = event.target;
      if (target instanceof HTMLElement && !tour.contains(target)) {
        tour.dataset.unexpectedFocus = target.outerHTML.slice(0, 100);
      }
    });
  });
  for (const [step, name] of [
    "Update value",
    "Group deals by owner",
    "Calculate 8% commission",
    "Chart commission by owner",
    "Show the finance view",
  ].entries()) {
    await guide.getByRole("button", { name, exact: true }).press("Enter");
    await expect(guide).toHaveAttribute("data-step", String(step + 1));
    await expect(instruction).toBeFocused();
    expect(await guide.getAttribute("data-unexpected-focus")).toBeNull();
  }
  await guide.getByRole("button", { name: "Finish walkthrough" }).press("Enter");
  await expect(guide).toHaveCount(0);
  await expect(app(page).locator(":focus")).toHaveCount(1);
});

for (const [width, height] of [
  [1440, 900],
  [320, 568],
  [812, 375],
])
  test(
    "Live walkthrough follows a real deal through commission, reporting and finance at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      const calls: string[] = [];
      await page.route("**/api/fluid/**", (route) => {
        calls.push(route.request().url());
        return route.abort();
      });
      const conflicts: string[] = [];
      page.on("console", (message) => {
        if (message.text().includes("duplicate view-transition-name")) conflicts.push(message.text());
      });
      await page.goto("/fluid/demo#tour");
      const guide = app(page).getByRole("region", { name: "Live walkthrough" });
      const run = async (name: string) => {
        const button = guide.getByRole("button", { name, exact: true });
        // A button already in the coach should not scroll the CRM when the
        // browser brings it into view. A scroll here can move it mid-click.
        const shift = await button.evaluate((el) => {
          const stage = el.closest(".fluid-stage")!;
          const top = stage.scrollTop;
          el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
          return Math.abs(stage.scrollTop - top);
        });
        expect(shift, name + " moved the walkthrough").toBeLessThanOrEqual(1);
        await button.click();
      };
      await expect(guide).toContainText("Change a deal value");
      await spotlight(page, "tr[data-tour-record]");
      await expect(guide).toContainText("$48,000");
      await expect(guide.getByRole("button", { name: "Update value" })).toBeInViewport({ ratio: 0.95 });
      await run("Update value");
      await expect(guide).toContainText("$60,000");
      await spotlight(page, '.rs-kpi[data-stat="open"]');
      await expect(app(page).locator(".rs-kpis")).toContainText("$499,000");
      if (width === 320) await submit(page, "Group deals by owner");
      else await run("Group deals by owner");
      await mode(page, "pipeline");
      await expect(guide).toContainText("Add a calculation");
      await spotlight(page, ".rs-card[data-tour-record]");
      await run("Calculate 8% commission");
      await mode(page, "table");
      await expect(guide).toContainText("$4,800 at 8%");
      await spotlight(page, "tr[data-tour-record]");
      await run("Chart commission by owner");
      await mode(page, "forecast");
      await expect(guide).toContainText("Switch to Finance");
      await spotlight(page, ".rs-reports .rs-panel");
      await expect(app(page).locator("[data-tour-focus] [data-tour-owner]")).toHaveCount(1);
      await expect(app(page).locator(".rs-reports")).toContainText("Commission by owner");
      await run("Show the finance view");
      await expect(guide).toContainText("Your changes are still here");
      await expect(guide).toContainText("At 80% probability, this deal adds $48,000 to the forecast");
      await spotlight(page, ".rs-goal");
      await checkA11y(page);
      await run("Finish walkthrough");
      await expect(guide).toHaveCount(0);
      expect(conflicts).toEqual([]);
      await submit(page, "Find Northstar");
      const row = app(page).locator(".rs-table tbody tr").filter({ hasText: "Enterprise expansion" });
      await expect(row).toContainText("$60,000");
      await expect(row).toContainText("$4,800");
      expect(calls).toEqual([]);
      expect(await privateStorage(page)).not.toContain("Northstar");
    },
  );

test("The walkthrough tracks Undo, Redo and a repeat visit without erasing the first run", async ({
  page,
  browserName,
}) => {
  await page.goto("/fluid/demo#tour");
  const guide = app(page).locator(".rs-tour");
  const run = async (name: string) => guide.getByRole("button", { name, exact: true }).click();
  await spotlight(page, "tr");
  await guide.getByRole("spinbutton").fill("91000");
  await run("Update value");
  await run("Group deals by owner");
  await run("Calculate 8% commission");
  await expect(guide).toContainText("$7,280 at 8%");
  await btn(page, "Undo").click();
  await expect(guide).toContainText("Add a calculation");
  await spotlight(page, ".rs-card");
  await btn(page, "Redo").click();
  await spotlight(page, "tr");
  await run("Chart commission by owner");
  await run("Show the finance view");
  await expect(guide).toContainText("adds $72,800 to the forecast");
  await btn(page, "Undo").click();
  await expect(guide).toContainText("Switch to Finance");
  await btn(page, "Redo").click();
  await expect(guide).toContainText("Your changes are still here");
  await run("Finish walkthrough");
  await btn(page, "Start tour").click();
  await expect(guide).toContainText("Your 8% commission is already set");
  const fresh = guide.getByRole("link", { name: "Fresh tour in a new tab" });
  const tab = page.waitForEvent("popup");
  await fresh.click();
  const other = await tab;
  try {
    // Firefox can leave a cached tab's navigation pending after the guide paints.
    // Read the visible step so the check follows what the visitor actually sees.
    await other.waitForLoadState("domcontentloaded");
    const step = app(other).locator(".rs-tour:visible");
    await expect.poll(() => step.allInnerTexts()).toEqual([expect.stringContaining("$48,000")]);
  } finally {
    await other.close();
  }
  await expect(guide).toContainText("$91,000");
  await run("Keep $91,000");
  await run("Group deals by owner");
  await expect(guide).toContainText("Your existing 8% rule gives $7,280");
  await run("Chart commission by owner");
  await expect(guide).toContainText("Switch to Finance");
  await run("Show the finance view");
  await spotlight(page, ".rs-goal");
  await guide.getByRole("button", { name: "Finish walkthrough" }).focus();
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect(btn(page, "Pause walkthrough")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(btn(page, "Resume tour")).toBeFocused();
});

test("The walkthrough finds a chosen deal on another page without overwriting navigation", async ({
  page,
}) => {
  await start(page);
  await btn(page, "Next deals").click();
  await btn(page, "Next deals").click();
  const chosen = field(page, /^Select Portico · Company rollout/);
  await chosen.check();
  await btn(page, "Previous deals").click();
  const pager = app(page).locator(".rs-pager");
  await expect(pager).toContainText("6–10 of 48 deals");
  await btn(page, "Start tour").click();
  await spotlight(page, "tr[data-tour-record]");
  await expect(app(page).locator("[data-tour-focus]")).toContainText("Portico");
  await expect(chosen).toBeChecked();
  await btn(page, "Pause walkthrough").click();
  await expect(pager).toContainText("6–10 of 48 deals");
  await btn(page, "Resume tour").click();
  await spotlight(page, "tr[data-tour-record]");
  await expect(chosen).toBeChecked();
  await btn(page, "Close walkthrough").click();
  await expect(pager).toContainText("6–10 of 48 deals");
  await btn(page, "Next deals").click();
  await expect(chosen).toBeChecked();
  await page.goto("/fluid/demo#tour");
  await spotlight(page, "tr[data-tour-record]");
  await expect(app(page).locator("[data-tour-focus]")).toContainText("Northstar");
  // Follow a deep link again in the same browser tab without reloading.
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/fluid\/demo$/);
  await expect(btn(page, "Start tour")).toBeFocused();
  await expect(chosen).toBeChecked();
  await page.goto("/fluid/demo#tour");
  await spotlight(page, "tr[data-tour-record]");
  await page.mouse.move(21, 235);
  await page.mouse.wheel(0, 700);
  await expect(btn(page, "Resume tour")).toBeVisible();
  await expect(app(page).locator(".rs-spotlight")).toHaveCount(0);
});

test("A tour can follow a selection and leave a different commission rate intact", async ({ page }) => {
  await start(page);
  await field(page, /^Select Layers · Team/).check();
  await submit(page, "Calculate 6% commission");
  await btn(page, "Start tour").click();
  const tour = app(page).locator(".rs-tour");
  await expect(tour).toContainText("Layers");
  await btn(page, "Keep $32,500").click();
  await submit(page, "Group deals by owner");
  await expect(tour).toContainText("$1,950 at 6%");
  await expect(tour).toContainText("Build a report");
  await submit(page, "Exit the tour");
  await expect(tour).toHaveCount(0);
  await submit(page, "Show all deals");
  await expect(field(page, /^Select Layers · Team/)).toBeChecked();
});

test("Renaming Relay with 'call it' preserves selected deals and keeps actual phone requests local", async ({
  page,
}) => {
  const hits: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    hits.push(route.request().url());
    return route.abort();
  });
  await start(page);
  const selected = field(page, /^Select Northstar · Enterprise/);
  await selected.check();
  await submit(page, "Call it Pipeline HQ");
  await expect(app(page).locator(".rs-brand")).toContainText("Pipeline HQ");
  await expect(selected).toBeChecked();
  await text(page).fill("Call Leah");
  await text(page).press("Enter");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("No message was sent");
  expect(hits).toEqual([]);
  expect(await privateStorage(page)).not.toContain("Leah");
});

test("A price review recalculates live values, can be cancelled and leaves one undo point", async ({
  page,
  browserName,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    calls.push(r.request().method());
    return r.abort();
  });
  await start(page);
  await submit(page, "Calculate 8% commission");
  const first = app(page).locator("tbody tr").filter({ hasText: "Northstar" }).first();
  await expect(first).toContainText("$48,000");
  await submit(page, "Give Northstar a 10% discount");
  const review = page.getByRole("dialog", { name: "Review deal value" });
  const measure = (name: string) => review.getByRole("row").filter({ hasText: name }).getByRole("cell");
  await expect(measure("Deal value")).toHaveText(["$48,000", "$43,200"]);
  await expect(measure("Weighted value")).toHaveText(["$38,400", "$34,560"]);
  await expect(measure("Commission")).toHaveText(["$3,840", "$3,456"]);
  await page.setViewportSize({ width: 320, height: 650 });
  await expect(review.getByRole("table")).toBeInViewport({ ratio: 0.99 });
  expect(await review.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  if (browserName === "chromium") await checkA11y(page);
  await btn(page, "Cancel").click();
  await expect(first).toContainText("$48,000");
  await submit(page, "Reduce the value of Northstar by $4,800");
  await btn(page, "Apply new value").click();
  await expect(review).toHaveCount(0);
  await expect(first).toContainText("$43,200");
  await submit(page, "Take $30k off Northstar");
  await expect(review).toContainText("below its cost");
  await page.keyboard.press("Escape");
  await submit(page, "Undo deal change");
  await expect(first).toContainText("$48,000");
  await submit(page, "Redo deal change");
  await expect(first).toContainText("$43,200");
  expect(await privateStorage(page)).not.toContain("Northstar");
  expect(calls).toEqual([]);
});

test("Account rankings, owner questions and chart totals follow live deals", async ({
  page,
  browserName,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    calls.push(r.request().method());
    return r.abort();
  });
  await start(page);
  const sales = app(page);
  const top = sales.locator(".rs-account").first();
  const answer = sales.getByRole("region", { name: "Live answer" });
  await submit(page, "Which companies have the most revenue?");
  await expect(top).toContainText("Orbit Labs");
  await expect(top).toContainText("$108,000");
  await expect(sales.locator(".rs-ranking")).toContainText("Orbit Labs leads with $108,000");
  await submit(page, "Show which clients have the most open deals");
  await expect(sales.locator(".rs-ranking")).toContainText("All 14 companies have 1 deal each.");
  await field(page, "Sort accounts by").selectOption("amount");
  await expect(top).toContainText("Cobalt");
  await submit(page, "Raise the value of Northstar by $20k");
  await btn(page, "Apply new value").click();
  await expect(top).toContainText("Northstar");
  await expect(top).toContainText("$68,000");
  await top.click();
  await expect(page.getByRole("dialog")).toContainText("1 of 3 deals match");
  await page.keyboard.press("Escape");
  await submit(page, "Chart the value of my open deals by stage");
  await expect(sales).toContainText("Deal value by stage");
  await expect(sales).toContainText("$155,500");
  await submit(page, "How much revenue did Maya close?");
  await expect(answer).toContainText("$188,000");
  await expect(count(page)).toHaveText("6");
  await submit(page, "Mark Northstar as a win");
  await expect(answer).toContainText("$256,000");
  await expect(count(page)).toHaveText("7");
  await submit(page, "Undo deal change");
  await expect(answer).toContainText("$188,000");
  await submit(page, "Show only my won deals");
  await expect(count(page)).toHaveText("6");
  await submit(page, "Assign my biggest open deal to Iris");
  const dialog = page.getByRole("dialog", { name: "Review assignment" });
  await expect(dialog).toContainText("Maya Chen → Iris Park");
  await expect(dialog).toContainText("$68,000");
  await expect(dialog).toContainText("outside the current view");
  if (browserName === "chromium") await checkA11y(page);
  await btn(page, "Assign 1 deal").click();
  await submit(page, "Show my open deals");
  await expect(count(page)).toHaveText("4");
  expect(await privateStorage(page)).not.toMatch(/Iris|Maya|Northstar/);
  expect(calls).toEqual([]);
});

test("Accepting a simulated discount changes only the reviewed price, once, at the recorded odds", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 761 });
  await start(page);
  await submit(page, "What if we close Northstar with a 10% discount?");
  const forecast = app(page).getByRole("region", { name: "Forecast scenario" });
  const offer = btn(page, "Review discount · $43,200");
  await expect(forecast.locator("strong")).toHaveText("$251,600");
  await offer.click();
  const review = page.getByRole("dialog", { name: "Review deal value" });
  await expect(review).toContainText("win probability stays at 80%");
  await expect(review).toContainText("$34,560");
  await btn(page, "Cancel").click();
  await expect(forecast).toContainText("$48,000");
  await offer.click();
  await btn(page, "Apply new value").click();
  await expect(forecast).toHaveCount(0);
  await submit(page, "Show the dashboard");
  const totals = app(page).locator(".rs-kpis");
  await expect(totals).toContainText("$482,200");
  await expect(totals).toContainText("$242,960");
  await submit(page, "undo deal change");
  await expect(totals).toContainText("$487,000");
  await expect(totals).toContainText("$246,800");
  await submit(page, "What if we offer a 10% discount?");
  await expect(forecast).toBeVisible();
  await expect(btn(page, /Review discount/)).toHaveCount(0);
});

test("A view chosen while an approved preview saves is visible immediately and persists", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await btn(page, "Group deals by owner").click();
  await mode(page, "pipeline");
  await expect(btn(page, "Apply preview")).toBeVisible();
  // Hold the real drafts transaction behind another writer, as a second tab
  // might do. No mocking storage, sleeping or relying on slow devices.
  const release = await page.evaluateHandle(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("fluid");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction("drafts", "readwrite");
    tx.oncomplete = () => db.close();
    const store = tx.objectStore("drafts");
    const end = performance.now() + 15000;
    let holding = true;
    const hold = () => {
      if (holding && performance.now() < end) store.get("pending").onsuccess = hold;
    };
    hold();
    return () => {
      holding = false;
    };
  });
  try {
    await btn(page, "Apply preview").click();
    await expect(text(page)).not.toBeEditable();
    await field(page, /^Stage for Northstar · Enterprise/).selectOption("Won");
    await field(page, "Sales view").selectOption("accounts");
    await mode(page, "accounts");
    await expect(text(page)).not.toBeEditable();
  } finally {
    await release.evaluate((unlock) => unlock());
    await release.dispose();
  }
  await expect(text(page)).toBeEditable();
  await expect.poll(() => privateStorage(page)).toContain('"variant":"accounts"');
  await mode(page, "accounts");
  await field(page, "Sales view").selectOption("pipeline");
  await expect(field(page, "Group deals by")).toHaveValue("owner");
  const stage = field(page, /^Stage for Northstar · Enterprise/);
  await expect(stage).toHaveValue("Won");
  await submit(page, "undo");
  await expect(stage).toHaveValue("Proposal");
  await mode(page, "pipeline");
  await submit(page, "undo");
  await mode(page, "overview");
});

test("Ranking reveals the ordered column, restarts at the top and clears invisible sorts", async ({
  page,
}) => {
  await start(page);
  await submit(page, "Open the deals spreadsheet");
  const pager = app(page).locator(".rs-pager");
  const ordered = app(page).locator("th[aria-sort]");
  await btn(page, "Next deals").click();
  await expect(pager).toContainText("11–20 of 48");
  await submit(page, "Rank deals by probability");
  await expect(pager).toContainText("1–10 of 48");
  await expect(ordered).toContainText("Probability");
  await expect(ordered).toHaveAttribute("aria-sort", "descending");
  await expect(app(page).locator("td[data-col=probability]").first()).toHaveText(/100%$/);
  await submit(page, "Sort by expected revenue");
  await expect(ordered).toContainText("Weighted value");
  await btn(page, "Columns").click();
  await page.getByRole("dialog").getByRole("button", { name: "Weighted value", exact: true }).click();
  await btn(page, "Apply columns").click();
  await expect(ordered).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await field(page, "Sort by").selectOption("probability");
  await expect(field(page, "Sort by")).toHaveValue("probability");
  await field(page, "Sort by").selectOption("");
  await expect(field(page, "Sort by")).toHaveValue("");
  await expect(ordered).toHaveCount(0);
});

test("A tap as storage completes keeps the chosen tab on screen through the next write", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await btn(page, "More ideas").click();
  await page.getByRole("dialog").getByRole("button", { name: "Add a histogram of deal values" }).click();
  await mode(page, "forecast");
  const watched = await page.evaluateHandle(() => {
    const history: string[] = [];
    const sample = () => {
      const view = document.querySelector<HTMLElement>(".rs")?.dataset.view;
      if (view && history.at(-1) !== view) history.push(view);
    };
    sample();
    const observer = new MutationObserver(sample);
    observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["data-view"] });
    // Register after the real transaction handler. Dispatch at completion,
    // when storage has resolved but React may still show the preview.
    const original = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      const tx = original.apply(this, args);
      if (tx.mode === "readwrite" && tx.objectStoreNames.contains("drafts")) {
        IDBDatabase.prototype.transaction = original;
        queueMicrotask(() =>
          tx.addEventListener(
            "complete",
            () => {
              const view = document.querySelector<HTMLSelectElement>('select[aria-label="Sales view"]')!;
              view.value = "overview";
              view.dispatchEvent(new Event("change", { bubbles: true }));
            },
            { once: true },
          ),
        );
      }
      return tx;
    };
    return { history, observer };
  });
  await btn(page, "Apply preview").click();
  await mode(page, "overview");
  await expect.poll(() => privateStorage(page)).toContain('"variant":"overview"');
  await expect(text(page)).toBeEditable();
  expect(
    await watched.evaluate(({ history, observer }) => {
      observer.disconnect();
      return history;
    }),
  ).toEqual(["forecast", "overview"]);
  await watched.dispose();
  await field(page, "Sales view").selectOption("forecast");
  await expect(field(page, "Chart style")).toHaveValue("histogram");
});
