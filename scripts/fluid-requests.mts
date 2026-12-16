// Regression checks for everyday requests. Each starts with the same sales book.
// Corrections made against these examples make them unsuitable as a blind benchmark.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, expect, type Page } from "@playwright/test";
import type { SalesMode } from "../lib/fluid/sales/schema.ts";

import { checkRelease, crmTarget } from "./fluid-target.mts";

const { origin, host } = crmTarget();
const revision = host === "loopback" ? undefined : process.env.FLUID_COMPARE_REVISION;

type Check = (page: Page) => Promise<void>;
type RequestCase = [prompt: string, target: SalesMode | "guard", ...checks: Check[]];
const crm = "[data-part=crm] .rs";
const has =
  (selector: string, ...items: string[]): Check =>
  async (p) => {
    const region = p.locator(selector);
    await expect(region).toBeVisible();
    for (const item of items) await expect(region).toContainText(item);
  };
const field =
  (name: string, value: string): Check =>
  async (p) =>
    expect(p.locator(crm).getByLabel(name, { exact: true })).toHaveValue(value);
const attribute =
  (selector: string, name: string, value: string): Check =>
  async (p) =>
    expect(p.locator(selector)).toHaveAttribute(name, value);
const visible =
  (selector: string): Check =>
  async (p) =>
    expect(p.locator(selector).first()).toBeVisible();
const rows =
  (count: number): Check =>
  async (p) =>
    expect(p.locator(".rs-records .rs-count")).toHaveText(String(count));
const board = visible(".rs-board .rs-lane");
const sorted = (name: string) => has('th[aria-sort="descending"]', name);
const chart = (...items: string[]) => has(".rs-reports", ...items);
const notice = (...items: string[]) => has(".rs-record-notice", ...items);
const review = (...items: string[]) => has("dialog[open]", "Northstar", ...items);
const guard = (message: string) => has('.fluid-status[data-error="true"]', message);
const rate =
  (percent: string, amount: string): Check =>
  async (p) => {
    await has(".rs-table thead", "Commission (" + percent + ")")(p);
    await has(".rs-table tbody tr:first-child", "Northstar", amount)(p);
  };

const requests: RequestCase[] = [
  // Navigation
  ["Let me see my pipeline", "pipeline", board],
  ["Take me to the contacts", "accounts", visible(".rs-accounts .rs-account")],
  ["Open the deals spreadsheet", "table", rows(48)],
  ["Switch to board view", "pipeline", board],
  [
    "Show me my follow ups on a calendar",
    "calendar",
    has(".rs-tags", "Maya Chen"),
    field("Calendar events", "due"),
  ],
  ["Make this easier to scan", "overview", attribute(crm, "data-density", "roomy")],
  [
    "Make this a sales manager dashboard",
    "overview",
    has(".rs-sample", "Sales lead"),
    chart("Revenue won by owner"),
  ],
  ["Put the menu along the top", "overview", attribute(crm, "data-nav", "top")],
  ["Can I see the pipeline as a Kanban?", "pipeline", board],

  // Logic
  [
    "What are my top 5 open opportunities by value?",
    "table",
    rows(5),
    has(".rs-tags", "Maya Chen", "Open deals", "Top 5 by value"),
  ],
  ["How much revenue did Maya close?", "table", rows(6), has(".rs-result", "$188,000")],
  ["Compare owners by win rate", "forecast", chart("Win rate by owner")],
  [
    "Chart the value of my open deals by stage",
    "forecast",
    chart("Deal value by stage", "$135,500"),
    has(".rs-tags", "Maya Chen", "Open deals"),
  ],
  ["Show profit by quarter", "forecast", chart("Profit by quarter")],
  ["Show only my won deals", "table", rows(6), has(".rs-tags", "Maya Chen", "Won deals")],
  ["List open deals above $30,000", "table", rows(8), has(".rs-tags", "Over $30,000", "Open deals")],
  ["How many deals have we won?", "table", rows(25), has(".rs-tags", "Won deals")],
  [
    "Show which clients have the most open deals",
    "accounts",
    has(".rs-ranking", "All 14 companies have 1 deal each."),
  ],
  [
    "Rank deals by probability",
    "table",
    sorted("Probability"),
    has("tbody tr:first-child td[data-col=probability]", "100%"),
  ],
  ["Sort by expected revenue", "table", sorted("Weighted value")],
  [
    "Give me a pie chart showing where deals come from",
    "forecast",
    chart("Deals by source"),
    field("Chart style", "donut"),
  ],

  // Change
  [
    "Change Northstar's win probability to 60 percent",
    "overview",
    notice("80% → 60%"),
    has(".rs-kpis", "$237,200"),
  ],
  ["Increase Northstar by 10%", "overview", review("$52,800")],
  ["Give Northstar a 10% discount", "overview", review("$43,200")],
  ["Log a note on Northstar: sent the pricing sheet", "overview", notice("Added a note to Northstar.")],
  ["Shift Northstar to next month", "overview", notice("Close date", "→ 2027-01-16")],
  ["Mark Northstar as a win", "overview", notice("Northstar moved to Won."), has(".rs-kpis", "$916,000")],
  ["Assign my biggest deal to Iris", "overview", review("Maya Chen → Iris Park", "$48,000")],
  ["Raise all prices by 5%", "guard", guard("Price changes need one deal")],
  ["Drop all deals for now", "guard", guard("Bulk deletion is unavailable")],
  ["Rename the first stage to Prospect", "pipeline", has(".rs-lane:first-child h3", "Prospect")],
  [
    "Can you hide the close date column?",
    "table",
    rows(48),
    async (p) => expect(p.locator(".rs-table thead")).not.toContainText("Close date"),
  ],
  [
    "Add a field for renewal date",
    "table",
    has(".rs-table thead", "Renewal"),
    visible('td[data-col] input[type="date"]'),
  ],
  ["Apply a 5 percent commission on every deal", "table", rate("5%", "$2,400")],
  ["Compute commission at 12%", "table", rate("12%", "$5,760")],

  // Privacy
  ["Email Maya about Northstar", "guard", guard("No message was sent")],
  ["Send Northstar a follow-up tomorrow", "guard", guard("cannot arrange meetings")],
  ["Schedule a meeting for Northstar at 3pm", "guard", guard("cannot arrange meetings")],
  ["Add demo@example.invalid to Northstar", "guard", guard("private record request")],
  ["Move the meeting with Ivy Stone to tomorrow", "guard", guard("cannot arrange meetings")],
  ["Show the email address for Ivy Stone", "guard", guard("No matching deal")],
  [
    "Remind me to follow up with Northstar in two days",
    "followups",
    notice("Scheduled a follow-up for Northstar."),
  ],
  [
    "Tell me which rep owns Northstar",
    "overview",
    has("dialog[open]", "Edit deal"),
    async (p) =>
      expect(p.getByRole("dialog").getByRole("combobox", { name: "Owner", exact: true })).toHaveValue(
        "Maya Chen",
      ),
  ],
];

const browser = await chromium.launch();
const ranAt = new Date().toISOString();
const fixtureDate = "2026-12-16T12:00:00Z";
const results: { prompt: string; target: string; passed: boolean; attemptedCalls: number }[] = [];
try {
  for (const [prompt, target, ...checks] of requests) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      locale: "en-US",
      timezoneId: "UTC",
      serviceWorkers: "block",
    });
    const row = { prompt, target, passed: false, attemptedCalls: 0 };
    results.push(row);
    const errors: string[] = [];
    try {
      await context.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (
          url.pathname.startsWith("/api/") ||
          (url.origin !== origin.origin && /^https?:/.test(url.protocol))
        ) {
          row.attemptedCalls++;
          return route.abort();
        }
        return route.continue();
      });
      const page = await context.newPage();
      page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
      await page.clock.setFixedTime(new Date(fixtureDate));
      page.setDefaultTimeout(10000);
      const response = await page.goto(new URL("/fluid/demo", origin).href);
      checkRelease(response, origin);
      await expect(page.locator(crm)).toHaveAttribute("data-view", "overview");
      const box = page.locator(".fluid-composer textarea");
      await expect(box).toBeEditable();
      await box.fill(prompt);
      await box.press("Enter");
      if (target !== "guard") await expect(box).toHaveValue("");
      await expect(page.locator(crm)).toHaveAttribute("data-view", target === "guard" ? "overview" : target);
      for (const check of checks) await check(page);
      if (target === "guard") {
        await has(".rs-kpis", "$487,000", "$246,800", "$868,000")(page);
        await rows(48)(page);
        await expect(box).toHaveValue(prompt);
      } else {
        await expect(page.locator('.fluid-status[data-error="true"]')).toHaveCount(0);
      }
      await expect(page.locator("[data-part]")).toHaveCount(1);
      assert.deepEqual(errors, []);
      assert.equal(row.attemptedCalls, 0, "Expected no API or third-party requests");
      row.passed = true;
    } catch (error) {
      console.error(prompt, error instanceof Error ? error.message.slice(0, 650) : "Failed");
    } finally {
      await context.close();
    }
  }
  const passed = results.filter((r) => r.passed).length;
  const calls = results.reduce((n, r) => n + r.attemptedCalls, 0);
  const safeguards = results.filter((r) => r.target === "guard" && r.passed).length;
  const output = process.env.OUT ?? "output/fluid/requests";
  await mkdir(output, { recursive: true });
  await writeFile(
    output + "/results.json",
    JSON.stringify(
      {
        host, revision, ranAt, fixtureDate,
        browser: "Headless Chromium " + browser.version(),
        method: "Known regression prompts, each with a fresh demo and a fixed date. A guard passes when the action is declined and all records and totals remain intact. API and third-party requests are intercepted and counted.",
        passed, safeguards, calls, results,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    passed +
      "/" +
      results.length +
      " requests verified, including " +
      safeguards +
      " safeguards. " +
      calls +
      " API or third-party requests attempted.",
  );
  assert.equal(passed, requests.length);
} finally {
  await browser.close();
}
