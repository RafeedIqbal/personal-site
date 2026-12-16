// Run against a local build, for example FLUID_LOCAL=http://127.0.0.1:3048
// npm run eval:fluid:adaptive. The public release requires the deployed SHA.
// Only same-origin static requests are allowed. No model calls.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { arch, platform } from "node:os";
import { chromium, expect, type Browser, type Page } from "@playwright/test";
import {
  changes,
  frames,
  distribution,
  type Change,
  type Observation,
} from "../lib/fluid/report/adaptive.ts";

import { checkRelease, crmTarget } from "./fluid-target.mts";

const { origin, host } = crmTarget();
const revision = host === "loopback" ? undefined : process.env.FLUID_COMPARE_REVISION;
const rounds = Number(process.env.FLUID_ROUNDS ?? 12);
assert(Number.isInteger(rounds) && rounds > 0 && rounds <= 100);
const dev = process.argv.includes("--dev");
const runTime = new Date().toISOString();
const samples: Observation[] = [];
const composer = ".fluid-composer textarea";
const note = "Confirm dates with the buyer before sending.";
const results = process.env.OUT ?? "output/fluid/adaptive";
const errors: string[] = [];
let api = 0;

type Timer = { ready: Promise<{ inputMs: number; submitMs: number } | null> };
type Timed = Window & { timer?: Timer };

// Observe the page itself. Playwright's polling interval or a slow CDP
// round-trip should not determine when a frame counts as ready.
async function measure(page: Page, key: Change, phrase: string) {
  const box = page.locator(composer);
  await expect(box).toBeEditable();
  await expect(box).toHaveValue("");
  await page.evaluate(
    ({ key, composer }) => {
      const field = document.querySelector<HTMLTextAreaElement>(composer)!;
      let input = 0;
      field.addEventListener(
        "input",
        () => {
          input = performance.now();
        },
        { once: true, capture: true },
      );
      const ready = new Promise<{ inputMs: number; submitMs: number } | null>((resolve) => {
        field.addEventListener(
          "keydown",
          (e) => {
            const start = performance.now();
            if (e.key !== "Enter" || !input) {
              resolve(null);
              return;
            }
            let good = false;
            function changed(app: HTMLElement) {
              const mode = app.dataset.view;
              const has = (selector: string, text: string) =>
                app.querySelector(selector)?.textContent?.includes(text);
              const select = (label: string) =>
                app.querySelector<HTMLSelectElement>('select[aria-label="' + label + '"]')?.value;
              const row = app
                .querySelector('input[aria-label^="Select Northstar · Enterprise"]')
                ?.closest("tr");
              const chart = app.querySelectorAll(".rs-hits button").length;
              switch (key) {
                case "board":
                  return (
                    mode === "pipeline" &&
                    select("Group deals by") === "owner" &&
                    app.querySelectorAll(".rs-lane").length === 4
                  );
                case "priority":
                  return mode === "table" && !!row?.querySelector('[aria-label^="Priority for Northstar"]');
                case "commission":
                  return (
                    mode === "table" &&
                    row?.querySelector('[data-col="commission"]')?.textContent?.includes("$4,800")
                  );
                case "chart":
                  return (
                    mode === "forecast" &&
                    select("Chart measure") === "commission" &&
                    select("Chart grouping") === "owner" &&
                    chart === 4
                  );
                case "bins":
                  return select("Chart style") === "histogram" && has(".rs-reports", "48 deals") && chart > 0;
                case "dark":
                  return app.dataset.dark === "true" && select("Chart style") === "histogram" && chart > 0;
                case "rep":
                  return (
                    mode === "overview" && has(".rs-tags", "My open deals") && has(".rs-next", "Northstar")
                  );
                case "lead":
                  return (
                    mode === "overview" && has(".rs-kpis", "$499,000") && has(".rs-team", "Team leaderboard")
                  );
                case "finance":
                  return mode === "forecast" && has(".rs-goal", "$1,124,400") && has(".rs-records", "Profit");
                case "stage":
                  return (
                    mode === "pipeline" &&
                    app.querySelectorAll(".rs-lane").length === 6 &&
                    has(".rs-lanes", "Negotiation")
                  );
                case "selection":
                  return (
                    mode === "table" &&
                    app.querySelector(".rs-records .rs-count")?.textContent === "1" &&
                    row?.dataset.active === "true" &&
                    row.querySelector<HTMLSelectElement>('[aria-label^="Priority for Northstar"]')?.value ===
                      "High"
                  );
              }
            }
            function next() {
              const now = performance.now();
              if (now - start > 10000) {
                resolve(null);
                return;
              }
              const app = document.querySelector<HTMLElement>("[data-part=crm] .rs");
              const box = document.querySelector<HTMLTextAreaElement>(composer);
              const valid = !!(
                app?.clientWidth &&
                !app.closest("[inert]") &&
                box &&
                !box.value &&
                !box.disabled &&
                !box.readOnly &&
                changed(app)
              );
              if (valid && good) {
                const ms = (time: number) => Math.round(time * 10) / 10;
                resolve({ inputMs: ms(now - input), submitMs: ms(now - start) });
                return;
              }
              good = valid;
              requestAnimationFrame(next);
            }
            requestAnimationFrame(next);
          },
          { once: true, capture: true },
        );
      });
      (window as Timed).timer = { ready };
    },
    { key, composer },
  );
  await box.fill(phrase);
  await box.press("Enter");
  const timing = await page.evaluate(() => (window as Timed).timer!.ready);
  if (!timing) {
    const snapshot = await page
      .locator(".rs")
      .evaluate((el) => [
        el.getAttribute("data-view"),
        el.querySelector(".rs-main")?.textContent?.slice(0, 480),
      ]);
    throw new Error("Failed postcondition for " + key + " " + JSON.stringify(snapshot));
  }
  assert(timing.inputMs >= timing.submitMs && timing.submitMs > 0);
  return timing;
}

async function run(browser: Browser, viewport: (typeof frames)[number], round: number) {
  const context = await browser.newContext({
    viewport,
    locale: "en-US",
    timezoneId: "UTC",
    serviceWorkers: "block",
  });
  try {
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin.origin && /^https?:/.test(url.protocol)) return route.abort();
      if (url.pathname.startsWith("/api/")) {
        api++;
        return route.abort();
      }
      return route.continue();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(e.message.slice(0, 120)));
    const response = await page.goto(new URL("/fluid/demo", origin).href);
    checkRelease(response, origin);
    const app = page.locator("[data-part=crm] .rs");
    await expect(app).toHaveAttribute("data-view", "overview");
    await expect(page.locator(".fluid-stage[inert]")).toHaveCount(0);
    if (!dev) assert.equal(await page.locator("nextjs-portal").count(), 0, "Use next start or --dev.");
    await page.evaluate(() => document.fonts.ready);
    // Untimed setup. Change a real amount, select its row, and leave an
    // unfinished form behind when switching dashboards.
    const box = page.locator(composer);
    await box.fill("Set Northstar value to $60k");
    await box.press("Enter");
    await expect(app.locator(".rs-kpis")).toContainText("$499,000");
    const row = app.getByLabel(/^Select Northstar · Enterprise/);
    await row.check();
    const priority = app.getByLabel(/^Priority for Northstar · Enterprise/);
    for (const [key, prompt] of changes) {
      const timing = await measure(page, key, prompt);
      samples.push({ round, width: viewport.width, step: key, ...timing });
      if (key === "priority") {
        await priority.selectOption("High");
        await expect(priority).toHaveValue("High");
        await app.getByRole("button", { name: /^Northstar.*Enterprise/ }).click();
        await page.getByRole("dialog").getByRole("textbox", { name: "Notes" }).fill(note);
        await page.getByRole("button", { name: "Keep draft" }).click();
      }
    }
    await expect(row).toBeChecked();
    await expect(priority).toHaveValue("High");
    await expect(app.locator(".rs-records")).toContainText("$4,800");
    await app.getByRole("button", { name: /^Resume draft/ }).click();
    const form = page.getByRole("dialog");
    await expect(form.getByRole("textbox", { name: "Notes" })).toHaveValue(note);
    await expect(form.getByLabel("Deal value (USD)")).toHaveValue("60000");
    await expect(form.getByLabel(/Priority/)).toHaveValue("High");
    await expect(form).toContainText("$4,800");
    await expect(form.getByRole("combobox", { name: "Stage", exact: true })).toContainText("Negotiation");
    console.log(viewport.width + "px round " + round + " passed");
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch();
try {
  for (let round = 1; round <= rounds; round++) {
    for (const size of round % 2 ? frames : frames.toReversed()) await run(browser, size, round);
  }
  assert.equal(api, 0, "Unexpected API request");
  assert.deepEqual(errors, []);
  assert.equal(samples.length, rounds * frames.length * changes.length);
  const report = {
    ranAt: runTime,
    build: dev ? "development" : "production",
    environment: {
      browser: "Headless Chromium " + browser.version(),
      os: platform(),
      architecture: arch(),
      timezone: "UTC",
      host,
      revision,
      viewports: frames,
    },
    rounds,
    method: {
      setup:
        "Open a fresh demo. Set Northstar to $60,000 and select the row. After adding Priority set it to High and keep an unsaved note. These steps are untimed.",
      order: "Alternate which viewport goes first in each round using fresh browser contexts.",
      inputMs:
        "Complete prompt input event through two consecutive animation frames with the expected result, cleared composer and active canvas. Includes automation delay before Enter.",
      submitMs:
        "Enter keydown through the second qualifying animation frame. Preview work may already have started.",
      check:
        "Every step asserts a specific UI result. Check the amount, selection, priority, commission, new stage and draft after the final change. Abort on any failure.",
      scope:
        "After page load. Default motion. Browser timing approximates presentation and does not measure physical display latency. Narrow viewport uses the same computer. No network model or competitor testing in this run.",
      cost: "No API calls. Model usage only. Browser, hosting and build costs excluded.",
    },
    commands: changes.map(([id, text]) => ({ id, text })),
    apiRequests: api,
    modelTokens: 0,
    modelCostUSD: 0,
    completed: rounds * frames.length,
    observations: samples,
  };
  await mkdir(results, { recursive: true });
  await writeFile(
    results + (dev ? "/development.json" : "/adaptive.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log({ input: distribution(samples, "inputMs"), submit: distribution(samples) });
} finally {
  await browser.close();
}
