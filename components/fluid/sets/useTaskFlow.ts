import { useLayoutEffect, useRef } from "react";

type Position = { key: string; view: string; left: number; top: number; width: number };
type Control = `f${string}` | "check" | "stage" | "owner" | "day" | "title" | "restore";

// A task can move between parents when its day or status changes. Follow
// its control across that remount for keyboard users. The focus handler on the
// page takes care of revealing the new control above the floating composer.
export function useTaskFlow(view: string, active: string, motion: boolean) {
  const surface = useRef<HTMLDivElement>(null);
  const handoff = useRef<{ key: string; control: Control } | null>(null);
  const last = useRef<Position | null>(null);

  function follow(key: string, control: Control) {
    if (surface.current?.contains(document.activeElement)) handoff.current = { key, control };
  }

  useLayoutEffect(() => {
    const root = surface.current;
    if (!root) return;
    const target = handoff.current;
    handoff.current = null;
    if (target) {
      const from = root.querySelector<HTMLElement>('[data-task="' + target.key + '"]');
      const dest = target.control === "restore" ? root : from;
      const control =
        dest?.querySelector<HTMLElement>('[data-action="' + target.control + '"]') ??
        root.querySelector<HTMLElement>(".fw-filters [aria-pressed=true]");
      control?.focus({ preventScroll: true });
    }
  });

  useLayoutEffect(() => {
    const root = surface.current;
    if (!root) return;
    // Only the most recent task moves, and only across a view change.
    // Measure relative to the workspace to exclude page or keyboard scroll.
    const card = active && root.querySelector<HTMLElement>(".fw-task[data-current=true]");
    if (!card || !motion || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      last.current = null;
      return;
    }
    const old = last.current;
    const frame = root.getBoundingClientRect();
    const rect = card.getBoundingClientRect();
    const now = {
      key: active,
      view,
      left: rect.left - frame.left,
      top: rect.top - frame.top,
      width: frame.width,
    };
    last.current = now;
    if (!old || old.key !== active || old.view === view || Math.abs(old.width - now.width) > 1) return;
    const dx = Math.max(-now.left, Math.min(frame.width - now.left - rect.width, old.left - now.left));
    const dy = Math.max(-180, Math.min(180, old.top - now.top));
    const movement = card.animate(
      [
        { transform: "translate(" + dx + "px," + dy + "px)", opacity: 0.75, zIndex: 2 },
        { transform: "translate(0,0)", opacity: 1, zIndex: 2 },
      ],
      { duration: 290, easing: "cubic-bezier(.19,.8,.27,1)" },
    );
    return () => movement.cancel();
  }, [view, active, motion]);
  return { surface, follow };
}
