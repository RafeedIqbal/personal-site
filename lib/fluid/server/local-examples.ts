import { insert, start, music } from "../catalog.ts";
import { validateEdit, type Design } from "../design.ts";
import { configure, detectStyle, directEdit, mentions } from "../edits.ts";
import type { Generator } from "./router.ts";

// Repeatable local examples for browser tests and offline development. Never bundled into the Worker.
function example(prompt: string, prior: Design | null): Design {
  const s = prompt.toLowerCase();
  const style = detectStyle(s) ?? "studio";
  if (prior && /style|redesign|look|theme|same sections|font|vibe/.test(s))
    return { ...prior, theme: { style } };
  if (prior) {
    const design = structuredClone(prior);
    for (const { kind } of mentions(s)) configure(insert(design, kind), s);
    if (JSON.stringify(design) !== JSON.stringify(prior)) return design;
    return { ...design, theme: { style } };
  }
  const d = start("Found Objects", style);
  const nav = () => insert(d, "navbar");
  switch (style) {
    case "signal":
      d.name = "Stereo Log";
      insert(d, "sidebar");
      insert(d, "dashboard");
      insert(d, "table");
      return d;
    case "orbital":
      d.name = "Planet Nova";
      if (/\b(navbar|nav bar|navigation)\b/.test(s)) nav();
      insert(d, "hero", {
        title: "Planet Nova",
        text: "College radio for the night shift. Find us at 91.7 FM, every night from nine until sunrise.",
        image: "saturn",
        settings: { variant: "center" },
      });
      insert(d, "gallery", {
        title: "On the dial",
        label: "Gallery",
        items: music,
        settings: { filter: true, crop: "square" },
      });
      insert(d, "playlist");
      insert(d, "guestbook");
      break;
    case "coast":
      d.name = "Ada West";
      nav();
      insert(d, "hero", {
        title: "Between tides",
        text: "A photographic record of the changing coast, from the drift line to the cliffs.",
        image: "cove",
        settings: { variant: "stack" },
      });
      insert(d, "gallery", {
        title: "Shore studies",
        label: "Gallery",
        settings: { variant: "masonry", crop: "original" },
      });
      insert(d, "article", {
        title: "About Ada",
        text: "I photograph the edges of islands, often revisiting the same shore each winter. These pictures were made on foot over six years.",
      });
      break;
    case "index":
      d.name = "Mesa Office";
      nav().settings.variant = "numbered";
      insert(d, "hero", {
        title: "An office for architecture",
        image: "courtyard",
        settings: { variant: "stack" },
      });
      insert(d, "article", {
        title: "Garden rooms",
        text: "A series of shaded colonnades around a planted court.",
        image: "glass",
      });
      insert(d, "article", {
        title: "North block",
        text: "A screen of precast concrete brings daylight deep into a city workshop.",
        image: "facade",
      });
      break;
    case "poster":
      d.name = "Sun Sound";
      nav();
      insert(d, "hero", {
        title: "Sun Sound",
        text: "Two days in the orchard. July 17 and 18.",
        image: "rays",
        settings: { variant: "poster" },
      });
      insert(d, "schedule");
      break;
    case "xerox":
      d.name = "Dust Press";
      nav();
      insert(d, "hero", {
        title: "Dust Press",
        text: "Rare cuts and singles from the back room. New stock every Friday.",
        image: "concert",
      });
      insert(d, "gallery", { title: "Fresh wax", label: "Records", items: music });
      break;
    case "kitchen":
      d.name = "Kitchen window";
      nav();
      insert(d, "hero", {
        title: "Kitchen window",
        text: "Weeknight recipes from my mother’s little green notebook.",
        image: "pasta",
      });
      insert(d, "cards");
      break;
    case "journal":
      d.name = "The Margin";
      nav();
      insert(d, "hero", { title: "The Margin", text: "An independent journal of essays and short fiction." });
      insert(d, "article", {
        title: "A table by the window",
        image: "reading",
        text: "On the first morning of winter the woman at the counter put a small vase of almond blossom on every table. Outside the bakery it was still dark. One by one, the regulars came in and took their ordinary places.\n\nI sat with my book open, listening to a page turn across the room. The baker brushed flour from his apron and went to the door.",
      });
      break;
    default:
      nav();
      insert(d, "hero", {
        title: "Found Objects",
        text: "A small collection of useful and curious things.",
        image: "studio",
      });
      insert(d, "cards");
      insert(d, "article");
  }
  for (const { kind } of mentions(s))
    if (!d.parts.some((p) => p.kind === kind) && !["image", "article"].includes(kind)) insert(d, kind);
  insert(d, "footer", { title: d.name });
  return d;
}
export const localExamples: Generator = async ({ prompt, design, focus }) => {
  const direct = directEdit(prompt, design, focus);
  return {
    edit:
      direct ??
      validateEdit(
        example(prompt, design),
        "page",
        "Local example. Creative generation needs a configured API key.",
      ),
    provider: direct ? "direct" : "example",
  };
};
