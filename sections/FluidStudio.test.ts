import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { assetIds } from "../lib/fluid/images";
import { insert, start } from "../lib/fluid/catalog";
import { type Design } from "../lib/fluid/design";
import { type Receipt } from "../lib/fluid/usage";

const field = (page: Page) => page.getByRole("textbox", { name: "Describe your website or edit" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const section = (page: Page, part: string) => page.locator('[data-id="' + part + '"]');
async function send(page: Page, prompt: string) {
  const box = field(page);
  await box.fill(prompt);
  await box.press("Enter");
  await expect(box).toHaveValue("", { timeout: 12000 });
  await expect(button(page, "Send prompt")).toBeVisible();
}
async function preview(page: Page, design: Design) {
  await page.route(
    "**/api/fluid/edit",
    (r) => r.fulfill({ json: { focus: "page", design, usage: { route: "direct", calls: [] } } }),
    { times: 1 },
  );
  await page.goto("/fluid");
  await send(page, "Open the sample design");
  await expect(page.locator(".fx-placeholder")).toHaveCount(0);
}
async function accessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])).toEqual([]);
}
function requests(page: Page) {
  const received: { prompt: string; focus: string; id: string }[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/fluid/edit")) received.push(r.postDataJSON());
  });
  return received;
}

test("theme cards start free working examples and restyle an existing draft in place", async ({ page }) => {
  const seen = requests(page);
  await page.goto("/fluid");
  await button(page, "Fluid · Explore ideas and elements").click();
  await button(page, "Themes").click();
  await page.getByRole("searchbox").fill("piano afterglow");
  await expect(button(page, "Vaporwave")).toHaveAccessibleDescription("Afterglow");
  await button(page, "Vaporwave").click();
  await expect(field(page)).toHaveValue("Start with the Vaporwave example");
  expect(seen).toHaveLength(0);
  await field(page).press("Enter");
  const headline = section(page, "hero").getByRole("heading");
  await expect(headline).toHaveText("Afterglow");
  await expect(page.locator(".fluid-dock [role=status]")).toContainText("Direct edit");
  await expect(section(page, "piano")).toBeVisible();
  await expect(section(page, "sequencer")).toBeVisible();
  await send(page, "Add a guestbook");
  const message = section(page, "guestbook").getByLabel("Message", { exact: true });
  await message.fill("See you after the show");
  await button(page, "Explore elements and styles").click();
  await button(page, "Themes").click();
  await button(page, "Pop art").click();
  await expect(field(page)).toHaveValue("Use the Pop art theme");
  await field(page).press("Enter");
  await expect(field(page)).toHaveValue("");
  await expect(page.locator(".fluid-dock [role=status]")).toContainText("Direct edit");
  await expect(message).toHaveValue("See you after the show");
  await expect(headline).toHaveText("Afterglow");
  await expect(section(page, "piano")).toBeVisible();
  expect(seen).toHaveLength(0);
});

test("three looks, undo, redo and switching device widths preserve interactive state without more requests", async ({
  page,
}) => {
  const seen = requests(page);
  await page.goto("/fluid");
  const status = page.locator(".fluid-dock [role=status]");
  await expect(status).toHaveText("");
  await field(page).press("ArrowDown");
  await expect(page.getByRole("dialog", { name: "Explore Fluid" })).toBeVisible();
  await button(page, "After hours").click();
  await expect(field(page)).toBeFocused();
  expect(seen).toEqual([]);
  await send(page, "Add a navbar; then add a hero; then add a guestbook");
  await expect(status).toContainText("Direct edit");
  await expect(section(page, "navbar")).toBeInViewport();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  const ui = page.getByRole("group", { name: "Try another look" }).getByRole("button");
  await expect(ui.first().locator("span")).toHaveText(/\S+/);
  await expect(ui).toHaveCount(3);
  const stage = page.locator(".fluid-stage");
  const canvas = page.locator(".fd-page");
  const style = await canvas.getAttribute("data-style");
  const message = section(page, "guestbook").getByLabel("Message", { exact: true });
  await message.fill("A private entry");
  await ui.nth(1).click();
  await expect(canvas).not.toHaveAttribute("data-style", style!);
  const other = await canvas.getAttribute("data-style");
  await button(page, "Undo").click();
  await expect(canvas).toHaveAttribute("data-style", style!);
  await expect(message).toHaveValue("A private entry");
  await field(page).press("Control+Shift+z");
  await expect(canvas).toHaveAttribute("data-style", other!);
  for (const [size, width] of [
    ["Phone preview", 390],
    ["Tablet preview", 768],
  ] as const) {
    await button(page, size).click();
    await expect(stage).toHaveCSS("width", width + "px");
    await expect(message).toHaveValue("A private entry");
    expect(await stage.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await button(page, "Full width").click();
  await expect.poll(() => stage.evaluate((el) => el.clientWidth)).toBeGreaterThan(768);
  await field(page).press("Control+z");
  await expect(canvas).toHaveAttribute("data-style", style!);
  expect(seen.length).toBe(0);
  await send(page, "Make the navbar navy");
  await expect(button(page, "Redo")).toBeDisabled();
  await field(page).fill("Try");
  await expect(status).toBeEmpty();
  await field(page).fill("");
  await button(page, "Undo").click();
  await expect(section(page, "navbar")).not.toHaveCSS("background-color", "rgb(0, 0, 128)");
  await page.reload();
  await button(page, "History").click();
  await expect(page.locator(".fluid-details")).toContainText("2 prompts · 5 actions");
  await page.locator(".fluid-details").click();
  await expect(page.locator(".fluid-prompts li")).toHaveCount(7);
  await expect(page.locator(".fluid-prompts li").last()).toContainText("Undo");
  await button(page, "Open design").click();
  await expect(button(page, "Undo")).toBeDisabled();
  await expect(section(page, "navbar")).not.toHaveCSS("background-color", "rgb(0, 0, 128)");
  expect(seen.length).toBe(0);
});

test("section targeting, keyboard selection and long-page reveal support duplicate components", async ({
  page,
}) => {
  const d = start("Select a section", "studio");
  insert(d, "hero", { title: "A summer of film", image: "cinema" });
  insert(d, "gallery");
  insert(d, "gallery", { title: "More pictures" });
  insert(d, "article");
  const seen = requests(page);
  await preview(page, d);
  await send(page, "Add a guestbook");
  await expect(section(page, "guestbook")).toBeInViewport();
  await page.getByRole("button", { name: /^Pick a section\b/ }).click();
  await section(page, "gallery-2").click({ position: { x: 50, y: 50 } });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(field(page)).toBeFocused();
  await send(page, "Make it navy");
  expect(seen.length).toBe(1); // Only the initial design fixture hit the API.
  await expect(section(page, "gallery-2")).toHaveCSS("background-color", "rgb(0, 0, 128)");
  await expect(section(page, "gallery")).not.toHaveCSS("background-color", "rgb(0, 0, 128)");
  await page.getByRole("button", { name: /^Pick a section\b/ }).click();
  await page.getByLabel("Choose a section").selectOption("hero");
  await send(page, "Center it on mobile");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(section(page, "hero").getByRole("heading")).toHaveCSS("text-align", "center");
  await button(page, "Clear section target").click();
  await send(page, "Make the accent teal");
  expect(seen.length).toBe(1);
  await expect
    .poll(() =>
      page.locator(".fd-page").evaluate((el) => getComputedStyle(el).getPropertyValue("--accent").trim()),
    )
    .toBe("#008080");
});

test("a delayed render reveals the new section after it mounts", async ({ page }) => {
  const d = start("Long page", "studio");
  insert(d, "hero", { image: "cinema" });
  insert(d, "gallery");
  insert(d, "article");
  await preview(page, d);
  // Let the browser paint between a posted task and the work it schedules.
  // This reproduces a busy tab without blocking the animation frame itself.
  await page.evaluate(() => {
    const post = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (this: MessagePort, ...args: unknown[]) {
      if (args.length === 1 && args[0] === null) {
        setTimeout(() => Reflect.apply(post, this, args), 90);
      } else Reflect.apply(post, this, args);
    };
  });
  await send(page, "Add a guestbook");
  await expect(section(page, "guestbook").getByRole("heading")).toBeInViewport({ ratio: 1 });
  await button(page, "Undo").click();
  await expect(section(page, "guestbook")).toHaveCount(0);
  await button(page, "Redo").click();
  await expect(section(page, "guestbook").getByRole("heading")).toBeInViewport({ ratio: 1 });
});

test("the preview reflows sidebars, portraits and inner panel copy against its own width", async ({
  page,
}) => {
  const d = start("Preview", "cafe");
  insert(d, "navbar");
  insert(d, "hero", { title: "Morning ritual", image: "glass", settings: { variant: "center" } });
  insert(d, "divider");
  insert(d, "quote");
  insert(d, "tabs");
  insert(d, "sidebar");
  await preview(page, d);
  await expect(page.locator(".fd-hero a").first()).toHaveAttribute("href", "#fd-tabs");
  await expect(section(page, "navbar").locator(".fd-jumps a")).toHaveCount(2);
  await expect(section(page, "divider").getByRole("heading")).toHaveCount(0);
  const h = page.locator(".fd-hero h1");
  await expect(h).toBeInViewport({ ratio: 1 });
  await send(page, "Right-align the tabs on desktop and center them on mobile");
  const panel = section(page, "tabs").locator(".fd-panel");
  const geometry = () =>
    panel.evaluate((el) => {
      const pic = el.querySelector("img")!.getBoundingClientRect();
      const copy = el.querySelector("p")!.getBoundingClientRect();
      return { width: copy.width, beside: copy.left >= pic.right, below: copy.top >= pic.bottom };
    });
  expect((await geometry()).beside).toBe(true);
  expect((await geometry()).width).toBeGreaterThan(280);
  for (const tag of ["h3", "p"]) await expect(panel.locator(tag)).toHaveCSS("text-align", "right");
  await button(page, "Phone preview").click();
  await expect(page.locator(".fluid-stage")).toHaveCSS("width", "390px");
  expect((await geometry()).below).toBe(true);
  expect((await geometry()).width).toBeGreaterThan(240);
  for (const tag of ["h3", "p"]) await expect(panel.locator(tag)).toHaveCSS("text-align", "center");
  await expect(section(page, "sidebar")).toHaveCSS("width", "390px");
  await page.evaluate(() => scrollTo(0, 0));
  await expect(h).toBeInViewport({ ratio: 1 });
  await button(page, "Full width").click();
  await send(page, "Center the page");
  for (const tag of ["h3", "p"]) await expect(panel.locator(tag)).toHaveCSS("text-align", "center");
});

test("paired arrows and quantity controls stay on one line inside flexible panels", async ({ page }) => {
  const design = start("Controls", "studio");
  for (const kind of [
    "estimate",
    "recipe",
    "filmstrip",
    "calendar",
    "timer",
    "lookbook",
    "showreel",
    "process",
    "stories",
    "testimonials",
  ] as const)
    insert(design, kind);
  await preview(page, design);
  await button(page, "Minimize prompt").click();
  const controls = page.locator(
    ".fx-actions:has(> .fx-count), .fx-counter, [data-part=calendar] .fx-actions",
  );
  await expect.poll(() => controls.count()).toBeGreaterThanOrEqual(10);
  for (const width of [1440, 780, 390, 320]) {
    await page.setViewportSize({ width, height: 880 });
    await expect
      .poll(
        () =>
          controls.evaluateAll((groups) =>
            groups.flatMap((group) => {
              const arrows = [...group.querySelectorAll(":scope > button")].map((b) =>
                b.getBoundingClientRect(),
              );
              return arrows.length < 2 || Math.abs(arrows[0].top - arrows[1].top) < 2
                ? []
                : [group.closest("[data-part]")?.getAttribute("data-part")];
            }),
          ),
        { message: "Controls at " + width, timeout: 3000 },
      )
      .toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  }
});

test("panel text and controls remain readable on middle-gray designs", async ({ page }) => {
  const design = start("Gray matter", "studio");
  design.theme = { style: "studio", background: "#777777", ink: "#787878", accent: "#777777" };
  insert(design, "pricing");
  insert(design, "dashboard");
  insert(design, "faq", { settings: { variant: "bands" } });
  insert(design, "notes");
  await page.setViewportSize({ width: 390, height: 844 });
  await preview(page, design);
  await button(page, "Minimize prompt").click();
  await expect(page.locator(".fd-plans h3").first()).toBeVisible();
  await accessible(page);
});

test("oversized mastheads fit each word and keep a single visible heading", async ({ page }) => {
  const d = start("The Daily", "terminal");
  d.theme.heading = "wide";
  insert(d, "masthead", { title: "The Daily", settings: { size: 104, align: "right" } });
  insert(d, "masthead", { title: "Department of typography", settings: { size: 140 } });
  await preview(page, d);
  await expect(page.locator(".fd-page h1")).toHaveCount(1);
  const headlines = page.locator(".fx-masthead :is(h1, h2)");
  await expect(headlines).toHaveCount(2);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 390, 320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() =>
        headlines.evaluateAll((nodes) =>
          nodes.every((h) => {
            const range = document.createRange();
            const text = h.firstChild!;
            return Array.from(text.textContent!.matchAll(/\S+/g)).every((word) => {
              range.setStart(text, word.index);
              range.setEnd(text, word.index + word[0].length);
              return range.getClientRects().length === 1;
            });
          }),
        ),
      )
      .toBe(true);
  }
  await accessible(page);
});

test("share reuses a snapshot, Remix opens a quiet copy, a private key can revoke it from another context", async ({
  page,
  browser,
}) => {
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/fluid/seeds")) posts.push(r.postDataJSON().id);
  });
  await page.goto("/fluid");
  await send(page, "Add a guestbook");
  const link = page.getByLabel("Shared link", { exact: true });
  await button(page, "Share").click();
  await button(page, "Create link").click();
  await expect(link).toBeVisible();
  const first = await link.inputValue();
  await button(page, "Close").click();
  await button(page, "Share").click();
  await expect(link).toHaveValue(first);
  expect(posts.length).toBe(1);
  await page.getByText("Back up delete key").click();
  await button(page, "Reveal key").click();
  const secret = await page.getByLabel("Private delete key").inputValue();
  expect(secret.startsWith("fluid1." + posts[0] + ".")).toBe(true);
  expect(first.includes(secret.split(".")[2])).toBe(false);
  await button(page, "Create a separate link").click();
  await expect(link).not.toHaveValue(first);
  const second = await link.inputValue();
  expect(posts.length).toBe(2);
  const other = await browser.newContext({ viewport: { width: 390, height: 740 }, reducedMotion: "reduce" });
  try {
    const guest = await other.newPage();
    await guest.goto(first);
    await expect(button(guest, "Remix")).toBeVisible();
    await expect(field(guest)).toHaveCount(0);
    expect((await other.cookies()).some((c) => c.name === "fluid-local" || c.name === "__Host-fluid")).toBe(
      false,
    );
    await accessible(guest);
    await button(guest, "Remix").click();
    await expect(field(guest)).toBeFocused();
    await button(guest, "History").click();
    await button(guest, "Shared links").click();
    await guest.getByText("Use a delete key").click();
    await guest.getByLabel("Delete a snapshot created on another browser").fill(secret);
    await button(guest, "Review deletion").click();
    await button(guest, "Delete shared link").click();
    await expect(guest).toHaveURL(/\/fluid$/);
    await guest.goto(first);
    await expect(guest.getByText("This shared design is unavailable")).toBeVisible();
    await guest.goto(second);
    await expect(button(guest, "Remix")).toBeVisible();
  } finally {
    await other.close();
  }
  await button(page, "Close").click();
  await button(page, "History").click();
  await button(page, "Shared links").click();
  await page
    .locator(".fluid-publication")
    .filter({ has: page.locator('a[href="' + second + '"]') })
    .getByRole("button", { name: "Delete shared link" })
    .click();
  await button(page, "Delete shared link").click();
  await expect(page.locator(".fluid-publication")).toHaveCount(1);
  const deleted = page.locator(".fluid-publication");
  await expect(deleted).toContainText("Deleted elsewhere");
  await expect(deleted).toContainText("Add a guestbook");
  await expect(deleted.locator(".fluid-swatch")).toBeVisible();
  await expect(deleted.locator("a")).toHaveCount(0);
  await button(page, "Forget link").click();
  await expect(deleted).toHaveCount(0);
});

test("a rejected model response stays on the receipt for the next saved prompt", async ({ page }) => {
  const usage: Receipt = {
    route: "openai",
    calls: [
      {
        model: "gpt-6-luna",
        provider: "openai",
        tokens: { input: 1101, output: 245 },
        ms: 1550,
        nanoUSD: 232600,
        ok: true,
      },
    ],
  };
  await page.goto("/fluid");
  await page.route(
    "**/api/fluid/edit",
    (r) => r.fulfill({ status: 422, json: { usage, error: "Impossible layout" } }),
    { times: 1 },
  );
  await field(page).fill("Rejected");
  await field(page).press("Enter");
  const error = page.locator(".fluid-dock [role=alert]");
  await expect(error).toContainText("Impossible layout");
  await expect(error).toContainText("1,101 in");
  await page.route("**/api/fluid/edit", (r) => r.fulfill({ json: { usage, design: { version: 3 } } }), {
    times: 1,
  });
  await field(page).fill("Invalid response");
  await field(page).press("Enter");
  await expect(error).toContainText("verified");
  await send(page, "Add a quiz");
  const receipt = page.locator(".fluid-receipt");
  await expect(receipt).toContainText("2,202 in · 490 out");
  await receipt.click();
  const detail = page.locator(".fluid-usage");
  await expect(detail).toHaveAttribute("open", "");
  await expect(detail.locator(".fluid-usage-row")).toHaveCount(1);
  await expect(detail).toContainText("$0.000465");
  await expect(detail.getByText(/gpt-6-luna · failed/)).toHaveCount(2);
  await button(page, "Close").click();
  await page.reload();
  await button(page, "History").click();
  await page.locator(".fluid-details").click();
  await page.locator(".fluid-usage summary").click();
  await expect(detail).toContainText("2,202");
});
test("history controls stay in view on a small screen, including long prompt lists", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/fluid");
  await send(page, "Add a navbar");
  for (let i = 0; i < 11; i++) await send(page, "Try another palette");
  await button(page, "History").click();
  await page.locator(".fluid-details").click();
  await expect(page.locator(".fluid-prompts li")).toHaveCount(12);
  await page.locator(".fluid-usage summary").click();
  const modal = page.getByRole("dialog");
  for (const fraction of [0, 0.5, 1]) {
    await modal.evaluate((el, n) => (el.scrollTop = el.scrollHeight * n), fraction);
    await expect(button(page, "Close")).toBeInViewport();
    await expect(button(page, "Open design")).toBeInViewport();
  }
  await accessible(page);
  await button(page, "Close").click();
  await button(page, "New design").click();
  await button(page, "History").click();
  await page.locator(".fluid-open").click();
  await expect(section(page, "navbar")).toBeVisible();
});
test("a future seed has its own error state and a stalled request can be retried with the original ID", async ({
  page,
}) => {
  await page.route("**/api/fluid/seeds/*", (route) => route.fulfill({ json: { design: { version: 99 } } }));
  await page.goto("/fluid/s/" + "d".repeat(32));
  await expect(page.getByRole("heading")).toContainText("another version");
  await expect(button(page, "Try again")).toHaveCount(0);
  await button(page, "Start a new design").click();
  const seen = requests(page);
  await page.clock.install();
  let release!: () => void;
  const stalled = new Promise<void>((done) => {
    release = done;
  });
  await page.route(
    "**/api/fluid/edit",
    async (route) => {
      await stalled;
      await route.abort().catch(() => {});
    },
    { times: 1 },
  );
  try {
    await field(page).fill("Design a 90s radio site with a navbar");
    await field(page).press("Enter");
    await expect.poll(() => seen.length).toBe(1);
    await expect(button(page, "Stop generation")).toBeVisible();
    await page.clock.fastForward(9100);
    await expect(page.locator(".fluid-status")).toContainText(/\d+s/);
    await page.clock.fastForward(53000);
    await expect(page.locator(".fluid-dock [role=alert]")).toContainText("too long");
    await expect(field(page)).toHaveValue("Design a 90s radio site with a navbar");
    await expect(button(page, "Send prompt")).toBeEnabled();
  } finally {
    release();
  }
  await field(page).press("Enter");
  await expect(section(page, "navbar")).toBeVisible();
  expect(seen.map((s) => s.id)).toEqual([seen[0].id, seen[0].id]);
});
test("resending after a lost completed reply restores the page, its receipt and one prompt", async ({
  page,
}) => {
  const seen = requests(page);
  await page.goto("/fluid");
  for (const prompt of ["Give me a 90s radio station", "Add a quiz about my record collection"]) {
    await page.route(
      "**/api/fluid/edit",
      async (route) => {
        const result = await route.fetch();
        expect(result.ok()).toBeTruthy();
        await route.abort("connectionclosed");
      },
      { times: 1 },
    );
    await field(page).fill(prompt);
    await field(page).press("Enter");
    await expect(page.locator(".fluid-dock [role=alert]")).toContainText("connection");
    await expect(field(page)).toHaveValue(prompt);
    await field(page).press("Enter");
    await expect(field(page)).toHaveValue("");
    expect(seen.at(-2)?.id).toBe(seen.at(-1)?.id);
  }
  await expect(section(page, "quiz")).toHaveCount(1);
  await button(page, "History").click();
  await page.locator(".fluid-details").click();
  const history = page.locator(".fluid-prompts li");
  await expect(history).toHaveText(["Give me a 90s radio station", "Add a quiz about my record collection"]);
});

test("currency-sensitive carts and monthly prices work without fabricating a missing amount", async ({
  page,
}) => {
  const d = start("Shop", "market");
  insert(d, "products", {
    items: [{ title: "Tea", meta: "¥480" }, { title: "Cup", meta: "€12.50" }, { title: "Custom print" }],
  });
  insert(d, "pricing", {
    items: [
      { title: "One", meta: "12 kr" },
      { title: "Local", meta: "৳250" },
    ],
  });
  await preview(page, d);
  const total = page.locator(".fx-number");
  await button(page, "Add to bag · Tea").click();
  await button(page, "Increase Tea quantity").click();
  await expect(total).toHaveText("¥960");
  await button(page, "Add to bag · Cup").click();
  await expect(total).toHaveText("¥960 + €12.50");
  await button(page, "Add to bag · Custom print").click();
  await expect(total).toHaveText("—");
  await button(page, "Annually").click();
  await expect(section(page, "pricing")).toContainText("144 kr / year");
  await expect(section(page, "pricing")).toContainText("৳3,000 / year");
});
test("product rows keep their accent, aligned prices, inline controls and focus across cart updates", async ({
  page,
}) => {
  const d = start("Street kit", "sneakers");
  d.theme.accent = "#0847cc";
  insert(d, "products", {
    title: "Street kit",
    settings: { align: "center", columns: 4, filter: true },
    items: [
      {
        title: "Track runner",
        meta: "118",
        text: "A light pair for city streets.",
        image: "trainers",
        tag: "Shoes",
      },
      {
        title: "Limited edition leather jacket",
        meta: "240",
        text: "Cut from deadstock and lined in cotton.",
        image: "jacket",
        tag: "Outerwear",
      },
      { title: "Tee", meta: "64", image: "clothes", tag: "Tops" },
      { title: "Day bag", meta: "95", image: "bag", tag: "Bags" },
    ],
  });
  await preview(page, d);
  const products = section(page, "products");
  const add = button(page, "Add to bag · Track runner");
  await expect(add).toHaveCSS("background-color", "rgb(8, 71, 204)");
  await expect(products.locator(".fd-choices button[aria-pressed=true]")).toHaveCSS(
    "background-color",
    "rgb(8, 71, 204)",
  );
  await expect(products).toContainText("No orders or payments");
  await page.evaluate(() => document.fonts.ready);
  const rows = async (selector: string) =>
    products
      .locator(selector)
      .evaluateAll((nodes) => nodes.map((n) => Math.round(n.getBoundingClientRect().top)));
  for (const selector of [".fx-price", ".fx-quantity"]) {
    const tops = await rows(selector);
    expect(tops).toHaveLength(4);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
  }
  await add.press("Enter");
  const inc = button(page, "Increase Track runner quantity");
  await expect(inc).toBeFocused();
  for (const width of [1440, 885, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const [left, right] = await rows(".fx-quantity .fx-counter button");
    expect(left).toBe(right);
    const clearance = await products.evaluate((root) => {
      const bag = root.querySelector(".fx-panel")!.getBoundingClientRect();
      return Array.from(root.querySelectorAll(".fx-product-card"), (card) => {
        const box = (selector: string) => card.querySelector(selector)!.getBoundingClientRect();
        return Math.min(box("h3").top - box("img").bottom, bag.top - box(".fx-quantity").bottom);
      });
    });
    expect(Math.min(...clearance), `Product photos, titles and bag at ${width}px`).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await button(page, "Decrease Track runner quantity").press("Enter");
  await expect(add).toBeFocused();
  await accessible(page);
});
test("mixed crops, focus rings and divider semantics survive theme changes", async ({ page }) => {
  const d = start("Focus", "wire");
  insert(d, "hero", { title: "Book a place", image: "cup" });
  insert(d, "gallery", {
    items: [
      { title: "City", image: "glass" },
      { title: "Seaside", image: "cove" },
      { title: "Road trip", image: "fjord" },
    ],
    settings: { variant: "masonry", search: true },
  });
  insert(d, "hotspots");
  insert(d, "guestbook");
  await preview(page, d);
  const pictures = page.locator(".fd-tile img");
  const heights = await pictures.evaluateAll((all) => all.map((p) => p.getBoundingClientRect().height));
  expect(Math.max(...heights) / Math.min(...heights)).toBeGreaterThan(1.2);
  const tile = page.locator(".fd-tile").first();
  await tile.focus();
  await expect(tile).toHaveCSS("outline-style", "solid");
  await expect(tile).toHaveCSS("outline-width", "3px");
  const pin = page.locator(".fx-pins [aria-pressed=true]").first();
  await pin.focus();
  await expect(pin).toHaveCSS("outline-width", "3px");
  await page.setViewportSize({ width: 320, height: 740 });
  await expect(page.getByRole("searchbox")).toHaveAttribute("placeholder", "Search");
  for (const look of ["Pop art", "Pit lane", "Constructivist"]) {
    await send(page, "Use the " + look + " theme");
    await accessible(page);
    if (look === "Pit lane") {
      const link = page.locator(".fd-hero .fd-button");
      const contrast = await link.evaluate((el) => [
        getComputedStyle(el).backgroundColor,
        getComputedStyle(el.closest(".fd-hero")!).backgroundColor,
      ]);
      expect(contrast[0]).not.toBe(contrast[1]);
    }
  }
});
test("swipeable visuals, testimonials and gallery sync their native scroll with keyboard navigation and counters", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 820 });
  const d = start("Swipe", "luxe");
  insert(d, "gallery", { settings: { variant: "slider" } });
  for (const kind of ["stories", "showreel", "testimonials", "filmstrip"] as const) insert(d, kind);
  await preview(page, d);
  for (const strip of await page.locator(".fd-swipe").all()) {
    await strip.evaluate((el) => (el.scrollLeft = el.clientWidth * 0.9));
    const slides = strip.locator(".fd-slide");
    await expect(slides.nth(1)).toHaveAttribute("aria-hidden", "false");
    await strip.press("ArrowLeft");
    await expect(slides.first()).toHaveAttribute("aria-hidden", "false");
    await expect.poll(() => strip.evaluate((el) => el.scrollLeft)).toBe(0);
  }
  await button(page, "Next item").click();
  await expect(page.locator(".fd-steps")).toContainText("2 /");
  await accessible(page);
});
test("the wheel reveals the winner on landing and skips motion on request", async ({ page }) => {
  const d = start("Wheel", "comic");
  insert(d, "wheel");
  await preview(page, d);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const spin = button(page, "Spin the wheel");
  const output = section(page, "wheel").locator("output");
  await spin.click();
  await expect(spin).toBeDisabled();
  await expect(output).toHaveText("");
  await expect(output).not.toHaveText("", { timeout: 3200 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await spin.click();
  await expect(spin).toBeEnabled();
  await expect(output).not.toHaveText("");
});

test("native view transitions capture the updated page and respect reduced motion", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Browser coverage for the optional animation");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const native = document.startViewTransition.bind(document);
    let calls = 0;
    document.startViewTransition = (options) => {
      const html = document.documentElement;
      const id = String(++calls);
      html.dataset.transition = id;
      const transition = native(options);
      void transition.ready
        .then(() => {
          html.dataset.captured = id;
          html.dataset.motion = String(
            document
              .getAnimations()
              .some((a) =>
                (a.effect as KeyframeEffect | null)?.pseudoElement?.startsWith("::view-transition"),
              ),
          );
        })
        .catch(() => {
          html.dataset.captured = "skipped";
        });
      void transition.finished.then(() => {
        html.dataset.finished = id;
      });
      return transition;
    };
  });
  const d = start("Quiet hills", "alpine");
  insert(d, "navbar");
  insert(d, "hero", { title: "Walk together", image: "alpine" });
  insert(d, "guestbook");
  await preview(page, d);
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-captured", "1");
  await expect(html).toHaveAttribute("data-motion", "true");
  await expect(html).toHaveAttribute("data-finished", "1");
  const message = section(page, "guestbook").getByLabel("Message", { exact: true });
  await message.fill("Still here");
  await send(page, "Use the Pop art theme");
  await expect(html).toHaveAttribute("data-captured", "2");
  await expect(html).toHaveAttribute("data-finished", "2");
  await expect(message).toHaveValue("Still here");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await send(page, "Make the navbar navy");
  await expect(section(page, "navbar")).toHaveCSS("background-color", "rgb(0, 0, 128)");
  await expect(html).toHaveAttribute("data-transition", "2");
});

test.describe("native touch layout", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 820 } });
  test("a touch swipe advances a slide without moving the document sideways", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "Chromium touch input via CDP");
    const d = start("Swipe", "luxe");
    insert(d, "gallery", { settings: { variant: "slider" } });
    await preview(page, d);
    await button(page, "Minimize prompt").click();
    const strip = page.locator(".fd-swipe");
    const box = await strip.boundingBox();
    if (!box) throw new Error("Missing gallery");
    const session = await page.context().newCDPSession(page);
    const y = Math.round(box.y + Math.min(140, box.height / 2));
    for (let step = 0; step <= 10; step++) {
      const x = Math.round(box.x + box.width * (0.89 - 0.072 * step));
      await session.send("Input.dispatchTouchEvent", {
        type: step ? "touchMove" : "touchStart",
        touchPoints: [{ x, y, id: 1 }],
      });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
    await expect(strip.locator(".fd-slide").first()).toHaveAttribute("aria-hidden", "true");
    const index = await strip
      .locator(".fd-slide")
      .evaluateAll((slides) => slides.findIndex((el) => el.getAttribute("aria-hidden") === "false"));
    expect(index).toBeGreaterThan(0);
    await expect(page.locator(".fd-steps")).toContainText(index + 1 + " /");
    expect(await page.evaluate(() => scrollX)).toBe(0);
  });
});

test("image search previews local assets and applies only the selected placement", async ({ page }) => {
  const seen = requests(page);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/fluid");
  await send(page, "Add a hero; then add a gallery");
  const box = field(page);
  await box.fill("hero image of a dog");
  await expect(page.getByRole("option").first()).toContainText("Use the Dog image for the hero");
  await box.press("Tab");
  await expect(box).toHaveValue("Use the Dog image for the hero");
  await box.press("Enter");
  const hero = section(page, "hero").locator("img");
  await expect(hero).toHaveAttribute("src", "/fluid/v1/dog.jpg");
  await button(page, "Explore elements and styles").click();
  await button(page, "Images").click();
  const picker = page.getByRole("dialog");
  await expect(picker.locator(".fluid-browser button")).toHaveCount(assetIds.length);
  await picker.getByRole("combobox", { name: "Placement" }).selectOption("gallery");
  await picker.getByRole("searchbox").fill("daisy");
  expect(await picker.evaluate((p) => p.scrollWidth - p.clientWidth)).toBeLessThanOrEqual(1);
  await accessible(page);
  await picker.getByRole("button", { name: "Daisy", exact: true }).click();
  await expect(box).toHaveValue("Add the Daisy image to gallery 1");
  expect(seen).toHaveLength(0);
  await box.press("Enter");
  await expect(section(page, "gallery").locator("img").last()).toHaveAttribute("src", "/fluid/v1/daisy.jpg");
  await expect(hero).toHaveAttribute("src", "/fluid/v1/dog.jpg");
  await expect(page.locator("[role=status]")).toContainText("Direct edit");
});

test("a revealed coupon adjusts the bag and chosen seats appear on the same page's ticket", async ({
  page,
}) => {
  const d = start("Weekend pass", "cinema");
  insert(d, "products", {
    items: [
      { title: "Matinee", meta: "$20 USD" },
      { title: "Child pass", meta: "€10" },
    ],
  });
  insert(d, "coupon", { title: "Take 15% off this weekend", text: "Enter SCREEN15 at checkout." });
  insert(d, "seating");
  insert(d, "ticket");
  insert(d, "reservation", {
    settings: { variant: "list" },
    items: [{ title: "12:30", text: "Early show", meta: "45 min" }],
  });
  const received = requests(page);
  await preview(page, d);
  await button(page, "Add to bag · Matinee").click();
  await button(page, "Add to bag · Child pass").click();
  const total = section(page, "products").locator(".fx-number");
  await expect(total).toHaveText("$20.00 USD + €10.00");
  await button(page, "Reveal code").click();
  await expect(section(page, "coupon").locator("strong")).toHaveText("SCREEN15");
  await button(page, "Apply to bag").click();
  await expect(total).toHaveText("$17.00 USD + €8.50");
  await button(page, "Review").click();
  await expect(section(page, "products")).toContainText("Before discount");
  await button(page, "Seat A1").click();
  await button(page, "Seat B1").click();
  await expect(section(page, "ticket").locator("dd[aria-live]")).toHaveText("A1, B1");
  await page.setViewportSize({ width: 320, height: 640 });
  await button(page, "Seat A1").click();
  await expect(section(page, "ticket").locator("dd[aria-live]")).toHaveText("B1");
  await expect(section(page, "reservation")).toContainText("45 min");
  await button(page, "Remove discount").click();
  await expect(total).toHaveText("$20.00 USD + €10.00");
  await accessible(page);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  expect(received).toHaveLength(1);
});

test("contact forms, newspaper images, review cards and seat notices fill the right columns", async ({
  page,
}) => {
  const d = start("City paper", "gazette");
  insert(d, "article", {
    image: "sail",
    title: "Last ferry",
    text: "Local families remember the final evening sailing.",
  });
  insert(d, "reviews");
  insert(d, "form", { settings: { align: "right" } });
  insert(d, "seating");
  await page.setViewportSize({ width: 1440, height: 920 });
  await preview(page, d);
  const article = section(page, "article");
  await expect
    .poll(() =>
      article.evaluate((node) => {
        const photo = node.querySelector("img")!.getBoundingClientRect();
        return node.querySelector(".fd-prose p")!.getBoundingClientRect().left - photo.right;
      }),
    )
    .toBeGreaterThan(0);
  const area = section(page, "form");
  expect(
    await area.evaluate((node) => {
      const section = node.querySelector(".fd-inner")!.getBoundingClientRect();
      const form = node.querySelector("form")!.getBoundingClientRect();
      return Math.abs(section.right - form.right);
    }),
  ).toBeLessThan(2);
  const reviews = section(page, "reviews").locator("blockquote");
  await expect(reviews.first()).toBeVisible();
  expect(
    await reviews.evaluateAll((nodes) =>
      nodes.every((node) => {
        const st = getComputedStyle(node);
        return parseFloat(st.marginInlineEnd) < 1 && parseFloat(st.marginInlineStart) < 1;
      }),
    ),
  ).toBe(true);
  const seats = section(page, "seating");
  await seats.getByRole("button", { name: "Seat A1" }).click();
  await expect(seats.locator("output")).toContainText("A1");
  expect(
    await seats.evaluate(
      (node) =>
        node.querySelector("small")!.getBoundingClientRect().top >=
        node.querySelector("output")!.getBoundingClientRect().bottom,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 360, height: 840 });
  await expect
    .poll(() =>
      article.evaluate(
        (node) =>
          node.querySelector(".fd-prose p")!.getBoundingClientRect().top >=
          node.querySelector("img")!.getBoundingClientRect().bottom,
      ),
    )
    .toBe(true);
});

test("the picker uses small local previews including on high density screens", async ({ page }) => {
  const photos: string[] = [];
  page.on("request", (r) => {
    if (/\/fluid\/v1\/.+\.(webp|jpg)/.test(r.url())) photos.push(new URL(r.url()).pathname);
  });
  await page.goto("/fluid");
  await button(page, "Fluid · Explore ideas and elements").click();
  await button(page, "Images").click();
  await expect.poll(() => photos.length).toBeGreaterThan(2);
  expect(photos.every((src) => src.startsWith("/fluid/v1/240/"))).toBe(true);
});

test("type previews are reversible, keep inputs alive and commit only on Enter without network calls", async ({
  page,
}) => {
  const seen = requests(page);
  await page.goto("/fluid");
  const box = field(page);
  await box.fill("Start with the Vaporw");
  await box.press("ArrowDown");
  await expect(page.locator(".fd-page")).toHaveAttribute("data-style", "vapor");
  await expect(page.getByText("Preview · Enter to apply")).toBeVisible();
  await box.press("Escape");
  await expect(page.locator(".fd-page")).toHaveCount(0);
  await send(page, "Add a hero; then add a guestbook");
  const canvas = page.locator(".fd-page");
  const previous = await canvas.getAttribute("data-style");
  const message = section(page, "guestbook").getByLabel("Message", { exact: true });
  await message.fill("I am still here");
  await box.fill("Use the Bau");
  await box.press("ArrowDown");
  await expect(canvas).toHaveAttribute("data-style", "bauhaus");
  await box.press("Escape");
  await expect(canvas).toHaveAttribute("data-style", previous!);
  await box.fill("Use the Junip");
  await box.press("ArrowDown");
  await expect(canvas).toHaveCSS("background-color", "rgb(17, 60, 60)");
  await box.press("Tab");
  await expect(box).toHaveValue("Use the Juniper palette");
  await expect(canvas).not.toHaveCSS("background-color", "rgb(17, 60, 60)");
  await box.fill("Make the hero layout monu");
  await box.press("ArrowDown");
  await expect(page.locator(".fd-hero")).toHaveAttribute("data-layout", "monument");
  await box.press("Enter");
  await expect(box).toHaveValue("");
  await expect(page.locator(".fd-hero")).toHaveAttribute("data-layout", "monument");
  await expect(message).toHaveValue("I am still here");
  await button(page, "History").click();
  await page.locator(".fluid-details").click();
  await expect(page.locator(".fluid-prompts li")).toHaveText([
    "Add a hero; then add a guestbook",
    "Make the hero layout monument",
  ]);
  expect(seen).toHaveLength(0);
});

test("section controls edit copy by clicking, move and duplicate sections, and undo a removal locally", async ({
  page,
}) => {
  const seen = requests(page);
  await page.goto("/fluid");
  await send(page, "Add a hero; then add a gallery; then add a guestbook");
  const pick = async (id: string) => {
    await page.getByRole("button", { name: /^Pick a section\b/ }).click();
    await page.getByLabel("Choose a section").selectOption(id);
    await expect(page.getByRole("group", { name: "Section actions" })).toBeVisible();
  };
  await pick("hero");
  await expect(button(page, "Duplicate section")).toBeDisabled();
  await section(page, "hero").getByRole("heading").click();
  const modal = page.getByRole("dialog", { name: "Edit section text" });
  await expect(modal.getByLabel("Title", { exact: true })).toBeFocused();
  await modal.getByLabel("Title", { exact: true }).fill("The summer house");
  await button(page, "Apply changes").click();
  await expect(section(page, "hero").getByRole("heading")).toHaveText("The summer house");
  await page.setViewportSize({ width: 320, height: 640 });
  await pick("gallery");
  await accessible(page);
  await button(page, "Move section up").click();
  const ids = () =>
    page
      .locator(".fd-content > [data-id]")
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-id")));
  await expect.poll(ids).toEqual(["gallery", "hero", "guestbook"]);
  await button(page, "Duplicate section").click();
  await expect(section(page, "gallery-2")).toHaveAttribute("data-picked", "true");
  await button(page, "Edit text").click();
  await modal.getByLabel("Title", { exact: true }).fill("Another album");
  await modal.locator("summary").first().click();
  await modal.getByLabel("Item title").first().fill("Late afternoon");
  await accessible(page);
  await button(page, "Apply changes").click();
  await expect(section(page, "gallery-2")).toContainText("Another album");
  await expect(section(page, "gallery-2")).toContainText("Late afternoon");
  await expect(section(page, "gallery")).not.toContainText("Another album");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await button(page, "Remove section").click();
  await expect(section(page, "gallery-2")).toHaveCount(0);
  await button(page, "Undo").click();
  await expect(section(page, "gallery-2")).toContainText("Late afternoon");
  await button(page, "History").click();
  await expect(page.locator(".fluid-details")).toContainText("1 prompt · 6 actions");
  expect(seen).toHaveLength(0);
});

test("change chips jump to a section and holding Undo compares without losing form state", async ({
  page,
}) => {
  const seen = requests(page);
  await page.goto("/fluid");
  await send(page, "Add a hero; then add a FAQ");
  await send(page, "Add a guestbook");
  const changes = page.getByRole("group", { name: "Latest changes" });
  await expect(changes).toBeVisible();
  await changes.getByRole("button", { name: /Added guestbook/ }).click();
  await expect(section(page, "guestbook")).toHaveAttribute("data-picked", "true");
  const msg = section(page, "guestbook").getByLabel("Message", { exact: true });
  await msg.fill("An unfinished note");
  const undo = button(page, "Undo");
  const box = await undo.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  const before = page.locator(".fluid-compare");
  await expect(before).toBeVisible();
  await expect(before.locator("[data-id=hero]")).toBeVisible();
  await expect(before.locator("[data-id=guestbook]")).toHaveCount(0);
  await page.mouse.move(28, 28);
  await page.mouse.up();
  await expect(before).toHaveCount(0);
  await expect(msg).toHaveValue("An unfinished note");
  await send(page, "Change the headline to The first day");
  await expect(changes).toContainText("Changed hero");
  // Move focus in the same frame as the jump. The scheduled prompt focus
  // must not interrupt a keyboard comparison that has already started.
  await changes.getByRole("button", { name: /Changed hero/ }).evaluate((button) => {
    if (!(button instanceof HTMLButtonElement)) throw Error("Expected a change button");
    button.click();
    document.querySelector<HTMLButtonElement>(".fluid-undo")?.focus();
  });
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  await expect(undo).toBeFocused();
  await page.keyboard.down("Space");
  await expect(before.locator("[data-id=hero]")).not.toContainText("The first day");
  await expect(before).toBeVisible();
  await page.keyboard.up("Space");
  await expect(before).toHaveCount(0);
  await expect(section(page, "hero")).toContainText("The first day");
  await undo.click();
  await expect(section(page, "hero")).not.toContainText("The first day");
  await expect(msg).toHaveValue("An unfinished note");
  expect(seen).toEqual([]);
});

test("section moves retain the same toolbar, pointer position and keyboard focus across saves", async ({
  page,
}) => {
  const d = start("Radio days", "orbital");
  for (const kind of ["hero", "gallery", "playlist", "form", "guestbook", "faq", "footer"] as const)
    insert(d, kind);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await preview(page, d);
  await page.getByRole("button", { name: /^Pick a section\b/ }).click();
  await page.getByLabel("Choose a section").selectOption("hero");
  const down = button(page, "Move section down");
  await expect(down).toBeEnabled();
  const original = await down.elementHandle();
  const position = () =>
    page
      .locator(".fd-content > [data-id]")
      .evaluateAll((nodes) => nodes.findIndex((n) => n.getAttribute("data-id") === "hero"));
  const box = await down.boundingBox();
  if (!box || !original) throw new Error("Missing movement button");
  for (let n = 1; n <= 3; n++) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(position).toBe(n);
    expect(await original.evaluate((el) => el.isConnected)).toBe(true);
  }
  await down.focus();
  for (let n = 4; n <= 6; n++) {
    await page.keyboard.press("Enter");
    await expect.poll(position).toBe(n);
    await expect(down).toBeFocused();
  }
  await expect(down).toBeDisabled();
  await page.keyboard.press("Enter");
  expect(await position()).toBe(6);
  await button(page, "Undo").click();
  await expect.poll(position).toBe(5);
});

test("releasing outside Undo, cancelling a hold and reading a focused change never undo or hide the change", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/fluid");
  await send(page, "Add a hero; then add a guestbook");
  await send(page, "Change the headline to Summer sound");
  const summary = page
    .getByRole("group", { name: "Latest changes" })
    .getByRole("button", { name: /Changed hero/ });
  await summary.focus();
  await page.clock.fastForward(7200);
  await expect(summary).toBeFocused();
  const undo = button(page, "Undo");
  const redo = button(page, "Redo");
  const overlay = page.locator(".fluid-compare");
  const title = section(page, "hero").getByRole("heading");
  const enter = async () => {
    const box = await undo.boundingBox();
    if (!box) throw Error("Missing Undo");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
  };
  await enter();
  await page.mouse.move(30, 30);
  await page.mouse.up();
  await expect(redo).toBeDisabled();
  await expect(title).toHaveText("Summer sound");
  await undo.focus();
  await page.keyboard.down("Space");
  await page.clock.fastForward(450);
  await expect(overlay).toBeVisible();
  await page.keyboard.up("Space");
  await expect(overlay).toHaveCount(0);
  await enter();
  await page.clock.fastForward(450);
  await expect(overlay).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(overlay).toHaveCount(0);
  await page.mouse.up();
  await expect(redo).toBeDisabled();
  await expect(title).toHaveText("Summer sound");
  await undo.click();
  await expect(title).not.toHaveText("Summer sound");
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect(title).toHaveText("Summer sound");
});

test("rapid slash searches keep every character, find mixed results and never send a prompt", async ({
  page,
}) => {
  const seen = requests(page);
  await page.goto("/fluid");
  const box = field(page);
  await expect(box).toBeEditable();
  await box.click();
  await page.keyboard.type("/piano");
  const dialog = page.getByRole("dialog", { name: "Explore Fluid" });
  const search = dialog.getByRole("searchbox");
  await expect(search).toHaveValue("piano");
  await expect(search).toBeFocused();
  await expect(button(page, "Four on the floor")).toBeVisible();
  await expect(button(page, "Vaporwave")).toBeVisible();
  await search.press("ArrowDown");
  await expect(button(page, "Piano")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(search).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(box).toBeFocused();
  await expect(box).toHaveValue("");
  await box.fill("/piano");
  await expect(search).toHaveValue("piano");
  await search.press("Enter");
  await expect(box).toHaveValue("Add a piano");
  await expect(box).toBeFocused();
  expect(seen).toHaveLength(0);
});

test("dragging across a picked title selects text without opening the copy editor", async ({ page }) => {
  await page.goto("/fluid");
  await send(page, "Add a hero; then change the headline to Opening evening");
  const title = section(page, "hero").getByRole("heading");
  await expect(title).toHaveText("Opening evening");
  await page.getByRole("button", { name: /^Pick a section\b/ }).click();
  await page.getByLabel("Choose a section").selectOption("hero");
  await expect(section(page, "hero")).toHaveAttribute("data-picked", "true");
  await title.scrollIntoViewIfNeeded();
  const bounds = await title.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const { x, y, width, height } = range.getClientRects()[0];
    return { x, y, width, height };
  });
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(bounds.x + 3, y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width - 4, y, { steps: 6 });
  await page.mouse.up();
  await expect
    .poll(() => page.evaluate(() => window.getSelection()?.toString().trim().length ?? 0))
    .toBeGreaterThan(2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "Edit text").click();
  await expect(page.getByRole("dialog", { name: "Edit section text" })).toBeVisible();
});

test("a section picked and removed before the next paint leaves keyboard focus on Undo", async ({ page }) => {
  const start = new Date("2026-12-15T12:00:00Z");
  await page.clock.install({ time: start });
  await page.goto("/fluid");
  await send(page, "Add a hero; then add a contact form");
  await page.getByRole("button", { name: /^Pick a section\b/ }).click();
  await page.clock.pauseAt(new Date(start.getTime() + 60_000));
  await page.getByLabel("Choose a section").selectOption("form");
  await expect(field(page)).toBeFocused();
  await button(page, "Remove section").press("Enter");
  await expect(section(page, "form")).toHaveCount(0);
  await page.clock.runFor(80);
  await expect(button(page, "Undo")).toBeFocused();
});

test("Undo restores a removed contact form in memory without saving entries or filling a new form", async ({
  page,
}) => {
  const bodies: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/fluid/")) bodies.push(request.postData() ?? "");
  });
  await page.goto("/fluid");
  await send(page, "Add a hero; then add a contact form");
  const form = section(page, "form");
  const message = form.getByLabel("Message", { exact: true });
  const email = form.getByLabel("Email", { exact: true });
  await message.fill("private-letter-817");
  await email.fill("draft-817@");
  await page.getByRole("button", { name: /^Pick a section\b/ }).click();
  await page.getByLabel("Choose a section").selectOption("form");
  await button(page, "Remove section").focus();
  await page.keyboard.press("Enter");
  await expect(form).toHaveCount(0);
  await expect(button(page, "Undo")).toBeFocused();
  await send(page, "Add a contact form");
  await expect(message).toHaveValue("");
  await expect(email).toHaveValue("");
  await button(page, "Undo").click();
  await expect(form).toHaveCount(0);
  await button(page, "Undo").click();
  await expect(message).toHaveValue("private-letter-817");
  await expect(email).toHaveValue("draft-817@");
  await button(page, "Redo").click();
  await expect(form).toHaveCount(0);
  await button(page, "Undo").click();
  await expect(message).toHaveValue("private-letter-817");
  const drafts = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open("fluid");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const req = db.transaction("drafts").objectStore("drafts").getAll();
          req.onsuccess = () => resolve(JSON.stringify(req.result));
          req.onerror = () => reject(req.error);
          db.close();
        };
      }),
  );
  expect(drafts).toContain("Add a contact form");
  expect([drafts, ...bodies].join("")).not.toMatch(/draft-817@|private-letter-817/);
  await form.getByLabel("Your name").fill("Test");
  await email.fill("test@example.org");
  await form.getByRole("button", { name: "Preview message" }).click();
  await expect(message).toHaveValue("");
  await expect(email).toHaveValue("");
});

test("Explore stays inside a panned visual viewport when a soft keyboard covers the layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/fluid");
  const box = field(page);
  await expect(box).toBeEditable();
  await box.fill("/piano");
  const dialog = page.getByRole("dialog", { name: "Explore Fluid" });
  const search = dialog.getByRole("searchbox");
  await expect(search).toBeFocused();
  for (const [height, offsetTop] of [
    [354, 61],
    [258, 135],
    [844, 0],
  ]) {
    await page.evaluate(
      ({ height, offsetTop }) => {
        const viewport = window.visualViewport!;
        Object.defineProperties(viewport, {
          height: { configurable: true, value: height },
          offsetTop: { configurable: true, value: offsetTop },
        });
        viewport.dispatchEvent(new Event("resize"));
      },
      { height, offsetTop },
    );
    const within = async (node: typeof search) => {
      const rect = await node.boundingBox();
      return !!rect && rect.y >= offsetTop && rect.y + rect.height <= height + offsetTop + 1;
    };
    await expect.poll(() => within(dialog)).toBe(true);
    await expect.poll(() => within(search)).toBe(true);
    await expect(search).toHaveValue("piano");
    await expect(search).toBeFocused();
    expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await search.press("Enter");
  await expect(box).toHaveValue("Add a piano");
});

test("both changes remain reachable after jumping to the first updated section", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/fluid");
  await send(page, "Add a hero");
  await send(page, "Add a product grid, then add a coupon");
  const changes = page.getByRole("group", { name: "Latest changes" });
  const products = changes.getByRole("button", { name: /Added product grid/ });
  const coupon = changes.getByRole("button", { name: /Added coupon/ });
  await products.click();
  await expect(section(page, "products")).toHaveAttribute("data-picked", "true");
  await expect(coupon).toBeInViewport();
  await coupon.focus();
  await page.keyboard.press("Enter");
  await expect(section(page, "coupon")).toHaveAttribute("data-picked", "true");
  await expect(products).toBeInViewport();
  await expect(coupon).toBeInViewport();
  await field(page).fill("Make the text bigger");
  await expect(changes).toHaveCount(0);
});
