import { useRef, type KeyboardEvent, type RefObject } from "react";

const writing = "input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]";
const canFocus =
  "input:not([disabled]),textarea:not([disabled]),button:not([disabled]),select:not([disabled]),a[href],[tabindex='0']";

export function editingText(node: Element) {
  return !!node.closest(writing);
}

// A shortcut to the prompt is a round trip. Keep a handle to the actual
// control and enough information to find it again if a card moved between
// parents. Only DOM identities are needed, never the text being entered.
export function usePromptShortcut(
  root: RefObject<HTMLElement | null>,
  box: RefObject<HTMLTextAreaElement | null>,
  open: () => void,
) {
  const last = useRef<{ node: HTMLElement; section?: string; task?: string; action?: string } | null>(null);
  const returning = useRef(false);
  function track(node: HTMLElement) {
    const host = node.closest<HTMLElement>(".fluid-stage [data-id]");
    if (!host || node.closest("dialog")) return;
    last.current = {
      node,
      section: host.dataset.id,
      task: node.closest<HTMLElement>("[data-task]")?.dataset.task,
      action: node.dataset.action,
    };
    returning.current = false;
  }
  function back(force = false) {
    if (!force && !returning.current) return false;
    const app = root.current?.querySelector<HTMLElement>(".fluid-stage");
    const prior = last.current;
    if (!app || app.inert) return false;
    const host =
      (prior?.section &&
        Array.from(app.querySelectorAll<HTMLElement>("[data-id]")).find(
          (el) => el.dataset.id === prior.section,
        )) ||
      app;
    const card = prior?.task
      ? Array.from(host.querySelectorAll<HTMLElement>("[data-task]")).find(
          (el) => el.dataset.task === prior.task,
        )
      : null;
    const restored =
      card && prior?.action
        ? Array.from(card.querySelectorAll<HTMLElement>("[data-action]")).find(
            (el) => el.dataset.action === prior.action,
          )
        : null;
    const node = prior?.node;
    const target =
      node && app.contains(node) && !node.matches(":disabled") && node.getClientRects().length
        ? node
        : (restored ??
          card?.querySelector<HTMLElement>(canFocus) ??
          host.querySelector<HTMLElement>(canFocus));
    if (!target) return false;
    returning.current = false;
    target.focus({ preventScroll: true });
    return document.activeElement === target;
  }

  function handle(e: KeyboardEvent<HTMLElement>) {
    if (e.defaultPrevented || e.altKey || e.nativeEvent.isComposing) return false;
    const node = e.target as HTMLElement;
    if (node.closest("dialog")) return false;
    const combo = (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "k";
    const slash = e.key === "/" && !e.ctrlKey && !e.metaKey && !editingText(node);
    if (!combo && !slash) return false;
    e.preventDefault();
    if (node === box.current) {
      back(true);
      return true;
    }
    returning.current = !!node.closest(".fluid-stage") || !!last.current;
    open();
    return true;
  }
  return {
    track,
    handle,
    back,
    clear() {
      last.current = null;
      returning.current = false;
    },
  };
}
