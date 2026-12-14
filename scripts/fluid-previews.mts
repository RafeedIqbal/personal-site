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

function element(kind: Kind) {
  const d = start("Fieldwork", starterStyle(kind));
  if (["navbar", "sidebar", "links"].includes(kind)) {
    insert(d, kind);
    if (kind !== "links") insert(d, "hero", { title: "In the wild", image: "pines" });
    insert(d, "gallery", { title: "Photos" });
    insert(d, "article", { title: "Journal" });
    insert(d, "form", { title: "Contact" });
  } else if (kind === "hero") insert(d, kind, { image: "studio" });
  else insert(d, kind);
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
  await page.route("**/api/fluid/**", (route) =>
    route.fulfill({
      json: { design, focus: "page", usage: { route: "direct", calls: [] } },
    }),
  );
  await page.goto(host.origin + "/fluid");
  const field = page.getByRole("textbox", { name: "Describe your website or edit" });
  await expect(field).toBeEditable();
  await page.addStyleTag({
    content: `
    .fluid-dock, nextjs-portal {opacity:0 !important}
    .fd-page {padding-bottom:0}
    .fd-page .fd-section .fd-inner {padding-block: 28px}
    .fd-page .fd-intro p {display:none}
    .fd-page .fd-content, .fd-page .fd-frame {min-height:0}
    .fd-page .fd-section:only-child {min-height: 56.25vw;display:grid;align-content:center}
    .fd-page .fd-section:only-child .fd-inner {min-width:0}
    .fd-page .fd-section:is([data-part=gallery],[data-part=collage],[data-part=filmstrip],[data-part=drawing],[data-part=showreel],[data-part=dashboard],[data-part=calendar],[data-part=map],[data-part=wheel]) .fd-intro {display:none}
  `,
  });
  const capture = async (name: string, d: Design) => {
    if (!readDesign(d)) throw Error("Invalid preview for " + name);
    design = d;
    const width = name === "sidebar" ? 1152 : d.parts.length > 1 ? 920 : 760;
    await page.setViewportSize({ width, height: 960 });
    await field.fill("Preview " + name);
    await field.press("Enter");
    await expect(field).toHaveValue("");
    await expect(page.locator(".fd-page [data-part]")).toHaveCount(d.parts.length);
    await expect(page.locator(".fx-placeholder")).toHaveCount(0);
    await page.evaluate(async () => {
      const pictures = [...document.querySelectorAll<HTMLImageElement>(".fd-page img")];
      for (const img of pictures) img.loading = "eager";
      await Promise.all([document.fonts.ready, ...pictures.map((img) => img.decode())]);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    return page.screenshot({
      clip: { x: 0, y: 0, width, height: Math.round((width * 9) / 16) },
      animations: "disabled",
    });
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
        const image = await capture(key, get(key));
        tiles.push({
          input: await sharp(image).resize(width, height).png().toBuffer(),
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
  await sheets("elements", kinds, element);
  await sheets("themes", styles, showcase);
  await sheets("covers", heroLayouts, cover);
  if (!process.env.SELECT) {
    const hash = createHash("sha256")
      .update(JSON.stringify([kinds, styles, heroLayouts]))
      .digest("hex");
    writeFileSync(out + "/order.sha256", hash + "\n");
  }
} finally {
  await browser.close();
}
