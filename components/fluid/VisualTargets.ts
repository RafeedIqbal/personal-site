import { useLayoutEffect, useState, type CSSProperties, type RefObject } from "react";
import type { Design, Part } from "@/lib/fluid/design";
import { contrast } from "@/lib/fluid/colors";
import { images } from "@/lib/fluid/images";
import { copyValue, type Target } from "@/lib/fluid/visual";

export type Box = { left: number; top: number; width: number; height: number };
export type Hit = { target: Target; node: HTMLElement; box: Box };
export type Stage = RefObject<HTMLDivElement | null>;

function bounds(node: Element): Box {
  const { left, top, width, height } = node.getBoundingClientRect();
  return { left, top, width, height };
}
function contains(box: Box, x: number, y: number) {
  return (
    box.width > 2 &&
    box.height > 2 &&
    box.left <= x &&
    box.left + box.width >= x &&
    box.top <= y &&
    box.top + box.height >= y
  );
}
function sections(stage: Stage) {
  return Array.from(stage.current?.querySelectorAll<HTMLElement>(".fd-page [data-part][data-id]") ?? []);
}
export function sectionNode(stage: Stage, id: string) {
  return sections(stage).find((node) => node.dataset.id === id);
}
export function useAreas(stage: Stage, design: Design, enabled: boolean) {
  const [areas, set] = useState<Record<string, Box>>({});
  useLayoutEffect(() => {
    const root = stage.current;
    if (!root || !enabled) return;
    let frame = 0;
    function measure() {
      frame = 0;
      const next: Record<string, Box> = {};
      for (const node of sections(stage)) next[node.dataset.id!] = bounds(node);
      set((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    const watch = new ResizeObserver(schedule);
    watch.observe(root);
    for (const section of sections(stage)) watch.observe(section);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
    };
  }, [stage, design, enabled]);
  return areas;
}

const inline =
  "h1,h2,h3,h4,p,figcaption,button,summary,dt,dd,strong,b,blockquote,span,small,em,a,li,td,th,img";
const trim = (s: string | undefined | null) => s?.replace(/\s+/g, " ").trim();

// A caption, tag or photo may repeat across cards. Sorted and filtered
// collections annotate each public source position. On simpler lists use
// the exact visible occurrence only when the mapping is unambiguous.
function identify(node: HTMLElement, part: Part, design: Design): Target | undefined {
  const source = node.closest<HTMLElement>("[data-source-id]")?.dataset.sourceId;
  if (source) {
    const linked = design.parts.find((p) => p.id === source);
    if (!linked || !node.dataset.editField) return;
    part = linked;
  }
  const id = part.id;
  const explicit = node.closest<HTMLElement>("[data-source-row]")?.dataset.sourceRow;
  const label = node.closest<HTMLElement>("[data-edit-label]")?.dataset.editLabel;
  if (label && design.parts.some((p) => p.id === label)) return { id: label, field: "label" };
  const field = node.closest<HTMLElement>("[data-edit-field]")?.dataset.editField;
  if (field === "title" || field === "label" || field === "text" || field === "meta" || field === "tag") {
    if (explicit !== undefined && part.items[Number(explicit)] && field !== "label")
      return { id, row: Number(explicit), field };
    if (field !== "tag" && field !== "meta") return { id, field };
  }
  const image = node.tagName === "IMG";
  const value = image ? node.getAttribute("src") : trim(node.textContent);
  if (!value) return;
  const fields = image ? (["image"] as const) : (["title", "text", "tag", "meta"] as const);
  for (const field of fields) {
    const matches = part.items.flatMap((item, row) => {
      if (explicit !== undefined && Number(explicit) !== row) return [];
      const text = field === "image" ? item.image && images[item.image].src : trim(item[field]);
      return text === value ? [row] : [];
    });
    if (matches.length === 1) return { id, row: matches[0], field };
    if (matches.length > 1) {
      const peers = Array.from(node.closest("[data-id]")?.querySelectorAll(node.tagName) ?? []).filter(
        (other) =>
          !other.closest(".sr-only,dialog:not([open]),[hidden]") &&
          (image ? other.getAttribute("src") : trim(other.textContent)) === value,
      );
      if (matches.length === peers.length && peers.includes(node))
        return { id, row: matches[peers.indexOf(node)], field };
      return;
    }
  }
  if (image) return part.image || part.kind === "hero" ? { id, field: "image" } : undefined;
  if (node.matches(".fd-brand")) {
    if (part.title === "Home") return { id, field: "name" };
    return { id, field: "title" };
  }
  if (part.kind === "footer" && design.name === value && part.title !== value) return { id, field: "name" };
  for (const field of ["title", "text", "label"] as const) {
    if (trim(part[field]) === value) return { id, field };
  }
  if (node.tagName === "P" && part.text?.includes(value)) return { id, field: "text" };
}

// The app is inert in selection mode. Inspect only its public design fields,
// never inputs or scratch data from a running widget.
export function hitTest(stage: Stage, design: Design, x: number, y: number): Hit | undefined {
  const blocks = sections(stage);
  const host = blocks
    .filter((n) => contains(bounds(n), x, y))
    .sort((a, b) => Number(b.tagName === "NAV") - Number(a.tagName === "NAV"))[0];
  const part = design.parts.find((p) => p.id === host?.dataset.id);
  if (!host || !part) return;
  for (const node of Array.from(host.querySelectorAll<HTMLElement>(inline)).reverse()) {
    const box = bounds(node);
    if (!contains(box, x, y) || node.closest(".sr-only,dialog:not([open]),[hidden]")) continue;
    const style = getComputedStyle(node);
    if (style.visibility === "hidden" || style.opacity === "0") continue;
    const target = identify(node, part, design);
    if (!target) continue;
    return { node, target, box };
  }
  return { target: { id: part.id }, node: host, box: bounds(host) };
}
// Find a caret in the public text node under the editing plane. Inspect
// glyph positions only on activation, never on the pointer-move path.
function textOffset(node: HTMLElement, value: string, x: number, y: number) {
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let child;
  while ((child = walker.nextNode())) {
    const text = child.textContent;
    if (!text || !text.trim()) continue;
    const start = value.indexOf(text);
    if (start === -1) continue;
    range.selectNodeContents(child);
    const rect = range.getBoundingClientRect();
    if (rect.top > y || rect.bottom < y) continue;
    let lo = 0,
      hi = text.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      range.setStart(child, mid);
      range.setEnd(child, mid + 1);
      const bounds = range.getBoundingClientRect();
      if (bounds.bottom < y || (bounds.top <= y && bounds.left + bounds.width / 2 < x)) lo = mid + 1;
      else hi = mid;
    }
    return start + lo;
  }
  return value.length;
}

export function inlineStyle(hit: Hit, design: Design, x: number, y: number) {
  const style = getComputedStyle(hit.node);
  const box = hit.box;
  const right = Math.min(
    innerWidth,
    document.querySelector(".fve-plane")?.getBoundingClientRect().right ?? innerWidth,
  );
  const width = Math.max(144, Math.min(right - 24, box.width + 12));
  const fontSize = Math.max(16, Math.min(92, parseFloat(style.fontSize)));
  const height = Math.min(Math.max(54, box.height + 20, fontSize * 1.55), innerHeight * 0.48);
  const value = hit.node.hasAttribute("data-edit-label")
    ? (trim(hit.node.textContent?.replace(/^\d{2}(?=\D)/, "")) ?? "")
    : copyValue(design, hit.target);
  const caret =
    hit.target.field === "text" || value.length > 64 || value.includes("\n")
      ? textOffset(hit.node, value, x, y)
      : null;
  const rgb = style.color.match(/\d+/g)?.slice(0, 3);
  const fg =
    rgb?.length === 3 ? "#" + rgb.map((c) => Number(c).toString(16).padStart(2, "0")).join("") : "#142121";
  const page = style.getPropertyValue("--paper").trim();
  const background =
    /^#[0-9a-f]{6}$/i.test(page) && contrast(page, fg) >= 4.5
      ? page
      : contrast("#ffffff", fg) > contrast("#000000", fg)
        ? "#ffffff"
        : "#000000";
  const input: CSSProperties = {
    top: Math.max(12, Math.min(innerHeight - height - 64, box.top - 6)),
    left: Math.max(12, Math.min(right - 12 - width, box.left - 6)),
    width,
    height,
    fontFamily: style.fontFamily,
    fontSize,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    letterSpacing: style.letterSpacing,
    lineHeight: Math.max(1, parseFloat(style.lineHeight) / parseFloat(style.fontSize) || 1.2),
    textAlign: style.textAlign as CSSProperties["textAlign"],
    textTransform: style.textTransform as CSSProperties["textTransform"],
    color: fg,
    backgroundColor: background + "fa",
  };
  return { value, caret, style: input };
}
