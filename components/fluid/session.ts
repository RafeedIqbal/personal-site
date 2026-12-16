import type { QueryPoint } from "./sales/Actions";
import { flushSync } from "react-dom";
import { kinds, styles, type Design, type Edit, type Theme } from "@/lib/fluid/design";
import { displayTheme, styleNames } from "@/lib/fluid/directions";
import { trials } from "@/lib/fluid/trials";
import { trialCommand, addCommand } from "@/lib/fluid/suggestions";
import { palette } from "@/lib/fluid/colors";
import { dollars, totals, type Receipt, type MeasuredCall } from "@/lib/fluid/usage";
import { draftActions, type Draft, type DraftAction } from "./history";
import { scrollStage } from "./fit";
import { faces } from "./theme";
import { warmWidgets } from "./extra/Extra";

export type Step = Pick<Edit, "design" | "focus"> & { description: string; filterChange?: boolean };
export type TimelinePoint = Step & { record?: string; view?: boolean; query?: QueryPoint };
export type Timeline = { past: TimelinePoint[]; future: TimelinePoint[] };

// A targeted "undo record change" can reach past a layout edit. Remove
// exactly its marker and leave the intervening design entries in order.
export function recordMarker(
  history: Timeline,
  step: TimelinePoint,
  event: "commit" | "undo" | "redo",
): Timeline {
  const remove = (items: TimelinePoint[]) => items.filter((p) => p.record !== step.record);
  const add = (items: TimelinePoint[]) => [...items.slice(-19), step];
  if (event === "undo") return { past: remove(history.past), future: add(history.future) };
  return { past: add(history.past), future: event === "redo" ? remove(history.future) : [] };
}
export const emptyTimeline: Timeline = { past: [], future: [] };

export function recordChange(
  draft: Draft | null,
  step: Step,
  usage: Receipt | null,
  action: DraftAction = "edit",
  coalesce = false,
): Draft {
  // Tab and filter browsing can produce many revisions of one view.
  // Never coalesce a written request, a paid receipt, or a different section.
  const replace =
    coalesce &&
    action === "view" &&
    draft?.actions?.at(-1) === "view" &&
    !draft.receipts?.at(-1)?.calls.length;
  const prior = <T>(list: T[]) => (replace ? list.slice(0, -1) : list);
  return {
    // Two tabs can start from the same built-in example.
    id: draft?.revision ? draft.id : crypto.randomUUID(),
    revision: (draft?.revision ?? 0) + 1,
    updated: Date.now(),
    design: step.design,
    focus: step.focus,
    prompts: [...prior(draft?.prompts ?? []), step.description],
    actions: [...prior(draft ? draftActions(draft) : []), action],
    receipts: [...prior(draft?.receipts ?? draft?.prompts.map(() => null) ?? []), usage],
  };
}
export function combineReceipt(usage: Receipt | undefined, orphaned: MeasuredCall[]): Receipt | null {
  if (!orphaned.length) return usage ?? null;
  return { route: usage?.route ?? orphaned[0].provider, calls: [...orphaned, ...(usage?.calls ?? [])] };
}
export function receiptLabel(receipt: Receipt) {
  if (!receipt.calls.length) return (receipt.route === "direct" ? "Direct edit" : "Local example") + " · $0";
  const sum = totals([receipt]);
  const model = receipt.calls.length > 1 ? receipt.calls.length + " calls" : receipt.calls[0].model;
  const time = receipt.calls.reduce((n, c) => n + c.ms, 0) / 1000;
  const tokens =
    sum.input.toLocaleString("en-US") +
    " in · " +
    (sum.missingOutput ? "—" : sum.output.toLocaleString("en-US")) +
    " out";
  const cost = sum.missing
    ? sum.nanoUSD
      ? dollars(sum.nanoUSD) + " reported"
      : "cost unknown"
    : dollars(sum.nanoUSD);
  return [model, sum.missing && !sum.input ? "tokens unknown" : tokens, cost, time.toFixed(1) + "s"].join(
    " · ",
  );
}
export function warmTheme(theme: Theme) {
  const defaults = palette(theme);
  const pair = [theme.heading ?? defaults[3], theme.body ?? defaults[4]];
  return Promise.allSettled(
    pair.map((font, i) => document.fonts.load((i ? "400 16px " : "700 48px ") + faces[font])),
  );
}
// A direct command already names the asset. Start the local download in
// parallel with the edit, without sending a partial prompt or loading all groups.
export function warmCommand(prompt: string) {
  const value = prompt.trim().toLowerCase();
  const style = styles.find((key) => value === "use the " + styleNames[key].toLowerCase() + " theme");
  if (style) void warmTheme({ style });
  const kind =
    trials.find(([kind]) => value === trialCommand(kind).toLowerCase())?.[0] ??
    kinds.find((key) => value === addCommand(key).toLowerCase());
  if (kind) void warmWidgets([{ kind }]);
}
export async function prepareCanvas(design: Design) {
  // Load only the requested families and widget groups. A slow font cannot
  // block an otherwise usable preview.
  const overrides = new Set(design.parts.flatMap((part) => (part.settings.font ? [part.settings.font] : [])));
  const fonts = [...overrides].map((font) => document.fonts.load("700 48px " + faces[font]));
  await Promise.race([
    Promise.allSettled([warmTheme(displayTheme(design)), warmWidgets(design.parts), ...fonts]),
    new Promise((resolve) => setTimeout(resolve, 280)),
  ]);
}
export function animate(theme: Theme) {
  return theme.motion !== false && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
export async function showEdit(theme: Theme, update: () => void) {
  if (!document.startViewTransition || !animate(theme) || document.hidden) {
    update();
    return;
  }
  const change = document.startViewTransition(() => flushSync(update));
  // Animations are progressive enhancement. Don't interrupt editing if the
  // browser skips the snapshots (e.g. when switching tabs).
  void change.ready.catch(() => {});
  await change.updateCallbackDone;
}
// A workspace can be several screens tall. Reveal the changed controls
// above the floating prompt instead of jumping to the top of the page.
export function revealWorkspace(root: HTMLElement | null, before: Design | null, after: Design) {
  if (!root || !before) return false;
  for (const next of after.parts) {
    if (next.kind === "crm") {
      const previous = before.parts.find((p) => p.id === next.id);
      if (!previous) return false;
      if (JSON.stringify(previous.settings) !== JSON.stringify(next.settings)) {
        const frame = scrollStage(root);
        const section = root.querySelector('[data-id="' + next.id + '"]');
        if (frame && section) {
          // A guided step places its own live target in view. Resetting the
          // stage here would pull that target back behind the prompt.
          if (section.querySelector(".rs-tour[data-guiding]")) return true;
          const old = previous.settings.sales?.panels,
            newPanels = next.settings.sales?.panels;
          const inserted = newPanels?.find((k) => !(old ?? ["charts", "deals", "kpis"]).includes(k));
          const target =
            inserted &&
            section.querySelector(
              {
                funnel: ".rs-funnel",
                tasks: ".rs-next",
                owners: ".rs-team",
                charts: ".rs-reports",
                kpis: ".rs-kpis",
                deals: ".rs-records",
              }[inserted],
            );
          if (target) target.scrollIntoView({ block: "nearest", behavior: "instant" });
          else frame.scrollTo({ top: 0, behavior: "instant" });
          return true;
        }
      }
      continue;
    }
    if (next.kind !== "workspace") continue;
    const prev = before.parts.find((p) => p.id === next.id && p.kind === next.kind);
    if (!prev) continue;
    const a = prev.settings,
      b = next.settings;
    const selector =
      b.breakdown && a.breakdown !== b.breakdown
        ? ".fw-summary"
        : b.measure && a.measure !== b.measure
          ? ".fw-quantity"
          : b.fields?.length && a.fields?.length !== b.fields.length
            ? ".fw-inputs"
            : a.order?.by !== b.order?.by || a.order?.desc !== b.order?.desc
              ? ".fw-controls"
              : a.variant !== b.variant || a.grouping !== b.grouping || a.scope !== b.scope
                ? ".fw-task, .fw-empty"
                : "";
    if (!selector) continue;
    const section = root.querySelector('[data-id="' + next.id + '"]');
    const element = section?.querySelector(selector) ?? section?.querySelector(".fw-bar");
    if (!element) continue;
    const box = element.getBoundingClientRect();
    const toolbar =
      root.querySelector(".fluid-live-preview") ?? root.querySelector(".fluid-dock:not([hidden])");
    const pinned = root.querySelector(".fd-navbar[data-sticky=true]");
    const frame = scrollStage(root);
    const top =
      (pinned && getComputedStyle(pinned).position === "sticky"
        ? pinned.getBoundingClientRect().bottom
        : (frame?.getBoundingClientRect().top ?? 0)) + 12;
    const bottom = (toolbar?.getBoundingClientRect().top ?? innerHeight) - 14;
    const delta = box.top < top ? box.top - top : Math.min(box.top - top, Math.max(0, box.bottom - bottom));
    if (bottom > top && delta) (frame ?? window).scrollBy({ top: delta, behavior: "instant" });
    return true;
  }
  return false;
}
export function revealEdit(root: HTMLElement | null, edit: Edit) {
  if (!root || edit.focus === "page") return;
  const section = root.querySelector<HTMLElement>('[data-id="' + edit.focus + '"]');
  if (!section) return;
  const stage = scrollStage(root);
  const frame = stage?.getBoundingClientRect();
  const dock = root.querySelector(".fluid-dock:not([hidden])")?.getBoundingClientRect();
  const pinned = root.querySelector<HTMLElement>(".fd-navbar[data-sticky=true]");
  const top =
    (pinned && getComputedStyle(pinned).position === "sticky" && section !== pinned
      ? pinned.getBoundingClientRect().bottom
      : (frame?.top ?? 0)) + 14;
  const bottom = (frame?.bottom ?? dock?.top ?? innerHeight) - 14;
  const box = section.getBoundingClientRect();
  // A histogram’s title is only part of the result. When the whole
  // section does not fit, keep the plot, ticks, and units visible together.
  const scale = section.querySelector(".fhist-x")?.getBoundingClientRect();
  const bars = section.querySelector(".fhist-y")?.getBoundingClientRect();
  if (scale && bars && box.height > bottom - top && bottom > top) {
    const title = section.querySelector("h2")?.getBoundingClientRect();
    const rule = section.querySelector(".fhist-rule")?.getBoundingClientRect();
    const available = bottom - top;
    const last = rule && title && rule.bottom - title.top <= available ? rule.bottom : scale.bottom;
    const first = Math.min(bars.top, Math.max(box.top, last - available));
    (stage ?? window).scrollBy({ top: first - top, behavior: "instant" });
  } else if (
    box.top < top - 8 ||
    box.top > bottom - 70 ||
    (box.bottom > bottom && box.height <= bottom - top)
  ) {
    (stage ?? window).scrollBy({ top: box.top - top, behavior: "instant" });
  }
  if (animate(edit.design.theme))
    section.animate(
      [
        { outline: "3px solid var(--strong)", outlineOffset: "-4px" },
        { outline: "3px solid transparent", outlineOffset: "-4px" },
      ],
      { duration: 1200, easing: "ease-out" },
    );
}
