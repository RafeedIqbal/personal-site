import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { insert, start } from "../lib/fluid/catalog";
import { kinds } from "../lib/fluid/design";
import { isExtra } from "../lib/fluid/elements";
import nightDial from "../lib/fluid/fixtures/night-dial-v1.json";

const prompt = (page: Page) => page.getByRole("textbox", { name: "Describe your website or edit" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const part = (page: Page, kind: string) => page.locator('[data-part="' + kind + '"]');
async function submit(page: Page, text: string, success = true) {
  const field = prompt(page);
  await field.fill(text);
  await field.press("Enter");
  if (success) {
    await expect(field).toHaveValue("");
    await expect(button(page, "Send prompt")).toBeVisible();
  }
}
async function share(page: Page) {
  await button(page, "Share").click();
  await button(page, "Create link").click();
  const link = page.getByLabel("Shared link", { exact: true });
  await expect(link).toHaveValue(/\/fluid\/s\/[a-f0-9]{32}$/);
  const url = await link.inputValue();
  await button(page, "Close").click();
  return url;
}
async function resume(page: Page, name: string) {
  await button(page, "History").click();
  await page.locator(".fluid-entry .fluid-details").filter({ hasText: name }).click();
  await button(page, "Open design").click();
}
async function a11y(page: Page) {
  const report = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    report.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => [n.target, n.failureSummary]) })),
  ).toEqual([]);
}
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test("blank composer, precise edits and a reachable drawer at all portfolio widths", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/fluid");
  await expect(prompt(page)).toBeVisible();
  await expect(page.locator(".fd-page,header,nav,.portfolio-fonts")).toHaveCount(0);
  await expect(page.getByRole("button")).toHaveCount(5);
  await expect(button(page, "How it works")).toBeVisible();
  await expect(button(page, "Try live demo")).toBeVisible();
  await expect(button(page, "Fluid · Explore ideas and elements")).toBeVisible();
  await a11y(page);
  await page.setViewportSize({ width: 320, height: 680 });
  const composer = await page.locator(".fluid-composer").boundingBox();
  for (const tool of await page.locator(".fluid-tools button").all()) {
    const box = await tool.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(composer!.x + 6);
    expect(box!.x + box!.width).toBeLessThanOrEqual(composer!.x + composer!.width - 6);
  }
  await a11y(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await submit(page, "Add a navbar");
  await expect(page.locator("[data-part]")).toHaveCount(1);
  await submit(page, "Add a sidebar");
  await submit(page, "Make just the navbar 64px tall and navy.");
  await expect(part(page, "navbar")).toHaveCSS("background-color", "rgb(0, 0, 128)");
  expect((await part(page, "navbar").boundingBox())!.height).toBe(64);
  await submit(page, "Put the sidebar on the right");
  expect((await part(page, "sidebar").boundingBox())!.x).toBeGreaterThan(900);
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 780 });
    await fits(page);
    if (width < 900) {
      const trigger = button(page, "On this page · Open sidebar");
      await trigger.press("Enter");
      await expect(page.getByRole("dialog", { name: "Sidebar" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
    } else await expect(part(page, "sidebar").getByRole("link", { name: "Home" })).toBeVisible();
  }
  await submit(page, "Remove the sidebar");
  await expect(part(page, "sidebar")).toHaveCount(0);
  await expect(part(page, "navbar")).toBeVisible();
  await expect(page.locator(".fluid-composer")).toHaveCSS("background-color", "rgb(25, 31, 30)");
  await page.keyboard.press("Control+Backquote");
  await expect(page.locator("dialog.terminal-dialog")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("newly rendered form fields keep keyboard focus across the first paint", async ({ page }) => {
  await page.goto("/fluid");
  // Emulate a visitor focusing the form as soon as the new section is committed.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const message = document.querySelector<HTMLTextAreaElement>('textarea[name="message"]');
      if (!message) return;
      observer.disconnect();
      message.focus();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await submit(page, "Add a guestbook");
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  const message = page.getByRole("textbox", { name: "Message" });
  await expect(message).toBeFocused();
  await page.keyboard.type("First note");
  await expect(message).toHaveValue("First note");
  await expect(prompt(page)).toHaveValue("");
});

test("interactive radio, live form continuity, link focus, slider and local-only entries", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/fluid/")) requests.push(r.postData() ?? "GET");
  });
  await page.goto("/fluid");
  await submit(page, "Give me a ’90s college radio fan site with show artwork and a guestbook.");
  const field = page.getByRole("textbox", { name: "Message" });
  await field.fill("UNSAVED VISITOR VALUE");
  await submit(page, "Add a navbar");
  await submit(page, "Add a sidebar");
  await submit(page, "Make the sidebar wider.");
  await submit(page, "Call the guestbook Sign my wall.");
  await expect(field).toHaveValue("UNSAVED VISITOR VALUE");
  await expect(page.getByRole("heading", { name: "Sign my wall" })).toBeVisible();
  await part(page, "navbar").getByRole("link", { name: "Guestbook" }).click();
  await expect(part(page, "guestbook")).toBeFocused();
  await button(page, "Sign guestbook").click();
  await expect(page.getByText("UNSAVED VISITOR VALUE", { exact: true })).toBeVisible();
  const calls = requests.length;
  await button(page, "Indie").click();
  const tiles = page.locator(".fd-tile");
  await expect(tiles).toHaveCount(2);
  await tiles.first().press("Enter");
  await expect(page.getByRole("dialog", { name: "Peach Static" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("dialog", { name: "Tape Exchange" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tiles.first()).toBeFocused();
  await button(page, "All").click();
  await expect(tiles).toHaveCount(6);
  expect(requests.length).toBe(calls);
  await submit(page, "Turn the gallery into a 3D carousel.");
  await expect(page.getByText(/3D rotation/)).toBeVisible();
  const visibleSlide = page.locator(".fd-slide:not([inert]) .fd-tile");
  await expect(visibleSlide).toHaveCount(1);
  await expect(page.locator(".fd-slide")).toHaveCount(6);
  await button(page, "Next item").click();
  await expect(visibleSlide).toContainText("Peach Static");
  expect(requests.join("")).not.toContain("UNSAVED VISITOR VALUE");
  await button(page, "Dismiss message").click();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const before = await page.evaluate(() => scrollY);
  await button(page, "Minimize prompt").click();
  await button(page, "Edit").click();
  await expect(prompt(page)).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(before);
  await a11y(page);
  await page.reload();
  await expect(page.locator(".fd-page")).toHaveCount(0);
  await resume(page, "Planet Nova");
  await expect(field).toHaveValue("");
  await expect(page.getByText("UNSAVED VISITOR VALUE")).toHaveCount(0);
});

test("history reopens the latest design, restores its target and detects a stale tab", async ({
  page,
  context,
}) => {
  await page.goto("/fluid");
  await submit(page, "Add a navbar");
  await submit(page, "Make the navbar 76px tall");
  await button(page, "New design").click();
  await submit(page, "Add a guestbook");
  await page.reload();
  await expect(prompt(page)).toBeVisible();
  await expect(page.locator(".fd-page")).toHaveCount(0);
  await button(page, "History").click();
  await expect(page.locator(".fluid-entry")).toHaveCount(2);
  await page.locator(".fluid-entry .fluid-details").filter({ hasText: "Navigation" }).click();
  await expect(page.locator(".fluid-prompts li")).toHaveText(["Add a navbar", "Make the navbar 76px tall"]);
  await page.locator(".fluid-prompts li").first().click();
  await button(page, "Open design").click();
  const other = await context.newPage();
  await other.goto("/fluid");
  await resume(other, "Navigation");
  // Opening a draft reads its latest revision asynchronously. Both tabs
  // need to be showing the original before the first one changes it.
  await expect(part(other, "navbar")).toHaveCSS("height", "76px");
  await submit(page, "Make it navy");
  await submit(other, "Make it red", false);
  await expect(other.locator(".fluid-dock").getByRole("alert")).toContainText("another tab");
  await expect(prompt(other)).toHaveValue("Make it red");
  await resume(other, "Navigation");
  await expect(prompt(other)).toHaveValue("Make it red");
  await expect(part(other, "navbar")).toHaveCSS("background-color", "rgb(0, 0, 128)");
  await expect(part(other, "navbar")).toHaveCSS("height", "76px");
});

test("immutable links fork once and can be revoked separately after the owner removes their draft", async ({
  page,
  browser,
}) => {
  await page.goto("/fluid");
  await submit(page, "Give me a 90s college radio site with a guestbook");
  await page.getByRole("textbox", { name: "Message" }).fill("Private wall entry");
  const first = await share(page);
  await submit(page, "Add a sidebar");
  const second = await share(page);
  expect(second).not.toBe(first);
  const profile = await browser.newContext();
  const friend = await profile.newPage();
  const response = await friend.goto(first);
  expect(response?.headers()["x-robots-tag"]).toContain("noindex");
  await expect(friend).toHaveTitle("Shared design · Fluid");
  await expect(friend.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(part(friend, "guestbook")).toBeVisible();
  await expect(part(friend, "sidebar")).toHaveCount(0);
  await expect(friend.getByRole("textbox", { name: "Message" })).toHaveValue("");
  await friend.reload();
  await expect(part(friend, "guestbook")).toBeVisible();
  await friend.getByRole("textbox", { name: "Message" }).fill("A temporary visitor");
  await button(friend, "Remix").click();
  await submit(friend, "Remove the sidebar", false);
  await expect(friend.locator(".fluid-dock").getByRole("alert")).toContainText("couldn’t find");
  await button(friend, "History").click();
  await expect(friend.locator(".fluid-entry")).toHaveCount(0);
  await button(friend, "Shared links").click();
  await expect(button(friend, "Delete shared link")).toHaveCount(0);
  await button(friend, "Close").click();
  await submit(friend, "Add an events section");
  await expect(friend).toHaveURL(/\/fluid$/);
  await expect(part(friend, "schedule")).toBeVisible();
  await expect(friend.getByRole("textbox", { name: "Message" })).toHaveValue("A temporary visitor");
  await button(friend, "History").click();
  await friend.locator(".fluid-entry .fluid-details").click();
  await expect(friend.locator(".fluid-prompts li")).toHaveText(["Add an events section"]);
  const visitor = await profile.newPage();
  await visitor.goto(first);
  await expect(part(visitor, "gallery")).toBeVisible();
  await expect(part(visitor, "schedule")).toHaveCount(0);
  const doc = await visitor.request.get(
    new URL(first).origin + "/api/fluid/seeds/" + first.split("/").at(-1),
  );
  expect(Object.keys(await doc.json())).toEqual(["design"]);
  expect(await doc.text()).not.toMatch(/token|proof|Private wall entry|Give me a 90s/);
  await button(page, "History").click();
  await page.locator(".fluid-entry .fluid-details").click();
  await button(page, "Remove local draft").click();
  await button(page, "Remove local draft").click();
  await expect(page.locator(".fd-page")).toHaveCount(0);
  await button(page, "History").click();
  await button(page, "Shared links").click();
  await expect(page.locator(".fluid-publication")).toHaveCount(2);
  await page
    .locator(".fluid-publication")
    .filter({ has: page.locator('a[href="' + first + '"]') })
    .getByRole("button", { name: "Delete shared link" })
    .click();
  await expect(page.getByText(first, { exact: true })).toBeVisible();
  await button(page, "Delete shared link").click();
  await expect(page.locator(".fluid-publication")).toHaveCount(1);
  await visitor.reload();
  await expect(visitor.getByText("This shared design is unavailable")).toBeVisible();
  await visitor.goto(second);
  await expect(part(visitor, "sidebar")).toBeVisible();
  await friend.reload();
  await resume(friend, "Planet Nova");
  await expect(part(friend, "schedule")).toBeVisible();
  await profile.close();
});

test("storage failure warns without losing the active page and prevents unmanaged links", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      get() {
        throw new DOMException("Denied", "SecurityError");
      },
    });
  });
  await page.goto("/fluid");
  await submit(page, "Add a guestbook.");
  await expect(part(page, "guestbook")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("hasn’t been saved");
  await expect(button(page, "Share")).toBeDisabled();
  await button(page, "Retry save").click();
  await expect(page.getByRole("status")).toContainText("hasn’t been saved");
  await submit(page, "Add a sidebar.");
  await expect(page.locator("[data-part]")).toHaveCount(2);
  await button(page, "New design").click();
  await button(page, "Keep editing").click();
  await expect(page.locator("[data-part]")).toHaveCount(2);
  await button(page, "New design").click();
  await button(page, "Discard changes").click();
  await expect(page.locator("[data-part]")).toHaveCount(0);
});
test("an interrupted publish can reuse the same link and failed deletion can be retried", async ({
  page,
}) => {
  const ids: string[] = [];
  await page.route("**/api/fluid/seeds", async (route) => {
    const values = route.request().postDataJSON();
    expect(Object.keys(values).sort()).toEqual(["design", "id", "proof"]);
    ids.push(values.id);
    if (ids.length === 1) {
      await route.fetch();
      await route.abort("failed");
    } else await route.continue();
  });
  await page.goto("/fluid");
  await submit(page, "Add a navbar");
  await button(page, "Share").click();
  await button(page, "Create link").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await button(page, "Try again").click();
  const url = await page.getByLabel("Shared link", { exact: true }).inputValue();
  expect(ids).toEqual([ids[0], ids[0]]);
  expect(url).toContain(ids[0]);
  await button(page, "Close").click();
  await button(page, "History").click();
  await button(page, "Shared links").click();
  await button(page, "Delete shared link").click();
  await page.route("**/api/fluid/seeds/*", (route) => route.abort("failed"), { times: 1 });
  await button(page, "Delete shared link").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await button(page, "Delete shared link").click();
  await expect(page.getByText(/Links you create/)).toBeVisible();
  await page.route(
    "**/api/fluid/seeds/*",
    (route) => route.fulfill({ status: 503, json: { error: "Test outage" } }),
    { times: 1 },
  );
  await page.goto(url);
  await expect(button(page, "Try again")).toBeVisible();
  await button(page, "Try again").click();
  await expect(page.getByRole("heading", { name: "This shared design is unavailable" })).toBeVisible();
  await button(page, "Start a new design").click();
  await expect(page).toHaveURL(/\/fluid$/);
});
test("invalid, aborted and late responses preserve the last accepted design", async ({ page }) => {
  await page.goto("/fluid");
  await submit(page, "Add a guestbook");
  await page.route(
    "**/api/fluid/edit",
    (route) =>
      route.fulfill({ json: { design: { version: 3, parts: [{ kind: "unsafe" }] }, focus: "unsafe" } }),
    { times: 1 },
  );
  await submit(page, "Change page", false);
  await expect(page.locator(".fluid-dock").getByRole("alert")).toContainText("couldn’t be verified");
  await expect(prompt(page)).toHaveValue("Change page");
  await expect(part(page, "guestbook")).toBeVisible();
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  const delayed = start("Late response");
  insert(delayed, "hero");
  let sent!: () => void;
  const intercepted = new Promise<void>((resolve) => {
    sent = resolve;
  });
  await page.route(
    "**/api/fluid/edit",
    async (route) => {
      sent();
      await wait;
      await route.fulfill({ json: { design: delayed, focus: "hero" } }).catch(() => {});
    },
    { times: 1 },
  );
  await submit(page, "Change page", false);
  await intercepted;
  await button(page, "Stop generation").click();
  await submit(page, "Add a navbar");
  release();
  await button(page, "History").click();
  await page.locator(".fluid-entry .fluid-details").click();
  await expect(page.locator(".fluid-prompts li")).toHaveText(["Add a guestbook", "Add a navbar"]);
  await button(page, "Close").click();
  await expect(part(page, "hero")).toHaveCount(0);
  await expect(part(page, "guestbook")).toBeVisible();
});
test("every catalog family renders inert text, functional widgets and accessible controls", async ({
  page,
}) => {
  const design = start("Synthetic interactive test");
  const original = kinds.filter((k) => !isExtra(k));
  for (const kind of original) insert(design, kind);
  design.parts.find((p) => p.kind === "hero")!.title = "<script>unsafe</script>";
  await page.route("**/api/fluid/edit", (route) => route.fulfill({ json: { design, focus: "page" } }));
  await page.goto("/fluid");
  await submit(page, "All widgets");
  await expect(page.locator("[data-part]")).toHaveCount(original.length);
  await expect(page.locator(".fd-page script,.fd-page iframe,.fd-page [onclick]")).toHaveCount(0);
  await expect(page.locator(".fd-hero h1")).toHaveText("<script>unsafe</script>");
  const summary = page.locator(".fd-faq summary");
  await summary.first().press("Enter");
  await expect(page.locator(".fd-faq details[open]")).toHaveCount(1);
  await summary.nth(1).press("Enter");
  await expect(page.locator(".fd-faq details[open]")).toHaveCount(1);
  await expect(page.locator(".fd-faq details").first()).not.toHaveAttribute("open", "");
  await button(page, "Saturday").click();
  await expect(part(page, "schedule")).toContainText("Wave Theory");
  await button(page, "30 days").click();
  await expect(page.locator(".fd-bars>div")).toHaveCount(30);
  const labels = await page
    .locator(".fd-bars>div")
    .evaluateAll((bars) => bars.map((bar) => bar.getAttribute("title")!.split(" · ")[1].replaceAll(",", "")));
  const sum = labels.reduce((count, n) => count + Number(n), 0);
  expect(sum).toBe(
    Number((await page.locator(".fd-metrics strong").first().innerText()).replaceAll(",", "")),
  );
  await button(page, "Annually").click();
  await expect(part(page, "pricing")).toContainText("$108 / year");
  await page.getByLabel("New task").fill("Walk to the park");
  await button(page, "Add").click();
  await page.getByLabel("Walk to the park", { exact: true }).check();
  await expect(page.getByLabel("Walk to the park", { exact: true })).toBeChecked();
  for (const key of ["7", "×", "8", "="]) await button(page, key).click();
  await expect(page.locator(".fd-calculator output")).toHaveText("56");
  await button(page, "Play After Hours House").click();
  await button(page, "Pause After Hours House").click();
  await page.getByRole("searchbox", { name: "Search Top tracks" }).fill("Tape");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await part(page, "poll").getByRole("button", { name: "Jazz" }).click();
  await expect(part(page, "poll")).toContainText("Your vote went to Jazz");
  await part(page, "form").getByLabel("Your name").fill("Private value");
  await part(page, "form").getByLabel("Email").fill("sample@example.com");
  await part(page, "form").getByLabel("Message").fill("Local only");
  await button(page, "Preview message").click();
  await expect(part(page, "form")).toContainText("Nothing was sent.");
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 840 });
    await fits(page);
  }
  await a11y(page);
});
test("touch layout, hidden prompt and recipe search stay usable at narrow and reduced heights", async ({
  browser,
  baseURL,
}) => {
  const mobile = await browser.newContext({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 740 },
    reducedMotion: "reduce",
  });
  const page = await mobile.newPage();
  await page.goto("/fluid");
  await submit(page, "Build a warm handwritten recipe book I can search.");
  await page.getByRole("searchbox").fill("nonsense");
  await button(page, "Show all").tap();
  await expect(page.locator(".fd-tile")).toHaveCount(4);
  await submit(page, "Add a guestbook.");
  await button(page, "Minimize prompt").tap();
  const last = page.getByLabel("Message", { exact: true });
  await last.tap();
  await page.setViewportSize({ width: 320, height: 410 });
  await last.fill("Hello from the phone");
  await button(page, "Edit").tap();
  await expect(prompt(page)).toBeFocused();
  await expect(last).toHaveValue("Hello from the phone");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const dock = await page.locator(".fluid-dock").boundingBox();
  const end = await button(page, "Sign guestbook").boundingBox();
  expect(end!.y + end!.height).toBeLessThan(dock!.y);
  await fits(page);
  await mobile.close();
});

test("the first preview still opens with its artwork, filters and local interactivity", async ({ page }) => {
  const path = "/fluid/s/" + "e".repeat(32);
  await page.route("**/api/fluid/seeds/*", (route) => route.fulfill({ json: { design: nightDial } }));
  await page.goto(path);
  const hero = part(page, "hero").locator("img");
  await expect(hero).toHaveAttribute("src", "/fluid/v1/tape.svg");
  await button(page, "Punk").click();
  await expect(page.locator(".fd-tile")).toHaveCount(1);
  await expect(page.locator(".fd-tile img")).toHaveCSS("aspect-ratio", "1 / 1");
  await page.locator(".fd-tile").click();
  await expect(page.getByRole("dialog", { name: "Needle Dropout" })).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, "Remix").click();
  await submit(page, "Use a ceramic image for the hero");
  await expect(hero).toHaveAttribute("src", "/fluid/v1/vessels.svg");
  await expect(page.locator(".fd-tile")).toHaveCount(1);
  await page.goto(path);
  await expect(hero).toHaveAttribute("src", "/fluid/v1/tape.svg");
  await expect(page.locator(".fd-tile")).toHaveCount(4);
});

test("long navigation fits a pinned header, including after renaming a linked section", async ({ page }) => {
  await page.goto("/fluid");
  await submit(page, "Add a sticky navbar");
  await submit(page, "Make the navbar 64px high");
  await submit(page, "Add a gallery");
  await submit(page, "Call the gallery Selected works");
  await part(page, "navbar").getByRole("link", { name: "Selected works" }).click();
  await expect(part(page, "gallery")).toBeFocused();
  await submit(page, "Add a guestbook");
  await submit(page, "Add a schedule");
  await submit(page, "Add a contact form");
  await submit(page, "Add a pricing table");
  await submit(page, "Add a FAQ");
  await submit(page, "Add a dashboard");
  await submit(page, "Add a playlist");
  await page.setViewportSize({ width: 910, height: 760 });
  await expect(part(page, "navbar")).toHaveCSS("height", "64px");
  await button(page, "Open navigation").click();
  await page.getByRole("dialog", { name: "Navigation" }).getByRole("link", { name: "Guestbook" }).click();
  await expect(part(page, "guestbook")).toBeFocused();
  await expect(part(page, "navbar")).toHaveCSS("position", "sticky");
  expect((await part(page, "guestbook").boundingBox())!.y).toBeGreaterThanOrEqual(64);
  await fits(page);
});

test("motion can be paused and respects both page and browser preferences", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/fluid");
  await submit(page, "Add a ticker");
  const label = page.locator(".fd-ticker p");
  await expect(label).toHaveCSS("animation-name", "fd-slide");
  await page.locator(".fd-ticker button").click();
  await expect(label).toHaveCSS("animation-play-state", "paused");
  await page.locator(".fd-ticker button").click();
  await expect(label).toHaveCSS("animation-play-state", "running");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(label).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await submit(page, "Disable all motion");
  await expect(label).toHaveCSS("animation-name", "none");
});

test("standalone buttons open, reveal and follow valid sections by keyboard", async ({ page }) => {
  await page.goto("/fluid");
  await submit(page, 'Add a button that opens "A little surprise"');
  const action = part(page, "button").getByRole("button");
  await action.press("Enter");
  await expect(page.getByRole("dialog")).toContainText("A little surprise");
  await page.keyboard.press("Escape");
  await expect(action).toBeFocused();
  await submit(page, 'Make the button reveal "The next show starts at eight"');
  await action.press("Enter");
  await expect(part(page, "button")).toContainText("The next show starts at eight");
  await submit(page, "Make the button navy");
  await expect(action).toHaveCSS("background-color", "rgb(0, 0, 128)");
  await submit(page, "Add a gallery");
  await submit(page, "Rename the button to View all");
  await submit(page, "Point the button to the gallery");
  await expect(action).toHaveCount(1);
  await expect(action).toHaveText("View all");
  await expect(action).toHaveCSS("background-color", "rgb(0, 0, 128)");
  await action.press("Enter");
  await expect(part(page, "gallery")).toBeFocused();
});

test("an interrupted draft write keeps the last committed design and allows retry", async ({ page }) => {
  await page.goto("/fluid");
  await submit(page, "Add a navbar");
  await page.evaluate(() => {
    const write = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      const request = write.call(this, value, key);
      if (this.name === "drafts") {
        IDBObjectStore.prototype.put = write;
        this.transaction.abort();
      }
      return request;
    };
  });
  await submit(page, "Add a sidebar");
  await expect(part(page, "sidebar")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("hasn’t been saved");
  await button(page, "History").click();
  await page.locator(".fluid-entry .fluid-details").click();
  await expect(page.locator(".fluid-prompts li")).toHaveText(["Add a navbar"]);
  await button(page, "Close").click();
  await button(page, "Retry save").click();
  await expect(button(page, "Share")).toBeEnabled();
  await page.reload();
  await resume(page, "Navigation");
  await expect(part(page, "sidebar")).toBeVisible();
  await expect(part(page, "navbar")).toBeVisible();
});
