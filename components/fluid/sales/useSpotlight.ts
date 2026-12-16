import { useLayoutEffect, useRef } from "react";

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
const px = (n: number) => Math.round(n) + "px";
const box = (el: Element) => el.getBoundingClientRect();

// Everything here is relative to the active CRM. A phone preview and the
// inert design underneath a suggested edit can have identical controls.
function anchor(root: HTMLElement, step: number, metric: string) {
  const row = "[data-tour-record]";
  const total = '[data-stat="' + metric + '"]';
  const preferred = [
    row,
    total,
    ".rs-card[data-tour-record]",
    "tr[data-tour-record]",
    ".rs-reports > .rs-panel",
    ".rs-goal",
  ];
  for (const selector of [preferred[step], row, total, ".rs-head"]) {
    const match = root.querySelector<HTMLElement>(selector);
    if (match && match.offsetWidth) return match;
  }
}

function revealField(target: HTMLElement, field: HTMLElement) {
  const scroll = target.closest<HTMLElement>(".rs-lanes,.rs-table-scroll");
  if (!scroll || scroll.scrollWidth <= scroll.clientWidth) return;
  const bounds = box(scroll);
  const item = box(field);
  const fixed = target.querySelector('[data-col="company"]');
  const left = fixed ? box(fixed).right : bounds.left;
  if (item.right > bounds.right) scroll.scrollLeft += item.right - bounds.right;
  else if (item.left < left) scroll.scrollLeft += item.left - left;
}

// Prefer context (column labels, owner and chart title). When it won't
// fit, show the exact cell, amount or bar instead of cutting a row in half.
function focusAreas(target: HTMLElement, field: HTMLElement) {
  const whole = box(target);
  const areas = [whole];
  const header = target.matches("tr:first-child")
    ? target.closest("table")?.querySelector("thead")
    : target.matches(".rs-card") && !target.previousElementSibling?.matches(".rs-card")
      ? target.parentElement?.querySelector(".rs-lane-head")
      : null;
  if (header?.clientHeight) {
    const top = box(header).top;
    areas.unshift(new DOMRect(whole.left, top, whole.width, whole.bottom - top));
  }
  if (field !== target) {
    const cell = box(field);
    if (header?.clientHeight) {
      const top = box(header).top;
      areas.push(new DOMRect(cell.left, top, cell.width, cell.bottom - top));
    }
    areas.push(cell);
    const title = target.querySelector(".rs-name > span:last-child");
    if (title) areas.push(box(title));
  } else if (target.matches(".rs-card")) {
    const price = target.querySelector(":scope > strong");
    if (price) {
      areas.push(new DOMRect(whole.left, whole.top, whole.width, box(price).bottom - whole.top + 8));
      areas.push(box(price));
    }
  } else if (target.matches(".rs-kpi")) {
    const total = target.querySelector("b");
    if (total) areas.push(box(total));
  } else if (target.matches(".rs-goal")) {
    const total = target.querySelector(":scope > strong");
    if (total) {
      const amount = box(total);
      const caption = total.nextElementSibling;
      if (caption)
        areas.push(
          new DOMRect(whole.left, amount.top - 2, whole.width, box(caption).bottom - amount.top + 5),
        );
      areas.push(amount);
    }
  } else {
    const graph = target.querySelector(".rs-graph");
    const axis = target.querySelector(".rs-axis");
    const point = target.querySelector("[data-tour-owner]");
    const ring = target.querySelector(".rs-ring-box");
    if (graph && axis) {
      const plot = box(graph);
      const scale = box(axis);
      const label = graph.querySelector(".rs-point > span");
      const h = (label ? box(label).bottom : plot.bottom) - plot.top + 14;
      areas.push(new DOMRect(scale.left, plot.top - 10, plot.right - scale.left, h));
      if (point) {
        const bar = box(point);
        areas.push(new DOMRect(bar.left, plot.top - 10, bar.width, h));
      }
    } else if (ring) areas.push(box(ring));
  }
  return areas;
}

// Use the rendered boxes rather than assuming a particular table width,
// rail position or chart height. Keep the prompt and the editor out of the
// dimmed area. Only advancing or resizing may reposition the workspace.
export function useSpotlight(step: number, metric: string, mode: string, active: boolean, paused: boolean) {
  const guide = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const overlay = guide.current!;
    const root = overlay.closest<HTMLElement>(".rs");
    const stage = root?.closest<HTMLElement>(".fluid-stage");
    const frame = overlay.querySelector<HTMLElement>(".rs-tour-frame");
    const card = overlay.querySelector<HTMLElement>(".rs-coach");
    if (!root || !stage || !frame || !card || !active) return;
    const main = root.querySelector<HTMLElement>(".rs-main")!;
    let marked: HTMLElement | undefined;

    const place = (reveal: boolean) => {
      const bounds = box(stage);
      const rect = box(overlay);
      const top = Math.max(rect.top, bounds.top, 0);
      const bottom = Math.min(rect.bottom, bounds.bottom, window.innerHeight);
      const width = rect.width;
      const height = bottom - top;
      if (!width || height <= 0) return;
      frame.style.top = px(top - rect.top);
      frame.style.height = px(height);
      const margin = height < 349 ? 8 : width < 500 || height < 551 ? 12 : 18;
      const gap = 20;
      const target = anchor(root, step, metric);
      if (marked !== target) {
        marked?.removeAttribute("data-tour-focus");
        marked = target;
      }
      const compact = paused || !target;
      if (compact) {
        marked?.removeAttribute("data-tour-focus");
        return;
      }
      target.setAttribute("data-tour-focus", "");
      const field =
        target.querySelector<HTMLElement>(step === 3 ? '[data-col="commission"]' : '[data-col="amount"]') ??
        target;
      if (reveal) revealField(target, field);

      const { width: cw, height: ch } = box(card);
      const clip = target.closest(".rs-table-scroll, .rs-lanes");
      const container = clip ? box(clip) : rect;
      const areas = focusAreas(target, field);
      const room = (area: DOMRect) => {
        const left = Math.max(area.left, container.left) - rect.left;
        const right = Math.min(area.right, container.right) - rect.left;
        const fits = cw + gap + margin + 3;
        const beside = width - right >= fits ? "right" : left >= fits ? "left" : "";
        return { area, left, right, beside, space: height - 2 * margin - (beside ? 0 : gap + ch) };
      };
      const { area, left, right, beside, space } =
        areas.map(room).find((r) => r.area.height <= r.space) ?? room(areas.at(-1)!);
      const focusHeight = Math.min(area.height, Math.max(0, space));
      const focusTop = area.top + (area.height - focusHeight) / 2 - top;
      const under =
        height - focusTop - focusHeight >= ch + gap + margin ||
        (focusTop < ch + gap + margin && focusTop + focusHeight / 2 <= height / 2);
      const low = margin + (!beside && !under ? gap + ch : 0);
      const high = height - margin - focusHeight - (!beside && under ? gap + ch : 0);
      const delta = reveal ? Math.round(focusTop - clamp(focusTop, low, high)) : 0;
      const before = stage.scrollTop;
      if (delta) stage.scrollBy({ top: delta, behavior: "instant" });
      const y = focusTop - (stage.scrollTop - before);
      const x = clamp(left - 3, 5, width - 5);
      const end = clamp(right + 3, x, width - 5);
      const start = clamp(y - 3, 5, height - 5);
      const stop = clamp(y + focusHeight + 3, start, height - 5);
      const center = field === target ? (x + end) / 2 : box(field).left - rect.left + box(field).width / 2;
      const cx = beside === "right" ? end + gap : beside === "left" ? x - gap - cw : center - cw / 2;
      const cy = beside ? (start + stop - ch) / 2 : under ? stop + gap : start - gap - ch;
      const cardX = clamp(cx, margin, width - cw - margin);
      const cardY = clamp(cy, margin, height - ch - margin);
      const side = beside || (under ? "below" : "above");
      const pointer = beside
        ? clamp((start + stop) / 2 - cardY, 24, ch - 24)
        : clamp(center - cardX, 24, cw - 24);
      const visible =
        end - x > 10 &&
        stop - start > 10 &&
        focusHeight > 12 &&
        (beside || cardY >= stop + 6 || cardY + ch <= start - 6);
      frame.dataset.side = visible ? side : "center";
      for (const [key, value] of Object.entries({
        x,
        end,
        start,
        stop,
        pointer,
        bottom: cardY + ch,
        right: cardX + cw,
        left: visible ? cardX : (width - cw) / 2,
        top: visible ? cardY : (height - ch) / 2,
      }))
        frame.style.setProperty("--tour-" + key, px(value));
    };
    place(true);
    const frameId = requestAnimationFrame(() => {
      place(true);
      if (!paused && !document.querySelector("dialog[open]")) {
        card.querySelector<HTMLElement>("h3")?.focus({ preventScroll: true });
      }
    });
    const resize = new ResizeObserver(() => place(true));
    for (const el of [stage, root, main, card, marked]) if (el) resize.observe(el);
    const update = () => place(false);
    stage.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(frameId);
      resize.disconnect();
      stage.removeEventListener("scroll", update, true);
      marked?.removeAttribute("data-tour-focus");
    };
  }, [step, metric, mode, active, paused]);
  return guide;
}
