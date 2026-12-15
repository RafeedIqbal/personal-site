// Run against a local production build. Every edit is intercepted in the
// browser. No prompt or design leaves the browser, and no AI keys are needed.
import assert from "node:assert/strict";
import { chromium, firefox, webkit, expect, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { start, insert } from "../lib/fluid/catalog.ts";
import { kinds, styles, readDesign, type Design, type Kind } from "../lib/fluid/design.ts";
import { heroLayouts } from "../lib/fluid/directions.ts";
import { elements, isExtra } from "../lib/fluid/elements.ts";
import { modesFor, modeGallery, setMode } from "../lib/fluid/modes.ts";
import { verifyControls } from "./fluid-controls.mts";
import { waitForCanvasMedia } from "./fluid-ready.mts";
import { showcase } from "../lib/fluid/showcase.ts";

const origin = new URL(process.env.FLUID_LOCAL || "http://127.0.0.1:3000");
assert(
  origin.protocol === "http:" && ["127.0.0.1", "localhost"].includes(origin.hostname),
  "Use a local Fluid host.",
);
const engine = process.env.FLUID_ENGINE ?? "chromium";
assert(engine === "chromium" || engine === "webkit" || engine === "firefox");
const suite = new Set(process.argv.slice(2));
const widths = [320, 390, 580, 768, 1080, 1440];
const cases = new Map<string, Design>();
const coverage = new Set<string>();
const groups = new Map<string, Kind[]>();
for (const kind of kinds) {
  if (kind === "hero") continue;
  const name = isExtra(kind)
    ? elements[kind].group
    : ["navbar", "sidebar", "links"].includes(kind)
      ? "navigation"
      : "base";
  const group = groups.get(name) ?? [];
  group.push(kind);
  groups.set(name, group);
}
for (const name of suite)
  assert(
    groups.has(name) || ["views", "covers", "themes", "controls"].includes(name),
    "Unknown suite " + name,
  );
for (const [group, members] of groups) {
  if (suite.size && !suite.has(group) && !suite.has("views")) continue;
  const count = Math.max(...members.map((kind) => modesFor(kind).length));
  for (let i = 0; i < count; i++) {
    const design = start("Open studio", "studio");
    if (group === "navigation")
      for (const kind of ["gallery", "article", "form"] as const) insert(design, kind);
    for (const kind of members) {
      const mode = modesFor(kind)[i];
      if (!mode) continue;
      setMode(design, insert(design, kind), mode);
      coverage.add(kind + "/" + mode);
    }
    cases.set(group + " " + (i + 1), design);
  }
}
if (!suite.size || suite.has("views"))
  assert.deepEqual(coverage, new Set(modeGallery.map(({ kind, mode }) => kind + "/" + mode)));
if (!suite.size || suite.has("covers")) {
  for (const variant of heroLayouts) {
    const design = start("Between tides", "studio");
    insert(design, "sidebar");
    insert(design, "hero", {
      title: "Between tides",
      image: "cove",
      text: "Photographs from the edge of the sea.",
      settings: { variant },
    });
    insert(design, "gallery");
    cases.set("cover " + variant, design);
  }
}
if (!suite.size || suite.has("themes")) {
  for (const style of styles) cases.set("theme " + style, showcase(style));
}

async function inspect(page: Page) {
  return page.evaluate(() => {
    const issues = new Set<string>();
    if (document.documentElement.scrollWidth > innerWidth + 1) issues.add("page wider than viewport");
    const root = document.querySelector(".fd-page")!;
    for (const el of root.querySelectorAll<HTMLElement>(".fx,.fd-inner,.fd-hero h1,.fd-intro :is(h1,h2)")) {
      const kind = el.closest<HTMLElement>("[data-id]")?.dataset.part;
      if (el.scrollWidth > el.clientWidth + 3)
        issues.add(kind + " overflow in " + (el.className || el.tagName));
      if (el.matches(".fd-intro :is(h1,h2)")) {
        // axe cannot infer a text background through a decorative gradient.
        for (let parent: Element | null = el; parent; parent = parent.parentElement) {
          const color = getComputedStyle(parent).backgroundColor;
          if (color === "transparent" || color === "rgba(0, 0, 0, 0)") continue;
          if (getComputedStyle(el).color === color) issues.add(kind + " invisible heading");
          break;
        }
      }
    }
    for (const el of root.querySelectorAll<HTMLElement>("button,a,select,input,textarea,summary")) {
      if (
        el.closest(
          "dialog:not([open]),[hidden],[inert],.fd-table,[data-layout=slider] .fd-tile:not(:first-child),[data-compact=true]>.fd-jumps",
        )
      )
        continue;
      const { width, height, x, right } = el.getBoundingClientRect();
      if (!width || !height || getComputedStyle(el).visibility === "hidden") continue;
      const part = el.closest<HTMLElement>("[data-id]")?.dataset.part;
      const name = part + " " + (el.getAttribute("aria-label") || el.textContent || el.tagName).slice(0, 32);
      if (x < -1 || right > innerWidth + 1) issues.add(name + " outside viewport");
      if (width < 23.99 || height < 23.99)
        issues.add(name + " small control " + Math.round(width) + "×" + Math.round(height));
    }
    // A grid cell can fit while breaking even a short word in two. In
    // these fixed examples normal words should stay intact. Multiple
    // fragments on one line (for example bidi runs) are fine.
    const text = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = text.nextNode(); node; node = text.nextNode()) {
      const value = node.nodeValue;
      const el = node.parentElement;
      if (
        !value ||
        !el ||
        !/\p{L}[\p{L}\p{N}]{2,}/u.test(value) ||
        el.closest("svg,select,script,style,dialog:not([open]),[hidden],[inert],.sr-only") ||
        el.offsetWidth < 2
      )
        continue;
      const part = el.closest<HTMLElement>("[data-id]")?.dataset.part;
      if (!part) continue;
      range.selectNodeContents(node);
      if (range.getClientRects().length < 2) continue;
      for (const match of value.matchAll(/\p{L}[\p{L}\p{N}]{2,}/gu)) {
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const rects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1);
        if (rects.length > 1 && Math.abs(rects.at(-1)!.top - rects[0].top) > rects[0].height * 0.7)
          issues.add(part + " split word “" + match[0] + "”");
      }
    }
    return [...issues];
  });
}

const browser = await { chromium, firefox, webkit }[engine].launch();
const issues: string[] = [];
let current = "Startup",
  design: Design;
try {
  const context = await browser.newContext({ reducedMotion: "reduce", timezoneId: "UTC" });
  const page = await context.newPage();
  page.on("pageerror", (e) => issues.push(current + " " + e.message));
  await page.route("**/api/fluid/**", (route) =>
    route.fulfill({ json: { design, focus: "page", usage: { route: "direct", calls: [] } } }),
  );
  await page.goto(origin.origin + "/fluid");
  const field = page.locator(".fluid-composer textarea");
  await expect(field).toBeEditable();
  let n = 0;
  async function mount(name: string, fixture: Design) {
    current = name;
    design = fixture;
    assert(readDesign(design), name);
    await field.fill("Synthetic design study number " + ++n);
    await field.press("Enter");
    await expect(field, name).toHaveValue("", { timeout: 20_000 });
    await expect(page.locator(".fd-page [data-part][data-id]"), name).toHaveCount(design.parts.length);
    await expect(page.locator(".fx-placeholder"), name).toHaveCount(0);
    await expect(page.locator(".fd-page"), name).toHaveAttribute("data-style", design.theme.style);
    const mounted = await page.locator(".fd-page [data-part][data-id]").evaluateAll((nodes) =>
      nodes.map((node) => ({
        id: node.getAttribute("data-id"),
        kind: node.getAttribute("data-part"),
        mode: node.getAttribute("data-variant"),
        children: node.childElementCount,
      })),
    );
    for (const part of design.parts) {
      const item = mounted.find((el) => el.id === part.id);
      assert(item && item.children && item.kind === part.kind, name + " missing " + part.id);
      if (part.settings.variant) assert.equal(item.mode, part.settings.variant, name + " " + part.id);
    }
  }
  if (suite.has("controls")) await verifyControls(page, groups, mount, issues);
  for (const [name, fixture] of cases) {
    await mount(name, fixture);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 860 });
      await waitForCanvasMedia(page, name);
      const bad = await inspect(page);
      if (bad.length) issues.push(name + " at " + width + "px — " + bad.slice(0, 4).join(", "));
      if (process.env.FLUID_AXE === "1") {
        // The same button can lose its text or be covered by a neighbour
        // at a breakpoint even if its own bounding box stays large enough.
        const audit = new AxeBuilder({ page });
        if (width === widths.at(-1)) {
          audit.withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
        } else {
          audit.include(".fd-page").withRules(["label-content-name-mismatch", "target-size"]);
        }
        const { violations } = await audit.analyze();
        for (const violation of violations) {
          const targets = violation.nodes.slice(0, 2).map((node) => node.target.join(" "));
          issues.push(name + " at " + width + "px — " + violation.id + " " + targets.join(", "));
        }
      }
    }
    if (n % 25 === 0) console.log(engine, n, "of", cases.size);
  }
} finally {
  await browser.close();
}
if (cases.size)
  console.log(
    engine,
    coverage.size,
    "component views,",
    cases.size,
    "fixtures,",
    cases.size * widths.length,
    "viewport checks",
  );
for (const message of issues) console.error(message);
assert.equal(issues.length, 0, "Unexpected catalog issues");
