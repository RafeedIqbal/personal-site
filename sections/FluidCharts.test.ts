import { test, expect } from "@playwright/test";
import prompts from "../scripts/fixtures/fluid-holdout.json";

test("the conversational duration chart keeps its minutes label and measured bins locally", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    calls.push(route.request().method());
    return route.abort();
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/fluid/demo/club");
  const field = page.locator(".fluid-composer textarea");
  await field.fill(prompts.histogram.at(-1)!);
  await field.press("Enter");
  await expect(field).toHaveValue("");
  const section = page.locator('[data-part="histogram"]');
  await expect(section.getByRole("figure", { name: "Time in the saddle" })).toBeVisible();
  await expect(section.locator(".fhist-x")).toHaveText("Time (minutes)");
  await expect(section.locator(".fhist-bars button")).toHaveText(["4", "3", "2", "3"]);
  await section.locator(".fhist-bars button").last().focus();
  await expect(section.getByRole("status")).toContainText("minutes");
  expect(calls).toEqual([]);
});

test("histogram shows actual observations, empty bins, keyboard inspection and session-only data", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/fluid/")) requests.push(r.url());
  });
  await page.goto("/fluid");
  const field = page.locator(".fluid-composer textarea");
  async function submit(text: string) {
    await field.fill(text);
    await field.press("Enter");
    await expect(field).toHaveValue("");
  }
  await submit("Add a histogram titled “Arrivals” with values 0, 1, 2, 2, 2, 4 in 4 bins");
  const graph = page.locator('[data-part="histogram"]');
  const bars = graph.locator(".fhist-bars button");
  await expect(bars).toHaveText(["1", "1", "3", "1"]);
  await expect(graph.locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(graph.getByRole("status")).toContainText("Median 2");
  await bars.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(bars.nth(1)).toBeFocused();
  await expect(graph.getByRole("status")).toContainText("1 to under 2");
  await graph.getByRole("slider", { name: "Bins" }).press("ArrowRight");
  await expect(bars).toHaveText(["1", "1", "3", "0", "1"]);
  await graph.getByRole("button", { name: "Data", exact: true }).click();
  await expect(graph.getByRole("group", { name: "Bin counts" }).getByRole("button")).toHaveCount(5);
  await graph.getByRole("button", { name: "Chart", exact: true }).click();
  const edit = graph.getByRole("button", { name: "Edit values" });
  await edit.click();
  const values = graph.getByRole("textbox", { name: "Observations" });
  await values.fill("bad,2");
  const update = graph.getByRole("button", { name: "Update chart" });
  await expect(update).toBeDisabled();
  await values.fill("9.87, 9.87, 9.87");
  await update.click();
  await expect(bars).toHaveText(["3"]);
  await expect(graph.getByRole("status")).toContainText("All values are the same");
  await submit("Make it dark");
  await expect(bars).toHaveText(["3"]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("9.87");
  await edit.click();
  await graph.getByRole("button", { name: "Restore original values" }).click();
  await expect(bars).toHaveCount(5);
  await submit("Use 8 bins");
  await expect(bars).toHaveCount(8);
  await page.setViewportSize({ width: 320, height: 760 });
  await bars.last().focus();
  await expect(graph.getByRole("status")).toContainText("3.5 to 4");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  for (const width of [320, 390, 580, 768, 1080, 1440]) {
    await page.setViewportSize({ width, height: 760 });
    const sizes = await graph
      .locator(".fx,.fd-inner")
      .evaluateAll((elements) => elements.map((el) => el.scrollWidth - el.clientWidth));
    expect(sizes).toHaveLength(2);
    expect(Math.max(...sizes), "overflow at " + width).toBeLessThanOrEqual(1);
    // A large number of bins can scroll inside the plot. Focus must still
    // bring the last bin into view without moving the whole document.
    await bars.first().focus();
    await bars.first().press("End");
    await expect(bars.last()).toBeFocused();
    await expect(bars.last()).toBeInViewport({ ratio: 0.95 });
  }
  expect(requests).toEqual([]);
});

test("undo and redo recover private chart controls without sending a draft or scrolling to the hero", async ({
  page,
}) => {
  await page.goto("/fluid/demo/club");
  const editor = page.locator(".fluid-composer textarea");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Add histogram").click();
  await editor.press("Enter");
  const graph = page.locator(".fhist");
  await expect(graph).toBeVisible();
  await expect(page.locator(".fluid-demo-edits")).toHaveCount(0);
  await graph.getByRole("slider", { name: "Bins" }).press("ArrowRight");
  await graph.locator(".fhist-bars button").nth(2).click();
  await button("Data").click();
  await button("Edit values").click();
  const draft = graph.getByRole("textbox", { name: "Observations" });
  await expect(draft).toBeFocused();
  await draft.fill("2, 171.917, 815, ");
  const selected = graph.getByRole("group", { name: "Bin counts" }).getByRole("button").nth(2);
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  await button("Undo").click();
  await expect(graph).toHaveCount(0);
  await expect(page.locator(".fd-hero h1")).not.toBeInViewport();
  await button("Redo").click();
  await expect(draft).toHaveValue("2, 171.917, 815, ");
  await expect(draft).not.toBeFocused();
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  await button("History").click();
  await expect(page.getByRole("dialog")).not.toContainText("171.917");
});

for (const [width, height] of [
  [320, 568],
  [390, 664],
]) {
  test(
    "the ride histogram clears the phone editor at " + width + "px without a second scroll",
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/fluid/demo/club");
      await page.getByRole("button", { name: "Add histogram", exact: true }).click();
      const input = page.locator(".fluid-composer textarea");
      await input.press("Enter");
      const section = page.locator('[data-part="histogram"]');
      await expect(section.locator(".fhist-x")).toHaveText("Distance (km)");
      const dock = page.locator(".fluid-dock");
      await expect
        .poll(() =>
          section.evaluate((el) => {
            const dock = document.querySelector(".fluid-dock")!.getBoundingClientRect();
            const first = el.querySelector("h2")!.getBoundingClientRect();
            const last = el.querySelector(".fhist-x")!.getBoundingClientRect();
            return first.top >= 0 && last.bottom + 4 < dock.top && dock.height <= innerHeight * 0.2;
          }),
        )
        .toBe(true);
      const controls = dock.getByRole("button");
      for (const control of await controls.all()) {
        if (await control.isVisible()) await expect(control).toBeInViewport({ ratio: 0.95 });
      }
      await input.fill("Make the histogram bars green");
      await expect(input).toHaveValue("Make the histogram bars green");
      expect((await input.boundingBox())!.width).toBeGreaterThan(width * 0.8);
    },
  );
}
