import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import crm from "../public/fluid/benchmarks/adaptive.json";
import previousCRM from "../public/fluid/benchmarks/adaptive-4519fad.json";
import stockStudy from "../public/fluid/benchmarks/stock.json";
import phrasing from "../public/fluid/benchmarks/wording.json";
import { wordingSummary, type WordingStudy } from "../lib/fluid/report/wording";
import costsStudy from "../public/fluid/benchmarks/costs.json";
import modelStudy from "../public/fluid/benchmarks/providers.json";
import extraBuilds from "../public/fluid/benchmarks/builds.json";
import { dollars } from "../lib/fluid/usage";
import { contrast } from "../lib/fluid/colors";
import { prompts, services, trials, time, type Service } from "../lib/fluid/report/builders";

const opener = (page: Page) => page.getByRole("button", { name: "Learn More" });
const report = (page: Page) => page.getByRole("dialog", { name: "Learn More about Fluid" });
const chapter = (page: Page, name: string) =>
  report(page).getByRole("navigation").getByRole("button", { name, exact: true });
const revision = (page: Page, step: number) => report(page).locator('[data-revision="' + step + '"]');
const ids = Object.keys(services) as Service[];

async function fits(page: Page) {
  const widths = await report(page).evaluate((d) =>
    [d, d.querySelector(".fr-content")!].map((el) => el.scrollWidth - el.clientWidth),
  );
  expect(Math.max(...widths)).toBeLessThanOrEqual(1);
}

test("a Learn More link opens a continuous report and returns to the same workspace", async ({ page }) => {
  for (const path of ["/fluid", "/fluid/demo"]) {
    await page.goto(path + "?source=example#learn");
    const dialog = report(page);
    await expect(dialog).toBeVisible();
    await expect(chapter(page, "Overview")).toHaveAttribute("aria-current", "location");
    await expect(dialog.locator("[data-chapter]")).toHaveCount(7);
    await expect(dialog.getByRole("tablist")).toHaveCount(0);
    const panel = dialog.locator(".fr-content");
    await expect(panel).toBeFocused();
    await page.keyboard.press("PageDown");
    expect(await panel.evaluate((el) => el.scrollTop / el.clientHeight)).toBeGreaterThan(0.7);
    await page.keyboard.press("PageUp");
    expect(await panel.evaluate((el) => el.scrollTop)).toBeLessThanOrEqual(1);
    await panel.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await expect(chapter(page, "Costs & tokens")).toHaveAttribute("aria-current", "location");
    await dialog.getByRole("button", { name: "Back to top" }).click();
    await expect(chapter(page, "Overview")).toHaveAttribute("aria-current", "location");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(opener(page)).toBeFocused();
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(path + "?source=example");
    expect(new URL(page.url()).hash).toBe("");
  }
});

test("production study links open the relevant report section and preserve the workspace", async ({ page }) => {
  for (const [name, topic, id, width] of [
    ["CRM timings", "crm", "fr-crm", 390],
    ["Builder comparison", "wording", "fr-wording-title", 320],
    ["AI models", "models", "fr-models", 1440],
    ["Costs & tokens", "costs", "fr-costs", 390],
  ] as const) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/fluid/demo?source=results#learn/" + topic);
    const panel = report(page);
    const target = panel.locator("#" + id);
    await expect(target).toBeFocused();
    await expect(panel.getByRole("table", { name: "Model results by task" })).toBeAttached();
    await expect(id.endsWith("-title") ? target : target.locator("h2").first()).toBeInViewport();
    await expect(chapter(page, name)).toHaveAttribute("aria-current", "location");
    await fits(page);
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(opener(page)).toBeFocused();
    await expect(page).toHaveURL(/\/fluid\/demo\?source=results$/);
    await opener(page).click();
    await expect(chapter(page, "Overview")).toHaveAttribute("aria-current", "location");
    await page.keyboard.press("Escape");
  }
});

test("the costs reader keeps its place when delayed model results expand above it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // Cover browsers without native scroll anchoring and force the slow response.
  const gate = Promise.withResolvers<void>();
  await page.route("**/fluid/benchmarks/providers.json", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto("/fluid/demo#learn/costs");
  await page.addStyleTag({ content: ".fr-content { overflow-anchor: none }" });
  const dialog = report(page);
  const heading = dialog.locator("#fr-costs h2").first();
  const position = () => heading.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  let before: number;
  try {
    await expect(heading).toBeInViewport();
    await expect(dialog.getByText("Loading measured results…")).toBeAttached();
    await dialog.locator(".fr-content").evaluate((el) => el.scrollBy({ top: 280, behavior: "instant" }));
    await expect(heading).not.toBeInViewport();
    before = await position();
  } finally {
    gate.resolve();
  }
  await expect(dialog.getByRole("table", { name: "Model results by task" })).toBeAttached();
  await expect.poll(async () => Math.abs((await position()) - before)).toBeLessThanOrEqual(1);
  await expect(chapter(page, "Costs & tokens")).toHaveAttribute("aria-current", "location");
});

test("paging keeps context on a phone and leaves Space on report controls alone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto("/fluid/demo#learn");
  const dialog = report(page);
  const reader = dialog.getByRole("region", { name: "Fluid report" });
  await expect(reader).toBeFocused();
  await page.keyboard.press("Space");
  const { moved, available } = await reader.evaluate((el) => ({
    moved: el.scrollTop,
    available: el.clientHeight - parseFloat(getComputedStyle(el).scrollPaddingTop),
  }));
  expect(moved).toBeGreaterThan(available * 0.75);
  expect(moved).toBeLessThan(available);
  await page.keyboard.press("Shift+Space");
  expect(await reader.evaluate((el) => el.scrollTop)).toBeLessThanOrEqual(1);
  const won = dialog.getByRole("checkbox", { name: "Northstar won" });
  await won.focus();
  const before = await reader.evaluate((el) => el.scrollTop);
  await page.keyboard.press("Space");
  await expect(won).toBeChecked();
  expect(await reader.evaluate((el) => el.scrollTop)).toBe(before);
});

test("Learn More names the matching workspace palette after a live style change", async ({ page }) => {
  await page.goto("/fluid/demo#learn");
  const theme = report(page).getByTitle("Current theme");
  await expect(theme).toHaveText("Relay");
  await page.keyboard.press("Escape");
  const bar = page.locator(".fluid-composer textarea");
  await bar.fill("Use the Carbon workspace style");
  await bar.press("Enter");
  await expect(page.locator(".rs")).toHaveAttribute("data-dark", "true");
  await opener(page).click();
  await expect(theme).toHaveText("Carbon");
  await expect(report(page)).toHaveCSS("background-color", "rgb(16, 24, 17)");
});

test("report keeps a sample deal between views and explains the renderer with keyboard navigation", async ({
  page,
}) => {
  await page.goto("/fluid");
  const input = page.locator(".fluid-composer textarea");
  await input.fill("Keep this thought");
  await opener(page).focus();
  await page.keyboard.press("Enter");
  const popup = report(page);
  await expect(popup).toBeVisible();
  const won = popup.getByRole("checkbox", { name: "Northstar won" });
  await won.check();
  await expect(popup.getByRole("status", { name: "Won revenue" })).toContainText("$72,000 won");
  await popup.getByRole("button", { name: "Board", exact: true }).click();
  await expect(won).toBeChecked();
  await popup.getByRole("button", { name: "Chart", exact: true }).click();
  await expect(popup.getByText("$32,500 open", { exact: true })).toBeVisible();
  await expect(popup.getByRole("tablist")).toHaveCount(0);
  await expect(popup.getByRole("combobox")).toHaveCount(0);
  await expect(popup.locator("[data-chapter]")).toHaveCount(7);
  await expect(popup.locator(".fr-route li")).toHaveCount(6);
  await expect(popup.locator(".fr-route")).toContainText("React");
  await expect(popup.getByRole("link", { name: "Tambo interactables" })).toBeVisible();
  await chapter(page, "Architecture").press("Enter");
  await expect(popup.locator("#fr-architecture")).toBeFocused();
  await expect(popup.locator("#fr-architecture .fr-kicker")).toHaveCSS("border-inline-start-width", "4px");
  await expect(chapter(page, "Architecture")).toHaveAttribute("aria-current", "location");
  await expect(popup.getByRole("heading", { name: "From a sentence to a sales board" })).toBeInViewport();
  await chapter(page, "Overview").press("Enter");
  await expect(popup.getByText("$32,500 open", { exact: true })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
  await expect(opener(page)).toBeFocused();
  await expect(input).toHaveValue("Keep this thought");
});
test("the study retries failed loads and a saved design lends the report its colors, type and receipt", async ({
  page,
}) => {
  await page.goto("/fluid");
  const input = page.locator(".fluid-composer textarea");
  await input.fill("Y2K site");
  await input.press("Enter");
  await expect(page.locator(".fd-page")).toHaveAttribute("data-style", "y2k");
  const vars = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((e) =>
        ["--paper", "--ink", "--accent", "--heading", "--copy"].map((name) =>
          getComputedStyle(e).getPropertyValue(name).trim(),
        ),
      );
  const theme = await vars(".fd-page");
  // The development build remounts effects. Hold the failure until the
  // actual retry is visible, regardless of how many requests were aborted.
  const providerData = "**/fluid/benchmarks/providers.json";
  await page.route(providerData, (r) => r.abort());
  await opener(page).click();
  expect(await vars(".fr-dialog")).toEqual(theme);
  const dialog = report(page);
  await chapter(page, "AI models").click();
  const retry = dialog.getByRole("button", { name: "Retry" });
  await expect(retry).toBeVisible();
  await page.unroute(providerData);
  await retry.click();
  const summary = dialog.getByRole("table", { name: "Model results by task" });
  await expect(summary.locator("tbody tr")).toHaveCount(5);
  const valid = modelStudy.runs.filter((run) => run.ok);
  const passed = valid.filter((run) => run.checks.every(Boolean));
  await expect(dialog).toContainText(
    valid.length + " of " + modelStudy.runs.length + " calls returned a valid change and " +
      passed.length + " passed every check",
  );
  for (const [i, task] of ["build", "photo", "data", "edit", "restyle"].entries()) {
    const ids = new Set(modelStudy.cases.filter((brief) => brief.task === task).map((brief) => brief.id));
    const byLane = Map.groupBy(modelStudy.runs.filter((run) => ids.has(run.id)), (run) => run.lane);
    const counts = [...byLane.values()].map((runs) => runs.filter((run) => passed.includes(run)).length);
    const best = Math.max(...counts);
    expect([...byLane.values()].every((group) => group.length === 12)).toBe(true);
    await expect(summary.locator("tbody tr").nth(i)).toContainText(best + "/12");
  }
  const extraTable = dialog.getByRole("table", { name: "Additional build trials" });
  for (const effort of ["none", "low"]) {
    const trials = extraBuilds.runs.filter((r) => r.lane === "luna-" + effort);
    const row = extraTable.getByRole("row").filter({ hasText: "Luna · " + effort });
    await expect(row).toContainText(trials.filter((r) => r.ok).length + "/" + trials.length);
  }
  await dialog.getByText("Inspect the models", { exact: false }).click();
  await dialog.getByRole("button", { name: "Themes", exact: true }).click();
  await expect(dialog.locator(".fr-bench")).toContainText("Jev");
  await expect(dialog.getByRole("link", { name: "Download all 252 runs" })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/providers.json",
  );
  await chapter(page, "Costs & tokens").click();
  const costs = dialog.getByRole("region", { name: "Experiment costs" });
  await expect(costs.getByRole("row")).toHaveCount(costsStudy.groups.length + 2);
  const { reported, attempts, nanoUSD } = costsStudy.summary;
  await expect(costs.locator("tfoot")).toContainText(reported + "/" + attempts);
  await expect(costs.locator("tfoot")).toContainText(dollars(nanoUSD));
  await expect(costs.getByRole("link", { name: "Live · wording tests" })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/wording.json",
  );
  const table = dialog.getByRole("region", { name: "Cache comparison" });
  await expect(table.getByRole("row")).toHaveCount(5);
  await expect(dialog.getByRole("link", { name: /Download all 52 cache trials/ })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/cache.json",
  );
  await fits(page);
  await expect(dialog.locator(".fr-receipt")).toContainText("$0");
  const result = await new AxeBuilder({ page }).include(".fr-dialog").analyze();
  expect(result.violations.map((v) => v.id)).toEqual([]);
});
test("a full-page report shows all completed runs, tiers, timings and usage without extra controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/fluid/demo");
  await opener(page).click();
  const dialog = report(page);
  await expect(dialog.locator(".fr-content")).toHaveCSS("overflow-y", "auto");
  await expect(dialog.locator("details")).toHaveCount(2);
  const table = dialog.getByRole("table", { name: "All comparison results" });
  await expect(table.locator("tbody tr")).toHaveCount(7);
  for (const id of ids) {
    const trial = trials[id];
    const row = table.getByRole("row").filter({ hasText: services[id].name });
    await expect(row.getByRole("rowheader")).toContainText(services[id].name);
    await expect(row.getByRole("cell").first()).toContainText(trial.plan);
    if (trial.mode) await expect(row).toContainText(trial.mode);
    for (const [i, item] of trial.steps.entries()) {
      await expect(row.getByRole("cell").nth(i + 1)).toContainText(time(item));
    }
    await expect(row).toContainText(trial.usage);
  }
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(dialog).toHaveCSS("height", height + "px");
    await expect(dialog).toHaveCSS("width", width + "px");
    await chapter(page, "Builder comparison").click();
    await expect(dialog.getByRole("heading", { name: "One brief, seven tools" })).toBeInViewport();
    await expect(dialog.locator(".fr-head")).toBeInViewport();
    await fits(page);
  }
  await expect(dialog.getByRole("link", { name: /Download the prompts/ })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/builders.json",
  );
  await expect(dialog.locator("#fr-comparison")).toContainText("one day after the runs");
  const first = table.getByRole("button", { name: "Vercel v0 screenshots" });
  await first.press("Enter");
  const viewer = page.getByRole("dialog", { name: "Comparison viewer" });
  await expect(viewer.locator("img")).toHaveAttribute("src", /v0-1\.jpg/);
  await page.keyboard.press("Escape");
  await expect(first).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(report(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Sales overview" })).toBeVisible();
});

test("compare original captures, navigate revisions and keep the saved demo untimed", async ({ page }) => {
  await page.goto("/fluid");
  await opener(page).click();
  const dialog = report(page);
  await chapter(page, "Screenshots").click();
  const histogram = revision(page, 2);
  await histogram.getByRole("button", { name: "Compare with Fluid · Lovable" }).click();
  await expect(histogram).toBeFocused();
  await expect(histogram.locator(".fr-featured .fr-shot")).toHaveCount(2);
  const expand = dialog.getByRole("button", { name: "Enlarge Fluid · Add histogram" });
  await expand.click();
  const zoom = page.getByRole("dialog", { name: "Comparison viewer" });
  const shot = zoom.locator("img");
  await expect(shot).toHaveAttribute("src", /fluid-3\.jpg/);
  await expect.poll(() => zoom.locator(".fr-photograph").evaluate((n) => n.scrollTop)).toBeGreaterThan(180);
  await page.keyboard.press("ArrowRight");
  await expect(shot).toHaveAttribute("src", /lovable-3\.jpg/);
  await zoom.getByRole("button", { name: "Headline" }).click();
  await expect(shot).toHaveAttribute("src", /lovable-2\.jpg/);
  await zoom.getByRole("button", { name: "Zoom in" }).click();
  await expect(zoom.getByRole("button", { name: "Fit to width" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(shot).toHaveAttribute("src", /lovable-2\.jpg/);
  const zoomRegion = zoom.getByRole("region");
  await expect(zoomRegion).toBeFocused();
  await expect.poll(() => zoomRegion.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(10);
  await zoomRegion.press("ArrowRight");
  await expect.poll(() => zoomRegion.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await expect(shot).toHaveAttribute("src", /lovable-2\.jpg/);
  await page.keyboard.press("Escape");
  await expect(zoom).toHaveCount(0);
  await expect(expand).toBeFocused();
  const demo = histogram.getByRole("button", { name: "Compare with the saved demo" });
  await demo.click();
  await expect(shot).toHaveAttribute("src", /club-3\.jpg/);
  await expect(zoom).toContainText("Untimed");
  await page.keyboard.press("ArrowLeft");
  await expect(shot).toHaveAttribute("src", /fluid-3\.jpg/);
  await expect(zoom).toContainText(time(trials.fluid.steps[2]));
  await zoom.getByRole("button", { name: "Saved demo" }).click();
  await zoom.getByRole("button", { name: "Build", exact: true }).click();
  await expect(shot).toHaveAttribute("src", /club-1\.jpg/);
  await expect(zoom).toContainText("Untimed");
  await page.keyboard.press("Escape");
  await expect(demo).toBeFocused();
  await page.setViewportSize({ width: 360, height: 667 });
  await histogram.getByRole("button", { name: "Enlarge Lovable · Add histogram" }).click();
  await expect(zoom.getByRole("link", { name: "Open full image" })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/lovable-3.jpg",
  );
  await zoom.getByRole("button", { name: "Close", exact: true }).click();
  await fits(page);
});

test("the newer club example preserves a bookmark and open FAQ during both comparison edits", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  await page.goto("/fluid/demo/club");
  const input = page.locator(".fluid-composer textarea");
  await expect(input).toBeEditable();
  const stage = page.locator(".fluid-stage:not([inert])");
  const headline = stage.locator(".fd-hero h1");
  await expect(headline).toHaveText("Ride together");
  const heroMark = page.getByRole("button", { name: "Bookmark Park Loop" });
  await heroMark.click();
  const faq = stage.locator(".fd-faq details").first();
  await faq.locator("summary").click();
  const checkAnswer = async () => {
    await expect(faq.locator("summary")).toBeVisible();
    await expect(faq.locator("p")).toBeVisible();
    // Visibility and the open attribute alone miss text painted in the background color.
    const colors = await faq.locator("summary, p").evaluateAll((nodes) =>
      nodes.map((node) => {
        for (let parent: Element | null = node; parent; parent = parent.parentElement) {
          const bg = getComputedStyle(parent).backgroundColor;
          if (bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") {
            return { text: getComputedStyle(node).color, bg };
          }
        }
        throw new Error("The open FAQ needs a solid surface");
      }),
    );
    const hex = (rgb: string) => {
      const channels = rgb.match(/\d+/g);
      expect(channels).toHaveLength(3);
      return "#" + channels!.map((n) => Number(n).toString(16).padStart(2, "0")).join("");
    };
    for (const { text, bg } of colors) {
      expect(contrast(hex(text), hex(bg))).toBeGreaterThanOrEqual(4.5);
    }
  };
  await checkAnswer();
  const examples = page.getByRole("group", { name: "Try a comparison prompt" });
  for (const [step, label] of ["Change headline", "Add histogram"].entries()) {
    await examples.getByRole("button", { name: label }).click();
    await expect(input).toBeFocused();
    await expect(input).toHaveValue(prompts[step + 1]);
    await input.press("Enter");
    await expect(input).toHaveValue("");
    await expect(page).toHaveURL(/\/fluid$/);
    await expect(headline).toHaveText("Weekend riders");
    await expect(heroMark).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Save Park Loop" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(faq).toHaveAttribute("open", "");
    await checkAnswer();
    if (!step) await page.setViewportSize({ width: 360, height: 720 });
  }
  await expect(examples).toHaveCount(0);
  const bars = stage.locator(".fhist-bars [data-count]");
  await expect(bars).toHaveCount(5);
  expect(
    await bars.evaluateAll((items) => items.map((item) => Number(item.getAttribute("data-count")))),
  ).toEqual([5, 4, 2, 3, 2]);
  expect(calls).toEqual([]);
  await page.goto("/fluid/demo/club");
  await expect(headline).toHaveText("Ride together");
  await expect(heroMark).toHaveAttribute("aria-pressed", "false");
  await expect(bars).toHaveCount(0);
});

test("the wording study exposes every synthetic prompt, latency and receipt without making an API call", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/fluid/demo/club");
  await opener(page).click();
  const dialog = report(page);
  await chapter(page, "Builder comparison").click();
  const study = dialog.getByRole("region", { name: "Wording study" });
  const duration = (ms: number) => ms < 1000 ? ms + " ms" : (ms / 1000).toFixed(2) + " s";
  const live = [...phrasing.releaseA.rows, ...phrasing.releaseB.rows];
  await expect(study).toContainText(live.filter((row) => row.pass).length + " of " + live.length + " passed.");
  await expect(study.getByRole("table").locator("tbody tr")).toHaveCount(5);
  await study.locator("summary").click();
  await expect(study.getByRole("button", { name: "Live · set B" })).toHaveAttribute("aria-pressed", "true");
  await study.getByRole("button", { name: "Preview · new prompts" }).click();
  const bars = study.getByRole("radio");
  await expect(bars).toHaveCount(20);
  await expect(bars.first()).toBeChecked();
  await expect(study.locator(".fr-record")).toContainText("Browser only");
  await bars.first().focus();
  await bars.first().press("ArrowRight");
  await expect(bars.nth(1)).toBeChecked();
  await bars.nth(1).press("ArrowRight");
  await expect(study.locator(".fr-record")).toContainText("gpt-6-luna");
  await expect(study.locator(".fr-record")).toContainText("All wheels welcome");
  for (const [name, key] of [
    ["Live · set A", "releaseA"],
    ["Live · set B", "releaseB"],
    ["Preview · original", "baseline"],
    ["Preview · repeat", "retest"],
    ["Preview · new prompts", "holdout"],
  ] as const) {
    const data = wordingSummary((phrasing as WordingStudy)[key].rows);
    const time = duration(data.elapsed!);
    const cost = dollars(data.nanoUSD);
    await study.getByRole("button", { name }).click();
    await expect(study.locator("dl")).toContainText(time);
    await expect(study.locator("dl")).toContainText(cost);
    await bars.last().click();
    await expect(study.locator(".fr-record")).toContainText("Histogram 10");
    const last = (phrasing as WordingStudy)[key].rows.at(-1)!;
    await expect(study.locator(".fr-record")).toContainText(last.pass ? "Passed" : "Failed");
    if (key === "releaseB") {
      expect(last.checks.unit).toBe(true);
      expect(last.pass).toBe(true);
      await expect(study.locator(".fr-record")).toContainText("Browser only · 0 tokens · $0");
      await expect(study).toContainText("39 of 40 passed. The last chart in set B took 11.29 s");
      await expect(study).toContainText("in minutes and keeps all 12 values in four bins");
      await expect(study).toContainText("The edit took " + duration(last.elapsedMs) + " in the browser");
      await expect(study.getByRole("link", { name: "earlier run" })).toHaveAttribute(
        "href", /\/wording\.json#L1186-L1223$/,
      );
    }
    await fits(page);
  }
  await expect(study.getByRole("link", { name: /Download prompts/ })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/wording.json",
  );
  const results = await new AxeBuilder({ page }).include(".fr-wording").analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  await page.setViewportSize({ width: 1220, height: 824 });
  await fits(page);
  await page.keyboard.press("Escape");
  await expect(opener(page)).toBeFocused();
  expect(calls).toEqual([]);
});

test("switching color modes preserves the club's typography, layout, and saved ride", async ({ page }) => {
  await page.goto("/fluid/demo/club");
  const input = page.locator(".fluid-composer textarea");
  const canvas = page.locator(".fluid-stage:not([inert]) .fd-page");
  const mark = page.getByRole("button", { name: "Bookmark Park Loop" });
  await mark.click();
  const read = () =>
    canvas.evaluate((el) => {
      const theme = getComputedStyle(el);
      const title = getComputedStyle(el.querySelector(".fd-hero h1")!);
      return {
        style: el.getAttribute("data-style"),
        paper: theme.getPropertyValue("--paper"),
        ink: theme.getPropertyValue("--ink"),
        heading: title.fontFamily,
        size: title.fontSize,
        alignment: title.textAlign,
        body: theme.fontFamily,
        sections: Array.from(el.querySelectorAll(".fd-section"), (p) => p.id),
      };
    });
  await page.evaluate(() => document.fonts.ready);
  const initial = await read();
  expect(initial.style).toBe("summit");
  for (const mode of ["dark", "light"]) {
    await input.fill("Switch to " + mode + " mode");
    await input.press("Enter");
    await expect(input).toHaveValue("");
    const variant = mode === "dark" ? { ...initial, paper: initial.ink, ink: initial.paper } : initial;
    await expect.poll(read).toEqual(variant);
    await expect(mark).toHaveAttribute("aria-pressed", "true");
    await opener(page).click();
    const paper = await report(page).evaluate((d) => getComputedStyle(d).getPropertyValue("--paper"));
    expect(paper).toBe(variant.paper);
    await page.keyboard.press("Escape");
  }
});

test("reports keep every figure and its label legible at phone, tablet and desktop widths", async ({
  page,
}) => {
  await page.goto("/fluid/demo/club");
  await opener(page).click();
  const dialog = report(page);
  const inspect = async (count: number) => {
    const tables = dialog.locator(".fr-scroll table:visible");
    await expect(tables).toHaveCount(count);
    for (const width of [320, 390, 768, 912, 1080, 1440]) {
      await page.setViewportSize({ width, height: 760 });
      await tables.evaluateAll((nodes, large) => {
        for (const table of nodes) (table as HTMLElement).style.fontSize = large ? "18px" : "";
      }, width === 320);
      await fits(page);
      // Only the article should scroll. Off-screen headings must not create
      // a second scroll area that takes the close button and navigation out of view.
      expect(await dialog.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
      const issues = await tables.evaluateAll((nodes) =>
        nodes.flatMap((table) => {
          const bounds = table.parentElement!.getBoundingClientRect();
          const compact = getComputedStyle(table).display === "block";
          const labels = [...table.querySelectorAll("thead th")].map((el) => el.textContent);
          const problems: string[] = [];
          if (bounds.width <= 400 && !compact) problems.push("Columns squeezed into a phone");
          for (const td of table.querySelectorAll("td")) {
            const first = td.querySelector<HTMLElement>(".fr-column")!;
            const value = td.querySelector<HTMLElement>(".fr-value")!;
            const box = value.getBoundingClientRect();
            const describe = first.textContent + " " + value.textContent;
            if (first.textContent !== labels[td.cellIndex] || first.offsetWidth > 0 !== compact)
              problems.push("Missing column name for " + describe);
            if (box.left < bounds.left - 1 || box.right > bounds.right + 1 || box.width === 0)
              problems.push("Clipped " + describe);
            if (
              !value.childElementCount &&
              /^[≥$\d]/.test(value.textContent ?? "") &&
              box.height > parseFloat(getComputedStyle(value).lineHeight) + 1
            )
              problems.push("Wrapped number " + describe);
          }
          return problems;
        }),
      );
      expect(issues, "Report width " + width).toEqual([]);
    }
  };
  await dialog.getByText("Inspect the models", { exact: false }).click();
  await inspect(9);
  await page.setViewportSize({ width: 320, height: 660 });
  const costs = dialog.getByRole("table", { name: "Experiment costs" });
  await expect(costs.getByRole("columnheader", { name: "Known cost" })).toHaveCount(1);
  await expect(costs.getByRole("rowheader", { name: "Total" })).toHaveCount(1);
  const inputs = costsStudy.summary.input.toLocaleString("en-US");
  await expect(costs.locator("tfoot").getByRole("cell", { name: inputs, exact: true })).toHaveCount(1);
  await dialog.getByText("Inspect the models", { exact: false }).click();
  await inspect(8);
});

test("all three prompts and all screenshots are available by scrolling and keyboard", async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/fluid/demo/club");
  await opener(page).click();
  await chapter(page, "Screenshots").click();
  for (const [step, prompt] of prompts.entries()) {
    const stage = revision(page, step);
    await expect(stage.locator("blockquote")).toHaveText(prompt);
    const images = stage.locator(".fr-shot img");
    await expect(images).toHaveCount(7);
    expect(
      await images.evaluateAll((els) => els.map((el) => el.getAttribute("src")?.split("/").pop())),
    ).toEqual(ids.map((id) => id + "-" + (step + 1) + ".jpg"));
    // Captures below the fold are lazy by design.
    await images.evaluateAll(async (els) => {
      await Promise.all(
        (els as HTMLImageElement[]).map((el) => {
          el.loading = "eager";
          return el.decode();
        }),
      );
    });
    await fits(page);
  }
  const shortcuts = report(page).getByRole("group", { name: "Jump to screenshots" });
  await shortcuts.getByRole("button", { name: "2. Change headline" }).press("Enter");
  await expect(revision(page, 1)).toBeFocused();
  await expect(revision(page, 1).locator(".fr-line h3").first()).toHaveCSS("border-inline-start-width", "4px");
  // Include links in the tab cycle on macOS WebKit.
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  const skip = revision(page, 1).getByRole("link", { name: "Skip to Add histogram" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  const grid = revision(page, 2);
  await expect(grid).toBeFocused();
  const audit = await new AxeBuilder({ page }).include(".fr-dialog").analyze();
  expect(
    audit.violations.map((issue) => [issue.id, issue.nodes.map((n) => [n.target, n.failureSummary])]),
  ).toEqual([]);
  const open = grid.getByRole("button", { name: "Enlarge Gemini Canvas · Add histogram" });
  await open.click();
  const zoom = page.getByRole("dialog", { name: "Comparison viewer" });
  await expect(zoom.locator("img")).toHaveAttribute("src", /gemini-3\.jpg/);
  await page.keyboard.press("ArrowRight");
  await expect(zoom.locator("img")).toHaveAttribute("src", /fluid-3\.jpg/);
  await zoom.getByRole("button", { name: "Previous tool" }).click();
  await zoom.getByRole("button", { name: "Headline" }).click();
  await expect(zoom.locator("img")).toHaveAttribute("src", /gemini-2\.jpg/);
  await zoom.getByRole("button", { name: "Next tool" }).click();
  await expect(zoom.locator("img")).toHaveAttribute("src", /fluid-2\.jpg/);
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await grid.getByRole("button", { name: "Compare with Fluid · Figma Make" }).click();
  await expect(grid).toBeFocused();
  await expect(grid.locator(".fr-featured")).toContainText("57 AI credits");
  await expect(grid.locator(".fr-shot")).toHaveCount(7);
  await fits(page);
});

test("a comparison link opens the exact peer and step without copying the current page or sending a prompt", async ({
  page,
}) => {
  const calls: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/fluid/")) calls.push(request.method());
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (value: string) => sessionStorage.setItem("copy", value) },
    });
  });
  await page.goto("/fluid?draft=local-only");
  await opener(page).click();
  const dialog = report(page);
  const stage = revision(page, 1);
  const button = (name: string) => stage.getByRole("button", { name, exact: true });
  await chapter(page, "Screenshots").click();
  await button("Compare with Fluid · Vercel v0").click();
  await chapter(page, "Architecture").click();
  await chapter(page, "Screenshots").click();
  await button("Copy prompt").click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("copy"))).toBe(prompts[1]);
  await button("Copy link").click();
  await expect(stage.getByText("Comparison link copied")).toBeAttached();
  const copied = await page.evaluate(() => sessionStorage.getItem("copy"));
  const target = new URL("/fluid/demo/club#compare/v0/headline", page.url());
  expect(copied).toBe(target.href);
  await page.goto(target.href);
  await expect(chapter(page, "Screenshots")).toHaveAttribute("aria-current", "location");
  await expect(stage.locator("h3")).toBeInViewport();
  await expect(stage.locator("blockquote")).toHaveText(prompts[1]);
  await expect(stage.locator(".fr-featured .fr-shot img").last()).toHaveAttribute(
    "src",
    "/fluid/benchmarks/v0-2.jpg",
  );
  await page.setViewportSize({ width: 320, height: 640 });
  await button("All outputs").click();
  await expect(page).toHaveURL(/\/fluid\/demo\/club#compare\/all\/headline$/);
  await page.goto("/fluid/demo/club#compare/all/histogram");
  const hist = revision(page, 2);
  await expect(hist.locator("h3")).toBeInViewport();
  await expect(hist.locator(".fr-shot img")).toHaveCount(7);
  await fits(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await hist.getByRole("button", { name: "Copy link" }).click();
  await expect(dialog.getByRole("link", { name: /copy its address/ })).toHaveAttribute(
    "href",
    "/fluid/demo/club#compare/all/histogram",
  );
  await fits(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener(page)).toBeFocused();
  await expect(page).toHaveURL(/\/fluid\/demo\/club$/);
  await opener(page).click();
  await expect(chapter(page, "Overview")).toHaveAttribute("aria-current", "location");
  expect(calls).toEqual([]);
});

test("CRM timings include both clocks and viewport medians without a filter", async ({ page }) => {
  await page.goto("/fluid/demo");
  await opener(page).click();
  const panel = report(page).getByRole("region", { name: "CRM timings" });
  await expect(panel).toContainText("11 changes");
  const rank = (values: number[], p = 0.5) =>
    values.sort((a, b) => a - b)[Math.ceil(p * values.length) - 1].toFixed(1) + " ms";
  await expect(panel.locator(".fr-measures dd")).toHaveText([
    rank(crm.observations.map((row) => row.inputMs)),
    rank(crm.observations.map((row) => row.submitMs)),
    "$0",
  ]);
  const previous = previousCRM.observations.map((row) => row.submitMs);
  await expect(panel.getByRole("link", { name: "earlier production run" })).toHaveAttribute(
    "href", "/fluid/benchmarks/adaptive-4519fad.json",
  );
  await expect(panel.getByRole("link", { name: "intermediate run" })).toHaveAttribute(
    "href", "https://github.com/RafeedIqbal/personal-site/blob/cd8413a184b12d4a4a416cd2818f154d8290e2f6/public/fluid/benchmarks/adaptive.json",
  );
  await expect(panel).toContainText("5215989 had a median of 204.6 ms from Enter");
  await expect(panel).toContainText(rank(previous) + " from Enter");
  await expect(panel).toContainText(rank(previous, 0.95) + " at the 95th percentile");
  await expect(panel).toContainText(rank(crm.observations.map((row) => row.submitMs), 0.95));
  const grid = panel.getByRole("table", { name: "CRM prompt timings" });
  await expect(grid.locator("tbody tr")).toHaveCount(11);
  await expect(grid.locator("thead")).toContainText("1440 px");
  await expect(grid.locator("thead")).toContainText("390 px");
  for (const [index, command] of crm.commands.entries()) {
    const observed = crm.observations.filter((r) => r.step === command.id);
    const submit = observed.map((r) => r.submitMs);
    const row = grid.locator("tbody tr").nth(index);
    await expect(row).toContainText(command.text);
    await expect(row.locator(".fr-value")).toHaveText([
      rank(observed.map((r) => r.inputMs)),
      rank(submit),
      rank(submit, 0.95),
      ...[1440, 390].map((width) => rank(observed.filter((r) => r.width === width).map((r) => r.submitMs))),
    ]);
  }
  await expect(panel.getByRole("link", { name: "Download CRM timings" })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/adaptive.json",
  );
  await expect(panel.locator("details, select")).toHaveCount(0);
  await fits(page);
});

test("the recorded Jev stock screen handles a lost save and both stale and fresh approvals locally", async ({
  page,
}) => {
  const calls: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/fluid/")) calls.push(request.method());
  });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 950 });
    await page.goto("/fluid/demo#learn/stock");
    const dialog = report(page);
    const sample = dialog.getByRole("group", { name: "Fictional stock request" });
    const press = (name: string) => sample.getByRole("button", { name, exact: true }).click();
    const status = sample.getByRole("status");
    const totals = sample.locator("dd");
    await expect(
      dialog.getByRole("heading", { name: "Can a generated screen protect a draft?" }),
    ).toBeInViewport();
    await expect(chapter(page, "Architecture")).toHaveAttribute("aria-current", "location");
    await expect(dialog.getByText("20 of 20 attempts passed without repair.")).toBeVisible();
    const durations = stockStudy.trials.map((trial) => trial.ms).sort((a, b) => a - b);
    await expect(dialog).toContainText("The median was " + (durations[9] + durations[10]) / 2 + " ms per screen");
    await expect(
      dialog.getByRole("link", { name: "Download prompts, screens and receipts" }),
    ).toHaveAttribute("href", "/fluid/benchmarks/stock.json");
    await expect(sample.getByRole("button")).toHaveCount(4);
    await expect(totals).toHaveText(["—", "4", "0", "—"]);
    await press("Approve");
    await expect(status).toContainText("Save the draft");
    await press("Read inventory");
    await expect(totals).toHaveText(["18", "4", "0", "—"]);
    await press("Save draft");
    await expect(status).toContainText("reply was lost");
    await expect(totals).toHaveText(["18", "4", "1", "—"]);
    await press("Save draft");
    await expect(status).toContainText("Two saves, one draft");
    await expect(totals).toHaveText(["18", "4", "1", "1"]);
    await press("Approve");
    await expect(status).toContainText("Approval blocked");
    await expect(totals).toHaveText(["18", "4", "1", "1"]);
    await press("Read inventory");
    await expect(totals).toHaveText(["18", "6", "1", "2"]);
    await press("Approve");
    await expect(status).toContainText("Approved.");
    await expect(totals).toHaveText(["18", "6", "1", "3"]);
    await fits(page);
    await press("Reset");
    await expect(totals).toHaveText(["—", "4", "0", "—"]);
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/fluid\/demo$/);
    await opener(page).click();
    await expect(chapter(page, "Overview")).toHaveAttribute("aria-current", "location");
    await expect(sample.getByRole("status")).toContainText("Start with");
    await page.keyboard.press("Escape");
  }
  expect(calls).toEqual([]);
});
