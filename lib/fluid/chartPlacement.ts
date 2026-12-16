import type { Design, Part } from "./design.ts";

const graphs = new Set([
  "histogram",
  "trend",
  "scatter",
  "donut",
  "radar",
  "heatmap",
  "waterfall",
  "boxplot",
  "bubbleplot",
  "stackbars",
]);
const closing = new Set(["faq", "guestbook", "newsletter", "form", "footer"]);
const chrome = new Set(["hero", "navbar", "sidebar", "divider", "ticker", "links", "button"]);
const generic = new Set([
  "and",
  "the",
  "for",
  "our",
  "with",
  "from",
  "each",
  "data",
  "chart",
  "number",
  "total",
  "count",
  "this",
  "your",
]);

function subjects(label: string) {
  const tokens = label.toLowerCase().match(/[\p{L}]{3,}/gu) ?? [];
  return new Set(tokens.filter((t) => !generic.has(t)).map((t) => t.replace(/([a-z]{2,}[^s])s$/, "$1")));
}

// Only a new, unpositioned chart on an existing page. Placement is visual,
// never a data binding. Don't change any sibling's ID, content or order.
export function positionChart(design: Design, chart: Part) {
  if (!graphs.has(chart.kind)) return;
  const { parts } = design;
  const index = parts.indexOf(chart);
  if (index < 1) return;
  const words = subjects(chart.title);
  let target = parts.findIndex((p) => closing.has(p.kind));
  const end = target < 0 ? index : target;
  let best = 0;
  for (let i = 0; i < end; i++) {
    const item = parts[i];
    if (chrome.has(item.kind)) continue;
    const nouns = subjects([item.title, item.label].join(" "));
    const score = [...words].filter((w) => nouns.has(w)).length;
    if (score > best) {
      best = score;
      target = i + 1;
    }
  }
  // Preserve the order of analyses already attached to this section.
  while (target >= 0 && target < index && graphs.has(parts[target].kind)) target++;
  if (target < 0 || target >= index) return;
  parts.splice(index, 1);
  parts.splice(target, 0, chart);
}
