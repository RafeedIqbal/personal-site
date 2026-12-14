import { flushSync } from "react-dom";
import { kinds, styles, type Design, type Edit, type Theme } from "@/lib/fluid/design";
import { styleNames } from "@/lib/fluid/directions";
import { addCommand } from "@/lib/fluid/suggestions";
import { palette } from "@/lib/fluid/colors";
import { dollars, totals, type Receipt, type MeasuredCall } from "@/lib/fluid/usage";
import { draftActions, type Draft, type DraftAction } from "./history";
import { faces } from "./theme";
import { warmWidgets } from "./extra/Extra";

export type Step = Pick<Edit, "design" | "focus"> & { description: string };
export type Timeline = { past: Step[]; future: Step[] };
export const emptyTimeline: Timeline = { past: [], future: [] };

export function recordChange(
  draft: Draft | null,
  step: Step,
  usage: Receipt | null,
  action: DraftAction = "edit",
): Draft {
  return {
    id: draft?.id ?? crypto.randomUUID(),
    revision: (draft?.revision ?? 0) + 1,
    updated: Date.now(),
    design: step.design,
    focus: step.focus,
    prompts: [...(draft?.prompts ?? []), step.description],
    actions: [...(draft ? draftActions(draft) : []), action],
    receipts: [...(draft?.receipts ?? draft?.prompts.map(() => null) ?? []), usage],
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
  const kind = kinds.find((key) => value === addCommand(key).toLowerCase());
  if (kind) void warmWidgets([{ kind }]);
}
export async function prepareCanvas(design: Design) {
  // Load only the requested families and widget groups. A slow font cannot
  // block an otherwise usable preview.
  const overrides = new Set(design.parts.flatMap((part) => (part.settings.font ? [part.settings.font] : [])));
  const fonts = [...overrides].map((font) => document.fonts.load("700 48px " + faces[font]));
  await Promise.race([
    Promise.allSettled([warmTheme(design.theme), warmWidgets(design.parts), ...fonts]),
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
export function revealEdit(root: HTMLElement | null, edit: Edit) {
  if (!root || edit.focus === "page") return;
  const section = root.querySelector<HTMLElement>('[data-id="' + edit.focus + '"]');
  if (!section) return;
  const dock = root.querySelector(".fluid-dock")?.getBoundingClientRect();
  const pinned = root.querySelector<HTMLElement>(".fd-navbar[data-sticky=true]");
  const top =
    (pinned && getComputedStyle(pinned).position === "sticky" && section !== pinned
      ? pinned.getBoundingClientRect().bottom
      : 0) + 14;
  const bottom = (dock?.top ?? innerHeight) - 14;
  const box = section.getBoundingClientRect();
  if (box.top < top - 8 || box.top > bottom - 70 || (box.bottom > bottom && box.height <= bottom - top)) {
    window.scrollBy({ top: box.top - top, behavior: "instant" });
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
