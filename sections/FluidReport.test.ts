import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { prompts, services } from "../lib/fluid/report/builders";

const opener = (page: Page) => page.getByRole("button", { name: "How it works" });
const report = (page: Page) => page.getByRole("dialog", { name: "How Fluid works" });
async function fits(page: Page) {
  const widths = await report(page).evaluate((d) =>
    [d, d.querySelector('[role="tabpanel"]')!].map((el) => el.scrollWidth - el.clientWidth),
  );
  expect(Math.max(...widths)).toBeLessThanOrEqual(1);
}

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
  await expect(popup.getByRole("status")).toContainText("$72,000 won");
  await popup.getByRole("button", { name: "Board", exact: true }).click();
  await expect(won).toBeChecked();
  await popup.getByRole("button", { name: "Chart", exact: true }).click();
  await expect(popup.getByText("$32,500 open", { exact: true })).toBeVisible();
  await popup.getByRole("tab", { name: "Overview" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(popup.getByRole("tab", { name: "Architecture" })).toBeFocused();
  await popup.getByRole("button", { name: "Render" }).click();
  await expect(popup.locator(".fr-panel")).toContainText("json-render");
  await popup.getByText("Why json-render?", { exact: false }).click();
  await expect(popup.getByRole("link", { name: "Tambo interactables" })).toBeVisible();
  await popup.getByRole("tab", { name: "Architecture" }).press("Home");
  await expect(popup.getByText("$32,500 open", { exact: true })).toBeVisible();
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
  await opener(page).click();
  expect(await vars(".fr-dialog")).toEqual(theme);
  // The development build remounts effects. Hold the failure until the
  // actual retry is visible, regardless of how many requests were aborted.
  const providerData = "**/fluid/benchmarks/providers.json";
  await page.route(providerData, (r) => r.abort());
  const dialog = report(page);
  await dialog.getByRole("tab", { name: "Models & costs" }).click();
  const retry = dialog.getByRole("button", { name: "Retry" });
  await expect(retry).toBeVisible();
  await page.unroute(providerData);
  await retry.click();
  await expect(dialog.locator(".fr-verdict")).toContainText("12/12");
  await dialog.getByRole("button", { name: "Themes", exact: true }).click();
  await expect(dialog.locator(".fr-verdict")).toContainText("Jev");
  await dialog.getByText("Method and full study cost").click();
  await expect(dialog.getByRole("link", { name: "Download all 252 runs" })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/providers.json",
  );
  await dialog.getByText("What did all the Fluid experiments cost?").click();
  const costs = dialog.getByRole("region", { name: "Experiment costs" });
  await expect(costs.getByRole("row")).toHaveCount(7);
  await expect(costs.locator("tfoot")).toContainText("368/376");
  await expect(costs.locator("tfoot")).toContainText("$0.229253");
  await expect(costs.getByRole("link", { name: "Wording tests" })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/wording.json",
  );
  await dialog.getByText("Which instructions are worth caching?").click();
  const table = dialog.getByRole("region", { name: "Cache comparison" });
  await expect(table.getByRole("row")).toHaveCount(5);
  await expect(dialog.getByRole("link", { name: /Download all 52 cache trials/ })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/cache.json",
  );
  await fits(page);
  await dialog.locator(".fr-receipt summary").click();
  await expect(dialog.locator(".fr-receipt")).toContainText("$0");
  const result = await new AxeBuilder({ page }).include(".fr-dialog").analyze();
  expect(result.violations.map((v) => v.id)).toEqual([]);
});
test("the same comparison prompts and services fit a phone and the desktop", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/fluid/demo");
  await opener(page).click();
  const dialog = report(page);
  await dialog.getByRole("tab", { name: "Overview" }).press("End");
  const panel = dialog.getByRole("tabpanel");
  const frame = dialog.locator(":scope > .fd-dialog-inner");
  await expect(frame).toHaveCSS("display", "flex");
  await expect(frame).toHaveCSS("container-type", "inline-size");
  await expect(panel).toHaveCSS("overflow-y", "auto");
  expect(await panel.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  const selector = dialog.getByRole("combobox", { name: "Compare Fluid with" });
  await expect(selector.locator("option")).toHaveCount(Object.keys(services).length - 1);
  for (const [id, tool] of Object.entries(services)) {
    if (id === "fluid") continue;
    await selector.selectOption(id);
    await expect(
      dialog
        .locator(".fr-compare")
        .first()
        .locator(".fr-example")
        .last()
        .getByRole("heading", { name: tool.name, exact: true }),
    ).toBeVisible();
  }
  await selector.selectOption("lovable");
  for (const [n, name] of ["Build", "Change headline", "Add histogram"].entries()) {
    await dialog.getByRole("button", { name, exact: true }).click();
    await expect(dialog.locator(".fr-brief blockquote")).toHaveText(prompts[n]);
    await fits(page);
  }
  await page.setViewportSize({ width: 1240, height: 816 });
  await fits(page);
  expect((await dialog.boundingBox())!.width).toBeLessThanOrEqual(991);
  await panel.evaluate((el) => el.scrollTo(0, 0));
  const box = (await panel.boundingBox())!;
  const first = (await dialog.locator(".fr-shot").first().boundingBox())!;
  expect(first.y + first.height * 0.5).toBeLessThan(box.y + box.height);
  await page.keyboard.press("Escape");
  await expect(report(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Sales overview" })).toBeVisible();
});

test("compare original captures, navigate revisions, and keep the separate table run out of standalone timings", async ({
  page,
}) => {
  await page.goto("/fluid");
  await opener(page).click();
  const dialog = report(page);
  await dialog.getByRole("tab", { name: "Comparisons" }).click();
  await dialog.getByRole("button", { name: "Add histogram", exact: true }).click();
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
  await zoomRegion.focus();
  await zoomRegion.press("ArrowRight");
  await expect(shot).toHaveAttribute("src", /lovable-2\.jpg/);
  await page.keyboard.press("Escape");
  await expect(zoom).toHaveCount(0);
  await expect(expand).toBeFocused();
  const demo = dialog.getByRole("button", { name: "Compare with the later demo" });
  await demo.click();
  await expect(shot).toHaveAttribute("src", /club-3\.jpg/);
  await expect(zoom).toContainText("Untimed");
  await page.keyboard.press("ArrowLeft");
  await expect(shot).toHaveAttribute("src", /fluid-3\.jpg/);
  await expect(zoom).toContainText("822 ms");
  await zoom.getByRole("button", { name: "Later demo" }).click();
  await zoom.getByRole("button", { name: "Build", exact: true }).click();
  await expect(shot).toHaveAttribute("src", /club-1\.jpg/);
  await expect(zoom).toContainText("Untimed");
  await page.keyboard.press("Escape");
  await expect(demo).toBeFocused();
  await page.setViewportSize({ width: 360, height: 667 });
  await dialog.getByLabel("Compare Fluid with").selectOption("replit");
  await dialog.getByRole("button", { name: "Build", exact: true }).click();
  await expect(dialog.getByRole("link", { name: "View notice" })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/replit-1.jpg",
  );
  await dialog.getByRole("button", { name: "Enlarge Fluid · Build" }).click();
  await expect(zoom.getByRole("group", { name: "Switch screenshot" })).toHaveCount(0);
  await zoom.getByRole("button", { name: "Histogram" }).click();
  await expect(shot).toHaveAttribute("src", /fluid-3\.jpg/);
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "Add histogram", exact: true }).click();
  await dialog.getByLabel("Compare Fluid with").selectOption("omni");
  await expect(dialog.getByRole("region", { name: "Separate Airtable test" })).toContainText("21.0 s");
  const all = dialog.getByRole("region", { name: "All comparison results" });
  await expect(all.getByRole("row").filter({ hasText: "Airtable Omni" })).toContainText("—");
  await dialog.getByText("Table and initial prompt").click();
  await expect(dialog.locator(".fr-table-base blockquote")).toContainText("Upcoming rides");
  await dialog.getByRole("button", { name: "Enlarge Omni with data · Add histogram" }).click();
  await expect(shot).toHaveAttribute("src", /omni-table-3\.jpg/);
  await expect(zoom.getByRole("link", { name: "Open full image" })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/omni-table-3.jpg",
  );
  await zoom.getByRole("button", { name: "Close", exact: true }).click();
  await fits(page);
  await expect(dialog.getByRole("link", { name: /Download the prompts/ })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/builders.json",
  );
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
  await dialog.getByRole("tab", { name: "Comparisons" }).click();
  const study = dialog.getByRole("region", { name: "Wording study" });
  await study.locator("summary").click();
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
  for (const [name, time, cost] of [
    ["Original set", "4.46 s", "$0.009513"],
    ["Same set, retested", "52 ms", "$0.002319"],
    ["Fresh prompts", "3.49 s", "$0.006184"],
  ]) {
    await study.getByRole("button", { name }).click();
    await expect(study.locator("dl")).toContainText(time);
    await expect(study.locator("dl")).toContainText(cost);
    await bars.last().click();
    await expect(study.locator(".fr-record")).toContainText("Histogram 10");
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
    for (const width of [320, 390, 768, 912, 1440]) {
      await page.setViewportSize({ width, height: 760 });
      await tables.evaluateAll((nodes, large) => {
        for (const table of nodes) (table as HTMLElement).style.fontSize = large ? "18px" : "";
      }, width === 320);
      await fits(page);
      // Only the tab panel should scroll. Off-screen headings must not create
      // a second scroll area that takes the close button and tabs out of view.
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
              table.getAttribute("data-narrative") !== "true" &&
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
  await dialog.getByRole("tab", { name: "Models & costs" }).click();
  await expect(dialog.locator(".fr-verdict")).toBeVisible();
  for (const name of [
    "Tokens, cost and failures for this task",
    "Why Fluid uses low effort for new sites",
    "How much does a token cost?",
    "Which instructions are worth caching?",
    "What did all the Fluid experiments cost?",
  ])
    await dialog.getByText(name, { exact: true }).click();
  await inspect(5);
  await page.setViewportSize({ width: 320, height: 660 });
  const costs = dialog.getByRole("table", { name: "Experiment costs" });
  await expect(costs.getByRole("columnheader", { name: "Known cost" })).toHaveCount(1);
  await expect(costs.getByRole("rowheader", { name: "Total" })).toHaveCount(1);
  await expect(costs.getByRole("cell", { name: "1,213,603", exact: true })).toHaveCount(1);
  await dialog.getByRole("tab", { name: "Comparisons" }).click();
  await inspect(1);
});

test("the all-outputs gallery keeps the selected prompt and cycles only through completed previews", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/fluid/demo/club");
  await opener(page).click();
  const dialog = report(page);
  await dialog.getByRole("tab", { name: "Comparisons" }).click();
  await dialog.getByRole("button", { name: "All outputs", exact: true }).click();
  const grid = dialog.getByRole("region", { name: "All outputs for the same prompt" });
  const previewIds = ["fluid", "lovable", "v0", "bolt", "figma", "claude", "gemini"];
  await expect(grid.getByRole("article")).toHaveCount(9);
  await expect(grid.getByRole("link", { name: "View notice" })).toHaveCount(2);
  const stages = dialog.getByRole("group", { name: "Comparison step" });
  for (const [step, name] of ["Build", "Change headline", "Add histogram"].entries()) {
    await stages.getByRole("button", { name, exact: true }).click();
    await expect(dialog.locator(".fr-brief blockquote")).toHaveText(prompts[step]);
    const images = grid.locator("img");
    await expect(images).toHaveCount(7);
    expect(
      await images.evaluateAll((els) => els.map((el) => el.getAttribute("src")?.split("/").pop())),
    ).toEqual(previewIds.map((id) => id + "-" + (step + 1) + ".jpg"));
    await expect
      .poll(() =>
        images.evaluateAll((els) => els.every((el) => el instanceof HTMLImageElement && el.naturalWidth > 0)),
      )
      .toBe(true);
    await fits(page);
  }
  await grid.evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
  const first = (await grid.getByRole("heading", { name: "Fluid", exact: true }).boundingBox())!;
  const bar = (await stages.boundingBox())!;
  expect(first.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  const audit = await new AxeBuilder({ page }).include(".fr-dialog").analyze();
  expect(audit.violations.map((issue) => issue.id)).toEqual([]);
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
  await grid.getByRole("button", { name: "Compare with Fluid · Airtable Omni" }).click();
  await expect(grid).toHaveCount(0);
  await expect(dialog.getByRole("combobox", { name: "Compare Fluid with" })).toBeFocused();
  await expect(stages.getByRole("button", { name: "Add histogram" })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByRole("region", { name: "Separate Airtable test" })).toBeVisible();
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
  const tab = (name: string) => dialog.getByRole("tab", { name });
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  await tab("Comparisons").click();
  await dialog.getByLabel("Compare Fluid with").selectOption("v0");
  await button("Change headline").click();
  await tab("Architecture").click();
  await tab("Comparisons").click();
  await button("Copy link").click();
  await expect(button("Copied")).toBeVisible();
  const copied = await page.evaluate(() => sessionStorage.getItem("copy"));
  const target = new URL("/fluid/demo/club#compare/v0/headline", page.url());
  expect(copied).toBe(target.href);
  await page.goto(target.href);
  await expect(tab("Comparisons")).toHaveAttribute("aria-selected", "true");
  await expect(dialog.getByLabel("Compare Fluid with")).toHaveValue("v0");
  await expect(dialog.locator(".fr-brief blockquote")).toHaveText(prompts[1]);
  await expect(dialog.locator(".fr-shot img").last()).toHaveAttribute("src", "/fluid/benchmarks/v0-2.jpg");
  await page.setViewportSize({ width: 320, height: 640 });
  await button("All outputs").click();
  await button("Add histogram").click();
  await expect(page).toHaveURL(/\/fluid\/demo\/club#compare\/all\/histogram$/);
  await expect(dialog.locator(".fr-grid img")).toHaveCount(7);
  await fits(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await button("Copy link").click();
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
  await expect(tab("Overview")).toHaveAttribute("aria-selected", "true");
  expect(calls).toEqual([]);
});

test("The CRM study exposes input and submit times, viewport filters and raw observations", async ({
  page,
}) => {
  await page.goto("/fluid/demo");
  await opener(page).click();
  const panel = report(page).getByRole("region", { name: "Adaptive interface benchmark" });
  await expect(panel).toContainText("11 changes");
  await panel.locator("summary").click();
  const grid = panel.getByRole("table", { name: "CRM prompt timings" });
  const row = grid.locator("tbody tr").first();
  await expect(grid.locator("tbody tr")).toHaveCount(11);
  await expect(row.getByRole("cell").first()).toContainText("24");
  const value = row.getByRole("cell").nth(1);
  const before = await value.textContent();
  await panel.getByLabel("Measure from").selectOption("submitMs");
  await expect(value).not.toHaveText(before!);
  await panel.getByLabel("Browser width").selectOption("390");
  await expect(row.getByRole("cell").first()).toContainText("12");
  await expect(panel).toContainText("132 edits");
  await expect(panel.getByRole("link", { name: "Download CRM timings" })).toHaveAttribute(
    "href",
    "/fluid/benchmarks/adaptive.json",
  );
  await page.setViewportSize({ width: 320, height: 690 });
  await fits(page);
  await page.setViewportSize({ width: 1100, height: 900 });
  await fits(page);
});
