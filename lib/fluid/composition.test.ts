import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readDesign, styles } from "./design.ts";
import { colorways } from "./colorways.ts";
import { contrast } from "./colors.ts";
import { directEdit } from "./edits.ts";
import { showcase, fromExample } from "./showcase.ts";
import { assetIds, images } from "./images.ts";
import { subjectImages } from "./subjects.ts";
import { exampleCommand } from "./directions.ts";
import { applyOperations, prepare } from "./server/compose.ts";
import { canChooseStyle } from "./server/brief.ts";
import { brandedPage, finishComposition } from "./server/composition.ts";
import { insert, start } from "./catalog.ts";

test("every theme has five distinct readable colorways and an exact saved gallery example", () => {
  const triples = new Set<string>();
  for (const style of styles) {
    const options = colorways(style);
    assert.equal(options.length, 5);
    for (const c of options) {
      triples.add([c.background, c.ink, c.accent].join(" "));
      assert(contrast(c.background, c.ink) >= 4.5, style);
      assert(contrast(c.background, c.accent) >= 3, style);
    }
    const spec = fromExample(exampleCommand(style))!;
    assert.deepEqual(spec.design, showcase(style));
    assert(readDesign(spec.design), style);
  }
  assert.equal(triples.size, 5 * styles.length);
  for (const brief of ["give me a 90s-esque website", "Y2K site"]) {
    const copies = Array.from({ length: 48 }, (_, i) => directEdit(brief, null, "", "revision" + i)!.design);
    assert.equal(new Set(copies.map((d) => d.theme.background)).size, 5);
    assert.deepEqual(copies[0], directEdit(brief, null, "", "revision0")!.design);
    const update = directEdit("Remix the colors", copies[0])!;
    assert.notEqual(copies[0].theme.background, update.design.theme.background);
    assert.deepEqual(copies[0].parts, update.design.parts);
  }
});

test("subject matching, explicit images, combined briefs and stable local artwork", () => {
  const keys = new Set(assetIds);
  assert(keys.size >= 444);
  const credits = readFileSync("docs/fluid-assets.md", "utf8");
  for (const id of keys) {
    const media = images[id];
    assert(media.alt.trim(), id);
    if (!media.src.endsWith(".webp")) continue;
    if (!["nightwave", "disc"].includes(id)) assert(credits.includes("| " + id + " | ["), id);
    for (const width of [240, 560, 1280]) {
      const file = "public" + media.src.replace("/1280/", "/" + width + "/");
      assert.equal(readFileSync(file).toString("ascii", 8, 12), "WEBP", file);
    }
  }
  const both = subjectImages("A bookshop with a café");
  assert(both.includes("bookroom") && both.includes("latte"));
  assert.equal(subjectImages("An indoor climbing gym")[0], "wallclimb");
  for (const [request, expected] of [
    ["A page for our bouldering gym", ["wallclimb", "gymwall", "boulder"]],
    ["An alpine climbing retreat", ["summitlight", "glacial", "ascent"]],
    ["A site for a community cycling group", ["commute", "parklane", "cityride", "twowheels", "cycleway"]],
    ["A local dance school for beginners", ["dancestudio", "rehearsal", "movement"]],
  ] as const) {
    const site = start("Setting", "studio");
    const lead = insert(site, "hero", { image: "climber" });
    finishComposition(site, request);
    assert((expected as readonly string[]).includes(lead.image ?? ""), request + ": " + lead.image);
  }
  assert(!subjectImages("A cycling club ride").includes("ride"));
  const d = showcase("cafe");
  const hero = d.parts.find((p) => p.kind === "hero")!;
  hero.image = "cliff";
  finishComposition(d, "A bakery website with a photo of the cliff");
  assert.equal(hero.image, "cliff");
});
test("a portfolio can use a different lead without displacing a photo from its caption", () => {
  const d = start("Fieldwork", "coast");
  const hero = insert(d, "hero", { title: "Close encounters", image: "fox" });
  const gallery = insert(d, "gallery", {
    items: [
      { title: "Woodland fox", image: "fox" },
      { title: "Barn owl", image: "barnowl" },
      { title: "Grizzly bear", image: "grizzly" },
      { title: "Otter", image: "otter" },
    ],
  });
  const chosen = structuredClone(gallery.items);
  const prompt = "A wildlife photo portfolio website with a gallery.";
  finishComposition(d, prompt);
  assert(hero.image && subjectImages(prompt).includes(hero.image));
  assert(!gallery.items.some((item) => item.image === hero.image));
  assert.deepEqual(gallery.items, chosen);
  hero.image = "fox";
  finishComposition(d, prompt + " Use a photo of a fox.");
  assert.equal(hero.image, "fox");
  assert.deepEqual(gallery.items, chosen);
});
test("respect explicit colors and preserve historical dates and standalone tools", () => {
  const d = start("Spirit", "studio");
  insert(d, "navbar");
  insert(d, "hero");
  const calendar = insert(d, "calendar", { items: [{ title: "Event", meta: "2024-03-03" }] });
  finishComposition(
    d,
    "A gallery website with upcoming events on March 3, 2024. Use midnight blue with bold gold typography.",
  );
  assert.equal(d.theme.headingColor, "#e3b34d");
  assert.equal(d.theme.background, "#0c1831");
  assert.notEqual(d.theme.ink, d.theme.headingColor);
  assert.equal(calendar.items[0].meta, "2024-03-03");
  const date = new Date("2026-12-17T18:00Z");
  finishComposition(d, "Show upcoming events", date);
  assert(Date.parse(calendar.items[0].meta!) > date.getTime());
  assert.equal(new Date(calendar.items[0].meta!).getUTCDay(), 0);
  const duo = start("My band", "studio");
  finishComposition(duo, "Make a site using cream and forest green.");
  assert.deepEqual(new Set([duo.theme.ink, duo.theme.background]), new Set(["#fff7de", "#164734"]));
  assert(brandedPage("A site for a bakery with navigation at the top and a first visit guide"));
  assert(!brandedPage("A drawing tool with a timer. No home page, just the tools."));
});

// Synthetic development briefs, deliberately separate from timed trials.
// Raw plans let the normalizer and schema be exercised without API credentials.
test("32 development plans replay through retrieval, composition and strict validation", () => {
  const samples = JSON.parse(readFileSync("lib/fluid/fixtures/briefs.json", "utf8")) as {
    prompt: string;
    variation: string;
    plan: unknown;
  }[];
  assert.equal(samples.length, 32);
  for (const { prompt, variation, plan } of samples) {
    const brief = prepare(prompt, null, "", variation);
    const { design } = applyOperations(null, plan, brief.choices, prompt);
    assert(readDesign(design), prompt);
    const hero = design.parts.find((p) => p.kind === "hero");
    assert.notEqual(hero?.image, "bakery");
    for (const p of design.parts) {
      if (p.kind === "team")
        assert(
          p.items.every((r) => !r.image),
          p.title,
        );
      if (p.kind === "pricing" && prompt.includes("ticket prices"))
        assert(p.items.every((r) => r.meta?.endsWith("/ visit")));
      assert(!/^[.\s…-]*$/.test(p.title), prompt);
      for (const r of p.items) assert(!/^[.\s…-]*$/.test(r.title), prompt);
    }
  }
});

test("a complete named look keeps working sections, combined requests go to the planner", () => {
  const d = start("Vinyl", "studio");
  insert(d, "navbar");
  insert(d, "hero", { title: "Radio evenings", image: "vinyl" });
  insert(d, "guestbook");
  for (const [command, style] of [
    ["I want a glossy Y2K look", "y2k"],
    ["Try the playful nineties homepage vibe.", "orbital"],
    ["Go with a geometric Bauhaus aesthetic.", "bauhaus"],
    ["Switch to a clean Swiss grid style", "swiss"],
  ] as const) {
    const a = directEdit(command, d, "page", "opaque-request")!.design;
    assert.equal(a.theme.style, style);
    assert.deepEqual(a.parts, d.parts);
    const b = directEdit(command, a, "page", "opaque-request")!.design;
    assert.notEqual(a.theme.background, b.theme.background);
    assert.deepEqual(a.parts, b.parts);
  }
  assert.equal(canChooseStyle("Give it the feel of a Paris department store", d), true);
  for (const compound of [
    "Style the gallery like a treehouse.",
    "Add photos with an art deco theme",
    "I want a Y2K theme but keep the photo",
    "Use a Y2K theme and add a poll",
    "Try a purple and pink theme",
    "I want the Y2K look with navy buttons.",
  ]) {
    assert.equal(canChooseStyle(compound, d), false, compound);
  }
  assert.equal(directEdit("I want a Y2K theme with two photos", d), null);
  assert.equal(directEdit("Make an app for a 1990s music shop", null), null);
  const next = applyOperations(
    d,
    {
      ops: [
        { op: "edit", target: "page", set: ["accent=#b62840"] },
        { op: "edit", target: "hero", set: ["title=New name", "image=disc"] },
      ],
    },
    ["hero"],
    "Give this a Y2K aesthetic.",
  );
  assert.deepEqual(next.design.parts, d.parts);
  assert.equal(next.design.theme.style, "y2k");
  assert.equal(next.focus, "page");
});
