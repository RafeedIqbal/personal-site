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
  await page.route("**/fluid/benchmarks/providers.json", (r) => r.abort(), { times: 1 });
  const dialog = report(page);
  await dialog.getByRole("tab", { name: "Models & costs" }).click();
  await dialog.getByRole("button", { name: "Retry" }).click();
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
  const selector = dialog.getByRole("combobox", { name: "Compare Fluid with" });
  await expect(selector.locator("option")).toHaveCount(Object.keys(services).length - 1);
  for (const [id, tool] of Object.entries(services)) {
    if (id === "fluid") continue;
    await selector.selectOption(id);
    await expect(
      dialog.locator(".fr-example").last().getByRole("heading", { name: tool.name, exact: true }),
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
  await page.keyboard.press("Escape");
  await expect(report(page)).toHaveCount(0);
  await expect(page.locator(".fw-task").first()).toBeVisible();
});
