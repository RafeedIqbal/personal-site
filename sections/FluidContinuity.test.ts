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
