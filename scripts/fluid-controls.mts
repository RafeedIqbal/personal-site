// Round trips through a component's real views, a second theme and a small
// viewport. Test a visitor's input, not just a fingerprint of the markup.
import assert from "node:assert/strict";
import { expect, type Page } from "@playwright/test";
import { insert, start } from "../lib/fluid/catalog.ts";
import { type Design, type Kind } from "../lib/fluid/design.ts";
import { modesFor, setMode } from "../lib/fluid/modes.ts";

const fields = ":is(input,textarea,select):visible";
const types = [
  "range",
  "text",
  "textarea",
  "number",
  "color",
  "select-one",
  "date",
  "email",
  "search",
  "checkbox",
];

type Probe = { i: number; type: string; value: string; stage?: { label: string; value: string } };

async function exercise(page: Page, kind: Kind): Promise<Probe | undefined> {
  const list = page.locator('[data-part="' + kind + '"]').locator(fields);
  if (kind === "crm") {
    // Grouping and chart controls change the design that the next fixture
    // replaces. Use a private search in all seven views and move a specific
    // deal wherever the current view exposes a stage control. A card that
    // moves lanes cannot be tracked by its old position in the DOM.
    const app = page.locator('[data-part="crm"] .rs');
    const search = app.getByRole("searchbox", { name: "Search deals" });
    const value = (await search.inputValue()) === "Northstar" ? "Layers" : "Northstar";
    await search.fill(value);
    await expect(search).toHaveValue(value);
    const probe: Probe = { i: 0, type: "search", value };
    const label =
      "Stage for " + (value === "Northstar" ? "Northstar · Enterprise expansion" : "Layers · Team rollout");
    const stage = app.getByLabel(label, { exact: true });
    if (await stage.count()) {
      const next = (await stage.inputValue()) === "Qualified" ? "Proposal" : "Qualified";
      await stage.selectOption(next);
      await expect(stage).toHaveValue(next);
      probe.stage = { label, value: next };
    }
    return probe;
  }
  const controls = await list.evaluateAll(
    (nodes, priority) =>
      nodes
        .map((el, i) => {
          const node = el as HTMLInputElement;
          return {
            i,
            type: node.type,
            value: node.value,
            min: node.min,
            max: node.max,
            length: node.maxLength,
            step: node.step,
            checked: node.checked,
            disabled: node.disabled || node.readOnly,
            option:
              node instanceof HTMLSelectElement
                ? [...node.options].find((o) => !o.disabled && !!o.value && o.value !== node.value)?.value
                : undefined,
          };
        })
        .filter((c) => !c.disabled && priority.includes(c.type))
        .sort((a, b) => priority.indexOf(a.type) - priority.indexOf(b.type)),
    types,
  );

  for (const c of controls) {
    const field = list.nth(c.i);
    const change = { timeout: 3500 };
    if (c.type === "checkbox") {
      await field.setChecked(!c.checked, change);
      return { i: c.i, type: c.type, value: String(!c.checked) };
    }
    let next = c.value.startsWith("L") ? "Second draft" : "Local draft";
    if (c.type === "select-one") {
      if (!c.option) continue;
      next = c.option;
      await field.selectOption(next, change);
    } else {
      if (c.type === "number" || c.type === "range") {
        const min = Number(c.min || 0),
          max = Number(c.max || (c.type === "range" ? 100 : Number.MAX_SAFE_INTEGER));
        const value = Number(c.value),
          step = Number(c.step) || 1;
        next = String(
          Number((value + step <= max ? value + step : Math.max(min, value - step)).toPrecision(9)),
        );
      }
      if (c.type === "color") next = c.value === "#facade" ? "#abcdef" : "#facade";
      if (c.type === "email") next = c.value.startsWith("demo") ? "sample@example.org" : "demo@example.org";
      if (c.type === "date") next = c.value === "2030-01-03" ? "2030-01-04" : "2030-01-03";
      if (c.length > 0) next = next.slice(0, c.length);
      if (next === c.value) continue;
      await field.fill(next, change);
    }
    // A tool may snap the slider to a valid step, or normalize typed text.
    // Compare its actual result after that conversion.
    const value = await field.inputValue(change);
    if (value !== c.value) return { i: c.i, type: c.type, value };
  }
}

export async function verifyControls(
  page: Page,
  groups: Map<string, Kind[]>,
  mount: (name: string, design: Design) => Promise<void>,
  issues: string[],
) {
  const sampled = new Set<string>();
  const components = new Set<Kind>();
  let crmMoves = 0;
  for (const [name, members] of groups) {
    if (name === "navigation") continue;
    const count = Math.max(...members.map((k) => modesFor(k).length));
    for (let base = 0; base < count; base++) {
      const label = name + " starting at " + (base + 1);
      function example(offset: number) {
        const design = start("Open studio", offset === 0 ? "studio" : offset % 2 ? "cloud" : "night");
        for (const kind of members) {
          const modes = modesFor(kind);
          setMode(design, insert(design, kind), modes[(base + offset) % modes.length]);
        }
        return design;
      }
      await page.setViewportSize({ width: 1240, height: 860 });
      await mount(label, example(0));
      const tests = [];
      for (const kind of members) {
        const mode = modesFor(kind)[base];
        if (!mode) continue;
        const field = await exercise(page, kind);
        if (field) tests.push({ kind, mode, ...field });
      }
      if (!tests.length) continue;
      for (let offset = 1; offset < count; offset++) {
        await page.setViewportSize({ width: offset % 2 ? 360 : 1240, height: 860 });
        await mount(label, example(offset));
      }
      await page.setViewportSize({ width: 1240, height: 860 });
      await mount(label, example(0));
      for (const { kind, mode, i, type, value, stage } of tests) {
        const key = kind + "/" + mode;
        components.add(kind);
        sampled.add(key);
        const section = page.locator('[data-part="' + kind + '"]');
        const control =
          kind === "crm"
            ? section.getByRole("searchbox", { name: "Search deals" })
            : section.locator(fields).nth(i);
        if (stage) {
          await expect(
            section.getByLabel(stage.label, { exact: true }),
            key + " private deal change",
          ).toHaveValue(stage.value);
          crmMoves++;
        }
        const found = await control
          .evaluate(
            (el: HTMLInputElement) => (el.type === "checkbox" ? String(el.checked) : el.value),
            undefined,
            { timeout: 2000 },
          )
          .catch(() => null);
        if (found !== value)
          issues.push(key + " " + type + " changed from " + value + " to " + (found ?? "missing"));
      }
    }
  }
  for (const mode of modesFor("crm")) assert(sampled.has("crm/" + mode), "Missing CRM control " + mode);
  assert(crmMoves >= 3, "Expected real deal movement in the pipeline, dashboard and table");
  console.log(crmMoves, "verified CRM stage changes");
  console.log(components.size, "components,", sampled.size, "round trips with a changed control");
  assert(components.size >= 110 && sampled.size >= 325, "Unexpectedly few controls were available");
  await expect(page.locator(".fluid-composer textarea")).toBeEditable();
}
