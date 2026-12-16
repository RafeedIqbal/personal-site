import { useLayoutEffect, useRef, type FocusEvent } from "react";
import type { Part, Theme } from "@/lib/fluid/design";

// Container units handle the normal case. On narrow columns, measure the
// actual display face so a wide word can wrap intact, down to the CSS floor.
// Recheck after a web font loads. A pasted URL can still break safely.
export function useTitleFit(part: Part, theme: Theme) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const h = heading.current;
    if (!h) return;
    const words = part.title.split(/\s+/);
    if (part.kind !== "masthead" && !part.settings.size && words.every((w) => w.length < 6)) return;
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return;
    let width = 0;
    let advance = 0;
    function adjust() {
      if (!h || !advance || !width) return;
      const limit = Math.floor(width / advance) + "px";
      if (h.style.getPropertyValue("--word-limit") !== limit) h.style.setProperty("--word-limit", limit);
    }
    function measure() {
      if (!h || !ctx) return;
      const css = getComputedStyle(h);
      ctx.font = css.fontStyle + " " + css.fontWeight + " 100px " + css.fontFamily;
      const tracking = (parseFloat(css.letterSpacing) || 0) / parseFloat(css.fontSize);
      advance =
        Math.max(
          ...words.map((word) => {
            const content = css.textTransform === "uppercase" ? word.toUpperCase() : word;
            return ctx.measureText(content).width / 100 + content.length * tracking;
          }),
        ) + 0.08;
      adjust();
    }
    width = h.clientWidth;
    measure();
    let frame = 0;
    const observer = new ResizeObserver(([entry]) => {
      const next = entry.contentRect.width;
      if (width !== next) {
        width = next;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(adjust);
      }
    });
    observer.observe(h);
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      document.fonts.removeEventListener("loadingdone", measure);
      observer.disconnect();
      cancelAnimationFrame(frame);
      h.style.removeProperty("--word-limit");
    };
  }, [part, theme]);
  return heading;
}

// Native focus scrolling handles most cases. When a visible, keyboard-focused
// control is behind the floating composer or pinned bar, clear just that overlap.
// The contained editor scrolls its stage. Independent canvases and Visual
// Edits still scroll the window. Measure these edges after a toolbar changes.
export function scrollStage(editor: Element | null) {
  return editor?.matches("[data-bounded]:not([data-visual])")
    ? editor.querySelector<HTMLElement>(":scope > .fluid-stage")
    : null;
}

export function revealControl(event: FocusEvent<HTMLDivElement>) {
  const control = event.target;
  const page = event.currentTarget;
  if (control.tabIndex < 0 || control.closest("dialog,.fd-navbar,.fd-sidebar")) return;
  requestAnimationFrame(() => {
    if (control !== document.activeElement || !control.matches(":focus-visible")) return;
    const viewport = window.visualViewport;
    if (viewport && viewport.scale !== 1) return;
    const box = control.getBoundingClientRect();
    const menu = page.querySelector<HTMLElement>(".fd-navbar[data-sticky=true]");
    const editor = page.closest(".fluid-editor");
    const stage = scrollStage(editor);
    const frame = stage?.getBoundingClientRect();
    const dock = editor?.querySelector(".fluid-dock:not([hidden])")?.getBoundingClientRect();
    const header = editor?.querySelector("[data-minimized] > .fr-entry");
    const pinned = menu && getComputedStyle(menu).position === "sticky";
    const top =
      Math.max(
        viewport?.offsetTop ?? 0,
        header?.getBoundingClientRect().bottom ?? 0,
        frame?.top ?? 0,
        pinned ? menu.getBoundingClientRect().bottom : 0,
      ) + 10;
    const covers = dock && box.right > dock.left && box.left < dock.right;
    const bottom =
      (frame?.bottom ?? (covers ? dock.top : viewport ? viewport.offsetTop + viewport.height : innerHeight)) -
      10;
    if (bottom <= top) return;
    const shift =
      box.top < top || box.height >= bottom - top ? box.top - top : Math.max(0, box.bottom - bottom);
    if (Math.abs(shift) > 1) (stage ?? window).scrollBy({ top: shift, behavior: "instant" });
  });
}

const stops =
  "button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex]:not([tabindex='-1'])";

// When a key press finishes a step or removes its own button, browsers
// often move focus to the document body. Keep the next action in reach
// without stealing focus from a dialog or an intentional focus change.
export function retainFocus(event: React.MouseEvent<HTMLElement>) {
  if (event.detail || !event.currentTarget.contains(document.activeElement)) return;
  // The guide focuses its next instruction. The same position in a new CRM
  // view can be a different deal, and focusing that deal pauses the guide.
  if (document.activeElement?.closest(".rs-tour")) return;
  const root = event.currentTarget;
  const list = () =>
    Array.from(root.querySelectorAll<HTMLElement>(stops)).filter(
      (el) => !el.matches(":disabled, [inert] *, [aria-hidden=true] *") && el.getClientRects().length > 0,
    );
  const at = list().indexOf(document.activeElement as HTMLElement);
  if (at === -1) return;
  requestAnimationFrame(() => {
    if (!root.isConnected || document.activeElement !== document.body) return;
    const next = list();
    (next[Math.min(at, next.length - 1)] ?? root).focus({ preventScroll: true });
  });
}

export function jump(id: string) {
  const el = document.getElementById("fd-" + id);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: "start", behavior: "auto" });
}
