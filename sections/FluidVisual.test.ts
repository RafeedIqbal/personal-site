import { expect, test, type Page, type Locator } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { insert, start } from "../lib/fluid/catalog";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const properties = (p: Page) => p.locator(".fve-rail");
const input = (p: Page) => p.getByLabel("Ask Fluid about selection");
async function open(p: Page) {
  const design = start("Blue Hill", "studio");
  insert(design, "navbar");
  insert(design, "hero", {
    title: "Morning light",
    text: "Notes from the coast.",
    image: "cove",
    settings: { variant: "split" },
  });
  insert(design, "tasks", { title: "Things to pack" });
  insert(design, "faq", { title: "Questions" });
  await p.route(
    "**/api/fluid/edit",
    (r) => r.fulfill({ json: { design, focus: "page", usage: { route: "direct", calls: [] } } }),
    { times: 1 },
  );
  await p.goto("/fluid");
  const field = p.locator(".fluid-composer textarea");
  await field.fill("Show the custom editorial page");
  await field.press("Enter");
  await expect(field).toHaveValue("");
  await expect(button(p, "Visual edits")).toBeVisible();
}
async function hit(p: Page, node: Locator, double = false) {
  await node.scrollIntoViewIfNeeded();
  const box = (await node.boundingBox())!;
  const x = box.x + box.width * 0.4,
    y = box.y + box.height * 0.5;
  if (double) await p.mouse.dblclick(x, y);
  else await p.mouse.click(x, y);
}
async function fits(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    p.viewportSize()!.width,
  );
}

test("edit in place, swap a local image, undo as one step and preserve private state", async ({ page }) => {
  await open(page);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/fluid/")) requests.push(r.url());
  });
  const head = page.locator(".fd-hero h1");
  const task = page.getByLabel("New task");
  await task.fill("Private test");
  await task.press("Enter");
  await page.evaluate(() => window.scrollTo(0, 0));
  await button(page, "Visual edits").click();
  await expect(properties(page)).toBeVisible();
  await page.getByLabel("Site name", { exact: true }).fill("New name");
  await expect(page.locator(".fd-brand")).toHaveText("New name");
  await hit(page, head, true);
  const inline = page.getByLabel("Edit text on canvas");
  await inline.fill("A long weekend");
  await inline.press("Enter");
  await expect(head).toHaveText("A long weekend");
  await button(page, "Align center").click();
  await expect(head).toHaveCSS("text-align", "center");
  await button(page, "Phone align right").click();
  await button(page, "Phone preview").click();
  await expect(head).toHaveCSS("text-align", "right");
  await button(page, "Full width").click();
  await expect(head).toHaveCSS("text-align", "center");
  await button(page, "Replace image").click();
  await page.getByLabel("Search the image library").fill("bike");
  const image = button(page, "Use bike image");
  await expect(page.locator(".fve-tiles button").first()).toHaveAccessibleName("Use bike image");
  await expect(image.locator("img")).toHaveJSProperty("complete", true);
  await image.click();
  await expect(page.locator(".fd-hero img")).toHaveAttribute("src", /bike\./);
  await button(page, "Test interactions").click();
  await expect(page.getByLabel("Private test", { exact: true })).toBeVisible();
  await button(page, "Back to editing").click();
  await button(page, "Apply changes").click();
  await expect(input(page)).toBeVisible();
  await button(page, "Undo").click();
  await expect(head).toHaveText("Morning light");
  await expect(page.locator(".fd-brand")).toHaveText("Blue Hill");
  await button(page, "Redo").click();
  await expect(head).toHaveText("A long weekend");
  await button(page, "Exit visual edits").click();
  await expect(button(page, "Visual edits")).toBeFocused();
  await expect(page.getByLabel("Private test", { exact: true })).toBeVisible();
  expect(requests).toEqual([]);
});

test("click selection, multiple styles, private comments, drawing and scoped prompts", async ({ page }) => {
  await open(page);
  const head = page.locator(".fd-hero h1");
  const calls: { prompt: string; focus: string }[] = [];
  await page.route("**/api/fluid/edit", (r) => {
    const data = r.request().postDataJSON();
    calls.push({ prompt: data.prompt, focus: data.focus });
    for (const p of data.design.parts) p.title = "Control " + p.kind;
    return r.fulfill({ json: { design: data.design, focus: "page", usage: { route: "direct", calls: [] } } });
  });
  await button(page, "Visual edits").click();
  await expect(properties(page)).toBeVisible();
  await hit(page, head);
  await button(page, "Select multiple sections").click();
  await hit(page, page.locator(".fd-brand"));
  await expect(page.getByLabel("Selected section")).toHaveValue("many");
  await page.getByLabel("Background hex").fill("#aa2211");
  await expect(page.locator(".fd-navbar")).toHaveCSS("background-color", "rgb(170, 34, 17)");
  await expect(page.locator("[data-id=hero]")).toHaveCSS("background-color", "rgb(170, 34, 17)");
  await button(page, "Discard").click();
  await input(page).fill("Improve the titles");
  await input(page).press("Enter");
  await expect(head).toHaveText("Control hero");
  await expect(page.locator("[data-id=tasks]").locator("h2")).toHaveText("Things to pack");
  expect(calls[0].prompt).toContain("hero, navbar");
  await page.evaluate(() => window.scrollTo(0, 0));
  await button(page, "Comment").click();
  await hit(page, head);
  await page.getByLabel("Private note").fill("Private observation");
  await button(page, "Draw").click();
  const box = (await head.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 100, box.y + 28, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".fve-linework")).toBeVisible();
  await expect(page.locator(".fve-pin")).toHaveCount(2);
  await input(page).fill("Emphasize the marked area");
  await input(page).press("Enter");
  await expect.poll(() => calls.length).toBe(2);
  expect(calls[1].focus).toBe("hero");
  expect(calls[1].prompt).toContain("from the left");
  expect(JSON.stringify(calls)).not.toContain("Private observation");
});

test("visual editor is accessible and a small screen can edit, preview and discard", async ({ page }) => {
  await open(page);
  await button(page, "Visual edits").click();
  await expect(properties(page)).toBeVisible();
  const font = properties(page).getByLabel("Heading font");
  await expect(font).toBeVisible();
  expect((await font.boundingBox())!.height).toBeGreaterThanOrEqual(36);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])).toEqual([]);
  for (const width of [1024, 960, 900, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 760 });
    await fits(page);
    const toolbar = page.locator(".fve-toolbar");
    const rect = (await toolbar.boundingBox())!;
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(width);
  }
  await button(page, "Edit text").click();
  await expect(properties(page)).toBeHidden();
  await hit(page, page.locator(".fd-hero h1"));
  const inline = page.getByLabel("Edit text on canvas");
  await inline.fill("West of here");
  await inline.press("Enter");
  await button(page, "Show properties").click();
  await expect(properties(page).getByLabel("Title", { exact: true })).toHaveValue("West of here");
  await button(page, "Exit visual edits").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await button(page, "Discard edits").click();
  await expect(page.locator(".fd-hero h1")).toHaveText("Morning light");
  await fits(page);
});

test("cancel, undo, draw a selection and restyle it without an API call", async ({ page }) => {
  await open(page);
  let remote = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/api/fluid/edit")) remote++;
  });
  await button(page, "Visual edits").click();
  const h = page.locator(".fd-hero h1");
  const field = page.getByLabel("Edit text on canvas");
  await expect(properties(page)).toBeVisible();
  await hit(page, h, true);
  await field.fill("Wrong heading");
  await field.press("Escape");
  await expect(h).toHaveText("Morning light");
  await expect(button(page, "Apply changes")).toHaveCount(0);
  await hit(page, h, true);
  await field.fill("Second version");
  await field.press("Enter");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(h).toHaveText("Morning light");
  await page.getByLabel("Selected section").selectOption("faq");
  await button(page, "Delete section").click();
  await expect(page.locator("[data-id=faq]")).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.locator("[data-id=faq]")).toHaveCount(1);
  await page.evaluate(() => window.scrollTo(0, 0));
  const nav = (await page.locator(".fd-navbar").boundingBox())!;
  const hero = (await h.boundingBox())!;
  await page.mouse.move(nav.x + 18, nav.y + 17);
  await page.mouse.down();
  await page.mouse.move(hero.x + 150, hero.y + 12, { steps: 5 });
  await expect(page.locator(".fve-marquee")).toBeVisible();
  await page.mouse.up();
  await expect(page.getByLabel("Selected section")).toHaveValue("many");
  await input(page).fill("Make it navy");
  await input(page).press("Enter");
  await expect(input(page)).toHaveValue("");
  for (const id of ["hero", "navbar"])
    await expect(page.locator("[data-id=" + id + "]")).toHaveCSS("background-color", "rgb(0, 0, 128)");
  await expect(page.locator("[data-id=tasks]")).not.toHaveCSS("background-color", "rgb(0, 0, 128)");
  expect(remote).toBe(0);
});

test("Stop aborts a selection request without resubmitting the same form", async ({ page }) => {
  await open(page);
  await button(page, "Visual edits").click();
  const release = Promise.withResolvers<void>();
  let requests = 0;
  await page.route("**/api/fluid/edit", async (route) => {
    requests++;
    await release.promise;
    await route.fulfill({ status: 500, json: { error: "Interrupted" } }).catch(() => {});
  });
  await page.getByLabel("Selected section").selectOption("hero");
  const prompt = "Rewrite the main introduction as a short poem";
  await input(page).fill(prompt);
  await input(page).press("Enter");
  // Wait for the actual request. The pending indicator can precede fetch.
  await expect.poll(() => requests).toBe(1);
  try {
    await button(page, "Stop").click();
    await expect(properties(page).locator("footer").getByRole("status")).toContainText("Stopped.");
  } finally {
    release.resolve();
  }
  await expect(input(page)).toHaveValue(prompt);
  await expect(page.locator(".fd-hero h1")).toHaveText("Morning light");
  await expect(button(page, "Send selection prompt")).toBeEnabled();
  expect(requests).toBe(1);
});

test("Preview keeps the new view and protects Escape in a live text field", async ({ page }) => {
  await page.goto("/fluid/demo/tasks");
  await button(page, "Visual edits").click();
  const hex = page.getByLabel("Accent hex");
  await hex.fill("#c2410c");
  await hex.press("Enter");
  await button(page, "Test interactions").click();
  const task = page.getByRole("textbox", { name: "New task" });
  await task.fill("Pick up the signs");
  await task.press("Escape");
  await expect(task).toBeFocused();
  const list = button(page, "List");
  await list.click();
  await expect(list).toHaveAttribute("aria-pressed", "true");
  await button(page, "Back to editing").click();
  await button(page, "Apply changes").click();
  await expect(properties(page)).toContainText("Saved in History");
  await button(page, "Exit visual edits").click();
  await expect(list).toHaveAttribute("aria-pressed", "true");
  await expect(task).toHaveValue("Pick up the signs");
});

test("a repeated caption edits only its own gallery card", async ({ page }) => {
  const design = start("Cat portraits", "studio");
  insert(design, "gallery", {
    items: [
      { title: "Morning", tag: "Feline", meta: "Series 01", image: "pines" },
      { title: "Evening", tag: "Feline", meta: "Series 01", image: "cove" },
    ],
  });
  await page.route("**/api/fluid/edit", (r) =>
    r.fulfill({ json: { design, focus: "gallery", usage: { route: "direct", calls: [] } } }),
  );
  await page.goto("/fluid");
  const box = page.locator(".fluid-composer textarea");
  await box.fill("Photos from last spring");
  await box.press("Enter");
  await button(page, "Visual edits").click();
  await expect(properties(page)).toBeVisible();
  const cards = page.locator(".fd-tile");
  await hit(page, cards.last().getByText("Series 01"), true);
  const field = page.getByLabel("Edit text on canvas");
  await field.fill("Series 02");
  await field.press("Enter");
  await expect(cards.first()).toContainText("Series 01");
  await expect(cards.last()).toContainText("Series 02");
});

test.describe("touch layout", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("double tapping while folded leaves section actions out of the way", async ({ page }) => {
    await open(page);
    await button(page, "Visual edits").tap();
    await page.getByLabel("Selected section").selectOption("tasks");
    const remove = (await button(page, "Delete section").boundingBox())!;
    const y = remove.y + remove.height / 2;
    await button(page, "Hide properties").tap();
    const heading = page.locator("[data-id=tasks] h2");
    await heading.evaluate((el, y) => {
      const b = el.getBoundingClientRect();
      window.scrollBy(0, b.y + b.height / 2 - y);
    }, y);
    const b = (await heading.boundingBox())!;
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await expect(properties(page)).toBeHidden();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await expect(heading).toHaveText("Things to pack");
    // Some touch engines do not emit a double-click. The explicit text tool
    // must also keep the input open when a keyboard resizes the viewport.
    if (!(await page.locator(".fve-inline").count())) {
      await button(page, "Edit text").tap();
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    }
    const field = page.getByLabel("Edit text on canvas");
    await field.fill("Take these");
    await page.evaluate(() => window.scrollBy(0, 5));
    await expect(field).toBeVisible();
    await expect(button(page, "Apply changes")).toBeVisible();
    await field.press("Enter");
    await button(page, "Apply changes").tap();
    await expect(heading).toHaveText("Take these");
  });
});

test("frame a photo, reset it, then switch subjects and undo on the canvas", async ({ page }) => {
  await open(page);
  await button(page, "Visual edits").click();
  await page.getByLabel("Selected section").selectOption("hero");
  await button(page, "Replace image").click();
  const aim = button(page, "Choose photo focal point");
  const picture = page.locator(".fd-hero img");
  await expect(picture).toHaveCSS("object-position", "35% 46%");
  const previews = page.getByRole("group", { name: "Preview framing" });
  for (const [label, width] of [
    ["Phone", 390],
    ["Tablet", 768],
    ["Full", null],
  ] as const) {
    await previews.getByRole("button", { name: label, exact: true }).click();
    if (width) await expect(page.locator(".fluid-stage")).toHaveCSS("width", width + "px");
    await expect(page.locator(".fve-crop")).toBeVisible();
    // Check the crop independently against the source aspect ratio and
    // actual preview size, including which axis the visitor can pan.
    const { dx, dy } = await picture.evaluate((el: HTMLImageElement) => {
      const ratio =
        el.clientWidth /
        el.clientHeight /
        (Number(el.getAttribute("width")) / Number(el.getAttribute("height")));
      return { dx: Math.min(1, ratio), dy: Math.min(1, 1 / ratio) };
    });
    const mat = (await aim.boundingBox())!;
    const crop = (await page.locator(".fve-crop").boundingBox())!;
    expect(Math.abs(mat.width * dx - crop.width)).toBeLessThan(2);
    expect(Math.abs(mat.height * dy - crop.height)).toBeLessThan(2);
    expect(Math.abs(mat.x + (mat.width - crop.width) * 0.35 - crop.x)).toBeLessThan(2);
    expect(Math.abs(mat.y + (mat.height - crop.height) * 0.46 - crop.y)).toBeLessThan(2);
    await expect(page.getByLabel("Horizontal", { exact: true })).toBeEnabled({ enabled: dx <= 0.999 });
    await expect(page.getByLabel("Vertical", { exact: true })).toBeEnabled({ enabled: dy <= 0.999 });
  }
  await aim.scrollIntoViewIfNeeded();
  const rect = (await aim.boundingBox())!;
  await aim.click({ position: { x: rect.width * 0.8, y: rect.height * 0.25 } });
  await expect
    .poll(async () =>
      Math.round(Number(await page.getByLabel("Horizontal", { exact: true }).inputValue()) / 5),
    )
    .toBe(16);
  await aim.press("Enter");
  await aim.press("ArrowRight");
  await aim.press("Shift+ArrowUp");
  await expect(picture).toHaveCSS("object-position", "51% 40%");
  await button(page, "Reset framing").click();
  await expect(picture).toHaveCSS("object-position", "35% 46%");
  await button(page, "Undo").click();
  await expect(picture).toHaveCSS("object-position", "51% 40%");
  await page.getByLabel("Search the image library").fill("pace");
  await button(page, "Use pace image").click();
  await expect(picture).toHaveCSS("object-position", "37% 0%");
  await button(page, "Undo").click();
  await expect(picture).toHaveCSS("object-position", "51% 40%");
  await button(page, "Apply changes").click();
  await button(page, "Exit visual edits").click();
  await expect(picture).toHaveCSS("object-position", "51% 40%");
  await fits(page);
});

test("the keyboard can select multiple sections and place a note without drawing", async ({ page }) => {
  await open(page);
  await button(page, "Visual edits").press("Enter");
  await button(page, "Select multiple sections").press("Enter");
  const choices = page.getByRole("group", { name: "Select sections" });
  for (const name of [/Morning light/, /Things to pack/])
    await choices.getByRole("checkbox", { name }).press("Space");
  await expect(page.getByLabel("Selected section")).toHaveValue("many");
  await button(page, "Align right").press("Enter");
  await expect(page.locator(".fd-hero h1")).toHaveCSS("text-align", "right");
  await expect(page.locator('[data-id="tasks"] h2')).toHaveCSS("text-align", "right");
  await button(page, "Apply changes").press("Enter");
  await page.getByLabel("Selected section").selectOption("hero");
  await button(page, "Comment").press("Enter");
  await button(page, "Add note to selection").press("Enter");
  await expect(page.getByLabel("Private note")).toBeFocused();
  await page.getByLabel("Private note").fill("Keep the coastline in view");
  await button(page, "Delete note").press("Enter");
  await expect(page.getByLabel("Private note")).toHaveCount(0);
});

test("changing a hero shortcut edits the matching navigation label only", async ({ page }) => {
  await open(page);
  await button(page, "Visual edits").click();
  await expect(properties(page)).toBeVisible();
  const link = page.locator('.fd-hero [data-edit-label="tasks"]');
  await hit(page, link, true);
  const field = page.getByLabel("Edit text on canvas");
  await field.fill("Packing list");
  await field.press("Enter");
  await expect(link).toHaveText("Packing list");
  await expect(page.locator('[data-id="navbar"] [data-edit-label="tasks"]').first()).toHaveText(
    "Packing list",
  );
  await expect(page.locator('[data-id="tasks"] h2')).toHaveText("Things to pack");
  await expect(page.locator(".fd-hero h1")).toHaveText("Morning light");
});

test("a chosen icon replaces the theme mark, 'none' hides it, and the navigation can stay visible", async ({
  page,
}) => {
  await open(page);
  await button(page, "Visual edits").click();
  const nav = page.locator(".fd-navbar");
  const mark = nav.locator(".fd-brand svg");
  const side = properties(page);
  await page.getByLabel("Selected section").selectOption("navbar");
  await expect(mark).toHaveCount(1);
  await side.getByRole("combobox", { name: "Layout", exact: true }).selectOption("stitch");
  const icon = side.getByRole("combobox", { name: "Icon", exact: true });
  await icon.selectOption("compass");
  await expect(nav).toHaveAttribute("data-icon", "compass");
  await expect(mark).toHaveCount(1);
  const decor = () => nav.locator(".fd-brand").evaluate((el) => getComputedStyle(el, "::before").content);
  expect(["none", "normal"]).toContain(await decor());
  await icon.selectOption("none");
  await expect(mark).toHaveCount(0);
  expect(["none", "normal"]).toContain(await decor());
  await icon.selectOption("heart");
  await side.getByRole("combobox", { name: "On scroll", exact: true }).selectOption("stay");
  await button(page, "Apply changes").click();
  await expect(nav).toHaveAttribute("data-sticky", "true");
  for (const width of [320, 375, 740, 1366]) {
    await page.setViewportSize({ width, height: 714 });
    await fits(page);
    await expect(mark).toHaveCount(1);
  }
  await button(page, "Undo").click();
  await expect(nav.locator(".fd-signature")).toHaveCount(1);
});
