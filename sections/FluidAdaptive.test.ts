import { expect, test, type Page } from "@playwright/test";
import { styles } from "../lib/fluid/design";
import { direction, styleNames } from "../lib/fluid/directions";

const composer = (page: Page) => page.locator(".fluid-composer textarea");
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const section = (page: Page, kind: string) => page.locator("[data-part=" + kind + "]");
async function prompt(page: Page, text: string) {
  const box = composer(page);
  await box.fill(text);
  await box.press("Enter");
  await expect(box, text).toHaveValue("");
  await expect(page.getByRole("button", { name: "Send prompt", exact: true })).toBeVisible();
}

test("change the interface with unfinished work, without sending a private task or a model request", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  await page.goto("/fluid");
  await prompt(page, "Try the task demo");
  const workspace = section(page, "workspace");
  const task = page.getByLabel("New task", { exact: true });
  const pending = "Check the power supply";
  const added = "Light the plaza";
  await task.fill(added);
  await task.press("Enter");
  await task.fill(pending);
  await press(page, "Complete " + added);
  await composer(page).fill("Switch to calendar view");
  await expect(workspace.locator(".fw")).toHaveAttribute("data-view", "calendar");
  await expect(task).toHaveValue(pending);
  await composer(page).fill("");
  await expect(workspace.locator(".fw")).toHaveAttribute("data-view", "board");
  await prompt(page, "Switch to calendar view");
  await prompt(page, "Use the Bauhaus theme");
  await page.setViewportSize({ width: 390, height: 755 });
  await prompt(page, "Show as a list");
  await prompt(page, "Make it compact");
  await expect(workspace).toHaveAttribute("data-density", "compact");
  await expect(workspace.locator(".fw")).toHaveAttribute("data-view", "list");
  const done = page.getByRole("button", { name: "Complete " + added, exact: true });
  await expect(done).toHaveAttribute("aria-pressed", "true");
  await prompt(page, "Hide completed tasks");
  await expect(done).toHaveCount(0);
  await press(page, "All tasks");
  await expect(done).toHaveAttribute("aria-pressed", "true");
  await prompt(page, "Add a navbar");
  await prompt(page, "Remove the live workspace");
  await expect(workspace).toHaveCount(0);
  await press(page, "Undo");
  await expect(task).toHaveValue(pending);
  await expect(done).toHaveAttribute("aria-pressed", "true");
  const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  expect(stored).not.toContain(added);
  expect(stored).not.toContain(pending);
  expect(calls).toEqual([]);
});

test("an existing bag follows a new checkout, independent of its layout", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  await page.goto("/fluid");
  await prompt(page, "Add a product grid");
  await press(page, "Add to bag · Wave study");
  await prompt(page, "Add a coupon");
  await press(page, "Reveal code");
  await press(page, "Apply to bag");
  const products = section(page, "products"),
    checkout = section(page, "checkout");
  await expect(products).toContainText("$20.40");
  await prompt(page, "Add a checkout preview");
  await press(page, "View bag");
  await expect(checkout).toBeFocused();
  await expect(checkout).toContainText("$20.40");
  await expect(checkout.locator("[data-source-row]")).toHaveCount(1);
  await expect(checkout).not.toContainText("Red bloom");
  await press(page, "Increase checkout Wave study");
  await expect(products).toContainText("$40.80");
  await prompt(page, "Show checkout as a register");
  await expect(checkout.locator(".fx")).toHaveAttribute("data-mode", "register");
  await expect(checkout).toContainText("$40.80");
  await prompt(page, "Make the product grid variant list");
  await expect(products).toContainText("Shopping bag · 2 items");
  await products.getByText("Clear", { exact: true }).click();
  await expect(checkout).toContainText("0 items");
  await expect(checkout.getByRole("button", { name: "Preview order" })).toBeDisabled();
  await expect(checkout).not.toContainText("$0.00");
  await press(page, "Browse products");
  await expect(products).toBeFocused();
  await press(page, "Add to bag · Red bloom");
  await press(page, "Add to bag · Wave study");
  await press(page, "View bag");
  await page.getByRole("button", { name: "Decrease checkout Wave study" }).press("Enter");
  await expect(page.getByRole("button", { name: "Decrease checkout Red bloom" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Browse products" })).toBeFocused();
  await page.keyboard.press("Enter");
  await press(page, "Add to bag · Red bloom");
  await prompt(page, "Duplicate the product grid");
  await expect(products).toHaveCount(2);
  await expect(products.first()).toContainText("Shopping bag · 1 item");
  await expect(products.last()).toContainText("Shopping bag · 0 items");
  await press(page, "Undo");
  await expect(checkout).toContainText("$30.60");
  expect(calls).toEqual([]);
});

test("a move in a light puzzle survives a new view, a theme and undo", async ({ page }) => {
  await page.goto("/fluid");
  await prompt(page, "Add a light switch puzzle");
  const game = section(page, "lights");
  const pattern = () =>
    game
      .locator(".fp-lights button")
      .evaluateAll((nodes) => nodes.map((b) => b.getAttribute("aria-pressed")));
  await expect(game.locator(".fp-lights button")).toHaveCount(16);
  const before = await pattern();
  await press(page, "Light 6");
  const after = await pattern();
  expect(after).toHaveLength(16);
  expect(after.filter((v, i) => v !== before[i])).toHaveLength(5);
  await prompt(page, "Make the light switch puzzle variant sparks");
  await expect(game.locator(".fp-sparks")).toBeVisible();
  await prompt(page, "Use the Swiss grid theme");
  await expect(game).toContainText("1 move");
  expect(await pattern()).toEqual(after);
  await press(page, "Undo");
  await press(page, "Undo");
  await expect(game.locator(".fp-tiles")).toBeVisible();
  expect(await pattern()).toEqual(after);
});

test("a 90s restyle keeps the visitor's page and guestbook draft without a model request", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.goto("/fluid");
  await prompt(page, "add navbar");
  await prompt(page, "add a sidebar");
  await prompt(page, "Add a guestbook");
  const message = section(page, "guestbook").locator("textarea").first();
  await message.fill("Save my place");
  await prompt(page, "Make it 90s");
  await expect(page.locator(".fd-page")).toHaveAttribute("data-style", "orbital");
  await expect(section(page, "navbar")).toHaveCount(1);
  await expect(section(page, "sidebar")).toHaveCount(1);
  await expect(message).toHaveValue("Save my place");
  await prompt(page, "Make this feel more minimalist");
  await expect(page.locator(".fd-page")).toHaveAttribute("data-style", "index");
  await expect(message).toHaveValue("Save my place");
  await press(page, "Undo");
  await expect(page.locator(".fd-page")).toHaveAttribute("data-style", "orbital");
  await expect(message).toHaveValue("Save my place");
  expect(requests).toEqual([]);
});

test("private writing survives layout previews, sidebar changes and section moves", async ({ page }) => {
  await page.goto("/fluid");
  await prompt(page, "Add a writing desk");
  const text = "A working manuscript stays right here.";
  const field = page.getByLabel("Private draft", { exact: true });
  await field.fill(text);
  await composer(page).fill("Make the writing desk variant split");
  await expect(section(page, "writing").locator(".fs-preview")).toHaveText(text);
  await composer(page).press("Escape");
  await expect(section(page, "writing").locator(".fs-preview")).toHaveCount(0);
  await expect(field).toHaveValue(text);
  await prompt(page, "Make the writing desk variant split");
  await prompt(page, "Add a sidebar");
  await expect(field).toHaveValue(text);
  await prompt(page, "Add a gallery");
  await prompt(page, "Move the writing desk after the gallery");
  await expect(field).toHaveValue(text);
  await prompt(page, "Make the writing desk variant focus");
  await expect(field).toHaveValue(text);
  await prompt(page, "Duplicate the writing desk");
  await expect(field).toHaveCount(2);
  await expect(field.first()).toHaveValue(text);
  await expect(field.last()).toHaveValue("");
});

test("change working tools in place without resetting a total, the running clock or beat pattern", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await page.goto("/fluid");
  await prompt(page, "Add a calculator");
  const calc = section(page, "calculator");
  const key = (name: string) => calc.getByRole("button", { name, exact: true }).click();
  await key("7");
  await key("×");
  await prompt(page, "Make the calculator variant pocket");
  await expect(calc).toHaveAttribute("data-variant", "pocket");
  await key("6");
  await key("=");
  await expect(calc.locator("output")).toContainText("42");
  await prompt(page, "Add a stopwatch");
  const watch = section(page, "stopwatch");
  await watch.getByRole("button", { name: "Start", exact: true }).click();
  await expect(watch.getByRole("timer")).not.toHaveText("00:00.0");
  await prompt(page, "Make the stopwatch variant dial");
  await expect(watch.locator(".fv-dial")).toBeVisible();
  await watch.getByRole("button", { name: "Lap", exact: true }).click();
  await prompt(page, "Make the stopwatch variant splits");
  await watch.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(watch).toContainText("Lap 1");
  await prompt(page, "Add a drum machine");
  const machine = section(page, "sequencer");
  const beat = machine.locator(".fx-seq button").first();
  const value = await beat.getAttribute("aria-pressed");
  await beat.click();
  await prompt(page, "Make the drum machine variant lanes");
  await expect(machine).toHaveAttribute("data-variant", "lanes");
  await prompt(page, "Use the Hot Key theme");
  await expect(beat).toHaveAttribute("aria-pressed", value === "true" ? "false" : "true");
  await expect(calc.locator("output")).toContainText("42");
  await expect(watch).toContainText("Lap 1");
  expect(calls).toEqual([]);
});

test("change data displays while filtering and sorting, then select another point in its new view", async ({
  page,
}) => {
  await page.goto("/fluid");
  await prompt(page, "Add a table");
  const table = section(page, "table");
  await table.getByRole("button", { name: "Name", exact: true }).click();
  const first = await table.locator("tbody tr td").first().textContent();
  await table.locator("input").fill(first!.slice(0, 3));
  await prompt(page, "Make the table variant cards");
  await expect(table.locator("input")).toHaveValue(first!.slice(0, 3));
  await expect(table.locator("li h3").first()).toHaveText(first!);
  await table.locator("input").clear();
  await expect(table.locator("li h3").first()).toHaveText(first!);
  await prompt(page, "Add a line chart");
  const chart = section(page, "trend");
  const second = chart.getByRole("button").nth(1);
  await second.click();
  await prompt(page, "Make the line chart variant columns");
  await expect(chart.getByRole("img")).toBeVisible();
  await expect(chart.locator("svg line").nth(1)).toHaveAttribute("stroke", "var(--strong)");
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await chart.getByRole("button").first().click();
  await expect(second).toHaveAttribute("aria-pressed", "false");
});

test("try a suggested change, then cancel or apply it without losing unfinished work", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    requests.push(r.request().url());
    return r.abort();
  });
  await page.goto("/fluid");
  await prompt(page, "Try the task demo");
  const workspace = section(page, "workspace").locator(".fw");
  const task = page.getByLabel("New task", { exact: true });
  await task.fill("Send the parking passes");
  await press(page, "Switch to calendar view");
  await expect(workspace).toHaveAttribute("data-view", "calendar");
  await expect(page.locator(".fluid-stage")).toHaveAttribute("inert", "");
  await expect(task).toHaveValue("Send the parking passes");
  await press(page, "Cancel preview");
  await expect(workspace).toHaveAttribute("data-view", "board");
  await expect(composer(page)).toHaveValue("");
  await page.setViewportSize({ width: 360, height: 740 });
  await press(page, "Switch to calendar view");
  await press(page, "Apply preview");
  await expect(composer(page)).toHaveValue("");
  await expect(workspace).toHaveAttribute("data-view", "calendar");
  await expect(page.locator(".fluid-stage")).not.toHaveAttribute("inert", "");
  await expect(task).toHaveValue("Send the parking passes");
  await task.press("Enter");
  await press(page, "Show as a list");
  await expect(workspace).toHaveAttribute("data-view", "list");
  await composer(page).press("Escape");
  await expect(workspace).toHaveAttribute("data-view", "calendar");
  await expect(page.getByRole("button", { name: "Complete Send the parking passes" })).toBeVisible();
  await press(page, "Undo");
  await expect(workspace).toHaveAttribute("data-view", "board");
  await expect(page.getByRole("button", { name: "Complete Send the parking passes" })).toBeVisible();
  expect(requests).toEqual([]);
});

test("a broad search pages through the complete catalog without losing keyboard position", async ({
  page,
}) => {
  await page.goto("/fluid");
  await press(page, "Fluid · Explore ideas and elements");
  const modal = page.getByRole("dialog", { name: "Explore Fluid" });
  const search = modal.getByRole("searchbox");
  await search.fill("a");
  const results = modal.locator(".fluid-browser button");
  await expect(results).toHaveCount(61);
  const more = modal.getByRole("button", { name: /Show more results/ });
  await more.press("Enter");
  await expect(results).toHaveCount(121);
  await expect(results.nth(60)).toBeFocused();
  await search.fill("clock");
  await expect(results.first()).toBeVisible();
  await search.fill("a");
  await expect(results).toHaveCount(61);
  await search.fill("live workspace calendar");
  await search.press("Enter");
  await expect(composer(page)).toHaveValue("Add a live workspace in calendar view");
});

test("Explore offers tools in different views, then changes the existing section with no duplicates", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    requests.push(r.request().url());
    return r.abort();
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/fluid");
  const modal = page.getByRole("dialog", { name: "Explore Fluid" });
  const box = composer(page);
  await press(page, "Fluid · Explore ideas and elements");
  await press(page, "Elements");
  await press(page, "Variants");
  const previews = modal.locator("[data-preview=variants]");
  await expect(previews).toHaveCount(907);
  await expect(previews.first()).toHaveCSS("background-image", /variants-0\.webp/);
  await expect(previews.last()).toHaveCSS("background-image", "none");
  await modal.locator(".fluid-browser button").last().focus();
  await expect(previews.last()).toBeInViewport();
  await expect(previews.last()).toHaveCSS("background-image", /variants-75\.webp/);
  await expect(modal.getByRole("button", { name: "Button · Jump" })).toBeDisabled();
  await expect.poll(() => modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await modal.getByRole("searchbox").fill("live workspace list");
  await modal.getByRole("searchbox").press("Enter");
  await expect(box).toHaveValue("Add a live workspace in list view");
  await box.press("Enter");
  const work = section(page, "workspace");
  await expect(work.locator(".fw")).toHaveAttribute("data-view", "list");
  const task = page.getByLabel("New task", { exact: true });
  await task.fill("Check the guest list");
  await press(page, "Explore elements and styles");
  await press(page, "Variants");
  const groups = modal.getByRole("combobox", { name: "Filter variants by group" });
  await groups.selectOption("On this page");
  await expect(modal.locator("[data-preview=variants]")).toHaveCount(3);
  await press(page, "Live workspace · Calendar");
  await expect(work.locator(".fw")).toHaveAttribute("data-view", "calendar");
  await press(page, "Apply preview");
  await expect(work).toHaveCount(1);
  await expect(task).toHaveValue("Check the guest list");
  await press(page, "Explore elements and styles");
  await press(page, "Covers");
  await expect(modal.locator("[data-preview=covers]")).toHaveCount(75);
  await modal.getByRole("combobox", { name: "Filter covers by group" }).selectOption("Editorial");
  await press(page, "Open book");
  await expect(box).toHaveValue("Add a hero section in open book view");
  await box.press("Enter");
  await expect(page.locator(".fd-hero")).toHaveAttribute("data-layout", "folio");
  await press(page, "Explore elements and styles");
  await press(page, "Themes");
  await modal.getByRole("combobox", { name: "Filter themes by group" }).selectOption("Work & time");
  await expect(modal.locator("[data-preview=themes]").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(task).toHaveValue("Check the guest list");
  expect(requests).toEqual([]);
});

test("a replacement starts empty, while undo and a newly linked ticket restore the right selection", async ({
  page,
}) => {
  await page.route("**/api/fluid/**", (r) => r.abort());
  await page.goto("/fluid");
  await prompt(page, "Add a navbar");
  await prompt(page, "Add a product grid");
  const grid = section(page, "products");
  await press(page, "Add to bag · Wave study");
  await prompt(page, "Remove the product grid");
  await expect(grid).toHaveCount(0);
  await prompt(page, "Add a product grid");
  await expect(grid).toContainText("Shopping bag · 0 items");
  await press(page, "Add to bag · Red bloom");
  await press(page, "Undo");
  await expect(grid).toHaveCount(0);
  await press(page, "Undo");
  await expect(grid).toContainText("Shopping bag · 1 item");
  await expect(grid.locator(".fx-number")).toHaveText("$24.00");
  await prompt(page, "Add a seat picker");
  await press(page, "Seat A1");
  await prompt(page, "Add an event ticket");
  const seats = section(page, "ticket").locator("dd[aria-live]");
  await expect(seats).toHaveText("A1");
  await prompt(page, "Make the seat picker variant pods");
  await press(page, "Seat B2");
  await expect(seats).toHaveText("A1, B2");
  await prompt(page, "Make the event ticket variant wallet");
  await expect(seats).toHaveText("A1, B2");
  await prompt(page, "Remove the seat picker");
  await expect(seats).toHaveCount(0);
  await prompt(page, "Add a seat picker");
  await expect(seats).toHaveText("Select seats");
  await press(page, "Undo");
  await press(page, "Undo");
  await expect(seats).toHaveText("A1, B2");
});

test("adjust reading comfort, focus on one task, and follow it onto the calendar", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/fluid");
  await prompt(page, "Try the task demo");
  const box = page.getByLabel("New task", { exact: true });
  const title = "Lay out the maps";
  await box.fill(title);
  await box.press("Enter");
  const current = section(page, "workspace").locator(".fw-task[data-current=true]");
  await expect(current).toContainText(title);
  await prompt(page, "Show one task at a time");
  await expect(page.locator(".fw-focus")).toContainText(title);
  const size = () => box.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const before = await size();
  await prompt(page, "Make it easier to read");
  await expect.poll(size).toBeGreaterThan(before);
  await expect(current).toContainText(title);
  await composer(page).fill("Show my tasks on a calendar");
  await expect(page.locator(".fluid-live-preview")).toBeVisible();
  await expect(page.locator(".fw-lane").first()).toContainText(title);
  await press(page, "Apply preview");
  await expect(page.locator(".fw-lane").first()).toContainText(title);
  await expect(page.getByRole("button", { name: "Mine", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await press(page, "Complete " + title);
  await prompt(page, "Switch to the kanban board");
  await expect(page.locator(".fw-lane").last()).toContainText(title);
  await expect(current).toContainText(title);
  await expect(page.locator(".fd-page")).toHaveJSProperty("scrollWidth", 375);
});

test("switch pricing periods and layouts without losing a selected plan", async ({ page }) => {
  await page.goto("/fluid");
  await prompt(page, "Add a pricing table");
  const plans = section(page, "pricing");
  await press(page, "Choose Studio");
  const chosen = plans.locator(".fd-plans>div").filter({ hasText: "Studio" });
  await expect(chosen).toContainText("24 / month");
  await prompt(page, "Make the pricing table variant annual");
  await expect(chosen).toContainText("288 / year");
  await expect(chosen.getByRole("button", { name: "Selected" })).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 320, height: 690 });
  await press(page, "Monthly");
  await expect(chosen).toContainText("24 / month");
  await press(page, "Annually");
  await expect(chosen).toContainText("288 / year");
  await prompt(page, "Make the pricing table variant monthly");
  await expect(chosen).toContainText("24 / month");
  await expect(chosen.getByRole("button", { name: "Selected" })).toHaveAttribute("aria-pressed", "true");
});

test("a moved task keeps keyboard focus through completion, reassignment and restore", async ({
  page,
  browserName,
}) => {
  await page.goto("/fluid");
  await prompt(page, "Try the task demo");
  const check = page.getByRole("button", { name: "Complete Test the lanterns", exact: true });
  await check.focus();
  await check.press("Space");
  await expect(check).toHaveAttribute("aria-pressed", "true");
  await expect(check).toBeFocused();
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  const card = page.locator(".fw-task").filter({ has: check });
  const title = card.locator(".fw-task-name");
  await expect(title).toBeFocused();
  await page.keyboard.press("Enter");
  const status = card.getByRole("combobox", { name: "Status" });
  await status.focus();
  await status.selectOption({ label: "Active" });
  await expect(status).toBeFocused();
  await expect(card).toHaveAttribute("data-stage", "1");
  await card.getByRole("button", { name: "Close", exact: true }).press("Enter");
  await expect(title).toBeFocused();
  await page.keyboard.press("Enter");
  await card.getByRole("button", { name: "Archive" }).press("Enter");
  const restore = page.getByRole("button", { name: "Restore last archived" });
  await expect(restore).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(title).toBeFocused();
});

test("Explore opens a local app where a visitor can try a layout without exposing their draft", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  await page.goto("/fluid");
  await press(page, "Fluid · Explore ideas and elements");
  await page.getByRole("combobox", { name: "Filter ideas by group" }).selectOption("Live apps");
  await press(page, "A quiet draft");
  await expect(composer(page)).toHaveValue("Open a writing desk");
  await composer(page).press("Enter");
  const text = "A visitor typing in the middle of a sentence";
  const draft = page.getByLabel("Private draft");
  await draft.fill(text);
  await press(page, "Switch to split view");
  await expect(section(page, "writing")).toHaveAttribute("data-variant", "split");
  await press(page, "Cancel preview");
  await expect(draft).toHaveValue(text);
  await press(page, "Switch to focus view");
  await press(page, "Apply preview");
  await expect(section(page, "writing")).toHaveAttribute("data-variant", "focus");
  await expect(draft).toHaveValue(text);
  await press(page, "Minimize prompt");
  await expect(page.locator(".fd-experiment")).toBeHidden();
  await draft.fill(text + "...");
  await expect(draft).toHaveValue(text + "...");
  await press(page, "Edit");
  await expect(composer(page)).toBeFocused();
  // Return to the document before the next paint, like a fast key or a
  // tap on a slow device. A queued prompt focus would undo that action.
  const focused = await draft.evaluate(async (el) => {
    document.querySelector<HTMLButtonElement>(".fluid-minimize")!.click();
    el.focus();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    return document.activeElement === el;
  });
  expect(focused).toBe(true);
  await page.keyboard.press("!");
  await expect(draft).toHaveValue(text + "...!");
  expect(calls).toEqual([]);
});

test("asking for the active view locates it and leaves Undo for the last real edit", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await page.goto("/fluid");
  await prompt(page, "Open a spirograph");
  await prompt(page, "Add a guestbook");
  const message = section(page, "guestbook").locator("textarea").first();
  await message.fill("Keep this note");
  const graph = section(page, "spirograph").locator(".fx");
  await prompt(page, "Make the spirograph variant inside");
  await expect(graph).toHaveAttribute("data-mode", "inside");
  await prompt(page, "Make the spirograph variant rosette");
  await expect(graph).toHaveAttribute("data-mode", "rosette");
  await message.scrollIntoViewIfNeeded();
  await prompt(page, "Make the spirograph variant rosette");
  await expect(page.getByRole("status").filter({ hasText: "Already using Rosette view." })).toBeVisible();
  await expect(graph).toBeInViewport();
  await expect(message).toHaveValue("Keep this note");
  await press(page, "Undo");
  await expect(graph).toHaveAttribute("data-mode", "inside");
  await expect(message).toHaveValue("Keep this note");
  await expect(page.locator(".fluid-editor [role=alert]")).toBeEmpty();
  expect(calls).toEqual([]);
});

test("a shared workspace opens clean and follows a visitor's view into their own copy", async ({ page }) => {
  const design = {
    version: 1,
    edition: "atlas",
    name: "Shared project",
    theme: { style: "studio" },
    parts: [
      {
        id: "workspace",
        version: 1,
        kind: "workspace",
        title: "Backstage",
        settings: { variant: "board", measure: "hours", breakdown: "owner" },
        items: [{ title: "Check lights", tag: "Planned", text: "Owner: You", meta: "Tue · 1 h" }],
      },
    ],
  };
  const route = "/fluid/s/" + "3".repeat(32);
  const writes: string[] = [];
  await page.route("**/api/fluid/**", (request) => {
    if (request.request().method() === "GET") return request.fulfill({ json: { design } });
    writes.push(request.request().url());
    return request.abort();
  });
  await page.goto(route);
  const work = page.locator(".fw");
  await expect(work).toHaveAttribute("data-view", "board");
  await expect(page.locator(".fd-experiment")).toBeHidden();
  const hours = page.getByRole("textbox", { name: "Hours for Check lights" });
  await expect(hours).toHaveValue("1");
  await hours.fill("4.75");
  await press(page, "Complete Check lights");
  await expect(page.getByRole("button", { name: "You, 4.75 h of 4.75 h complete" })).toBeVisible();
  await press(page, "Calendar");
  await expect(work).toHaveAttribute("data-view", "calendar");
  const input = page.getByLabel("New task", { exact: true });
  await input.fill("Temporary visitor note");
  await press(page, "Remix");
  await prompt(page, "Make it compact");
  await expect(page).toHaveURL(/\/fluid$/);
  await expect(work).toHaveAttribute("data-view", "calendar");
  await expect(input).toHaveValue("Temporary visitor note");
  await expect(hours).toHaveValue("4.75");
  const toggle = page.getByRole("button", { name: "Complete Check lights" });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.goto(route);
  await expect(work).toHaveAttribute("data-view", "board");
  await expect(input).toHaveValue("");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(hours).toHaveValue("1");
  expect(writes).toEqual([]);
});

test("console titles retain their ink when the theme adds a pattern to the banner", async ({ page }) => {
  await page.goto("/fluid");
  await prompt(page, "Add a pricing table");
  for (const style of styles.filter((style) => direction(style)?.treatment === "console")) {
    await prompt(page, "Use the " + styleNames[style] + " theme");
    await expect(page.locator(".fd-page")).toHaveAttribute("data-style", style);
    const pair = await section(page, "pricing")
      .locator("h1")
      .evaluate((node) => {
        // A decorative gradient can make text invisible while preventing an
        // automated checker from deciding what the underlying color is.
        for (let p: Element | null = node; p; p = p.parentElement) {
          const bg = getComputedStyle(p).backgroundColor;
          if (bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") return [getComputedStyle(node).color, bg];
        }
        return [getComputedStyle(node).color, "rgb(255, 255, 255)"];
      });
    expect(pair[0], style).not.toEqual(pair[1]);
  }
});

test("asking for a chart uses the current task data and the bars stay interactive", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await page.goto("/fluid");
  await prompt(page, "Try the task demo");
  const task = page.getByLabel("New task", { exact: true });
  await task.fill("Set up the check-in desk");
  await task.press("Enter");
  await press(page, "Show team workload");
  await expect(page.locator(".fw-summary")).toBeVisible();
  await press(page, "Cancel preview");
  await expect(page.locator(".fw-summary")).toHaveCount(0);
  await prompt(page, "Show team workload");
  const chart = page.getByRole("group", { name: "Workload chart" });
  const bars = chart.getByRole("button");
  await expect(bars).toHaveCount(4);
  await press(page, "You, 1 of 3 complete");
  await expect(page.locator(".fw-task")).toHaveCount(3);
  await press(page, "Complete Set up the check-in desk");
  await expect(chart.getByRole("button", { name: "You, 2 of 3 complete" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator(".fw-task-name").filter({ hasText: "Set up the check-in desk" }).click();
  await page.getByRole("combobox", { name: "Owner", exact: true }).selectOption({ label: "Ira" });
  await expect(chart.getByRole("button", { name: "Ira, 2 of 3 complete" })).toBeVisible();
  await expect(page.locator(".fw-task")).toHaveCount(2);
  await press(page, "All tasks");
  await prompt(page, "Chart tasks by day");
  await expect(bars).toHaveCount(7);
  await expect(chart.getByRole("button", { name: "Mon, 2 of 2 complete" })).toBeVisible();
  await page.getByRole("combobox", { name: "Due", exact: true }).selectOption("5");
  await expect(chart.getByRole("button", { name: "Sat, 1 of 2 complete" })).toBeVisible();
  await prompt(page, "Switch to dark mode");
  await page.getByRole("combobox", { name: "Group workload" }).selectOption("status");
  await expect(chart.getByRole("button", { name: "Done, 3 of 3 complete" })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 654 });
  await prompt(page, "Switch to list view");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "list");
  await expect.poll(() => chart.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await press(page, "Toggle workload chart");
  await expect(chart).toHaveCount(0);
  await press(page, "Undo");
  await expect(chart.getByRole("button", { name: "Done, 3 of 3 complete" })).toBeVisible();
  await prompt(page, "Hide workload chart");
  await expect(chart).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Complete Set up the check-in desk" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(calls).toEqual([]);
});

test("a pixel sketch keeps its full resolution across narrow and wide editing", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/fluid");
  await prompt(page, "Open a pixel editor");
  const pixel = section(page, "pixelart");
  const cells = pixel.locator("[data-cell]");
  const area = pixel.getByRole("button", { name: "Edit top left pixels" });
  await area.press("Enter");
  await expect(cells).toHaveCount(64);
  const first = pixel.locator('[data-cell="0"]');
  await expect(first).toBeFocused();
  await expect(first).toHaveAccessibleName(/empty/i);
  await first.press("Space");
  await expect(first).not.toHaveAccessibleName(/empty/i);
  await expect.poll(async () => (await first.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(24);
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
  await expect(pixel.locator('[data-cell="8"]')).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(pixel.locator('[data-cell="7"]')).toBeFocused();
  await press(page, "Full drawing");
  await expect(area).toBeFocused();
  await press(page, "Edit bottom right pixels");
  await pixel.locator('[data-cell="255"]').click();
  await page.setViewportSize({ width: 1280, height: 940 });
  await expect(cells).toHaveCount(256);
  await expect(first).not.toHaveAccessibleName(/empty/i);
  await expect(cells.last()).not.toHaveAccessibleName(/empty/i);
  await prompt(page, "Switch to flipbook view");
  await expect(cells).toHaveCount(144);
  await prompt(page, "Switch to sprite view");
  await expect(cells).toHaveCount(256);
  await expect(first).not.toHaveAccessibleName(/empty/i);
  await expect(cells.last()).not.toHaveAccessibleName(/empty/i);
});

test("scale settings survive switching a keyboard to staff notation and back", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/fluid");
  await prompt(page, "Open a scale explorer");
  const tool = section(page, "scales");
  const black = tool.locator(".snd-keys button[data-black=true]");
  await expect(black.first()).toBeVisible();
  const rectangles = await black.evaluateAll((keys) =>
    keys.map((key) => key.getBoundingClientRect().toJSON()),
  );
  for (const [i, rect] of rectangles.entries()) {
    expect(rect.width).toBeGreaterThanOrEqual(24);
    if (i) expect(rect.x).toBeGreaterThanOrEqual(rectangles[i - 1].right - 0.5);
  }
  const root = tool.getByRole("combobox", { name: "Root", exact: true });
  await root.selectOption({ label: "F" });
  const scale = tool.getByRole("combobox", { name: "Scale", exact: true });
  await scale.selectOption({ index: 1 });
  const info = tool.locator("p[role=status]");
  const notes = await info.innerText();
  expect(notes).toMatch(/^F /);
  await black.first().press("Space");
  const keys = tool.locator(".snd-keys button");
  const count = await keys.count();
  await page.setViewportSize({ width: 240, height: 740 });
  await expect(keys).toHaveCount(count);
  const aligned = await keys.evaluateAll((notes) =>
    notes.every((note) => {
      const r = note.getBoundingClientRect();
      const otherNotes = notes.filter(
        (other) => other !== note && other.getAttribute("data-black") === note.getAttribute("data-black"),
      );
      return (
        r.width >= 24 &&
        r.height >= 24 &&
        r.left >= 0 &&
        r.right <= innerWidth &&
        !otherNotes.some((other) => {
          const bounds = other.getBoundingClientRect();
          return (
            Math.min(r.right, bounds.right) - Math.max(r.left, bounds.left) > 0.5 &&
            Math.min(r.bottom, bounds.bottom) - Math.max(r.top, bounds.top) > 0.5
          );
        })
      );
    }),
  );
  expect(aligned).toBe(true);
  await expect(black.first()).toBeFocused();
  await page.setViewportSize({ width: 320, height: 760 });
  await prompt(page, "Switch to staff view");
  await expect(black).toHaveCount(0);
  await expect(info).toHaveText(notes);
  await prompt(page, "Switch to keyboard view");
  await expect(black.first()).toBeVisible();
  await expect(info).toHaveText(notes);
});

test("applying a preview keeps the new view on screen and leaves the next click available", async ({
  page,
}) => {
  await page.goto("/fluid");
  await prompt(page, "Try the task demo");
  const app = page.locator(".fw");
  await expect(app).toHaveAttribute("data-view", "board");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await press(page, "Switch to calendar view");
  await expect(app).toHaveAttribute("data-view", "calendar");
  await app.evaluate((el) => {
    new MutationObserver((entries) => {
      if (entries.some((e) => e.oldValue === "board")) el.setAttribute("data-rewound", "true");
    }).observe(el, { attributeFilter: ["data-view"], attributeOldValue: true });
  });
  await press(page, "Apply preview");
  await expect(page.locator(".fluid-stage")).not.toHaveAttribute("inert", "");
  await expect(app).toHaveAttribute("data-view", "calendar");
  await expect(app).not.toHaveAttribute("data-rewound", "true");
  await press(page, "Toggle workload chart");
  await expect(page.getByRole("group", { name: "Workload chart" })).toBeVisible();
  await expect(app).toHaveAttribute("data-view", "calendar");
  // No global snapshot animation may block the next edit in the running app.
  const hit = await composer(page).evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return document.elementFromPoint(rect.x + 20, rect.y + 12) === el;
  });
  expect(hit).toBe(true);
});

test("each navigation view opens an operable narrow drawer without replacing its destinations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 690 });
  await page.goto("/fluid");
  await prompt(page, "Add a navbar then add a gallery then add a guestbook");
  for (const mode of ["bar", "pill", "numbered", "toolbar", "line", "flag", "tabs", "stitch"]) {
    await prompt(page, "Make the navbar variant " + mode);
    const nav = section(page, "navbar");
    await expect(nav).toHaveAttribute("data-variant", mode);
    const trigger = page.getByRole("button", { name: "Open navigation" });
    await trigger.press("Enter");
    const drawer = page.getByRole("dialog", { name: "Navigation" });
    await expect(drawer).toBeVisible();
    const links = drawer.getByRole("link");
    await expect(links).toHaveCount(3);
    const issues = await links.evaluateAll(
      (items) =>
        items.filter((el) => {
          const rect = el.getBoundingClientRect();
          return (
            rect.width < 24 ||
            rect.height < 24 ||
            rect.left < 0 ||
            rect.right > innerWidth ||
            el.scrollWidth > el.clientWidth + 1
          );
        }).length,
    );
    expect(issues, mode).toBe(0);
    if (mode === "stitch") {
      await links.last().click();
      await expect(section(page, "guestbook")).toBeInViewport();
    } else {
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
    }
    await expect(drawer).toHaveCount(0);
  }
});

test("add a functional field in place, group tasks and total private values without losing them", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.goto("/fluid");
  await prompt(page, "Try the task demo");
  const task = "Repair the lanterns";
  const field = page.getByLabel("New task", { exact: true });
  await field.fill(task);
  await field.press("Enter");
  await prompt(page, "Show team workload");
  const hours = page.getByRole("textbox", { name: "Hours for " + task });
  const totals = page.getByLabel("Task totals");
  await press(page, "Add time estimates");
  await expect(hours).toBeVisible();
  await press(page, "Cancel preview");
  await expect(hours).toHaveCount(0);
  await prompt(page, "Add time estimates");
  await hours.fill("2.75");
  await expect(totals).toContainText("0 h done · 2.75 h total");
  await prompt(page, "Group tasks by person");
  const item = page.locator(".fw-task").filter({ hasText: task });
  await expect(item.locator("..").locator(".fw-label")).toContainText("You");
  await press(page, "Complete " + task);
  await expect(totals).toContainText("2.75 h done · 2.75 h total");
  await item.locator(".fw-task-name").click();
  const owner = item.getByRole("combobox", { name: "Owner", exact: true });
  await owner.focus();
  await owner.selectOption({ label: "Ira" });
  await expect(owner).toBeFocused();
  await expect(item.locator("..").locator(".fw-label")).toContainText("Ira");
  await expect(page.getByRole("button", { name: "Ira, 2.75 h of 2.75 h complete" })).toBeVisible();
  await item.getByRole("button", { name: "Close", exact: true }).click();
  await prompt(page, "Chart costs by day");
  const cost = page.getByRole("textbox", { name: "Cost ($) for " + task });
  await expect(cost).toHaveValue("");
  await cost.fill("10.001");
  await expect(cost).toHaveAttribute("aria-invalid", "true");
  await expect(totals).toContainText("$0.00 total");
  await cost.fill("109.50");
  await expect(page.getByRole("button", { name: "Mon, $109.50 of $109.50 complete" })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 695 });
  await prompt(page, "Switch to calendar view");
  await prompt(page, "Switch to dark mode");
  await expect(cost).toHaveValue("109.50");
  await prompt(page, "Hide costs");
  await expect(cost).toHaveCount(0);
  await press(page, "Undo");
  await expect(cost).toHaveValue("109.50");
  await prompt(page, "Chart hours by person");
  await expect(hours).toHaveValue("2.75");
  await prompt(page, "Group tasks by status");
  await expect(item.locator("..").locator(".fw-label")).toContainText("Done");
  await page.getByRole("combobox", { name: "Task field" }).selectOption("points");
  const points = page.getByRole("textbox", { name: "Points for " + task });
  await expect(points).toHaveValue("");
  await points.fill("12");
  await prompt(page, "Show one task at a time");
  await expect(points).toHaveValue("12");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "focus");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  expect(requests).toEqual([]);
  await page.reload();
  await press(page, "History");
  await page.locator(".fluid-details").first().click();
  await press(page, "Open design");
  await expect(totals).toContainText("0 pt total");
  await expect(page.getByText(task, { exact: true })).toHaveCount(0);
});

test("the presentation link starts clean and each visitor edit makes an independent draft", async ({
  page,
  context,
}) => {
  const calls: string[] = [];
  const errors: string[] = [];
  const watch = (page: Page) => page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  watch(page);
  context.on("page", watch);
  await context.route("**/api/fluid/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await page.goto("/fluid/demo/tasks");
  await expect(page.getByRole("heading", { name: "Night Market" })).toBeVisible();
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "board");
  await press(page, "History");
  await expect(page.getByText("Designs you make in this browser will appear here.")).toBeVisible();
  await press(page, "Close");
  const field = page.getByLabel("New task", { exact: true });
  await field.fill("Bring a spare battery");
  await field.press("Enter");
  const second = await context.newPage();
  await second.goto("/fluid/demo/tasks");
  await expect(second.locator(".fw")).toHaveAttribute("data-view", "board");
  await expect(second.getByText("Bring a spare battery")).toHaveCount(0);
  await prompt(page, "Chart hours by person");
  await expect(page).toHaveURL(/\/fluid$/);
  await expect(page.getByRole("textbox", { name: "Hours for Bring a spare battery" })).toBeVisible();
  await press(second, "Calendar");
  await expect(second.locator(".fw")).toHaveAttribute("data-view", "calendar");
  await expect(second).toHaveURL(/\/fluid\/demo\/tasks$/);
  await expect(second.locator(".fluid-changes")).toHaveCount(0);
  await press(second, "History");
  await expect(second.locator(".fluid-entry")).toHaveCount(2);
  await second.close();
  await press(page, "New design");
  await press(page, "Keep editing");
  await expect(page.getByText("Bring a spare battery", { exact: true })).toBeVisible();
  await press(page, "New design");
  await press(page, "Leave session");
  await expect(page.locator(".fw")).toHaveCount(0);
  await page.reload();
  await expect(composer(page)).toHaveValue("");
  await expect(page.getByRole("button", { name: "Try live demo" })).toBeVisible();
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});

test("a generated reorder keeps estimates and completion with the original task", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/api/fluid/edit", (r) => {
    const { design } = r.request().postDataJSON();
    requests.push(r.request().postData()!);
    const task = design.parts[0];
    task.items = [{ title: "Prepare badges", text: "You", meta: "Wed · 1 h" }, ...task.items.reverse()];
    return r.fulfill({ json: { design, focus: task.id, usage: { route: "example", calls: [] } } });
  });
  await page.goto("/fluid/demo/tasks");
  await prompt(page, "Add time estimates");
  const name = "Print the stall signs";
  const hours = page.getByRole("textbox", { name: "Hours for " + name, exact: true });
  await hours.fill("984.18");
  const done = page.getByRole("button", { name: "Complete " + name, exact: true });
  await done.click();
  await prompt(
    page,
    "We need badges for the crew. Include that on Wednesday and reverse the ordering of the project records.",
  );
  expect(requests).toHaveLength(1);
  expect(requests[0]).not.toContain("984.18");
  await expect(hours).toHaveValue("984.18");
  await expect(done).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("textbox", { name: "Hours for Prepare badges", exact: true })).toHaveValue("1");
  await expect(page.getByRole("button", { name: "Complete Prepare badges", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await press(page, "Undo");
  await expect(hours).toHaveValue("984.18");
  await expect(done).toHaveAttribute("aria-pressed", "true");
});

test("contact, booking and signup keep unfinished fields private and submit only what is visible", async ({
  page,
}) => {
  const sent: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/fluid/")) sent.push(req.postData() ?? "");
  });
  await page.goto("/fluid");
  await prompt(page, "Add a contact form");
  const form = section(page, "form");
  const note = form.getByLabel("Message", { exact: true });
  const name = form.getByLabel("Your name", { exact: true });
  const email = form.getByLabel("Email", { exact: true });
  const date = form.getByLabel("Preferred date", { exact: true });
  await name.fill("Private guest");
  await note.fill("Private note");
  await email.fill("sample@example.org");
  await composer(page).fill("Make the contact form variant booking");
  await expect(date).toBeVisible();
  await press(page, "Cancel preview");
  await expect(note).toHaveValue("Private note");
  await prompt(page, "Make the contact form variant booking");
  await date.fill("2030-04-01");
  await prompt(page, "Make the contact form variant subscribe");
  await expect(email).toHaveValue("sample@example.org");
  await press(page, "Preview signup");
  await expect(email).toHaveValue("");
  await expect(form.locator(".fd-entries")).toContainText("example signup");
  await expect(form.locator(".fd-entries")).not.toContainText("Private");
  await press(page, "Undo");
  await expect(date).toHaveValue("2030-04-01");
  await expect(name).toHaveValue("Private guest");
  await expect(email).toHaveValue("");
  await press(page, "Undo");
  await expect(note).toHaveValue("Private note");
  await email.fill("sample@example.org");
  await press(page, "Preview message");
  await expect(note).toHaveValue("");
  await expect(form.locator(".fd-entries")).toContainText("Private note");
  expect(sent).toEqual([]);
});

test("an edited checklist keeps ticks on the right rows through insertion, reorder, removal and undo", async ({
  page,
}) => {
  let sent = "";
  await page.route("**/api/fluid/edit", async (route) => {
    sent = route.request().postData()!;
    const { design } = JSON.parse(sent);
    const tasks = design.parts.find((p: { kind: string }) => p.kind === "tasks");
    tasks.items = [{ title: "New top item" }, ...tasks.items.reverse()];
    await route.fulfill({ json: { design, focus: tasks.id, usage: { route: "example", calls: [] } } });
  });
  await page.goto("/fluid");
  await prompt(page, "Add a navbar then add a checklist");
  const list = section(page, "tasks");
  const first = list.getByRole("checkbox").first();
  const title = (await first.locator("..").innerText()).trim();
  await first.check();
  const box = list.getByRole("textbox", { name: "New task" });
  await box.fill("Private checklist item");
  await box.press("Enter");
  const extra = list.getByRole("checkbox", { name: "Private checklist item", exact: true });
  await extra.check();
  await box.fill("Private in progress");
  await prompt(page, "Reverse the ordering of the checklist and include another item at the top");
  expect(sent).not.toContain("Private");
  await expect(first).not.toBeChecked();
  await expect(list.getByRole("checkbox", { name: title, exact: true })).toBeChecked();
  await expect(extra).toBeChecked();
  await prompt(page, "Make the checklist variant meter");
  await expect(list.locator("progress")).toHaveAttribute("value", "2");
  await prompt(page, "Remove the checklist");
  await expect(list).toHaveCount(0);
  await press(page, "Undo");
  await expect(extra).toBeChecked();
  await expect(box).toHaveValue("Private in progress");
});

test("filter commands supersede local searches and workload bars only when applied", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/fluid/")) requests.push(req.url());
  });
  await page.goto("/fluid/demo/tasks");
  await prompt(page, "Show team workload");
  const tasks = page.locator(".fw-task");
  const search = page.getByRole("searchbox", { name: "Find a task" });
  await press(page, "Ira, 1 of 2 complete");
  await expect(tasks).toHaveCount(2);
  await search.fill("stall");
  await expect(tasks).toHaveCount(1);
  await composer(page).fill("Show only my tasks");
  await expect(tasks).toHaveCount(2);
  await expect(search).toHaveValue("");
  await press(page, "Cancel preview");
  await expect(search).toHaveValue("stall");
  await expect(tasks).toHaveCount(1);
  await prompt(page, "Show only my tasks");
  await expect(tasks).toHaveCount(2);
  await expect(search).toHaveValue("");
  await prompt(page, "Show all tasks");
  await expect(tasks).toHaveCount(6);
  await search.fill("Print the stall signs");
  await prompt(page, "Make it compact");
  await expect(tasks).toHaveCount(1);
  await prompt(page, "Clear task filters");
  await expect(tasks).toHaveCount(6);
  await search.fill("lanterns");
  await press(page, "All tasks");
  await expect(search).toHaveValue("");
  expect(requests).toEqual([]);
});

test("the demo renders before scripts arrive and accepts the first search only when ready", async ({
  page,
}) => {
  const release = Promise.withResolvers<void>();
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await release.promise;
    await route.continue();
  });
  await page.goto("/fluid/demo/tasks", { waitUntil: "commit" });
  const stage = page.locator(".fluid-stage");
  const search = page.getByRole("searchbox", { name: "Find a task" });
  try {
    await expect(page.locator(".fw-task")).toHaveCount(6);
    await expect(stage).toHaveAttribute("inert", "");
    const field = page.locator(".fw input[type=search]");
    await field.focus();
    await expect(field).not.toBeFocused();
  } finally {
    release.resolve();
  }
  await expect(stage).not.toHaveAttribute("inert", "");
  await search.fill("lanterns");
  await expect(page.locator(".fw-task")).toHaveCount(1);
  await expect(search).toHaveValue("lanterns");
});

test("renaming a search result keeps the editor open until the new title is finished", async ({ page }) => {
  await page.goto("/fluid/demo/tasks");
  const search = page.getByRole("searchbox", { name: "Find a task" });
  await search.fill("lanterns");
  await expect(page.locator(".fw-task-name")).toHaveCount(1);
  await page.locator(".fw-task-name").click();
  const edit = page.locator(".fw-expand input");
  await edit.fill("");
  await expect(edit).toBeFocused();
  await edit.pressSequentially("Check the spotlight");
  await page.locator(".fw-expand").getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.locator(".fw-task")).toHaveCount(0);
  await press(page, "Show all");
  await expect(page.getByText("Check the spotlight", { exact: true })).toBeVisible();
});

test("the drawing studio pauses hidden tools and remembers each tool's own controls", async ({ page }) => {
  await page.goto("/fluid");
  await prompt(page, "Open a fractal tree");
  const studio = section(page, "fractal");
  const branches = studio.getByRole("slider", { name: "Generations" });
  const fern = studio.getByRole("slider", { name: "Curl" });
  const art = studio.locator("canvas:visible");
  const picture = async () => {
    await expect(art).toHaveCount(1);
    const colored = await art.evaluate((node: HTMLCanvasElement) => {
      const ctx = node.getContext("2d")!;
      const samples = new Set<number>();
      const pixels = ctx.getImageData(0, 0, node.width, node.height).data;
      const values = new Uint32Array(pixels.buffer);
      for (let i = 0; i < values.length; i += 11) samples.add(values[i]);
      return samples.size;
    });
    return colored;
  };
  await branches.press("Home");
  await branches.press("ArrowRight");
  await branches.press("ArrowRight");
  await expect(branches).toHaveValue("3");
  await expect.poll(picture).toBeGreaterThan(3);
  await composer(page).fill("Switch to fern view");
  await expect(fern).toBeVisible();
  await expect(branches).toHaveCount(0);
  await press(page, "Cancel preview");
  await expect(branches).toHaveValue("3");
  await prompt(page, "Switch to fern view");
  await fern.press("End");
  await expect(fern).toHaveValue("8");
  await expect.poll(picture).toBeGreaterThan(3);
  await page.setViewportSize({ width: 320, height: 720 });
  await prompt(page, "Switch to curve view");
  await expect(fern).toHaveCount(0);
  await expect.poll(picture).toBeGreaterThan(3);
  await press(page, "Undo");
  await expect(fern).toHaveValue("8");
  await expect.poll(picture).toBeGreaterThan(3);
  await prompt(page, "Switch to branches view");
  await expect(branches).toHaveValue("3");
  await expect.poll(picture).toBeGreaterThan(3);
});

test("renaming source text preserves the current selection in a cart, checklist and workspace", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/fluid/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await page.goto("/fluid/demo/tasks");
  async function rename(id: string, title: string) {
    await page.getByRole("button", { name: /^Pick a section\b/ }).click();
    await page.getByLabel("Choose a section").selectOption(id);
    await press(page, "Edit text");
    const dialog = page.getByRole("dialog", { name: "Edit section text" });
    await dialog.locator("summary").first().click();
    await dialog.getByLabel("Item title").first().fill(title);
    await press(page, "Apply changes");
    await expect(dialog).toHaveCount(0);
  }
  await prompt(page, "Add time estimates");
  const first = page.getByRole("textbox", { name: "Hours for Print the stall signs" });
  await first.fill("7.25");
  await rename("workspace", "Set lanterns on the stage");
  const hours = page.getByRole("textbox", { name: "Hours for Set lanterns on the stage" });
  await expect(hours).toHaveValue("7.25");
  await prompt(page, "Switch to calendar view");
  await expect(hours).toHaveValue("7.25");
  await prompt(page, "Add a checklist");
  const tick = section(page, "tasks").getByRole("checkbox").first();
  await tick.check();
  await rename("tasks", "Check the stage doors");
  await expect(tick).toBeChecked();
  await prompt(page, "Add a product grid");
  const products = section(page, "products");
  await products
    .getByRole("button", { name: /^Add to bag · .+$/ })
    .first()
    .click();
  await rename("products", "Wave print");
  await expect(products.getByRole("button", { name: "Increase Wave print quantity" })).toBeVisible();
  await prompt(page, "Switch to dark mode");
  await expect(products).toContainText("Shopping bag · 1 item");
  await expect(tick).toBeChecked();
  await expect(hours).toHaveValue("7.25");
  await press(page, "Undo");
  await press(page, "Undo");
  await expect(products).toContainText("Shopping bag · 1 item");
  await press(page, "Redo");
  await expect(products.getByRole("button", { name: "Increase Wave print quantity" })).toBeVisible();
  expect(calls).toEqual([]);
});

test("workload bars use one scale even when values have different numbers of digits", async ({ page }) => {
  await page.goto("/fluid/demo/tasks");
  await prompt(page, "Chart costs by person");
  const set = async (task: string, n: string) => page.getByLabel("Cost ($) for " + task).fill(n);
  await set("Print the stall signs", "20");
  await set("Test the lanterns", "200");
  const chart = page.getByRole("group", { name: "Workload chart" });
  const tracks = chart.locator(".fw-meter");
  async function verify(width: number, ratio: number) {
    await page.setViewportSize({ width, height: 840 });
    await expect
      .poll(async () =>
        tracks.evaluateAll((nodes) => {
          const widths = nodes.map((el) => el.getBoundingClientRect().width);
          return widths.length === 4 && Math.min(...widths) > 24
            ? Math.max(...widths) - Math.min(...widths)
            : Infinity;
        }),
      )
      .toBeLessThanOrEqual(1);
    const used = await tracks
      .locator("i")
      .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().width));
    expect(used[0]).toBeGreaterThan(0);
    expect(used[1]).toBeCloseTo(used[0] * ratio, 0);
    expect(used[2]).toBe(0);
  }
  for (const w of [1440, 840, 390, 320]) await verify(w, 0.1);
  await set("Test the lanterns", "999999.99");
  await set("Print the stall signs", "500000");
  await expect(page.getByLabel("Task totals")).toContainText("$1,499,999.99 total");
  for (const w of [320, 390, 840, 1440]) await verify(w, 0.5);
});

test("mine and open compose locally without dropping completed work from other views", async ({ page }) => {
  const api: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/fluid/")) api.push(r.url());
  });
  await page.goto("/fluid/demo/tasks");
  const tasks = page.locator(".fw-task");
  await prompt(page, "Show my assignments in a compact weekly calendar");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "calendar");
  await expect(section(page, "workspace")).toHaveAttribute("data-density", "compact");
  await expect(tasks).toHaveCount(2);
  await press(page, "Open");
  await expect(tasks).toHaveCount(1);
  await expect(tasks).toContainText("Test the lanterns");
  await press(page, "Mine");
  await expect(tasks).toHaveCount(4);
  await prompt(page, "Show my unfinished tasks");
  await expect(tasks).toHaveCount(1);
  await press(page, "Complete Test the lanterns");
  await expect(tasks).toHaveCount(0);
  await press(page, "Show all");
  await expect(tasks).toHaveCount(6);
  await expect(page.getByRole("button", { name: "Complete Test the lanterns" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(api).toEqual([]);
});

test("a phone receipt leaves room for the app, with changes, the note and costs one tap away", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.route("**/api/fluid/edit", async (route) => {
    const { design } = route.request().postDataJSON();
    design.parts[0].settings.variant = "focus";
    design.theme.size = 20;
    const usage = {
      route: "openai",
      calls: [
        {
          provider: "openai",
          model: "gpt-6-luna",
          tokens: { input: 1080, output: 200 },
          ok: true,
          ms: 1222,
          nanoUSD: 456789,
        },
      ],
    };
    const note =
      "I used the focus view so you can review one open item at a time while keeping the project on a single page.";
    return route.fulfill({ json: { design, note, focus: "workspace", usage } });
  });
  await page.goto("/fluid/demo/tasks");
  await prompt(page, "A clearer way to review my assignments in a bigger typeface, please");
  const receipt = page.locator(".fluid-status");
  const summary = receipt.getByRole("button", { name: /changes.*Note/ });
  await expect(summary).toHaveAttribute("aria-expanded", "false");
  expect((await receipt.boundingBox())!.height).toBeLessThan(59);
  await receipt.getByRole("button", { name: /See usage details/ }).click();
  await expect(page.locator(".fluid-usage")).toContainText("1,080");
  await press(page, "Close");
  await summary.press("Enter");
  await expect(receipt.getByText(/I used the focus/)).toBeVisible();
  await expect(receipt.getByRole("group", { name: "Latest changes" })).toBeVisible();
  await expect(receipt.locator(".fluid-receipt")).toContainText("1,080 in");
  await receipt.getByRole("button", { name: "Less", exact: true }).press("Space");
  await expect(summary).toBeFocused();
  await page.setViewportSize({ width: 1180, height: 840 });
  await expect(receipt.getByText(/I used the focus/)).toBeVisible();
  await expect(summary).toBeHidden();
  await press(page, "Dismiss message");
  await expect(receipt).toHaveCount(0);
});

test("a selected photograph stays in view when the filmstrip changes width and layout", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/fluid");
  await prompt(page, "Add a filmstrip");
  const film = section(page, "filmstrip");
  const strip = film.locator(".fd-swipe");
  const photo = film.locator(".fx-negatives button").nth(2);
  const title = "Incoming tide";
  await expect(photo).toHaveAccessibleName("№ 3 · " + title);
  await photo.click();
  const samePhoto = async () => {
    await expect(photo).toHaveAttribute("aria-pressed", "true");
    await expect(film.locator("h3")).toHaveText(title);
    await expect
      .poll(() =>
        strip.evaluate((el) =>
          Math.round(Math.abs((el.children[2] as HTMLElement).offsetLeft - el.scrollLeft)),
        ),
      )
      .toBeLessThanOrEqual(2);
  };
  await samePhoto();
  for (const [view, width] of [
    ["contact", 1280],
    ["sidebar", 390],
    ["negatives", 1560],
    ["contact", 320],
  ] as const) {
    await prompt(page, "Make the filmstrip variant " + view);
    await expect(film).toHaveAttribute("data-variant", view);
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    });
    await samePhoto();
  }
  await strip.press("ArrowLeft");
  await expect(film.locator(".fx-negatives button").nth(1)).toHaveAttribute("aria-pressed", "true");
});

test("the current draft keeps app input until confirmed exit, and Continue only restores the design", async ({
  page,
}) => {
  await page.goto("/fluid/demo/tasks");
  await press(page, "Calendar");
  const task = page.getByLabel("New task", { exact: true });
  // The very first input may be a paste during a view change. A warning
  // about unsaved work must never overwrite the field that triggered it.
  await task.fill("Private cover choice");
  await expect(task).toHaveValue("Private cover choice");
  await task.press("Enter");
  await expect(page.getByText("Private cover choice", { exact: true })).toBeVisible();
  await task.fill("Work still in progress");
  await press(page, "History");
  await page.locator(".fluid-open").first().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(task).toHaveValue("Work still in progress");
  await expect(page.getByText("Private cover choice", { exact: true })).toBeVisible();
  await press(page, "New design");
  await expect(page.getByRole("dialog")).toContainText("Leaving clears");
  await page.keyboard.press("Escape");
  await expect(task).toHaveValue("Work still in progress");
  // Fire the cancelable event without accepting a real navigation.
  expect(await page.evaluate(() => !dispatchEvent(new Event("beforeunload", { cancelable: true })))).toBe(
    true,
  );
  await press(page, "New design");
  await press(page, "Leave session");
  await expect(page.locator(".fd-page")).toHaveCount(0);
  expect(await page.evaluate(() => !dispatchEvent(new Event("beforeunload", { cancelable: true })))).toBe(
    false,
  );
  await page.reload();
  await expect(page.locator(".fd-page")).toHaveCount(0);
  await press(page, "Continue Night Market");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "calendar");
  await expect(task).toHaveValue("");
  await expect(page.getByText("Private cover choice", { exact: true })).toHaveCount(0);
});

test("local view controls work during a pending generation and the user's most recent choices survive it", async ({
  page,
}) => {
  const ready = Promise.withResolvers<void>();
  const respond = Promise.withResolvers<void>();
  const calls: string[] = [];
  await page.route("**/api/fluid/edit", async (r) => {
    calls.push(r.request().postData()!);
    const { design } = r.request().postDataJSON();
    ready.resolve();
    await respond.promise;
    design.parts[0].settings = {
      ...design.parts[0].settings,
      variant: "focus",
      scope: "open",
      breakdown: "status",
      density: "compact",
    };
    await r.fulfill({ json: { design, focus: "workspace", usage: { route: "example", calls: [] } } });
  });
  await page.goto("/fluid/demo/tasks");
  await prompt(page, "Add time estimates");
  const workspace = section(page, "workspace");
  const task = page.getByLabel("New task", { exact: true });
  await task.fill("Check the ice machine");
  await task.press("Enter");
  const text = "I need a friendlier way to check schedules in a smaller space with some progress information";
  const box = composer(page);
  await box.fill(text);
  await box.press("Enter");
  await ready.promise;
  try {
    await press(page, "List");
    await expect(page.locator(".fw")).toHaveAttribute("data-view", "list");
    await press(page, "Calendar");
    await press(page, "Mine");
    await press(page, "Toggle workload chart");
    await page.getByRole("combobox", { name: "Group workload" }).selectOption("day");
    await page.getByRole("combobox", { name: "Task field" }).selectOption("points");
    await page.getByRole("textbox", { name: "Points for Check the ice machine" }).fill("6.75");
    await task.fill("Left unfinished");
    await expect(page.locator(".fw")).toHaveAttribute("data-view", "calendar");
  } finally {
    respond.resolve();
  }
  await expect(box).toHaveValue("");
  await expect(workspace).toHaveAttribute("data-density", "compact");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "calendar");
  await expect(page.getByRole("button", { name: "Mine", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("combobox", { name: "Group workload" })).toHaveValue("day");
  await expect(page.getByRole("textbox", { name: "Points for Check the ice machine" })).toHaveValue("6.75");
  await expect(task).toHaveValue("Left unfinished");
  expect(calls).toHaveLength(1);
  expect(calls[0]).not.toContain("ice machine");
  await press(page, "Undo");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "board");
  await expect(task).toHaveValue("Left unfinished");
  await press(page, "Redo");
  await expect(page.getByRole("textbox", { name: "Points for Check the ice machine" })).toHaveValue("6.75");
});

test("browsing workspace views keeps undo points for deliberate edits", async ({ page }) => {
  await page.goto("/fluid/demo/tasks");
  await prompt(page, "Track story points");
  for (let i = 0; i < 8; i++) {
    await press(page, "Calendar");
    await press(page, "List");
    await press(page, "Board");
  }
  await press(page, "Focus");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "focus");
  await press(page, "Undo");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "board");
  await expect(page.getByRole("combobox", { name: "Task field" })).toHaveValue("points");
  await press(page, "Undo");
  await expect(page.getByRole("combobox", { name: "Task field" })).toHaveCount(0);
});

test("a keyboard round trip returns to the same app control with its input intact", async ({ page }) => {
  const called: string[] = [];
  await page.route("**/api/fluid/edit", (r) => {
    called.push("request");
    return r.abort();
  });
  await page.goto("/fluid/demo/tasks");
  const box = composer(page);
  const task = page.getByLabel("New task", { exact: true });
  await task.fill("Door staff");
  await task.press("/");
  await expect(task).toHaveValue("Door staff/");
  await task.press("Control+k");
  await expect(box).toBeFocused();
  await prompt(page, "Switch to calendar view");
  await expect(task).toBeFocused();
  await expect(task).toHaveValue("Door staff/");
  await task.press("Control+k");
  // Use the actual keyboard target so Playwright cannot supply focus.
  await page.keyboard.press("Escape");
  await expect(task).toBeFocused();
  const check = page.getByRole("button", { name: "Complete Test the lanterns", exact: true });
  await check.press("/");
  await expect(box).toBeFocused();
  await prompt(page, "Show as a list");
  await expect(check).toBeFocused();
  await check.press("Control+z");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "calendar");
  await prompt(page, "redo");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "list");
  await prompt(page, "Go back");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "calendar");
  await prompt(page, "Undo");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "board");
  await expect(task).toHaveValue("Door staff/");
  expect(called).toEqual([]);
});

test("custom task fields turn into live board columns, sort order and chart filters", async ({ page }) => {
  const sent: string[] = [];
  await page.route("**/api/fluid/edit", (r) => {
    sent.push(r.request().postData()!);
    return r.abort();
  });
  await page.goto("/fluid/demo/tasks");
  const name = "Test the lanterns";
  const second = "Print the stall signs";
  const priority = (task: string) =>
    page.getByRole("combobox", { name: "Priority for " + task, exact: true });
  const row = page.locator(".fw-task").filter({ hasText: name });
  const chart = page.getByRole("group", { name: "Workload chart" });
  await prompt(page, "Add a priority field");
  await priority(name).selectOption("Low");
  await priority(second).selectOption("High");
  await prompt(page, "Group tasks by priority");
  await prompt(page, "Show a chart of tasks by priority");
  const count = (value: string) => chart.getByRole("button", { name: value, exact: true });
  await expect(count("High, 0 of 1 complete")).toBeVisible();
  await expect(count("Low, 0 of 1 complete")).toBeVisible();
  await priority(name).focus();
  await priority(name).selectOption("High");
  await expect(priority(name)).toBeFocused();
  await expect(count("High, 0 of 2 complete")).toBeVisible();
  await expect(row.locator("..").locator(".fw-label")).toContainText("High");
  await page.getByRole("button", { name: "Complete " + name, exact: true }).click();
  await expect(count("High, 1 of 2 complete")).toBeVisible();
  await count("High, 1 of 2 complete").click();
  await expect(page.locator(".fw-task")).toHaveCount(2);
  await press(page, "All tasks");
  await expect(page.locator(".fw-task")).toHaveCount(6);
  await prompt(page, "Switch to list view");
  await priority(name).selectOption("Low");
  await prompt(page, "Sort tasks by priority");
  await expect(page.locator(".fw-task").first()).toContainText(second);
  await press(page, "Sort descending");
  await expect(page.locator(".fw-task").first()).toContainText(name);
  await prompt(page, "Add a checkbox called Approved");
  const box = page.getByRole("checkbox", { name: "Approved for " + name, exact: true });
  await box.check();
  await prompt(page, "Chart tasks by Approved");
  await expect(count("Yes, 1 of 1 complete")).toBeVisible();
  await prompt(page, "Group tasks by Approved");
  await expect(row.locator("..").locator(".fw-label")).toContainText("Yes");
  await box.focus();
  await box.press("Space");
  await expect(box).toBeFocused();
  await expect(row.locator("..").locator(".fw-label")).toContainText("No");
  await prompt(page, "Remove the Approved field");
  await expect(box).toHaveCount(0);
  await expect(chart).toHaveCount(0);
  await press(page, "Undo");
  await expect(box).not.toBeChecked();
  await expect(priority(name)).toHaveValue("Low");
  await expect(chart).toBeVisible();
  expect(sent).toEqual([]);
});
test("custom values follow a task across devices and undo without entering a draft, seed or request", async ({
  page,
}) => {
  const sent: string[] = [];
  await page.route("**/api/fluid/**", async (route) => {
    const req = route.request();
    sent.push(req.postData() ?? "");
    if (req.url().endsWith("/edit")) {
      const { design } = req.postDataJSON();
      design.parts[0].items.reverse();
      await route.fulfill({ json: { design, focus: "workspace", usage: { route: "example", calls: [] } } });
    } else await route.continue();
  });
  await page.goto("/fluid/demo/tasks");
  const name = "Print the stall signs";
  const input = (field: string) =>
    field === "Area"
      ? page.getByRole("combobox", { name: field + " for " + name, exact: true })
      : page.getByLabel(field + " for " + name, { exact: true });
  await prompt(
    page,
    "Add a notes field; add a number field called Crates; add a due time; add a date field called Delivery",
  );
  await input("Notes").fill("Only in this session 9475");
  await input("Crates").fill("75.55");
  await input("Due time").fill("12:47");
  await input("Delivery").fill("2035-06-21");
  await prompt(page, "Add an Area dropdown with Stage, Food and Lights");
  await input("Area").selectOption("Food");
  await prompt(page, "Group tasks by Area");
  await prompt(page, "Chart tasks by Area");
  await prompt(page, "Sort tasks by crates");
  await prompt(page, "Rearrange those records in reverse for my new schedule");
  await page.setViewportSize({ width: 320, height: 718 });
  for (const mode of ["board", "calendar", "list", "focus"]) {
    if (mode !== "board") await prompt(page, "Switch to " + mode + " view");
    await expect(input("Notes")).toHaveValue("Only in this session 9475");
    await expect(input("Crates")).toHaveValue("75.55");
    await expect(input("Due time")).toHaveValue("12:47");
    await expect(input("Delivery")).toHaveValue("2035-06-21");
    await expect(input("Area")).toHaveValue("Food");
    expect(await page.locator(".fw").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
      1,
    );
  }
  await prompt(page, "Remove the Notes field");
  await prompt(page, "Add a Notes field");
  await expect(input("Notes")).toHaveValue("");
  await press(page, "Undo");
  await press(page, "Undo");
  await expect(input("Notes")).toHaveValue("Only in this session 9475");
  const snapshot = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const req = indexedDB.open("fluid");
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    const entries = await new Promise<unknown>((res, rej) => {
      const req = db.transaction("drafts").objectStore("drafts").getAll();
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    db.close();
    return JSON.stringify([entries, sessionStorage, localStorage]);
  });
  expect(sent).toHaveLength(1);
  expect(snapshot).toContain("Crates");
  expect(snapshot + sent.join("")).not.toMatch(/Only in this session|75\.55|2035-06-21|12:47/);
});

test("custom field prompts change the running app in place and previews are reversible", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/api/fluid/**", (route) => route.abort());
  await page.goto("/fluid/demo/tasks");
  const draft = page.getByRole("textbox", { name: "New task", exact: true });
  const guide = page.getByRole("group", { name: "Try a change" });
  const change = async (name: string) => {
    await guide.getByRole("button", { name, exact: true }).click();
    await press(page, "Apply preview");
  };
  await draft.fill("Keep my pending entry");
  await guide.getByRole("button", { name: "Add a priority field" }).click();
  await expect(section(page, "workspace").locator(".fw-inputs")).toHaveCount(6);
  await press(page, "Cancel preview");
  await expect(section(page, "workspace").locator(".fw-inputs")).toHaveCount(0);
  await change("Add a priority field");
  const select = page.getByRole("combobox", { name: "Priority for Print the stall signs", exact: true });
  await select.selectOption("High");
  await change("Group tasks by Priority");
  await expect(select).toHaveValue("High");
  await change("Chart tasks by Priority");
  await expect(
    page.getByRole("group", { name: "Workload chart" }).getByRole("button", { name: /High/ }),
  ).toBeVisible();
  await expect(select).toHaveValue("High");
  await expect(draft).toHaveValue("Keep my pending entry");
});

test("a generated rename and reorder keeps private edits on the identified row", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/api/fluid/edit", (route) => {
    const { design } = route.request().postDataJSON();
    requests.push(route.request().postData()!);
    const task = design.parts[0];
    const row = task.items.find((entry: { title: string }) => entry.title === "Print the stall signs");
    expect(row.rowId).toBeTruthy();
    row.title = "Set the trail markers";
    task.items.reverse();
    return route.fulfill({ json: { design, focus: task.id, usage: { route: "example", calls: [] } } });
  });
  await page.goto("/fluid/demo/tasks");
  await prompt(page, "Add a notes field");
  await prompt(page, "Track cost");
  const name = "Print the stall signs";
  await page.getByRole("textbox", { name: "Notes for " + name, exact: true }).fill("Private batch 69347");
  await page.getByRole("textbox", { name: "Cost ($) for " + name, exact: true }).fill("953.64");
  await press(page, "Complete " + name);
  await prompt(
    page,
    "The print team will set the trail markers instead. Update the schedule and reverse its sequence.",
  );
  expect(requests).toHaveLength(1);
  expect(requests[0]).not.toContain("Private batch");
  expect(requests[0]).not.toContain("953.64");
  const check = async (title: string) => {
    await expect(page.getByRole("textbox", { name: "Cost ($) for " + title, exact: true })).toHaveValue(
      "953.64",
    );
    await expect(page.getByRole("textbox", { name: "Notes for " + title, exact: true })).toHaveValue(
      "Private batch 69347",
    );
    await expect(page.getByRole("button", { name: "Complete " + title, exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  };
  await check("Set the trail markers");
  await press(page, "Undo");
  await check(name);
  await press(page, "Redo");
  await check("Set the trail markers");
});

test("a short touch screen shows the first task and a complete chart above the prompt", async ({
  browser,
}) => {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  try {
    await page.goto("/fluid");
    await prompt(page, "Try the task demo");
    const first = page.locator(".fw-task").first();
    const unobscured = async (target: string, edge: string) => {
      const bottom = await page
        .locator(target)
        .first()
        .evaluate((el) => el.getBoundingClientRect().bottom);
      const top = await page
        .locator(edge)
        .first()
        .evaluate((el) => el.getBoundingClientRect().top);
      return bottom <= top + 1;
    };
    await expect(first).toBeVisible();
    await expect.poll(() => unobscured(".fw-task", ".fluid-dock")).toBe(true);
    await page.getByRole("button", { name: "Show team workload", exact: true }).tap();
    await expect(composer(page)).not.toBeFocused();
    await expect(page.locator(".fw-summary")).toBeVisible();
    await expect.poll(() => unobscured(".fw-summary", ".fluid-live-preview")).toBe(true);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setViewportSize({ width: 320, height: 568 });
    await expect.poll(() => unobscured(".fw-summary", ".fluid-live-preview")).toBe(true);
    await page.getByRole("button", { name: "Cancel preview", exact: true }).tap();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(composer(page)).not.toBeFocused();
    await page.getByRole("button", { name: "Show team workload", exact: true }).tap();
    await page.getByRole("button", { name: "Apply preview", exact: true }).tap();
    await expect(composer(page)).toHaveValue("");
    await expect.poll(() => unobscured(".fw-summary", ".fluid-dock")).toBe(true);
  } finally {
    await page.close();
  }
});

test("a numbered page index follows the current destination after a navigation change", async ({ page }) => {
  await page.goto("/fluid");
  await prompt(page, "Add a navbar then add a gallery then add a guestbook");
  await prompt(page, "Make the navbar variant numbered");
  const nav = section(page, "navbar");
  const location = nav.locator('[aria-current="location"]');
  await expect(location).toHaveAttribute("href", "#fd-top");
  await nav.locator('a[href="#fd-guestbook"]').first().click();
  await expect(section(page, "guestbook")).toBeFocused();
  await expect(location).toHaveAttribute("href", "#fd-guestbook");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(location).toHaveAttribute("href", "#fd-top");
  await prompt(page, "Make the navbar variant bar");
  await expect(location).toHaveCount(0);
});

test("ribbon and recipe modes keep their own controls through layout changes", async ({ page }) => {
  await page.goto("/fluid");
  await prompt(page, "Add a recipe card");
  await prompt(page, "Make the recipe card variant checklist");
  const recipe = section(page, "recipe");
  const progress = recipe.getByRole("progressbar", { name: "Ingredient preparation" });
  const check = recipe.getByRole("checkbox").first();
  await check.check();
  await expect(progress).toHaveAttribute("value", "1");
  await recipe.getByRole("button", { name: "Increase Servings" }).click();
  await prompt(page, "Make the recipe card variant cards");
  await expect(progress).toHaveCount(0);
  await prompt(page, "Make the recipe card variant checklist");
  await expect(check).toBeChecked();
  await expect(recipe.getByLabel("Servings", { exact: true })).toHaveText("3");
  await press(page, "Clear checks");
  await expect(progress).toHaveAttribute("value", "0");
  await prompt(page, "Add a ticker");
  await prompt(page, "Make the announcement bar variant ribbon");
  await press(page, "Dismiss announcement");
  await prompt(page, "Make the announcement bar variant bulletin");
  await expect(section(page, "ticker").locator(".fd-ticker")).toBeVisible();
  await prompt(page, "Make the announcement bar variant ribbon");
  await press(page, "Show announcement");
  await expect(section(page, "ticker").locator(".fd-ribbon p")).toBeVisible();
});

test("task commands update the same records without storing a private prompt or sending it to a model", async ({
  page,
}) => {
  const sent: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    sent.push(route.request().postData() ?? "");
    return route.abort();
  });
  await page.goto("/fluid/demo/tasks");
  const privateTask = "Fold the cyan lanterns 93891";
  const board = section(page, "workspace");
  const pending = page.getByRole("textbox", { name: "New task", exact: true });
  await pending.fill("Keep this half-written draft");
  await prompt(page, "Add a task called " + privateTask + " due Wednesday");
  const row = board.locator(".fw-task").filter({ hasText: privateTask });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Wed");
  await expect(pending).toHaveValue("Keep this half-written draft");
  await prompt(page, "Add a chart");
  const chart = board.getByRole("group", { name: "Workload chart" });
  await expect(chart.getByRole("button", { name: /You, 1 of 3/ })).toBeVisible();
  await prompt(page, "Assign " + privateTask + " to Zephyr");
  await expect(chart.getByRole("button", { name: /Zephyr, 0 of 1/ })).toBeVisible();
  await prompt(page, "Move " + privateTask + " to Friday");
  await expect(row).toContainText("Fri");
  await prompt(page, "Show my tasks on a calendar");
  await expect(row).toHaveCount(0);
  await prompt(page, "Show all tasks");
  await prompt(page, "Mark " + privateTask + " done");
  const finished = () => chart.getByRole("button", { name: /Zephyr, 1 of 1/ });
  await expect(finished()).toHaveAttribute("aria-pressed", "false");
  await prompt(page, "Archive completed tasks");
  await expect(row).toHaveCount(0);
  await press(page, "Undo task change");
  await expect(finished()).toBeVisible();
  await prompt(page, "Reopen task " + privateTask);
  await expect(finished()).toHaveCount(0);
  await prompt(page, "Undo task change");
  await expect(finished()).toBeVisible();
  await prompt(page, "Switch to dark mode");
  await expect(pending).toHaveValue("Keep this half-written draft");
  await expect(board.locator(".fw-lane").filter({ hasText: privateTask }).locator(".fw-label")).toContainText(
    "Fri",
  );
  await expect(finished()).toBeVisible();
  await press(page, "History");
  const modal = page.getByRole("dialog");
  await modal.locator(".fluid-details").first().click();
  await expect(modal).toContainText("Switch to dark mode");
  await expect(modal).not.toContainText(privateTask);
  await expect(modal).not.toContainText("Zephyr");
  expect(sent).toEqual([]);
});

test("private task instructions refuse ambiguity instead of changing another row", async ({ page }) => {
  const sent: string[] = [];
  await page.route("**/api/fluid/**", (route) => {
    sent.push(route.request().postData() ?? "");
    return route.abort();
  });
  await page.goto("/fluid/demo/tasks");
  await prompt(page, "Add task: Overlapping label");
  await prompt(page, "Add task: Overlapping label");
  const box = composer(page);
  await box.fill("Mark Overlapping label done");
  await box.press("Enter");
  await expect(page.locator(".fluid-dock").getByRole("alert")).toContainText("Several tasks");
  await expect(page.getByRole("button", { name: "Complete Overlapping label", pressed: false })).toHaveCount(
    2,
  );
  await box.fill("Assign Unlisted task to Zephyr");
  await box.press("Enter");
  await expect(page.locator(".fluid-dock").getByRole("alert")).toContainText("No matching task");
  expect(sent).toEqual([]);
});

test("an instrument waits for a note, keeps one audio context across views and releases it on exit", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const stats = { created: 0, closed: 0, rejections: 0 };
    Object.assign(window, { instrumentStats: stats });
    addEventListener("unhandledrejection", () => stats.rejections++);
    const Native = window.AudioContext;
    window.AudioContext = class extends Native {
      constructor(...args: ConstructorParameters<typeof Native>) {
        super(...args);
        stats.created++;
      }
      async close() {
        await super.close();
        stats.closed++;
      }
    };
  });
  const stats = () =>
    page.evaluate(
      () =>
        (window as Window & { instrumentStats?: { created: number; closed: number; rejections: number } })
          .instrumentStats,
    );
  await page.goto("/fluid");
  await prompt(page, "Open a scale explorer");
  const tool = section(page, "scales");
  const note = tool.locator(".snd-keys button").first();
  await note.focus();
  expect(await stats()).toEqual({ created: 0, closed: 0, rejections: 0 });
  await note.press("Space");
  await expect.poll(stats).toEqual({ created: 1, closed: 0, rejections: 0 });
  await prompt(page, "Switch to staff view");
  await prompt(page, "Switch to keyboard view");
  await note.click();
  await expect.poll(stats).toEqual({ created: 1, closed: 0, rejections: 0 });
  await press(page, "New design");
  const leave = page.getByRole("button", { name: "Leave session", exact: true });
  if (await leave.isVisible()) await leave.click();
  await expect(tool).toHaveCount(0);
  await expect.poll(stats).toEqual({ created: 1, closed: 1, rejections: 0 });
  expect(errors).toEqual([]);
});

test("workspace tabs compose with a search and keep the demo URL until the first edit", async ({ page }) => {
  await page.goto("/fluid/demo/tasks");
  const search = page.getByRole("searchbox", { name: "Find a task" });
  await search.fill("sound");
  await press(page, "Open");
  await expect(page.getByRole("button", { name: "Open", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(search).toHaveValue("sound");
  await expect(page.locator(".fw-task")).toHaveCount(1);
  await press(page, "Open");
  await expect(search).toHaveValue("sound");
  await press(page, "Calendar");
  await expect(page.locator(".fw")).toHaveAttribute("data-view", "calendar");
  await expect(search).toHaveValue("sound");
  await expect(page).toHaveURL(/\/fluid\/demo\/tasks$/);
  await expect(page.locator(".fluid-status")).toBeHidden();
  await prompt(page, "Switch to dark mode");
  await expect(page).toHaveURL(/\/fluid$/);
  await expect(search).toHaveValue("sound");
  await prompt(page, "Show only my tasks");
  await expect(search).toHaveValue("");
});
