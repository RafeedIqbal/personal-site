// Rebuild the local Explore thumbnails from real Fluid components. The browser
// receives fixtures and never submits a prompt to the host or a provider.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { chromium, expect } from "@playwright/test";
import { insert, start } from "../lib/fluid/catalog.ts";
import { kinds, styles, readDesign, type Design, type Kind } from "../lib/fluid/design.ts";
import { starterStyle } from "../lib/fluid/alignment.ts";
import { heroLayouts, type HeroLayout } from "../lib/fluid/directions.ts";
import { readableTheme } from "../lib/fluid/colors.ts";
import { modeGallery, setMode } from "../lib/fluid/modes.ts";
import { directEdit } from "../lib/fluid/edits.ts";
import { trialCommand } from "../lib/fluid/suggestions.ts";
import { workspaceExamples } from "../lib/fluid/sales/appearance.ts";
import { trials } from "../lib/fluid/trials.ts";
import { waitForCanvasMedia } from "./fluid-ready.mts";
import { showcase } from "../lib/fluid/showcase.ts";

function cover(variant: HeroLayout) {
  const d = start("Between tides", "studio");
  insert(d, "hero", {
    title: d.name,
    image: "cove",
    text: "A photographic journal from the edge of the sea.",
    settings: { variant },
  });
  insert(d, "gallery", { title: "Collection" });
  return d;
}

// Include real destinations for navigation and search. Keep the examples
// consistent across each section's variants so the differences are visible.
const navigation = [
  "navbar",
  "sidebar",
  "links",
  "footer",
  "commands",
  "minimap",
  "sitemap",
  "toc",
  "quickfind",
  "megapanel",
];
function element(kind: Kind, mode?: string) {
  if (kind === "crm") {
    const app = directEdit(trialCommand(kind), null)!.design;
    if (mode) setMode(app, app.parts[0], mode);
    return app;
  }
  const d = start("Fieldwork", starterStyle(kind));
  const part = insert(d, kind, kind === "hero" ? { image: "studio" } : {});
  if (navigation.includes(kind) || (kind === "button" && mode === "jump")) {
    if (kind === "navbar" || kind === "sidebar") insert(d, "hero", { title: "In the wild", image: "pines" });
    insert(d, "gallery", { title: "Photos" });
    insert(d, "article", { title: "Journal" });
    insert(d, "form", { title: "Contact" });
  }
  if (mode) setMode(d, part, mode);
  return d;
}

const host = new URL(process.env.FLUID_LOCAL || "http://127.0.0.1:3000");
if (host.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(host.hostname))
  throw Error("Use a local Fluid host.");
const out = process.env.FLUID_SHEETS || "public/fluid/previews";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 880, height: 940 },
    reducedMotion: "reduce",
    timezoneId: "UTC",
  });
  await page.clock.setFixedTime(new Date("2026-09-09T10:09:00Z"));
  let design: Design;
  let sequence = 0;
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/fluid/**", (route) =>
    route.fulfill({
      json: { design, focus: "page", usage: { route: "direct", calls: [] } },
    }),
  );
  await page.goto(host.origin + "/fluid");
  const field = page.getByRole("form", { name: "Fluid prompt" }).getByRole("textbox");
  await expect(field).toBeEditable();
  await page.addStyleTag({
    content: `
    .fr-entry {display:none!important}
    .fluid-dock, .fluid-coach, nextjs-portal {opacity:0 !important}
    .fd-experiment {display:none !important}
    .fd-page {padding-bottom:0}
    .fluid-editor[data-adaptive]>.fluid-stage {grid-row:1/-1}
    .fluid-editor[data-adaptive] .rs-aside {max-height:1090px}
    .fluid-editor:has(.fd-page [data-part=footer])::after {display:block; content:""; height:1100px}
    .fd-page .fd-section .fd-inner {padding-block: 28px}
    .fd-page .fd-intro p {display:none}
    .fd-page .fd-content, .fd-page .fd-frame {min-height:0}
    .fd-page .fd-section:is(:only-child,[data-part=footer],[data-part=links],[data-part=commands],[data-part=minimap],[data-part=sitemap],[data-part=toc],[data-part=quickfind],[data-part=megapanel],[data-part=button]) {min-height: 56.25vw;display:grid;align-content:center}
    .fd-page .fd-section .fd-inner {min-width:0}
    .fd-page .fd-section:has(.fx) .fd-intro {margin-block-end:20px}
    .fd-page .fd-section:is([data-part=gallery],[data-part=collage],[data-part=filmstrip],[data-part=drawing],[data-part=showreel],[data-part=dashboard],[data-part=calendar],[data-part=map],[data-part=wheel]) .fd-intro {display:none}
  `,
  });
  const capture = async (name: string, d: Design, kind?: Kind) => {
    if (process.env.VERBOSE) console.log("Rendering", name);
    if (!readDesign(d)) throw Error("Invalid preview for " + name);
    design = d;
    const pageView = !kind || kind === "navbar" || kind === "sidebar" || kind === "hero";
    const focusSize: Partial<Record<Kind, number>> = {
      button: 580,
      ticker: 750,
      divider: 660,
      article: 820,
      workspace: 1136,
      crm: 1360,
    };
    const width = kind === "navbar" ? 928 : pageView ? 1180 : ((kind && focusSize[kind]) ?? 960);
    const overlay = name === "button-dialog" || kind === "megapanel";
    await page.setViewportSize({ width, height: overlay ? Math.round((width * 9) / 16) : 1100 });
    await field.fill("Synthetic design study for review " + ++sequence);
    await field.press("Enter");
    await expect(field).toHaveValue("", { timeout: 20_000 });
    await expect(page.locator(".fd-page [data-part][data-id]")).toHaveCount(d.parts.length);
    await expect(page.locator(".fx-placeholder")).toHaveCount(0);
    const subject = page.locator(".fd-page [data-part=" + (kind ?? "hero") + "]");
    if (kind) {
      const part = d.parts.find((p) => p.kind === kind)!;
      await expect(subject).toBeAttached();
      if (part.settings.variant) await expect(subject).toHaveAttribute("data-variant", part.settings.variant);
    }
    if (kind === "button" && (name === "button-reveal" || name === "button-dialog")) {
      await subject.getByRole("button").click();
    }
    if (kind === "megapanel") {
      const toggle = subject.locator(".fi-open");
      if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
    }
    await waitForCanvasMedia(page, name);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    const preferred = Math.round((width * 9) / 16);
    // Focus the tool itself and give tall tools some extra height before
    // fitting the screenshot into the common aspect ratio.
    const height =
      pageView || overlay || kind === "crm"
        ? preferred
        : await subject.evaluate((el, preferred) => {
            const { top, height } = el.getBoundingClientRect();
            const h = Math.min(1024, Math.max(preferred, Math.ceil(height)));
            window.scrollTo({ top: top + window.scrollY, behavior: "instant" });
            return h;
          }, preferred);
    if (errors.length) throw new Error(name + " failed: " + errors.join(", "));
    // The same landscape behind a slim header makes otherwise distinct
    // navigation thumbnails hard to tell apart. Show the actual wide header
    // together with its open drawer. Crop rails to the active side.
    if (kind === "navbar") {
      await page.mouse.move(2, 500);
      const headerHeight = Math.ceil(await subject.evaluate((el) => el.getBoundingClientRect().bottom)) + 8;
      const header = await page.screenshot({
        clip: { x: 0, y: 0, width, height: headerHeight },
        animations: "disabled",
      });
      const narrow = 794;
      await page.setViewportSize({ width: narrow, height: 840 });
      await subject.getByRole("button", { name: "Open navigation" }).click();
      await expect(page.getByRole("dialog", { name: "Navigation" })).toBeVisible();
      const menuHeight = height - headerHeight;
      const menu = await page.screenshot({
        clip: { x: 0, y: 0, width: narrow, height: Math.round((narrow * menuHeight) / width) },
        animations: "disabled",
      });
      await page.keyboard.press("Escape");
      return sharp({ create: { width, height, channels: 3, background: "#fff" } })
        .composite([
          { input: header, left: 0, top: 0 },
          { input: await sharp(menu).resize(width, menuHeight).png().toBuffer(), left: 0, top: headerHeight },
        ])
        .png()
        .toBuffer();
    }
    const shot = await page.screenshot({
      clip: kind === "sidebar" ? { x: 0, y: 0, width: 736, height: 414 } : { x: 0, y: 0, width, height },
      animations: "disabled",
    });
    if (overlay && (await page.locator("dialog[open]").count())) await page.keyboard.press("Escape");
    return shot;
  };
  // Twelve tiles per sheet keep the number of small image requests low.
  async function sheets<K extends string>(section: string, values: readonly K[], get: (key: K) => Design) {
    for (let i = 0; i < values.length; i += 12) {
      const name = section + "-" + Math.floor(i / 12);
      if (process.env.SELECT && !process.env.SELECT.split(",").includes(name)) continue;
      const tiles = [];
      const width = 384,
        height = 216;
      for (const [index, key] of values.slice(i, i + 12).entries()) {
        const fixture = get(key);
        const kind =
          section === "elements" || section === "trials"
            ? (key as Kind)
            : section === "workspace"
              ? "crm"
              : section === "variants"
                ? modeGallery[i + index].kind
                : undefined;
        const image = await capture(key, fixture, kind);
        tiles.push({
          input: await sharp(image)
            .resize(width, height, {
              fit: "contain",
              background: readableTheme(fixture.theme).background,
            })
            .png()
            .toBuffer(),
          left: (index % 4) * width,
          top: Math.floor(index / 4) * height,
        });
      }
      // Compose in Node. The production content policy deliberately disallows
      // loading temporary data URLs into the site.
      await sharp({ create: { width: width * 4, height: height * 3, channels: 3, background: "#fff" } })
        .composite(tiles)
        .webp({ quality: 84 })
        .toFile(out + "/" + name + ".webp");
      console.log(name, tiles.length);
    }
  }
  // Put the initial live examples on one sheet instead of pulling a dozen
  // different full sheets into a visitor's first interaction with Explore.
  await sheets(
    "trials",
    trials.map(([kind]) => kind),
    (kind) => {
      const launched = directEdit(trialCommand(kind), null);
      if (!launched) throw Error("Could not start " + kind);
      return launched.design;
    },
  );
  const demo = directEdit(trialCommand("crm"), null);
  if (!demo) throw Error("Missing CRM demo");
  await sheets(
    "workspace",
    workspaceExamples.map((e) => e.prompt),
    (command) => {
      const design = directEdit(command, demo.design)?.design;
      if (!design) throw Error("Could not apply workspace example " + command);
      return design;
    },
  );
  await sheets("elements", kinds, element);
  await sheets("themes", styles, showcase);
  await sheets("covers", heroLayouts, cover);
  const views = new Map(modeGallery.map(({ kind, mode }) => [kind + "-" + mode, { kind, mode }]));
  await sheets("variants", [...views.keys()], (key) => {
    const { kind, mode } = views.get(key)!;
    return element(kind, mode);
  });
  if (!process.env.SELECT || process.env.WRITE_ORDER === "1") {
    const hash = createHash("sha256")
      .update(
        JSON.stringify([
          kinds,
          styles,
          heroLayouts,
          modeGallery,
          trials.map(([kind]) => kind),
          workspaceExamples.map((e) => e.prompt),
        ]),
      )
      .digest("hex");
    writeFileSync(out + "/order.sha256", hash + "\n");
  }
} finally {
  await browser.close();
}
