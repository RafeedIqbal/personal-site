import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { start, insert } from "../lib/fluid/catalog";
import { elements, extraKinds } from "../lib/fluid/elements";
import { kinds, styles, type Design } from "../lib/fluid/design";
import { heroLayouts } from "../lib/fluid/directions";

const field = (p: Page) => p.locator(".fluid-composer textarea");
const part = (page: Page, kind: string) => page.locator("[data-part=" + kind + "]");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const send = async (p: Page, text: string) => {
  await field(p).fill(text);
  await field(p).press("Enter");
  await expect(field(p)).toHaveValue("");
  await expect(button(p, "Send prompt")).toBeVisible();
};
async function accessible(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(result.violations.map((v) => [v.id, v.nodes.map((a) => [a.target, a.failureSummary])])).toEqual([]);
}

async function fits(p: Page, width: number, height = 825) {
  await p.setViewportSize({ width, height });
  const errors = await p.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const issues: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) issues.push("The page scrolls sideways");
    for (const el of document.querySelectorAll<HTMLElement>(
      ".fd-page :is(input,textarea,button,select,a,summary)",
    )) {
      if (
        el.closest("dialog:not([open]),[inert],[hidden],.fd-ticker,.fd-table,[data-compact=true]>.fd-jumps")
      )
        continue;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height || getComputedStyle(el).visibility !== "visible") continue;
      if (rect.width < 23.99 || rect.height < 23.99 || rect.x < -1 || rect.right > innerWidth + 1) {
        issues.push(
          [
            el.closest("[data-part]")?.getAttribute("data-part"),
            el.tagName,
            el.getAttribute("aria-label") ?? el.textContent?.slice(0, 16),
            rect.x,
            rect.width,
            rect.height,
          ].join(" "),
        );
      }
    }
    return issues;
  });
  expect(errors, "At a width of " + width).toEqual([]);
}
async function load(page: Page, design: Design) {
  let requests = 0;
  await page.route("**/api/fluid/edit", (r) => {
    requests++;
    return r.fulfill({ json: { design, focus: "page", usage: { route: "direct", calls: [] } } });
  });
  await page.goto("/fluid");
  await send(page, "Synthetic sample");
  await button(page, "Minimize prompt").click();
  await expect(page.locator(".fx:not(:empty)")).toHaveCount(
    design.parts.filter((p) => p.kind in elements).length,
  );
  return () => requests;
}
test("autocomplete keeps blank canvas quiet, handles keyboard and does not send text on completion", async ({
  page,
}) => {
  const edits: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/fluid/edit")) edits.push(r.postDataJSON().prompt);
  });
  await page.goto("/fluid");
  const box = field(page),
    list = page.getByRole("listbox");
  await expect(list).toHaveCount(0);
  await box.fill("Add a na");
  await expect(page.getByRole("option").first()).toHaveText("Add a navbar");
  await box.press("ArrowDown");
  await expect(box).toHaveAttribute("aria-activedescendant", "fluid-option-0");
  await accessible(page);
  await box.press("Enter");
  await expect(box).toHaveValue("Add a navbar");
  await expect(list).toHaveCount(0);
  await box.fill("Add a si");
  await box.press("Tab");
  await expect(box).toHaveValue("Add a sidebar");
  await box.fill("Add a dr");
  await expect(box).toHaveValue("Add a dr");
  await box.press("ArrowUp");
  await expect(page.locator("[role=option][aria-selected=true]")).toHaveCount(1);
  await box.press("Escape");
  await expect(list).toHaveCount(0);
  await expect(box).toHaveValue("Add a dr");
  await box.press("Shift+Enter");
  await box.pressSequentially("Add a me");
  await expect(list).toHaveCount(0);
  await box.fill("Add a na");
  await box.press("ArrowLeft");
  expect(await box.evaluate((el) => (el as HTMLTextAreaElement).selectionStart)).toBe(7);
  await expect(list).toHaveCount(0);
  await box.fill("Add a n");
  await box.dispatchEvent("compositionstart");
  // During composition the native IME consumes Enter without inserting a newline.
  await box.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await box.dispatchEvent("compositionend");
  await expect(box).toHaveValue("Add a n");
  expect(edits).toEqual([]);
  // Selecting replacement text in the same frame as a completion should win.
  await box.fill("Add a si");
  await expect(list).toBeVisible();
  const selection = await box.evaluate(async (el: HTMLTextAreaElement) => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
    el.select();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return [el.value, el.selectionStart, el.selectionEnd];
  });
  expect(selection).toEqual(["Add a sidebar", 0, "Add a sidebar".length]);
  await send(page, "Add a navbar");
  await box.fill("Add a na");
  // A nature guide can still be added. Only the existing navbar is excluded.
  await expect(list).toContainText("Add a nature guide");
  await expect(list).not.toContainText("navbar");
  await box.fill("Add a navb");
  await expect(list).toHaveCount(0);
  await box.fill("Use the Bau");
  await expect(page.getByRole("option").first().locator("i>i")).toHaveCount(3);
  await page.getByRole("option").first().click();
  await expect(box).toHaveValue("Use the Bauhaus theme");
  expect(edits).toEqual([]);
  await box.press("Enter");
  await expect(page.locator(".fd-page")).toHaveAttribute("data-style", "bauhaus");
  await expect(box).toBeFocused();
  await box.fill("Make the nav");
  await expect(list).toContainText("Make the navbar sticky");
  await box.press("Escape");
  await expect(box).toBeFocused();
  await expect(list).toHaveCount(0);
  await button(page, "History").click();
  await page.locator(".fluid-entry button").first().click();
  await page.locator(".fluid-usage summary").click();
  await expect(page.locator(".fluid-usage")).toContainText("2 direct edits used no AI");
  await expect(page.locator(".fluid-usage-row")).toHaveCount(2);
  await accessible(page);
});

test("autocomplete touch layout works above and below the dock, including a keyboard-height viewport", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 740 },
    reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage(),
      box = field(page);
    await page.goto("/fluid");
    await box.fill("Add a dr");
    const option = page.getByRole("option").first();
    expect((await option.boundingBox())!.y).toBeGreaterThan((await box.boundingBox())!.y);
    await option.tap();
    await expect(box).toHaveValue("Add a drawing pad");
    await expect(box).toBeFocused();
    await button(page, "Send prompt").tap();
    await expect(page.locator(".fx-draw")).toBeVisible();
    await page.setViewportSize({ width: 320, height: 340 });
    await box.fill("Use the Bau");
    const rect = (await option.boundingBox())!;
    expect(rect.y).toBeGreaterThan(0);
    expect(rect.y + rect.height).toBeLessThan((await box.boundingBox())!.y);
    await option.tap();
    await expect(box).toHaveValue("Use the Bauhaus theme");
    await expect(page.locator("[data-part]")).toHaveCount(1);
  } finally {
    await context.close();
  }
});

test("responsive placement moves hero, body, actions and media without losing state", async ({ page }) => {
  await page.goto("/fluid");
  await send(page, "Add a hero");
  await send(page, "Use a coastal photo for the hero");
  await send(page, "Make the hero layout split");
  await send(page, "Add a guestbook");
  await page.getByLabel("Message", { exact: true }).fill("Keep this");
  await send(page, "Right-align the hero on desktop and center it on mobile");
  const hero = part(page, "hero"),
    heading = hero.locator("h1"),
    photo = hero.locator("img"),
    links = hero.locator(".fd-shortcuts");
  await expect(heading).toHaveCSS("text-align", "right");
  const actionInset = () =>
    links.evaluate((el) =>
      Math.abs(el.getBoundingClientRect().right - el.firstElementChild!.getBoundingClientRect().right),
    );
  await expect.poll(actionInset).toBeLessThan(2);
  expect((await heading.boundingBox())!.x).toBeGreaterThan((await photo.boundingBox())!.x);
  await send(page, "Add a sidebar");
  await fits(page, 1100);
  await fits(page, 390);
  await expect(heading).toHaveCSS("text-align", "center");
  await expect(links).toHaveCSS("justify-content", "center");
  await fits(page, 320, 640);
  await send(page, "Alternate section alignment");
  await fits(page, 1440);
  await expect(heading).toHaveCSS("text-align", "left");
  await expect(part(page, "guestbook").locator("h2")).toHaveCSS("text-align", "right");
  await send(page, "Center the page");
  await expect(heading).toHaveCSS("text-align", "center");
  await expect(part(page, "guestbook").locator("h2")).toHaveCSS("text-align", "center");
  await send(page, "Make the hero 410px wide");
  await send(page, "Use automatic alignment");
  await expect(heading).toHaveCSS("text-align", "center");
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue("Keep this");
});
for (let startAt = 0; startAt < heroLayouts.length; startAt += 8) {
  const layouts = heroLayouts.slice(startAt, startAt + 8);
  test(
    "cover layouts from " + layouts[0] + " to " + layouts.at(-1) + " reflow beside a sidebar and at 320px",
    async ({ page }) => {
      test.setTimeout(75000);
      const d = start("Field", "gallery");
      insert(d, "navbar");
      insert(d, "sidebar");
      insert(d, "hero", {
        title: "A study in composition",
        image: "daisy",
        text: "Explore the plants that grow beside the river.",
      });
      insert(d, "gallery");
      const networkCalls = await load(page, d);
      for (const layout of layouts) {
        await button(page, "Edit").click();
        await send(page, "Make the hero layout " + layout);
        await expect(page.locator(".fd-hero")).toHaveAttribute("data-layout", layout);
        await button(page, "Minimize prompt").click();
        await fits(page, 1152);
        await fits(page, 320);
      }
      expect(networkCalls()).toBe(1);
    },
  );
}

for (const group of new Set(extraKinds.map((k) => elements[k].group))) {
  test("additional " + group + " components reflow and work without new model requests", async ({ page }) => {
    const d = start("Controls");
    const names = extraKinds.filter((k) => elements[k].group === group);
    for (const kind of names) insert(d, kind);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const calls = await load(page, d);
    for (const width of [320, 390, 768, 1024, 1440, 1920]) await fits(page, width);
    await accessible(page);
    await fits(page, 390);
    const get = (k: string, label: string) => part(page, k).getByRole("button", { name: label, exact: true });
    switch (group) {
      case "visual": {
        const slider = part(page, "compare").getByRole("slider");
        await slider.press("ArrowRight");
        await expect(slider).toHaveValue("51");
        await get("filmstrip", "Next slide").click();
        await expect(part(page, "filmstrip").locator("h3")).toHaveText("The coast path");
        await part(page, "collage").locator("button").first().click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toHaveCount(0);
        const surface = page.locator(".fx-draw");
        await surface.scrollIntoViewIfNeeded();
        const rect = (await surface.boundingBox())!;
        await page.mouse.move(rect.x + 42, rect.y + 36);
        await page.mouse.down();
        await page.mouse.move(rect.x + 77, rect.y + 68);
        await page.mouse.up();
        await expect(surface.locator("path")).toHaveCount(1);
        await button(page, "Undo stroke").click();
        await expect(surface.locator("path")).toHaveCount(0);
        break;
      }
      case "shop": {
        await get("products", "Add to bag · Wave study").click();
        await get("products", "Increase Wave study quantity").click();
        await expect(part(page, "products")).toContainText("$48.00");
        await get("products", "Review").click();
        await expect(part(page, "products")).toContainText("2 × Wave study");
        await get("reservation", "12:30").click();
        await button(page, "Preview reservation").click();
        await expect(part(page, "reservation")).toContainText("No reservation sent");
        await button(page, "Seat A1").click();
        await expect(part(page, "seating").locator("output")).toContainText("A1");
        await get("menu", "Kitchen").click();
        await expect(part(page, "menu").locator(".fx-menu>div")).toHaveCount(2);
        break;
      }
      case "people": {
        await get("directory", "Save Clay studies").click();
        await get("directory", "Saved (1)").click();
        await expect(part(page, "directory").locator("h3")).toHaveCount(1);
        await part(page, "directory").getByRole("searchbox").fill("wind");
        await expect(part(page, "directory")).toContainText("Nothing here yet");
        await get("directory", "Reset filters").click();
        await get("testimonials", "Next quote").click();
        await expect(part(page, "testimonials")).toContainText("2 / 3");
        break;
      }
      case "charts": {
        const slice = part(page, "donut").locator(".fx-legend button").nth(1);
        await slice.click();
        await expect(part(page, "donut").locator(".fx-ring strong")).toHaveText("30%");
        await part(page, "trend").locator(".fx-actions button").nth(1).click();
        await expect(part(page, "trend").locator("svg")).toHaveAttribute("aria-label", /February 32/);
        await button(page, "Increase Waves score").click();
        await expect(part(page, "scoreboard").locator("output").first()).toHaveText("1");
        await get("calendar", "Next month").click();
        await expect(part(page, "calendar")).toContainText("No events scheduled");
        break;
      }
      case "tools": {
        const keys = part(page, "piano").getByRole("button");
        await expect(keys).toHaveCount(13);
        const sharp = get("piano", "Play C♯4 · W key");
        await sharp.click();
        await get("piano", "Play C4 · A key").focus();
        await page.keyboard.down("w");
        await expect(sharp).toHaveAttribute("data-held", "true");
        await page.keyboard.down("s");
        await expect(get("piano", "Play D4 · S key")).toHaveAttribute("data-held", "true");
        await page.keyboard.up("s");
        await expect(sharp).toHaveAttribute("data-held", "true");
        await page.keyboard.up("w");
        await expect(sharp).toHaveAttribute("data-held", "false");
        await get("sequencer", "Kick step 1").click();
        await expect(get("sequencer", "Kick step 1")).toHaveAttribute("aria-pressed", "false");
        await get("sequencer", "Play beat").click();
        await get("sequencer", "Stop beat").click();
        await get("timer", "Start").click();
        await get("timer", "Pause").click();
        await get("timer", "Reset").click();
        await expect(part(page, "timer").getByRole("timer")).toHaveText("25:00");
        await page.getByLabel("New board card").fill("Test card");
        await button(page, "Add card").click();
        await button(page, "Move Test card to Doing").click();
        await expect(part(page, "board").locator(".fx-panel").nth(1)).toContainText("Test card");
        break;
      }
      case "play": {
        await get("quiz", "Mercury").click();
        await expect(part(page, "quiz")).toContainText("Correct!");
        await get("recipe", "Increase Servings").click();
        await expect(part(page, "recipe")).toContainText("6 tbsp");
        await get("map", "2 · Botanical garden").click();
        await expect(part(page, "map").locator(".fx-panel")).toContainText("Botanical garden");
        await get("weather", "°F").click();
        await expect(part(page, "weather")).toContainText("75°");
        await get("memory", "Card 1 face down").click();
        await get("memory", "Card 8 face down").click();
        await expect(part(page, "memory")).toContainText("1 of 6 pairs");
        break;
      }
      case "print": {
        await get("scratch", "Reveal message").press("Enter");
        await expect(part(page, "scratch")).toContainText("Revealed");
        await get("orbit", "3 · Earth").click();
        await expect(part(page, "orbit")).toContainText("Our blue planet.");
        await part(page, "envelope").locator("button").click();
        await expect(part(page, "envelope")).toContainText("garden on Saturday");
        const consoleInput = page.getByLabel("Console command");
        await consoleInput.fill("<script>unsafe</script>");
        await consoleInput.press("Enter");
        await expect(part(page, "terminal").getByRole("log")).toContainText("Unrecognized command");
        await expect(part(page, "terminal").locator("script")).toHaveCount(0);
        break;
      }
    }
    expect(calls()).toBe(1);
    expect(errors).toEqual([]);
  });
}

test("long journal titles keep a readable measure and tab focus clears fixed controls", async ({
  page,
  browserName,
}) => {
  const d = start("The Quiet Index", "journal");
  insert(d, "navbar", { settings: { sticky: true } });
  insert(d, "hero", {
    title: "Room for the sentences that stay",
    text: "A small journal of stories, poems and essays.",
    image: "folio",
  });
  insert(d, "gallery");
  insert(d, "guestbook");
  insert(d, "faq");
  insert(d, "footer");
  await load(page, d);
  const title = part(page, "hero").locator("h1");
  for (const width of [1440, 1024, 768, 390, 320]) {
    await fits(page, width, 650);
    expect((await title.boundingBox())!.width).toBeGreaterThan(185);
    const lines = await title.evaluate(
      (h) => h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight),
    );
    expect(lines).toBeLessThan(6.1);
  }
  await button(page, "Edit").click();
  await expect(field(page)).toBeFocused();
  await page.locator(".fd-brand").focus();
  const seen = new Set<string>();
  for (let i = 0; i < 30; i++) {
    // WebKit on macOS uses Option-Tab to include links in the tab cycle.
    await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
    const result = await page.evaluate(async () => {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      const el = document.activeElement!;
      const kind = el.closest("[data-part]")?.getAttribute("data-part");
      if (!kind || kind === "navbar") return { kind };
      const r = el.getBoundingClientRect();
      const top = document.querySelector(".fd-navbar")!.getBoundingClientRect().bottom;
      const dock = document.querySelector(".fluid-dock")!.getBoundingClientRect();
      const overlap = dock.right > r.left && r.right > dock.left;
      const hidden =
        r.height < dock.top - top - 20 &&
        (r.top < top - 1 || r.bottom > (overlap ? dock.top : innerHeight) + 1);
      return { kind, hidden, y: r.top, height: r.height };
    });
    if (!result.kind) break;
    seen.add(result.kind);
    expect(result.hidden, JSON.stringify(result)).toBeFalsy();
  }
  expect([...seen]).toEqual(expect.arrayContaining(["hero", "gallery", "guestbook", "faq", "footer"]));
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  await fits(page, 640, 720);
});

test("Explore lets visitors search and preview ideas, components, colors and covers before sending", async ({
  page,
}) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/fluid/edit")) calls.push(r.postDataJSON().prompt);
  });
  await page.goto("/fluid");
  const input = field(page);
  const modal = page.getByRole("dialog", { name: "Explore Fluid" });
  await input.fill("/");
  await expect(modal).toBeVisible();
  await expect(modal.getByRole("searchbox")).toBeFocused();
  await expect(button(page, "After hours")).toBeVisible();
  await accessible(page);
  const card = modal.locator(".fluid-sample-card").filter({ has: button(page, "The greenhouse") });
  await card.scrollIntoViewIfNeeded();
  const preview = await card.locator(".fluid-sample").boundingBox();
  // A click on the artwork should select the named button, too.
  await page.mouse.click(preview!.x + preview!.width / 2, preview!.y + preview!.height / 2);
  await expect(input).toHaveValue(/reading circle/);
  await expect(input).toBeFocused();
  await button(page, "Fluid · Explore ideas and elements").click();
  await button(page, "Elements").click();
  await expect(modal.locator(".fluid-browser button")).toHaveCount(kinds.length);
  const group = modal.getByRole("combobox", { name: "Filter elements by group" });
  const piano = modal
    .locator(".fluid-sample-card")
    .filter({ has: button(page, "Piano") })
    .locator("[data-preview]");
  await page.setViewportSize({ width: 320, height: 560 });
  await expect.poll(() => modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await expect(modal.getByRole("searchbox")).toHaveAttribute("placeholder", "Search " + kinds.length);
  await expect
    .poll(() =>
      modal
        .locator(".fluid-explore-tabs")
        .evaluate((el) => new Set([...el.children].map((b) => b.getBoundingClientRect().top)).size),
    )
    .toBe(1);
  await button(page, "Piano").focus();
  await expect(piano).toHaveCSS("background-image", /fluid\/previews\/elements-/);
  const sheet = await piano.evaluate((el) => getComputedStyle(el).backgroundImage);
  const cell = await piano.evaluate((el) => getComputedStyle(el).backgroundPosition);
  expect(sheet).toContain("/fluid/previews/elements-");
  await group.selectOption("Music & audio");
  await expect(button(page, "Navbar")).toHaveCount(0);
  await expect(piano).toHaveCSS("background-image", sheet);
  await expect(piano).toHaveCSS("background-position", cell);
  await modal.getByRole("searchbox").fill("hero");
  await button(page, "Show all").click();
  await expect(group).toHaveValue("");
  await expect(modal.locator("[data-preview=elements]")).toHaveCount(kinds.length);
  await modal.getByRole("searchbox").fill("hero");
  await modal.getByRole("searchbox").press("Enter");
  await expect(input).toHaveValue("Add a hero section");
  expect(calls).toEqual([]);
  await input.press("Enter");
  await expect(part(page, "hero")).toBeVisible();
  await page.setViewportSize({ width: 320, height: 720 });
  const explore = button(page, "Explore elements and styles");
  await explore.click();
  await button(page, "Themes").click();
  await expect(modal.locator("[data-preview=themes]")).toHaveCount(styles.length - 1);
  await button(page, "Colors").click();
  await expect(modal.locator(".fluid-theme-stripes")).toHaveCount(48);
  await expect.poll(() => modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await button(page, "Juniper").click();
  await expect(input).toHaveValue("Use the Juniper palette");
  await input.press("Enter");
  await expect(page.locator(".fd-page")).toHaveCSS("background-color", "rgb(17, 60, 60)");
  await explore.click();
  await button(page, "Covers").click();
  await button(page, "Monument").click();
  await expect(input).toHaveValue("Make the hero layout monument");
  expect(calls).toEqual([]);
  await input.press("Enter");
  await expect(page.locator(".fd-hero")).toHaveAttribute("data-layout", "monument");
  await explore.click();
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(input).toBeFocused();
});

test("minimizing the prompt leaves controls clear and keeps their visible labels usable", async ({
  page,
}) => {
  const d = start("Saturday market", "studio");
  insert(d, "navbar", { settings: { sticky: true } });
  insert(d, "reactions", { settings: { variant: "tally" } });
  for (const kind of [
    "townhall",
    "volunteer",
    "fieldguide",
    "bookmarks",
    "customizer",
    "availability",
    "schedule",
  ] as const)
    insert(d, kind);
  const calls = await load(page, d);
  const edit = button(page, "Edit");
  await expect(edit).toBeFocused();
  const actions = [
    ["Love 0", "Love 1"],
    ["Upvote How do you choose a paper? · 0 votes", "Upvote How do you choose a paper? · 1 vote"],
    ["Join shift · Set up", "Leave shift · Set up"],
    ["Mark seen · Daisy", "Spotted · Daisy"],
    ["Mark read · Trace", "Finished · Trace"],
    ["Include · Coffee", "Included · Coffee"],
    ["Mon · Open · Studio A", "Mon · Open · Studio A"],
    ["Save Lemon Club", "Save Lemon Club"],
  ];
  for (const [before, after] of actions) {
    await button(page, before).click();
    await expect(button(page, after)).toHaveAttribute("aria-pressed", "true");
  }
  for (const width of [1440, 320, 390, 768]) {
    await fits(page, width);
    const report = button(page, "How it works");
    await expect(edit).toBeInViewport({ ratio: 1 });
    await expect(report).toBeInViewport({ ratio: 1 });
    const bar = await edit.boundingBox();
    expect(bar!.x + bar!.width).toBeLessThanOrEqual((await report.boundingBox())!.x);
    expect(bar!.y + bar!.height).toBeLessThanOrEqual((await part(page, "navbar").boundingBox())!.y);
    // Check the active controls from the top, without clipping a preceding
    // section halfway through a row underneath the visitor's sticky navbar.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await accessible(page);
    await button(page, "Sun · Open · Darkroom").click({ trial: true });
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  }
  await page.keyboard.press("Tab");
  await button(page, "Love 1").focus();
  await expect(button(page, "Love 1")).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () => {
      const box = await part(page, "navbar").boundingBox();
      return (await button(page, "Love 1").boundingBox())!.y >= box!.y + box!.height;
    })
    .toBe(true);
  await edit.click();
  await expect(field(page)).toBeFocused();
  for (const [, after] of actions) await expect(button(page, after)).toHaveAttribute("aria-pressed", "true");
  expect(calls()).toBe(1);
});
