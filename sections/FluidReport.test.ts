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

test("report keeps task state between views and explains the renderer with keyboard navigation", async ({
  page,
}) => {
  await page.goto("/fluid");
  const input = page.locator(".fluid-composer textarea");
  await input.fill("Keep this thought");
  await opener(page).focus();
  await page.keyboard.press("Enter");
  const popup = report(page);
  await expect(popup).toBeVisible();
  const task = popup.getByRole("checkbox", { name: "Call the musicians" });
  await task.check();
  await popup.getByRole("button", { name: "Board", exact: true }).click();
  await expect(task).toBeChecked();
  await popup.getByRole("button", { name: "Chart", exact: true }).click();
  await expect(popup.getByText("2 complete", { exact: true })).toBeVisible();
  await popup.getByRole("tab", { name: "Overview" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(popup.getByRole("tab", { name: "Architecture" })).toBeFocused();
  await popup.getByRole("button", { name: "Render" }).click();
  await expect(popup.locator(".fr-panel")).toContainText("json-render");
  await popup.getByText("Why json-render?", { exact: false }).click();
  await expect(popup.getByRole("link", { name: "Tambo interactables" })).toBeVisible();
  await popup.getByRole("tab", { name: "Architecture" }).press("Home");
  await expect(popup.getByText("2 complete", { exact: true })).toBeVisible();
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
  await expect(page.locator(".fw-task").first()).toBeVisible();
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
