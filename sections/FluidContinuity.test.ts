import { test, expect, type Page } from "@playwright/test";
import { insert, start } from "../lib/fluid/catalog";
import { validateEdit, type Design } from "../lib/fluid/design";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function send(page: Page, words: string) {
  const box = page.locator(".fluid-composer textarea");
  await box.fill(words);
  await box.press("Enter");
  await expect(box).toHaveValue("");
}
async function setup(page: Page, first: Design) {
  const errors: string[] = [];
  const bodies: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let design = first;
  await page.route("**/api/fluid/edit", (route) => {
    bodies.push(route.request().postData() ?? "");
    return route.fulfill({ json: { focus: "page", design, usage: { route: "direct", calls: [] } } });
  });
  await page.goto("/fluid");
  await send(page, "Open the synthetic exhibit");
  return {
    errors,
    bodies,
    change: async (next: Design) => {
      design = next;
      await send(page, "Revise the exhibit according to draft " + bodies.length);
    },
  };
}

test("vote, bookmark, plan and checked task follow their records through reorder, deletion and undo", async ({
  page,
}) => {
  const base = start("The weekend", "studio");
  insert(base, "poll", { items: [{ title: "Water" }, { title: "Land" }] });
  insert(base, "schedule", {
    items: [
      { title: "Swim", meta: "Sat 9:00" },
      { title: "Trail", meta: "Sun 8:00" },
    ],
  });
  insert(base, "pricing", {
    items: [
      { title: "Member", meta: "$20" },
      { title: "Guest", meta: "$10" },
    ],
  });
  insert(base, "tasks", { items: [{ title: "Swimsuit" }, { title: "Shoes" }] });
  const first = validateEdit(base, "page").design;
  const { change, bodies, errors } = await setup(page, first);
  await button(page, "Land").click();
  await button(page, "Save Trail").click();
  await button(page, "Choose Guest").click();
  await page.getByLabel("Shoes", { exact: true }).check();
  await page.getByLabel("New task", { exact: true }).fill("Do not send these words");
  const changed = structuredClone(first);
  for (const p of changed.parts) {
    p.items.reverse();
    p.items[0].title += " trip";
    p.items.push({ rowId: "r3", title: "New " + p.kind, meta: p.kind === "pricing" ? "$15" : undefined });
  }
  await change(changed);
  const check = async (suffix: string) => {
    await expect(button(page, "Land" + suffix)).toHaveAttribute("aria-pressed", "true");
    await expect(button(page, "Save Trail" + suffix)).toHaveAttribute("aria-pressed", "true");
    await expect(
      page
        .locator(".fd-plans > div")
        .filter({ hasText: "Guest" + suffix })
        .getByRole("button"),
    ).toHaveText("Selected");
    await expect(page.getByLabel("Shoes" + suffix, { exact: true })).toBeChecked();
    await expect(page.getByLabel("New task", { exact: true })).toHaveValue("Do not send these words");
  };
  await check(" trip");
  const removed = structuredClone(changed);
  removed.parts.forEach((p) => p.items.shift());
  await change(removed);
  await expect(
    page.locator(
      ".fd-poll [aria-pressed=true],.fd-save-event[aria-pressed=true],.fd-plans [aria-pressed=true]",
    ),
  ).toHaveCount(0);
  await expect(page.getByLabel("Swimsuit", { exact: true })).not.toBeChecked();
  await button(page, "Undo").click();
  await check(" trip");
  await button(page, "Undo").click();
  await check("");
  expect(bodies).toHaveLength(3);
  expect(bodies.join("")).not.toContain("Do not send these words");
  expect(errors).toEqual([]);
});

test("edited score supersedes the private score, keyboard focus survives a limit and drawing works without a pointer", async ({
  page,
}) => {
  const base = start("Play", "studio");
  insert(base, "scoreboard", {
    items: [
      { title: "East", meta: "1" },
      { title: "West", meta: "2" },
    ],
  });
  insert(base, "drawing", { settings: { variant: "sketchbook" } });
  const first = validateEdit(base, "page").design;
  const { change, errors } = await setup(page, first);
  const less = button(page, "Decrease East score");
  await less.press("Enter");
  await expect(less).toBeFocused();
  await expect(less).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByLabel("East score", { exact: true })).toHaveText("0");
  const next = structuredClone(first);
  next.parts[0].items[0].meta = "8";
  await change(next);
  await expect(page.getByLabel("East score", { exact: true })).toHaveText("8");
  const sketch = page.locator("svg.fx-draw");
  await sketch.press("Space");
  await sketch.press("ArrowRight");
  await sketch.press("Space");
  await expect(button(page, "Undo stroke")).toBeEnabled();
  await button(page, "Undo stroke").press("Enter");
  await expect(button(page, "Undo stroke")).toBeDisabled();
  expect(errors).toEqual([]);
});

test("dashboard drilldown keeps supplied values and uses sampled points for inspection", async ({ page }) => {
  const d = start("Mica", "studio");
  insert(d, "dashboard", {
    items: [
      { title: "Outstanding", meta: "$4200" },
      { title: "Completed", meta: "12" },
      { title: "Conversion", meta: "35%" },
    ],
  });
  const { errors } = await setup(page, d);
  await button(page, "12 months").click();
  const inspect = page.getByRole("slider", { name: "Inspect Outstanding" });
  await expect(inspect).toHaveAttribute("aria-valuetext", "Dec, $4,200");
  await inspect.press("ArrowLeft");
  await expect(inspect).toHaveAttribute("aria-valuetext", /^Nov/);
  await button(page, "30 days").click();
  await expect(page.locator(".fd-metrics strong")).toHaveText(["$4,200", "12", "35%"]);
  await expect(inspect).toHaveAttribute("aria-valuetext", "Day 30, $4,200");
  expect(errors).toEqual([]);
});

test("the hero and schedule bookmark the same event across reordering, restyling and undo", async ({
  page,
}) => {
  const base = start("Island walking club", "alpine");
  insert(base, "navbar");
  insert(base, "hero", { title: "Walk together", image: "pace", settings: { variant: "panorama" } });
  insert(base, "schedule", {
    title: "Walks",
    items: [
      { title: "Harbor steps", meta: "2027-07-03 · 09:30", tag: "Easy" },
      { title: "Forest path", meta: "Sun, July 4 · 11 am", tag: "Moderate" },
      { title: "Boardwalk", meta: "Wednesday", tag: "Easy" },
    ],
  });
  const design = validateEdit(base, "page").design;
  const { change, bodies, errors } = await setup(page, design);
  await send(page, "Show the next event in the hero");
  const region = page.getByRole("group", { name: "Featured event" });
  await expect(region).toContainText("Sat, Jul 3, 2027");
  const cover = page.locator(".fd-hero img");
  await expect(cover).toHaveCSS("object-position", "37% 0%");
  await expect(cover).toHaveCSS("clip-path", "none");
  await button(page, "Next event").click();
  await button(page, "Bookmark Forest path").click();
  await expect(button(page, "Save Forest path")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Saved only (1)").click();
  await expect(page.locator(".fd-programme li")).toHaveCount(1);
  await expect(page.locator(".fd-programme li")).toContainText("Forest path");
  const revision = structuredClone(design);
  revision.parts.find((p) => p.kind === "hero")!.settings.feature = "event";
  const list = revision.parts.find((p) => p.kind === "schedule")!;
  list.items.unshift(list.items.splice(1, 1)[0]);
  await change(revision);
  await expect(button(page, "Bookmark Forest path")).toHaveAttribute("aria-pressed", "true");
  await send(page, "Try a shiny Y2K aesthetic");
  await expect(page.locator(".fd-page")).toHaveAttribute("data-style", "y2k");
  await expect(button(page, "Save Forest path")).toHaveAttribute("aria-pressed", "true");
  await send(page, "Hide the hero detail");
  await expect(region).toHaveCount(0);
  await button(page, "Undo").click();
  await expect(button(page, "Bookmark Forest path")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Bookmark Forest path").click();
  await expect(page.locator(".fd-schedule-filter")).toContainText("No saved events");
  await button(page, "Saved only (0)").click();
  await expect(page.locator(".fd-programme li")).toHaveCount(3);
  await button(page, "Save Boardwalk").click();
  await button(page, "Saved only (1)").click();
  await button(page, "Save Boardwalk").press("Space");
  await expect(button(page, "Saved only (0)")).toBeFocused();
  await button(page, "Saved only (0)").press("Enter");
  await expect(page.locator(".fd-programme li")).toHaveCount(3);
  expect(bodies).toHaveLength(2);
  expect(bodies.join(" ")).not.toMatch(/savedOnly|bookmarks|saved in this tab/i);
  expect(errors).toEqual([]);
});

test("adding a live bag after choosing an item reflects private quantities without copying them", async ({
  page,
}) => {
  const design = start("Farm store", "garden");
  insert(design, "hero", { title: "Organic pantry", image: "breadshop", settings: { variant: "reverse" } });
  insert(design, "products", {
    title: "Kitchen shelf",
    items: [
      { title: "Apricots", meta: "$12" },
      { title: "Almonds", meta: "$8" },
    ],
  });
  const { bodies, errors } = await setup(page, design);
  await button(page, "Add to bag · Apricots").click();
  await send(page, "Show the shopping bag in the hero");
  const region = page.getByRole("group", { name: "Shopping bag preview" });
  await expect(region).toContainText("1 item · $12");
  await button(page, "Add to bag · Almonds").click();
  await expect(region).toContainText("2 items · $20");
  await button(page, "Visual edits").click();
  await page.getByLabel("Selected section").selectOption("hero");
  await page.getByLabel("Hero live detail").selectOption("");
  await expect(region).toHaveCount(0);
  await button(page, "Undo").click();
  await expect(region).toContainText("2 items · $20");
  await button(page, "Exit visual edits").click();
  for (const width of [320, 390, 680, 840, 1440]) {
    await page.setViewportSize({ width, height: 790 });
    expect(await region.evaluate((r) => r.scrollWidth - r.clientWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  expect(bodies).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("packing checklist counts distinct items, converts units, and keeps quantities attached to rows", async ({
  page,
}) => {
  const base = start("Field kit", "alpine");
  insert(base, "packing", {
    title: "Trail kit",
    items: [
      { title: "Helmet", text: "Pack the strap too.", meta: "380 g" },
      { title: "Coat", meta: "1.2 kg" },
      { title: "Lunch", meta: "1 bag" },
    ],
  });
  const design = validateEdit(base, "page").design;
  const { change, errors } = await setup(page, design);
  const bag = page.locator(".fv-bag");
  const check = (name: string) => bag.getByRole("checkbox", { name, exact: true });
  await expect(bag).toContainText("1.58 kg");
  await expect(bag).not.toContainText("g g");
  await check("Lunch").check();
  await expect(bag).toContainText("1 packed item has no weight");
  await button(page, "Increase Helmet").click();
  await expect(bag).toContainText("1.96 kg");
  await expect(bag).toContainText("3 of 3 packed");
  await check("Coat").uncheck();
  const after = structuredClone(design);
  const packing = after.parts[0];
  packing.items.reverse();
  packing.settings.variant = "suitcase";
  await change(after);
  await expect(bag).toContainText("0.76 kg");
  await expect(check("Coat")).not.toBeChecked();
  await expect(check("Lunch")).toBeChecked();
  await check("Helmet").uncheck();
  await expect(bag).toContainText("1 of 3 packed");
  await expect(bag).toContainText("Known weight");
  await button(page, "Undo").click();
  await expect(check("Helmet")).not.toBeChecked();
  expect(errors).toEqual([]);
});

test("a responsive page keeps its reading edge, data, bookmark and primary navigation across chart edits", async ({
  page,
}) => {
  const pageData = start("Lake club", "alpine");
  insert(pageData, "navbar", { settings: { variant: "pill" } });
  insert(pageData, "hero", {
    title: "New surroundings",
    image: "cove",
    text: "Walk with us each month to discover a new trail.",
    settings: { variant: "reverse" },
  });
  insert(pageData, "schedule", {
    title: "Upcoming hikes",
    items: [
      { title: "Summit", meta: "Sat, 2027-02-20 · 09:00", tag: "Fast" },
      { title: "Creek", meta: "Sat, 2027-02-27 · 11:00", tag: "Easy" },
    ],
  });
  insert(pageData, "table", {
    title: "Equipment",
    items: [
      { title: "Panniers", tag: "Accessories", meta: "2" },
      { title: "Pack", tag: "Cabin baggage", meta: "3" },
    ],
  });
  insert(pageData, "faq", { title: "Frequently asked questions" });
  insert(pageData, "footer", { title: "Lake club" });
  const { errors } = await setup(page, validateEdit(pageData, "page").design);
  const nav = page.locator(".fd-navbar");
  await expect(nav.getByRole("link", { name: "Home", exact: true })).toHaveCount(0);
  await expect(nav.locator(".fd-nav-action")).toHaveText("See hikes");
  await expect(nav.locator(".fd-nav-action")).toHaveAttribute("href", "#fd-schedule");
  const save = button(page, "Save Summit");
  await expect(save.locator("span")).toBeVisible();
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  const footer = page.locator(".fd-section[data-part=footer]");
  const color = await footer.evaluate((el) => getComputedStyle(el).backgroundColor);
  await send(
    page,
    "Add a histogram titled “Hike distances” with these values in km: 1, 2, 3, 4, 5. Use 2 bins.",
  );
  const chart = page.locator('[data-part="histogram"]');
  await expect(chart.locator(".fhist-x")).toHaveText("Distance (km)");
  await expect(chart.locator(".fhist-y")).toHaveText("Number of hikes");
  await expect(page.locator("[data-part=schedule]+[data-part=histogram]")).toHaveCount(1);
  await expect(footer).toHaveCSS("background-color", color);
  await expect(save).toHaveAttribute("aria-pressed", "true");
  const table = page.getByRole("table", { name: "Equipment" });
  const sorter = table.getByRole("button", { name: "Value" });
  await sorter.click();
  await sorter.click();
  for (const width of [1280, 390, 320, 768, 1440]) {
    await page.setViewportSize({ width, height: 810 });
    await expect(table.getByRole("columnheader", { name: "Value" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await expect(table.getByRole("row").nth(1)).toContainText("Pack");
    await expect(save).toHaveAttribute("aria-pressed", "true");
    const alignments = await page
      .locator(".fd-intro h2")
      .evaluateAll((nodes) => nodes.map((el) => getComputedStyle(el).textAlign));
    expect([...new Set(alignments)]).toEqual(["left"]);
    if (width < 420) {
      await expect(page.locator(".fd-hero p")).not.toHaveCSS("text-align", "right");
      const accessory = table.getByRole("cell", { name: "Accessories" });
      await expect(accessory).toBeVisible();
      expect(
        await accessory.evaluate((el) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          return r.getClientRects().length;
        }),
      ).toBe(1);
    }
  }
  expect(errors).toEqual([]);
});

test("the hero keeps its ride and links across layout changes, duplicates and a choice of sources", async ({
  page,
}) => {
  await page.goto("/fluid/demo/club");
  const links = page.locator(".fd-hero .fd-shortcuts a");
  const targets = () => links.evaluateAll((rows) => rows.map((a) => a.getAttribute("href")));
  const feature = page.getByRole("group", { name: "Featured event" });
  const ride = button(page, "Bookmark Greenbelt Gravel");
  await button(page, "Next event").click();
  await button(page, "Next event").click();
  await ride.click();
  await expect.poll(targets).toEqual(["#fd-schedule", "#fd-faq"]);
  await send(page, "Make the hero layout split");
  await expect(ride).toHaveAttribute("aria-pressed", "true");
  await send(page, "Use the Y2K theme");
  await expect(ride).toHaveAttribute("aria-pressed", "true");
  await button(page, "Undo").click();
  await expect(ride).toHaveAttribute("aria-pressed", "true");
  await send(page, "Add a histogram");
  await expect.poll(targets).toEqual(["#fd-schedule", "#fd-faq"]);
  await send(page, "Duplicate the schedule");
  await expect(page.locator('[data-part="schedule"]')).toHaveCount(2);
  await expect.poll(targets).toEqual(["#fd-schedule", "#fd-faq"]);
  await expect(ride).toHaveAttribute("aria-pressed", "true");
  await button(page, "Visual edits").click();
  await page.getByLabel("Selected section").selectOption("hero");
  const choice = page.getByLabel("Hero live detail");
  await expect(choice).toHaveValue("schedule");
  await choice.selectOption("schedule-2");
  await button(page, "Test interactions").click();
  await expect(feature).toContainText("Park Loop");
  await expect(button(page, "Bookmark Park Loop")).toHaveAttribute("aria-pressed", "false");
  await button(page, "Next event").click();
  await button(page, "Next event").click();
  await expect(ride).toHaveAttribute("aria-pressed", "false");
  await button(page, "Back to editing").click();
  await choice.selectOption("schedule");
  await expect(ride).toHaveAttribute("aria-pressed", "true");
});

test("undo of a removed schedule keeps its filter and bookmarks, without copying them to a new section", async ({
  page,
}) => {
  await page.goto("/fluid/demo/club");
  await button(page, "Bookmark Park Loop").click();
  await button(page, "Saved only (1)").click();
  await page.getByRole("button", { name: /^Pick a section\b/ }).click();
  await page.getByLabel("Choose a section").selectOption("schedule");
  await button(page, "Remove section").click();
  await expect(page.locator(".fd-programme")).toHaveCount(0);
  await button(page, "Undo").click();
  await expect(button(page, "Saved only (1)")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".fd-programme li")).toHaveCount(1);
  await expect(button(page, "Bookmark Park Loop")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Redo").click();
  await send(page, "Add a schedule");
  await expect(page.locator(".fd-programme")).toBeVisible();
  await expect(page.locator(".fd-schedule-filter")).toHaveCount(0);
});

test("poll choices align to the page's reading edge, and a vote survives realignment", async ({ page }) => {
  const design = start("Music poll", "night");
  design.theme.align = "left";
  insert(design, "poll");
  await setup(page, design);
  const poll = page.locator(".fd-poll");
  const choice = poll.getByRole("button").first();
  await choice.click();
  for (const alignment of ["left", "right", "center"]) {
    if (alignment === "right") await send(page, "Align the page right");
    if (alignment === "center") await send(page, "Center the page");
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(() =>
        poll.evaluate((el, edge) => {
          const rect = el.closest(".fd-inner")!.getBoundingClientRect();
          const first = el.querySelector("button")!.getBoundingClientRect();
          const diff =
            edge === "left"
              ? first.left - rect.left
              : edge === "right"
                ? first.right - rect.right
                : (first.left + first.right - rect.left - rect.right) / 2;
          return Math.abs(diff);
        }, alignment),
      )
      .toBeLessThan(2);
  }
});
