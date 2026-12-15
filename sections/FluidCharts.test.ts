import { test, expect } from "@playwright/test";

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
