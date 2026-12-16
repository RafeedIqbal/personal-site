"use client";

import { tokens } from "./theme";
import { scrollStage } from "./fit";
import { flushSync } from "react-dom";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { ArrowUpLeft, ChevronDown, LoaderCircle, PenLine } from "lucide-react";
import ContinueDesign, { ContinueWorkspace, rememberDesign } from "./ContinueDesign";
import PromptTools from "./PromptTools";
// Slash takes focus in the same input event, even on a cold visit.
import Explore from "./Explore";
import dynamic from "next/dynamic";
import {
  SalesChanges,
  SalesActions,
  applySalesAction,
  captureQuery,
  restoreQuery,
  type RecordEvent,
  type SalesHandlers,
} from "./sales/Actions";
import { resetSalesScope, salesAction, namedAction } from "@/lib/fluid/sales/actions";
import { TaskActions, type TaskHandlers, applyTaskAction } from "./TaskActions";
import { taskAction } from "@/lib/fluid/taskActions";
import { usePromptShortcut, editingText } from "./usePromptShortcut";
import { useViewQueue, viewChange } from "./useViewQueue";
import { editSection, type Arrangement } from "@/lib/fluid/sections";
import { Compare } from "./Compare";
import { changesBetween, type Change } from "./Changes";
import SectionTools from "./SectionTools";
import { usePreview } from "./usePreview";
import {
  FluidError,
  MAX_PROMPT,
  readDesign,
  seedPattern,
  type Design,
  type Edit,
  type Theme,
} from "@/lib/fluid/design";
import { suggestions } from "@/lib/fluid/suggestions";
import Completions from "./Completions";
import { styleNames } from "@/lib/fluid/directions";
import type { Receipt, MeasuredCall, EditUsage } from "@/lib/fluid/usage";
import Inspector, { type Device } from "./Inspector";
import Notice, { type Phase } from "./Notice";
import {
  emptyTimeline,
  recordMarker,
  combineReceipt,
  recordChange,
  showEdit,
  warmCommand,
  prepareCanvas,
  revealEdit,
  revealWorkspace,
  type Step,
} from "./session";
import Canvas from "./Canvas";
import { markTextEdit, SessionActivity, AppFilters, type ViewOptions } from "./Interactions";
import { taskScopeHint } from "@/lib/fluid/workspace";
import Dialog from "./Dialog";
import ReportEntry from "./report/ReportEntry";
import { readComparison, readReport, type Comparison, type ReportTopic } from "@/lib/fluid/report/links";
import { History, Share as ShareDialog } from "./Library";
import {
  Conflict,
  fetchSeed,
  loadDraft,
  post,
  randomHex,
  saveDraft,
  ServiceError,
  type Draft,
  type DraftAction,
} from "./history";

const VisualEditor = dynamic(() => import("./VisualEditor"), {
  ssr: false,
  loading: () => (
    <div className="fve-loading" role="status">
      Opening visual edits…
    </div>
  ),
});
const EditCopy = dynamic(() => import("./EditCopy"), { ssr: false });

type Loading = "loading" | "missing" | "offline" | "ready" | "unsupported" | "busy" | "outage";

// A keystroke changes the composer, not the running app. Give the memoized
// canvas stable callbacks that always invoke the latest committed handlers.
function useCanvasAction<T extends unknown[]>(handler: (...args: T) => void) {
  const current = useRef(handler);
  useLayoutEffect(() => {
    current.current = handler;
  }, [handler]);
  return useCallback((...args: T) => current.current(...args), []);
}

// Keep the prerendered input visible but do not accept a submission until
// React owns its value and has attached keyboard and submit handlers.
const subscribe = () => () => {};
type Example = Step & {
  id?: string;
  suggestions?: { label: string; text: string }[];
};

export default function Editor({ shared = false, demo }: { shared?: boolean; demo?: Example }) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  // Opening the presentation link alone never writes to History. Revision
  // zero identifies the built-in example until its first design edit.
  const [draft, setDraft] = useState<Draft | null>(
    demo
      ? {
          id: demo.id ?? "night-market-v1",
          revision: 0,
          updated: 0,
          design: demo.design,
          focus: demo.focus,
          prompts: [demo.description],
          actions: ["edit"],
          receipts: [{ route: "direct", calls: [] }],
        }
      : null,
  );
  const [seed, setSeed] = useState<{ id: string; design: Design } | null>(null);
  const [load, setLoad] = useState<Loading>(shared ? "loading" : "ready");
  const [attempt, setAttempt] = useState(0);
  const [activity, setActivity] = useState(false);
  const noteActivity = useCallback(() => setActivity(true), []);
  const [instance, setInstance] = useState(0);
  const [filters, setFilters] = useState<Record<string, number>>({});
  const [savedRevision, setSavedRevision] = useState(0);
  const [modal, setModal] = useState<
    "history" | "share" | "unsaved" | "explore" | "usage" | "copy" | "report" | null
  >(null);
  const [linkedTour, setLinkedTour] = useState(false);
  const [linkedTopic, setLinkedTopic] = useState<ReportTopic | null>(null);
  const [linkedComparison, setLinkedComparison] = useState<Comparison | null>(null);
  const [exploreQuery, setExploreQuery] = useState("");
  const [pending, setPending] = useState<Draft | null>(null);
  const [collapsed, setCollapsed] = useState(shared);
  const [device, setDevice] = useState<Device>("auto");
  const [picking, setPicking] = useState(false);
  const [visual, setVisual] = useState(false);
  const [visualDraft, setVisualDraft] = useState<Design | null>(null);
  const [playing, setPlaying] = useState(false);
  const stageView = useRef<((next: Design) => void) | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [copyTarget, setCopyTarget] = useState<"title" | "text" | number>("title");
  const [picked, setPicked] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const [changes, setChanges] = useState<Change[]>([]);
  const [timeline, setTimeline] = useState(emptyTimeline);
  const [looks, setLooks] = useState<Theme[]>([]);
  const [error, setError] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const orphaned = useRef<MeasuredCall[]>([]);
  const retry = useRef<{ input: string; id: string; recovery: string } | null>(null);
  const [text, setText] = useState("");
  const [suggesting, setSuggesting] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const [proposal, setProposal] = useState("");
  const [applying, setApplying] = useState<Design | null>(null);
  const composing = useRef(false);
  const [message, setMessage] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [stale, setStale] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const reopen = useRef<HTMLButtonElement>(null);
  function openPrompt() {
    // Complete the round trip synchronously. A delayed focus could steal
    // it back if the next keyboard event already returned to the app.
    flushSync(() => {
      dismiss();
      setPicking(false);
      setCollapsed(false);
    });
    field.current?.focus({ preventScroll: true });
  }
  const shortcut = usePromptShortcut(root, field, openPrompt);
  const returnToApp = useCanvasAction(() => {
    if (document.activeElement === field.current || document.activeElement === document.body) shortcut.back();
  });
  const controller = useRef<AbortController | null>(null);
  const pendingReveal = useRef<{ draft: Draft; focusUndo: boolean; previous: Design | null } | null>(null);
  const previewUse = useRef(false);
  const touchPreview = useRef<number | null>(null);
  const [salesHandlers] = useState<SalesHandlers>(() => new Map());
  const [taskHandlers] = useState<TaskHandlers>(() => new Map());
  const views = useViewQueue(draft?.design ?? seed?.design ?? null, applying);
  const design = views.rendered;
  const recordEvent = useCanvasAction((id: string, stamp: string, event: RecordEvent) => {
    if (!design) return;
    const point = { design, focus: id, description: "Record change", record: stamp };
    setTimeline((state) => recordMarker(state, point, event));
  });
  const floating = !!design;
  const salesOnly = design?.parts.length === 1 && design.parts[0].kind === "crm";
  const busy = phase !== "idle";
  const saved = !draft || savedRevision === draft.revision;
  const target = picked ?? draft?.focus ?? "";
  const selected = design?.parts.find((p) => p.id === picked);
  const canSuggest = !visual && suggesting && !busy && !collapsed && !modal && !picking;
  const options = canSuggest ? suggestions(text, design, target) : [];
  const showing = options.length > 0;
  // End the guided sequence after its last step or once someone starts
  // their own edit. A missed first step should never linger over the result.
  const tour = demo?.suggestions;
  const steps = draft?.prompts.slice(1) ?? [];
  const examples =
    tour &&
    instance === 0 &&
    !text &&
    !picked &&
    !picking &&
    !busy &&
    !error &&
    !message &&
    saved &&
    !showing &&
    steps.every((prompt, i) => tour[i]?.text === prompt)
      ? tour.slice(steps.length)
      : undefined;
  const previewDesign = usePreview(
    options[cursor],
    design,
    target,
    canSuggest || (proposal === text && !modal && !busy) ? text : "",
  );
  // Hold the exact view the visitor approved while its revision saves.
  // Dismissing autocomplete must not rewind the app for a frame.
  const visiblePreview = visual ? null : (busy && views.approved) || previewDesign;
  const previewing = !!visiblePreview;
  // Only deliberate, single-workspace suggestions can be applied by using
  // the preview. Typing, scrolling, hovering, and tabbing stay reversible.
  const canUsePreview = !!(
    salesOnly &&
    proposal &&
    proposal === text &&
    !showing &&
    previewDesign?.parts.length === 1 &&
    previewDesign.parts[0].kind === "crm"
  );
  const usingPreview =
    canUsePreview ||
    !!(salesOnly && busy && applying?.parts.length === 1 && applying.parts[0].kind === "crm");
  const rendered = visualDraft ?? visiblePreview ?? design;
  // Preview and commit use the same next counter. Dismissing the preview
  // brings back exactly the previous search and workload selection.
  const previewCommand = options[cursor]?.text ?? text;
  const filterKind = resetSalesScope(previewCommand)
    ? "crm"
    : taskScopeHint(previewCommand)
      ? "workspace"
      : null;
  const filterTarget =
    visiblePreview && filterKind
      ? (visiblePreview.parts.find((p) => p.kind === filterKind && p.id === target) ??
        visiblePreview.parts.find((p) => p.kind === filterKind))
      : undefined;
  function clearAppFilters(id: string) {
    return { ...filters, [id]: (filters[id] ?? 0) + 1 };
  }
  function dismiss() {
    setProposal("");
    setSuggesting(false);
    setCursor(-1);
  }
  function clearNotice() {
    setChanges([]);
    setReceipt(null);
    setMessage("");
    setError(false);
  }
  function writePrompt(value: string) {
    // Set the caret before returning from the selection event. A callback on
    // the next frame can undo a visitor’s next keystroke or text selection.
    flushSync(() => {
      clearNotice();
      dismiss();
      setText(value);
    });
    field.current?.focus({ preventScroll: true });
    field.current?.setSelectionRange(value.length, value.length);
  }
  function propose(value: string, fromApp = false) {
    // A direct tap already supplied a complete command. Keep the device
    // keyboard closed so the visitor can see the change before applying it.
    if (fromApp && matchMedia("(pointer: coarse)").matches) {
      touchPreview.current = scrollStage(root.current)?.scrollTop ?? window.scrollY;
      clearNotice();
      dismiss();
      setText(value);
    } else {
      touchPreview.current = null;
      writePrompt(value);
    }
    setProposal(value);
  }
  function cancelPreview() {
    const previous = proposal && text === proposal ? touchPreview.current : null;
    if (text === proposal) setText("");
    touchPreview.current = null;
    dismiss();
    if (previous === null) focus();
    else
      requestAnimationFrame(() =>
        (scrollStage(root.current) ?? window).scrollTo({ top: previous, behavior: "instant" }),
      );
  }
  function explore(query = "") {
    setExploreQuery(query);
    dismiss();
    setPicking(false);
    setModal("explore");
  }
  function complete(index: number) {
    const choice = options[index];
    if (!choice) return;
    writePrompt(choice.text);
  }
  function closeToPrompt() {
    // Native dialogs first return focus to the control that opened them.
    // Finish that handoff before focusing the prompt for the next edit.
    flushSync(() => setModal(null));
    field.current?.focus({ preventScroll: true });
  }
  function focus() {
    // A rapid second action (for example holding Undo after a jump) may
    // already own focus by the time the newly opened composer is ready.
    const previous = document.activeElement;
    requestAnimationFrame(() => {
      if (document.activeElement === previous || document.activeElement === document.body)
        field.current?.focus({ preventScroll: true });
    });
  }

  useEffect(() => {
    if (!shared && matchMedia("(pointer:fine)").matches && document.activeElement === document.body)
      field.current?.focus({ preventScroll: true });
  }, [shared]);
  useEffect(() => {
    if (!receipt || message || error) return;
    const expire = () => {
      // Keep a change or receipt reachable while someone is reading it.
      if (
        dock.current?.querySelector(
          ".fluid-status:is(:focus-within, :hover), .fluid-summary [aria-expanded='true']",
        )
      )
        timer = setTimeout(expire, 6500);
      else setReceipt(null);
    };
    let timer = setTimeout(expire, 6500);
    return () => clearTimeout(timer);
  }, [receipt, message, error, picked]);
  useEffect(() => {
    if (!shared) return;
    const id = window.location.pathname.split("/")[3] ?? "";
    const abort = new AbortController();
    if (!seedPattern.test(id)) {
      queueMicrotask(() => {
        if (!abort.signal.aborted) setLoad("missing");
      });
      return () => abort.abort();
    }
    // An immediate unmount (including Strict Mode's effect replay)
    // must not consume a read or discard the first response.
    Promise.resolve()
      .then(() => (abort.signal.aborted ? null : fetchSeed(id, abort.signal)))
      .then(async (design) => {
        if (!design || abort.signal.aborted) return;
        await prepareCanvas(design);
        if (abort.signal.aborted) return;
        setSeed({ id, design });
        setLoad("ready");
      })
      .catch((e) => {
        if (!abort.signal.aborted)
          setLoad(
            !(e instanceof ServiceError)
              ? "offline"
              : e.status === 404
                ? "missing"
                : e.status === 422
                  ? "unsupported"
                  : e.status === 429
                    ? "busy"
                    : "outage",
          );
      });
    return () => abort.abort();
  }, [shared, attempt]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (shared) return;
    const visit = (event?: HashChangeEvent) => {
      // The router can clear the fragment between popstate and hashchange
      // when a second report link opens soon after Escape. Use the destination
      // from the event, scoped to the same page and query.
      const url = event?.newURL ? new URL(event.newURL) : window.location;
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search)
        return;
      const link = readComparison(url);
      const { hash } = url;
      setLinkedTour(demo?.id === "relay-v1" && hash === "#tour");
      const topic = readReport(hash);
      if (!link && !topic) {
        // Back from a report fragment should show the current editor.
        if (event) {
          setLinkedComparison(null);
          setLinkedTopic(null);
          setModal((current) => (current === "report" ? null : current));
        }
        return;
      }
      if (!root.current || root.current.hasAttribute("data-visual")) return;
      const trigger = root.current.querySelector<HTMLButtonElement>(".fr-learn");
      if (!trigger || document.querySelector("dialog[open]:not(.fr-dialog)")) return;
      if (hash !== location.hash) window.history.replaceState(null, "", hash);
      // A direct link still needs a focus target in the underlying editor.
      trigger.focus({ preventScroll: true });
      setLinkedComparison(link);
      setLinkedTopic(topic);
      setModal("report");
    };
    const frame = requestAnimationFrame(() => visit());
    window.addEventListener("hashchange", visit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", visit);
    };
  }, [demo?.id, shared]);
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = el.scrollHeight + "px";
  }, [text, collapsed, floating, load, visual]);
  // Set the reserved space before paint when the text or notice changes.
  // ResizeObserver alone can otherwise run one frame after the user scrolls.
  useLayoutEffect(() => {
    if (!collapsed && dock.current)
      root.current?.style.setProperty("--dock-height", dock.current.offsetHeight + "px");
  }, [collapsed, load, floating, text, message, busy, saved, receipt, picking, showing, previewing]);
  useLayoutEffect(() => {
    if (!proposal || !design || !previewDesign || touchPreview.current === null) return;
    const reveal = () => revealWorkspace(root.current, design, previewDesign);
    reveal();
    // Re-check a rotated phone once the prompt has its new height.
    window.addEventListener("resize", reveal);
    return () => window.removeEventListener("resize", reveal);
  }, [design, proposal, previewDesign]);
  // A frame can run before React mounts a new section, especially without a
  // view transition. Schedule the reveal only once this revision is on screen.
  useLayoutEffect(() => {
    const reveal = pendingReveal.current;
    if (!reveal || reveal.draft !== draft) return;
    pendingReveal.current = null;
    const frame = requestAnimationFrame(() => {
      if (!revealWorkspace(root.current, reveal.previous, reveal.draft.design))
        revealEdit(root.current, reveal.draft);
      returnToApp();
      if (reveal.focusUndo && document.activeElement === document.body)
        dock.current?.querySelector<HTMLButtonElement>(".fluid-undo")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [draft, returnToApp]);
  useLayoutEffect(() => {
    const el = dock.current;
    if (!el) return;
    // Updating the page height synchronously inside a resize observer can
    // invalidate the document map's own measurements in the same frame.
    let resize = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(resize);
      if (!collapsed)
        resize = requestAnimationFrame(() => {
          root.current?.style.setProperty("--dock-height", el.offsetHeight + "px");
        });
    });
    observer.observe(el);
    const viewport = window.visualViewport;
    function position() {
      if (!viewport || viewport.scale !== 1) return;
      const editor = root.current;
      if (!editor) return;
      const offset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      const keyboard = window.innerHeight - viewport.height > 80;
      editor.toggleAttribute("data-short", viewport.height < 485);
      editor.toggleAttribute("data-keyboard", keyboard);
      editor.style.setProperty("--fluid-keyboard", offset + "px");
      editor.style.setProperty("--fluid-top", Math.max(0, viewport.offsetTop) + "px");
      editor.style.setProperty("--fluid-visible", viewport.height + "px");
      // A soft keyboard can resize only the visual viewport. Native dialog
      // focus has already run by then, so reveal an obscured control again.
      if (keyboard) {
        const active = document.activeElement;
        if (!(active instanceof HTMLElement) || !active.closest("dialog[open]")) return;
        const box = active.getBoundingClientRect();
        if (box.top < viewport.offsetTop || box.bottom > viewport.offsetTop + viewport.height)
          active.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    }
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    position();
    return () => {
      cancelAnimationFrame(resize);
      observer.disconnect();
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
    };
  }, [collapsed, load]);
  useEffect(() => {
    if (saved && !activity && !visualDraft) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saved, activity, visualDraft]);
  function leaveSeed() {
    if (
      window.location.pathname.startsWith("/fluid/s/") ||
      /^\/fluid\/demo(?:\/|$)/.test(window.location.pathname)
    )
      window.history.replaceState(null, "", "/fluid");
    setSeed(null);
    setLoad("ready");
  }
  function change(next: Draft | null, confirmed = false) {
    if (next && next.id === draft?.id && next.revision === draft.revision && saved) {
      closeToPrompt();
      return;
    }
    if ((!saved || activity) && !confirmed) {
      setPending(next);
      setModal("unsaved");
      return;
    }
    setActivity(false);
    shortcut.clear();
    views.clear();
    if (next) rememberDesign(next.id);
    setPending(null);
    setTimeline(emptyTimeline);
    setPicked(null);
    setPicking(false);
    setLooks([]);
    setDevice("auto");
    setPlaying(false);
    setVisualDraft(null);
    setVisual(false);
    retry.current = null;
    orphaned.current = [];
    clearNotice();
    dismiss();
    controller.current?.abort();
    setApplying(null);
    setPhase("idle");
    leaveSeed();
    setDraft(next);
    setSavedRevision(next?.revision ?? 0);
    setInstance((n) => n + 1);
    setFilters({});
    setCollapsed(false);
    if (!next || !stale || next.id !== draft?.id) setText("");
    setStale(false);
    setMessage("");
    (scrollStage(root.current) ?? window).scrollTo({ top: 0, behavior: "instant" });
    if (modal) closeToPrompt();
    else focus();
  }
  function cancel() {
    if (phase !== "generating") return;
    controller.current?.abort();
    controller.current = null;
    setApplying(null);
    previewUse.current = false;
    setPhase("idle");
    setError(false);
    setMessage("Stopped. Your prompt is ready to edit.");
    focus();
  }
  async function persist(next: Draft) {
    try {
      await saveDraft(next, savedRevision);
      rememberDesign(next.id);
      setSavedRevision(next.revision);
    } catch (e) {
      if (e instanceof Conflict) throw e;
      // A storage error is recoverable. Keep the validated page and allow another save.
    }
  }
  async function retrySave() {
    if (!draft || busy) return;
    setPhase("saving");
    try {
      await persist(draft);
    } catch (e) {
      if (e instanceof Conflict) {
        setMessage(e.message);
        setError(true);
        setStale(true);
      }
    } finally {
      setPhase("idle");
    }
  }
  function pick(id: string, fromChanges = false) {
    setPicked(id);
    setPicking(false);
    // Keep sibling jumps available after inspecting one change.
    if (!fromChanges) clearNotice();
    dismiss();
    // The composer is already mounted while picking. A queued focus could
    // steal Undo's turn if the selected section disappears before paint.
    field.current?.focus({ preventScroll: true });
    if (design && id !== "page") revealEdit(root.current, { design, focus: id });
  }
  function report(e: unknown) {
    setStale(e instanceof Conflict);
    setMessage(
      e instanceof ServiceError || e instanceof Conflict || e instanceof FluidError
        ? e.message
        : "Couldn’t finish that edit. Check your connection and try again.",
    );
    setError(true);
    setCollapsed(false);
    if (document.activeElement === document.body || document.activeElement === reopen.current) focus();
  }
  // Only the current revision and prompt receipts enter IndexedDB. The last
  // twenty undo points live in this editor session and contain no widget input.
  async function commit(
    step: Step,
    usage: Receipt | null,
    action: DraftAction,
    note = "",
    alternatives?: Theme[],
  ) {
    const interactivePreview =
      previewUse.current ||
      (action === "edit" &&
        salesOnly &&
        previewDesign?.parts.length === 1 &&
        previewDesign.parts[0].kind === "crm");
    const merge = views.merge(step.design);
    step = { ...step, design: merge.design };
    // Ordinary app navigation changes which view is saved, without
    // consuming an undo point or clearing a pending record redo.
    const appView = action === "view" && design?.parts.find((p) => p.id === step.focus && p.kind === "crm");
    const navigation =
      appView &&
      !step.filterChange &&
      JSON.stringify(appView.settings.sales) ===
        JSON.stringify(step.design.parts.find((p) => p.id === step.focus)?.settings.sales);
    // Just visiting the tabs of a fresh sample should neither create a
    // duplicate draft nor displace a layout the visitor actually edited.
    if (navigation && draft?.id === "relay-v1" && !draft.revision) {
      merge.finish();
      setDraft({ ...draft, design: step.design, focus: step.focus });
      return;
    }
    const coalesce =
      action === "view" &&
      draft?.actions?.at(-1) === "view" &&
      draft.focus === step.focus &&
      timeline.past.length > 0;
    const next = recordChange(draft, step, usage, action, coalesce);
    const previous = (action === "redo" ? timeline.future : timeline.past).at(-1);
    const travel = action === "undo" || action === "redo";
    const resetSales =
      action === "edit" &&
      resetSalesScope(step.description) &&
      design?.parts.some((p) => p.kind === "crm" && p.id === step.focus);
    const filterApp = travel
      ? previous?.query?.app
      : step.filterChange || resetSales
        ? step.focus
        : undefined;
    const query = filterApp ? captureQuery(salesHandlers, filterApp, filters[filterApp]) : undefined;
    const before = design ? { design, focus: target || "page", description: step.description, query } : null;
    setPhase("saving");
    // A control in the running app should remain clickable through a view
    // change. A full-document transition temporarily blocks hit testing.
    const instant =
      action === "section" ||
      action === "view" ||
      (action === "edit" && !!previewDesign && !!design && step.focus !== "page");
    await Promise.all([persist(next), instant ? undefined : prepareCanvas(step.design)]);
    // Launching a single tool should make it immediately interactive, even
    // while a full-page crossfade would still be intercepting taps.
    const launch = !design && step.design.parts.length === 1;
    await showEdit(instant || launch ? { ...step.design.theme, motion: false } : step.design.theme, () => {
      if (before && !navigation) {
        // Record actions remain live while persistence or generation runs.
        // Rebase on those markers rather than replacing a captured timeline.
        setTimeline(({ past, future }) => {
          if (action === "undo" && previous) {
            const remaining = past.filter((step) => step !== previous);
            return {
              past: remaining,
              future:
                past.at(-1) === previous
                  ? [...future.slice(-19), { ...before, description: previous.description }]
                  : future,
            };
          }
          if (action === "redo" && previous)
            return {
              past: [...past.slice(-19), { ...before, description: previous.description }],
              future: future.filter((step) => step !== previous),
            };
          if (interactivePreview) {
            // A first interaction may itself change a deal before the design
            // finishes saving. Put that action after the suggested layout.
            const later = past.filter((entry) => !timeline.past.includes(entry) && entry.record);
            if (later.length)
              return {
                past: [...past.filter((entry) => !later.includes(entry)), before, ...later].slice(-20),
                future: [],
              };
          }
          const extend = coalesce && !appView && past.at(-1)?.view && past.at(-1)?.focus === before.focus;
          return {
            past: extend ? past : [...past.slice(-19), { ...before, view: action === "view" }],
            future: [],
          };
        });
      }
      if (!design && alternatives?.length) {
        const valid = alternatives.slice(0, 2).filter((theme) => readDesign({ ...step.design, theme }));
        setLooks([step.design.theme, ...valid]);
      }
      merge.finish();
      const changed = design ? changesBetween(design, step.design, step.focus) : [];
      const browsing = action === "view";
      setChanges(browsing ? [] : changed);
      pendingReveal.current =
        browsing ||
        previewUse.current ||
        (interactivePreview && stage.current?.contains(document.activeElement)) ||
        (visual && action === "section") ||
        (action === "undo" && !!before && before.design.parts.length > step.design.parts.length)
          ? null
          : {
              draft: next,
              previous: action === "edit" ? design : null,
              focusUndo:
                action === "section" && !!before && before.design.parts.length > step.design.parts.length,
            };
      if (action === "edit" && (taskScopeHint(step.description) || resetSales))
        setFilters(clearAppFilters(step.focus));
      if (travel && previous?.query) restoreQuery(salesHandlers, previous.query);
      setDraft(next);
      // The Relay presentation link always reopens a fresh CRM. Its edited
      // layouts are in local history. Keep /fluid as the blank start screen.
      const inDemo = demo?.id === "relay-v1" && step.design.parts.some((p) => p.kind === "crm");
      if (seed || (!browsing && instance === 0 && demo && !inDemo)) leaveSeed();
      setStale(false);
      setPicked(action === "section" ? step.focus : null);
      setPicking(false);
      // Launching the bundled example does not need a second floating bar.
      // Its zero-cost receipt remains available in the design history.
      const launchingDemo =
        launch &&
        ["workspace", "crm"].includes(step.design.parts[0].kind) &&
        /^Try the (live|task) demo$/.test(step.description);
      setReceipt(
        (launchingDemo || browsing) && usage?.route === "direct" && !usage.calls.length ? null : usage,
      );
      const summary =
        visual && action === "edit"
          ? changed
              .slice(0, 2)
              .map((c) => c.name)
              .join(" · ") + (changed.length > 2 ? " +" + (changed.length - 2) : "")
          : "";
      setMessage(note || summary || (seed ? "You’re now editing your own copy." : ""));
      // Preserve a partly typed prompt when undoing or trying out a look.
      if (action === "edit") {
        setText("");
        // Release a raised software keyboard before revealing the result.
        if (
          window.visualViewport &&
          window.visualViewport.height < innerHeight * 0.85 &&
          document.activeElement === field.current &&
          matchMedia("(pointer: coarse)").matches
        )
          field.current?.blur();
      }
      setPhase("idle");
    });
  }
  async function local(step: Step, action: Exclude<DraftAction, "edit">) {
    if ((!draft && !(seed && action === "section")) || busy || controller.current) return false;
    dismiss();
    clearNotice();
    try {
      await commit(step, { route: "direct", calls: [] }, action);
      return true;
    } catch (e) {
      report(e);
      return false;
    } finally {
      setPhase("idle");
    }
  }
  function showMode(id: string, mode: string, option?: ViewOptions, keepSelection = false) {
    if (!design || picking || modal) return;
    // A tap can start the save before the busy state renders. At the other
    // end, the controller clears before React paints the saved layout.
    // Honor controls on the visible preview through both boundaries.
    if ((busy || controller.current) && (previewUse.current || usingPreview)) {
      views.queue(id, mode, option);
      return;
    }
    if (previewing) return;
    if (showing) dismiss();
    try {
      if (visual && playing && visualDraft) {
        stageView.current?.(viewChange(visualDraft, id, mode, option).design);
        return;
      }
      const step = viewChange(design, id, mode, option);
      const workingView =
        !keepSelection &&
        design.parts.some((p) => p.id === id && (p.kind === "workspace" || p.kind === "crm"));
      // Another tap before the next idle frame supersedes the queued tab.
      if (busy || controller.current || (workingView && views.pending.length && !error && !stale)) {
        if (workingView) views.queue(id, mode, option);
        return;
      }
      if (seed && !keepSelection) {
        setSeed({ ...seed, design: step.design });
        return;
      }
      const query = option && "sales" in option && option.filterChange;
      void local(
        query ? { ...step, description: "Filter deals", filterChange: true } : step,
        keepSelection ? "section" : "view",
      );
    } catch (e) {
      report(e);
    }
  }
  // A click during the final IndexedDB write may miss the merge above.
  // Commit it on the next idle frame. After a failed generation leave
  // the error readable and retain the view for a retry or another edit.
  const finishViews = useCanvasAction(() => {
    if (busy || controller.current || !design || !views.pending.length || error || stale) return;
    const last = views.pending.at(-1)!;
    if (seed || design === draft?.design) {
      views.clear();
      if (seed) setSeed({ ...seed, design });
      return;
    }
    // Keep showing the selected tab until the revision is durable. Clearing
    // it here would flash the previous tab while the second write runs.
    // merge.finish() consumes just the operations included in this save.
    void local({ design, focus: last.id, description: "Changed workspace view" }, "view");
  });
  useEffect(() => {
    if (busy || !views.pending.length || error || stale) return;
    const frame = requestAnimationFrame(finishViews);
    return () => cancelAnimationFrame(frame);
  }, [busy, error, stale, views.pending, finishViews]);
  function arrange(action: Arrangement) {
    if (!design || !selected) return;
    try {
      const result = editSection(design, selected.id, action);
      const verb = action === "remove" ? "Removed" : action === "duplicate" ? "Duplicated" : "Moved";
      const direction = action === "up" || action === "down" ? " " + action : "";
      void local({ ...result, description: verb + " “" + selected.title + "”" + direction }, "section");
    } catch (error) {
      report(error);
    }
  }
  function openCopy(id: string, node?: Element) {
    const part = design?.parts.find((p) => p.id === id);
    if (!part || busy || collapsed || picking || modal || showing) return;
    const value = node?.textContent?.trim();
    const row = part.items.findIndex(
      (item) => value && [item.title, item.text, item.tag, item.meta].includes(value),
    );
    const body = value && part.text?.includes(value);
    setCopyTarget(row >= 0 ? row : body ? "text" : "title");
    setPicked(id);
    clearNotice();
    dismiss();
    setModal("copy");
  }
  function travel(redo: boolean) {
    const step = (redo ? timeline.future : timeline.past).at(-1);
    if (!step) return;
    if (step.record && design) {
      try {
        applySalesAction(salesHandlers, design, step.focus, {
          type: redo ? "redo" : "undo",
          stamp: step.record,
        });
        clearNotice();
      } catch (e) {
        report(e);
      }
      return;
    }
    void local(
      {
        design: step.design,
        focus: step.focus,
        description: (redo ? "Redo" : "Undo") + " “" + step.description + "”",
      },
      redo ? "redo" : "undo",
    );
  }
  function choose(theme: Theme) {
    if (!design) return;
    const { align, mobilealign, motion, width, spacing, size } = design.theme;
    const updated = readDesign({
      ...design,
      theme: { ...theme, align, mobilealign, motion, width, spacing, size },
    });
    if (updated)
      void local(
        { design: updated, focus: "page", description: "Use the " + styleNames[theme.style] + " look" },
        "look",
      );
  }
  async function submit(
    event?: FormEvent,
    selected?: string,
    selection?: string,
    ids?: string[],
    command?: string,
    localOnly = false,
  ) {
    const destination = selection ?? target;
    event?.preventDefault();
    const prompt = (selected ?? text).trim();
    if (busy || !prompt || controller.current) return;
    if (/^(?:undo|redo|go back|undo (?:that|last (?:edit|change)))[.!]?$/i.test(prompt)) {
      const redo = /^redo/i.test(prompt);
      dismiss();
      setText("");
      if ((redo ? timeline.future : timeline.past).length) travel(redo);
      else {
        clearNotice();
        setMessage(redo ? "Nothing to redo yet." : "Nothing to undo yet.");
      }
      return;
    }
    const activePart = design?.parts.find((p) => p.id === destination);
    const crm = activePart?.kind === "crm" ? activePart : design?.parts.find((p) => p.kind === "crm");
    const inCrm = crm && activePart?.kind !== "workspace";
    if (
      inCrm &&
      /^(?:share|create (?:a )?(?:shared|shareable) link)(?: (?:this|it|the (?:crm|design|dashboard|app)))?(?: with (?:my |the )?team)?[.!]?$/i.test(
        prompt,
      )
    ) {
      dismiss();
      clearNotice();
      setText("");
      setModal("share");
      return;
    }
    if (
      inCrm &&
      /^(?:reset(?: (?:everything|the workspace|this workspace|the crm|this demo|the demo))?|start over|start again)[.!]?$/i.test(
        prompt,
      )
    ) {
      dismiss();
      clearNotice();
      setText("");
      setPending(null);
      setModal("unsaved");
      return;
    }
    const mentionsRecord = inCrm && [...salesHandlers.values()].some((handler) => handler.mentions(prompt));
    const handler = crm && salesHandlers.get(crm.id);
    const sale =
      inCrm &&
      ((handler
        ? handler.resolve(prompt, !!mentionsRecord)
        : salesAction(prompt, crm.settings.sales, mentionsRecord)) ??
        (mentionsRecord ? namedAction(prompt) : undefined));
    if (design && sale) {
      dismiss();
      clearNotice();
      try {
        applySalesAction(salesHandlers, design, destination, sale);
        setText("");
        returnToApp();
      } catch (e) {
        setError(true);
        setMessage(e instanceof FluidError ? e.message : "The deal could not be updated.");
      }
      return;
    }
    const task = design?.parts.some((p) => p.kind === "workspace") && taskAction(prompt);
    if (design && task) {
      dismiss();
      clearNotice();
      try {
        applyTaskAction(taskHandlers, design, destination, task);
        setText("");
      } catch (e) {
        setMessage(e instanceof FluidError ? e.message : "That task could not be changed.");
        setError(true);
      }
      return;
    }
    if (selected && !selection) setText(selected);
    setApplying(design && prompt === (options[cursor]?.text ?? text).trim() ? previewDesign : null);
    dismiss();
    setPicking(false);
    const abort = new AbortController();
    controller.current = abort;
    clearNotice();
    warmCommand(prompt);
    const loadLocal = import("./quick").catch(() => null);
    setPhase("generating");
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;
    let usage: Receipt | undefined;
    try {
      if (draft && savedRevision) {
        const latest = await loadDraft(draft.id).catch(() => draft);
        if (latest?.revision !== savedRevision) throw new Conflict();
      }
      abort.signal.throwIfAborted();
      const input = JSON.stringify([draft?.id ?? seed?.id, draft?.revision, destination, prompt]);
      if (retry.current?.input !== input)
        retry.current = { input, id: crypto.randomUUID(), recovery: randomHex(32) };
      timeout = setTimeout(() => {
        timedOut = true;
        abort.abort();
      }, 60000);
      const engine = await loadLocal;
      abort.signal.throwIfAborted();
      const direct =
        (design && ids && command && command !== prompt
          ? engine?.trySelection(command, design, ids, retry.current.id)
          : null) ?? engine?.tryLocal(prompt, design, destination, retry.current.id);
      if (
        crm &&
        !direct &&
        (/\b[\w.+-]+@[\w.-]+|\b(?:customer|contact|client|deal|account|prospect|company) (?:named|for|called)\b/i.test(
          prompt,
        ) ||
          mentionsRecord)
      ) {
        throw new FluidError(
          "This looks like a private record request. Use the deal form or try “Find” followed by the company name. Nothing was sent.",
        );
      }
      if (localOnly && !direct)
        throw new FluidError("This example needs an active sales workspace. Reopen the demo and try again.");
      if (previewUse.current && !direct)
        throw new FluidError("Select the suggestion again to refresh its preview.");
      const result =
        direct ??
        (await post<Edit & EditUsage & { looks?: Theme[] }>(
          "/edit",
          { prompt, id: retry.current.id, recovery: retry.current.recovery, design, focus: destination },
          abort.signal,
        ));
      clearTimeout(timeout);
      abort.signal.throwIfAborted();
      retry.current = null;
      usage = result.usage;
      const checked = readDesign(result.design);
      if (!checked || (result.focus !== "page" && !checked.parts.some((p) => p.id === result.focus))) {
        throw new ServiceError("That edit couldn’t be verified. Try a smaller change.", 422);
      }
      if (usage?.route === "direct" && !usage.calls.length && engine?.confirmsView(prompt, design, result)) {
        setText("");
        setMessage(result.note);
        revealEdit(root.current, result);
        returnToApp();
        return;
      }
      const verified =
        design && ids && ids.length > 1
          ? (await import("@/lib/fluid/visual")).restrictSelection(
              design,
              { design: checked, focus: result.focus },
              ids,
            )
          : { design: checked, focus: result.focus };
      abort.signal.throwIfAborted();
      if (visual && design && !changesBetween(design, verified.design, verified.focus).length) {
        setMessage(result.note || "No visible change. Try naming the part to change.");
        if (usage) {
          setReceipt(usage);
          orphaned.current.push(...usage.calls);
        }
        return;
      }
      await commit(
        { design: verified.design, focus: verified.focus, description: prompt },
        combineReceipt(usage, orphaned.current),
        "edit",
        result.note,
        result.looks,
      );
      orphaned.current = [];
    } catch (e) {
      if (controller.current !== abort) return;
      if (timedOut) {
        report(new ServiceError("That took too long. Your design and prompt are unchanged. Try again.", 408));
        return;
      }
      if (abort.signal.aborted) return;
      if (e instanceof ServiceError && (e.usage || (e.status < 500 && e.status !== 425)))
        retry.current = null;
      const failed = usage ?? (e instanceof ServiceError ? e.usage : undefined);
      if (failed) {
        orphaned.current.push(...failed.calls.map((call) => ({ ...call, ok: false })));
        setReceipt(failed);
      }
      report(e);
    } finally {
      clearTimeout(timeout);
      if (controller.current === abort) {
        setApplying(null);
        previewUse.current = false;
        controller.current = null;
        setPhase("idle");
      }
    }
  }

  function applyOnUse(target: EventTarget | null) {
    if (!canUsePreview || busy || controller.current || !(target instanceof Element)) return;
    if (!target.closest("button,input,select,textarea,[draggable=true],label")) return;
    previewUse.current = true;
    void submit();
  }
  const resumeBlank = useCanvasAction((next: Draft) => {
    if (!busy && !draft && !seed && !text && !modal) change(next);
  });
  const displayMode = useCanvasAction(showMode);
  const tourRequest = useCanvasAction((phrase: string) => {
    if (!salesOnly || !design || busy || text || visual || modal || picking || controller.current) return;
    if (collapsed) flushSync(() => setCollapsed(false));
    void submit(undefined, phrase, design.parts[0].id, undefined, undefined, true);
  });
  const previewChange = useCanvasAction((value: string) => {
    if (collapsed) flushSync(() => setCollapsed(false));
    propose(value, true);
  });
  if (load !== "ready")
    return (
      <main className="fluid-unavailable">
        {load === "loading" ? (
          <p role="status">
            <LoaderCircle className="fluid-spin" size={20} /> Opening design…
          </p>
        ) : (
          <>
            <h1>
              {load === "missing"
                ? "This shared design is unavailable"
                : load === "unsupported"
                  ? "This design needs another version of Fluid"
                  : "Couldn’t open this design"}
            </h1>
            <p>
              {load === "missing"
                ? "The link may have been deleted or copied incorrectly."
                : load === "unsupported"
                  ? "This version of the editor can’t display that snapshot."
                  : load === "busy"
                    ? "This link is busy. Wait a moment and try again."
                    : load === "outage"
                      ? "The design service is temporarily unavailable."
                      : "Check your connection, then try again."}
            </p>
            <div className="fluid-row">
              {["offline", "busy", "outage"].includes(load) && (
                <button
                  className="fluid-action"
                  onClick={() => {
                    setLoad("loading");
                    setAttempt((n) => n + 1);
                  }}
                >
                  Try again
                </button>
              )}
              <button className="fluid-action" onClick={() => change(null)}>
                Start a new design
              </button>
            </div>
          </>
        )}
      </main>
    );
  const minimize = () => {
    flushSync(() => {
      dismiss();
      setPicking(false);
      setCollapsed(true);
    });
    reopen.current?.focus({ preventScroll: true });
  };
  const editButton = collapsed && (
    <button
      className="fluid-edit"
      onClick={openPrompt}
      aria-label={(seed ? "Remix" : "Edit") + (error || !saved ? " · Update available" : "")}
      ref={reopen}
    >
      {busy ? <LoaderCircle size={17} className="fluid-spin" /> : <PenLine size={17} />}{" "}
      {seed ? "Remix" : "Edit"}
      {(error || !saved) && <span className="fluid-dot" aria-hidden />}
    </button>
  );
  return (
    <main
      className="fluid-editor"
      data-minimized={collapsed && !visual ? "" : undefined}
      data-blank={!design}
      data-bounded={design?.parts.some((p) => p.kind === "crm") || !!design?.siteStyle || undefined}
      data-opening={(!hydrated && salesOnly) || undefined}
      data-adaptive={salesOnly || undefined}
      style={
        salesOnly && rendered?.parts[0]?.kind === "crm"
          ? tokens(rendered.theme, rendered.parts[0])
          : undefined
      }
      data-previewing={previewing}
      data-device={device}
      data-visual={visual ? (playing ? "preview" : "edit") : undefined}
      data-picking={picking}
      ref={root}
      aria-label="Fluid adaptive interface editor"
      onKeyDown={(e) => {
        if (visual) return;
        if (!modal && !busy && !previewing && shortcut.handle(e)) return;
        if (
          e.key === "Escape" &&
          canUsePreview &&
          !e.defaultPrevented &&
          !modal &&
          stage.current?.contains(e.target as Node)
        ) {
          e.preventDefault();
          cancelPreview();
          return;
        }
        if (e.key === "Escape" && picking) {
          e.preventDefault();
          setPicking(false);
          focus();
        }
        if (
          !modal &&
          (!busy || (phase === "saving" && (e.shiftKey ? timeline.future : timeline.past).at(-1)?.record)) &&
          (draft || seed) &&
          !text &&
          !e.nativeEvent.isComposing &&
          (e.metaKey || e.ctrlKey) &&
          e.key.toLowerCase() === "z" &&
          (e.target === field.current ||
            (!editingText(e.target as Element) && !(e.target as Element).closest("dialog")))
        ) {
          e.preventDefault();
          travel(e.shiftKey);
        }
      }}
    >
      {!hydrated && salesOnly && (
        <div className="fluid-opening" role="status">
          <LoaderCircle size={16} className="fluid-spin" />
          Opening workspace…
        </div>
      )}
      {!visual && (
        <ReportEntry
          editButton={editButton}
          design={rendered}
          receipts={draft?.receipts}
          open={modal === "report"}
          topic={linkedTopic}
          comparison={linkedComparison}
          show={() => setModal("report")}
          close={() => {
            if (readReport(window.location.hash) || (linkedComparison && readComparison(window.location))) {
              // Use the public History API so the App Router tracks the cleared fragment.
              window.history.replaceState(null, "", location.pathname + location.search);
            }
            setLinkedComparison(null);
            setLinkedTopic(null);
            setModal(null);
          }}
        />
      )}
      {rendered && (
        <div
          // The demo includes the board in its initial HTML. Do not allow
          // input or a native form submission until React can handle it.
          ref={stage}
          inert={!hydrated || (previewing && !usingPreview) || (visual && !playing)}
          className="fluid-stage"
          // Mark the session during bubbling. A state change in capture can
          // rerender a controlled field before it has read the first keystroke.
          onInput={noteActivity}
          onChangeCapture={(e) => applyOnUse(e.target)}
          onDragStartCapture={(e) => applyOnUse(e.target)}
          onFocusCapture={(event) => shortcut.track(event.target)}
          onPointerDownCapture={(e) => {
            if (canUsePreview && e.pointerType === "mouse" && (e.target as Element).closest("button"))
              e.preventDefault();
            if (picking && e.pointerType === "mouse") e.preventDefault();
          }}
          onClickCapture={(e) => {
            if (visual) return;
            applyOnUse(e.target);
            const node = (e.target as Element).closest("h1,h2,h3,p,figcaption,blockquote");
            if (!picking) {
              if (!node || node.closest("a,button,summary,form,dialog,[role=button],.rs-tour")) return;
              // A drag also fires click. Let visitors copy text from a picked
              // section without opening a dialog and clearing their selection.
              const selection = window.getSelection();
              if (e.detail !== 2 && selection && !selection.isCollapsed && selection.containsNode(node, true))
                return;
              const section = node.closest<HTMLElement>("[data-id]")?.dataset.id;
              if (section && (section === picked || e.detail === 2)) openCopy(section, node);
              return;
            }
            e.preventDefault();
            e.stopPropagation();
            const id = (e.target as Element).closest<HTMLElement>("[data-id]")?.dataset.id;
            if (id) pick(id);
          }}
        >
          {demo?.id === "relay-v1" && instance === 0 && draft?.revision === 0 && (
            <ContinueWorkspace
              hidden={busy || previewing || visual || activity || !!text || !!modal || linkedTour}
              resume={change}
              fallback={() => setModal("history")}
            />
          )}
          <SessionActivity.Provider value={noteActivity}>
            <SalesChanges.Provider
              value={{
                last: timeline.past.at(-1)?.record,
                notify: recordEvent,
                tourEnabled: salesOnly && !visual,
                closeLinkedTour:
                  linkedTour && instance === 0
                    ? () => {
                        setLinkedTour(false);
                        if (window.location.hash === "#tour")
                          window.history.replaceState(
                            window.history.state,
                            "",
                            location.pathname + location.search,
                          );
                      }
                    : undefined,
                request:
                  salesOnly && !visual && !busy && !text && !modal && !picking ? tourRequest : undefined,
              }}
            >
              <SalesActions.Provider value={salesHandlers}>
                <TaskActions.Provider value={taskHandlers}>
                  <AppFilters.Provider value={filterTarget ? clearAppFilters(filterTarget.id) : filters}>
                    <Canvas
                      key={instance}
                      design={rendered}
                      showMode={displayMode}
                      suggest={
                        visual || (collapsed && !salesOnly) || text || busy ? undefined : previewChange
                      }
                      selected={visual || collapsed || showing || picking ? undefined : selected?.id}
                    />
                  </AppFilters.Provider>
                </TaskActions.Provider>
              </SalesActions.Provider>
            </SalesChanges.Provider>
          </SessionActivity.Provider>
        </div>
      )}
      {visual && design && rendered && (
        <VisualEditor
          stage={stage}
          design={rendered}
          base={design}
          initial={selected?.id}
          timeline={timeline}
          device={device}
          setDevice={setDevice}
          travel={travel}
          preview={setVisualDraft}
          stageView={stageView}
          playing={playing}
          play={setPlaying}
          close={() => {
            setVisual(false);
            setPlaying(false);
            setVisualDraft(null);
            setPicked(null);
            requestAnimationFrame(() =>
              dock.current
                ?.querySelector<HTMLButtonElement>(".fluid-open-visual")
                ?.focus({ preventScroll: true }),
            );
          }}
          save={(value) => local(value, "section")}
          status={error || message ? message : !saved ? "This version has not been saved." : ""}
          busy={busy}
          cancel={cancel}
          text={text}
          write={setText}
          ask={(prompt, focus, ids, command) => submit(undefined, prompt, focus, ids, command)}
        />
      )}
      {comparing && !timeline.past.at(-1)?.record && timeline.past.length > 0 && (
        <Compare design={timeline.past.at(-1)!.design} />
      )}
      <div hidden={visual || collapsed} ref={dock} className="fluid-dock" data-floating={!!design}>
        <Notice
          phase={phase}
          hidden={collapsed || showing || picking || !!previewDesign}
          floating={floating}
          error={error}
          message={message}
          receipt={receipt}
          saved={saved}
          changes={changes}
          go={(id) => {
            pick(id, true);
            if (id === "page")
              (scrollStage(root.current) ?? window).scrollTo({ top: 0, behavior: "instant" });
          }}
          dismiss={clearNotice}
          retry={retrySave}
          info={() => setModal("usage")}
        />
        {!collapsed && (
          <>
            {!!examples?.length && (
              <div className="fluid-demo-edits" role="group" aria-label="Try a comparison prompt">
                {examples.map((example) => (
                  <button
                    type="button"
                    key={example.text}
                    title={example.text}
                    onClick={() => writePrompt(example.text)}
                  >
                    <ArrowUpLeft size={15} aria-hidden />
                    {example.label}
                  </button>
                ))}
              </div>
            )}
            {showing && (
              <Completions items={options} current={cursor} accept={complete} previewing={!!previewDesign} />
            )}
            {previewDesign && !showing && (
              <div
                className="fluid-completions fluid-live-preview"
                onMouseDown={(event) => event.preventDefault()}
                onBlur={(event) => {
                  if (
                    event.relatedTarget !== field.current &&
                    !event.currentTarget.contains(event.relatedTarget)
                  )
                    dismiss();
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    cancelPreview();
                  }
                }}
              >
                <span role="status" id="fluid-hint">
                  {canUsePreview
                    ? "Preview · Using a control applies this change"
                    : salesOnly && previewDesign.parts.length > 1
                      ? "Preview · Separate site section"
                      : salesOnly
                        ? "Preview · Same records"
                        : "Preview"}
                  {!canUsePreview && <span className="fluid-key-hint"> · Enter to apply</span>}
                </span>
                <button type="button" onClick={cancelPreview} aria-label="Cancel preview">
                  Cancel
                </button>
                <button type="button" onClick={() => void submit()} aria-label="Apply preview">
                  Apply
                </button>
              </div>
            )}
            {design && selected && !previewDesign && !showing && !picking && (
              <SectionTools
                busy={busy}
                design={design}
                part={selected}
                chooseMode={(mode) => showMode(selected.id, mode, undefined, true)}
                change={arrange}
                editText={() => openCopy(selected.id)}
              />
            )}
            {design && !showing && !previewDesign && (
              <Inspector
                design={design}
                target={target}
                picking={picking}
                openVisual={() => {
                  dismiss();
                  clearNotice();
                  setComparing(false);
                  setVisual(true);
                }}
                togglePick={() => {
                  clearNotice();
                  setPicking(!picking);
                }}
                pick={pick}
                device={device}
                setDevice={setDevice}
                timeline={timeline}
                peek={setComparing}
                travel={travel}
                looks={looks}
                choose={choose}
                busy={busy}
              />
            )}
            <form
              className="fluid-composer"
              data-compact={design && !text && !busy ? true : undefined}
              onSubmit={submit}
              aria-label="Fluid prompt"
            >
              {design && !text && (
                <span className="fluid-short-hint" aria-hidden>
                  {seed ? "Remix" : salesOnly ? "Ask" : "Edit"}
                  {!seed && <span>{salesOnly ? " Fluid" : " page"}</span>}…
                </span>
              )}
              {design && (
                <button
                  type="button"
                  className="fluid-tool fluid-minimize"
                  aria-label="Minimize prompt"
                  title="Minimize prompt"
                  onClick={minimize}
                >
                  <ChevronDown size={20} />
                </button>
              )}
              <textarea
                ref={field}
                rows={1}
                maxLength={MAX_PROMPT}
                aria-label={
                  salesOnly
                    ? seed
                      ? "Remix this sales workspace"
                      : "Ask Fluid to change your workspace"
                    : "Describe your website or edit"
                }
                aria-keyshortcuts="Control+k Meta+k /"
                title="Ctrl or ⌘ K to switch between your app and the prompt. Type / for ideas."
                placeholder={
                  design
                    ? seed
                      ? "Edit your own copy…"
                      : salesOnly
                        ? "Ask to change your workspace…"
                        : "What would you like to change?"
                    : "Describe an app or site. Adapt it as you work."
                }
                value={text}
                readOnly={!hydrated || busy}
                aria-autocomplete="list"
                aria-controls={showing ? "fluid-options" : undefined}
                aria-activedescendant={showing && cursor >= 0 ? "fluid-option-" + cursor : undefined}
                aria-describedby={showing || previewDesign ? "fluid-hint" : undefined}
                autoComplete="off"
                onBlur={(event) => {
                  if (canUsePreview && (!event.relatedTarget || stage.current?.contains(event.relatedTarget)))
                    return;
                  if (!event.relatedTarget?.closest(".fluid-live-preview")) dismiss();
                }}
                onCompositionStart={() => {
                  composing.current = true;
                  dismiss();
                }}
                onCompositionEnd={(e) => {
                  composing.current = false;
                  setSuggesting(e.currentTarget.selectionStart === e.currentTarget.value.length);
                }}
                onSelect={(e) => {
                  if (e.currentTarget.selectionStart !== e.currentTarget.value.length) dismiss();
                }}
                onChange={(e) => {
                  const el = e.currentTarget;
                  clearNotice();
                  if (picking) setPicking(false);
                  if (!composing.current && !text && el.value.startsWith("/")) {
                    explore(el.value.slice(1));
                    return;
                  }
                  if (!text && el.value) void import("./quick").catch(() => {});
                  setText(el.value);
                  setCursor(-1);
                  setSuggesting(!composing.current && el.selectionStart === el.value.length);
                }}
                onKeyDown={(e) => {
                  if (composing.current || e.nativeEvent.isComposing || e.keyCode === 229) return;
                  if (e.key === "ArrowDown" && !text && !busy && !e.shiftKey) {
                    e.preventDefault();
                    explore();
                    return;
                  }
                  if (picking && e.key === "Escape") return;
                  if (previewDesign && e.key === "Escape") {
                    e.preventDefault();
                    cancelPreview();
                    return;
                  }
                  if (showing && ["Home", "ArrowLeft", "ArrowRight", "End"].includes(e.key)) dismiss();
                  if (showing && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey) {
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      setCursor(
                        e.key === "ArrowDown"
                          ? (cursor + 1) % options.length
                          : cursor <= 0
                            ? options.length - 1
                            : cursor - 1,
                      );
                      return;
                    }
                    if (e.key === "Tab" || (e.key === "Enter" && cursor >= 0)) {
                      e.preventDefault();
                      if (e.key === "Enter" && previewDesign) void submit(undefined, options[cursor].text);
                      else complete(Math.max(cursor, 0));
                      return;
                    }
                    if (e.key === "Escape") {
                      e.preventDefault();
                      dismiss();
                      return;
                    }
                  }
                  if (
                    e.key === "ArrowDown" &&
                    !showing &&
                    text &&
                    !busy &&
                    !text.includes("\n") &&
                    e.currentTarget.selectionStart === text.length
                  ) {
                    setSuggesting(true);
                  }
                  if (e.key === "Enter" && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                  if (e.key === "Escape") {
                    if (busy) cancel();
                    else if (design && !shortcut.back()) minimize();
                  }
                }}
              />
              {!design && (
                <ContinueDesign
                  key={instance}
                  hidden={!!text || busy || !!modal}
                  fallback={() => setModal("history")}
                  resume={resumeBlank}
                />
              )}
              <PromptTools
                floating={floating}
                hydrated={hydrated}
                saved={saved}
                phase={phase}
                canSubmit={!!text.trim()}
                demo={() => void submit(undefined, "Try the live demo")}
                reset={() => change(null)}
                explore={() => explore()}
                history={() => setModal("history")}
                share={() => setModal("share")}
                cancel={cancel}
              />
            </form>
          </>
        )}
      </div>
      {modal === "copy" && selected && design && (
        <EditCopy
          design={design}
          part={selected}
          target={copyTarget}
          close={() => setModal(null)}
          apply={(result) => {
            markTextEdit(result.design, selected.id);
            setModal(null);
            void local({ ...result, description: "Edited text in “" + selected.title + "”" }, "section");
          }}
        />
      )}
      {modal === "explore" && (
        <Explore
          initialQuery={exploreQuery}
          design={design}
          target={target}
          close={closeToPrompt}
          choose={(value) => {
            flushSync(() => setModal(null));
            propose(value, !!salesOnly);
          }}
        />
      )}
      {(modal === "history" || modal === "usage") && (
        <History
          close={() => setModal(null)}
          resume={change}
          deleted={() => change(null, true)}
          active={activity}
          reset={() => change(null)}
          current={draft?.id}
          details={modal === "usage" ? draft : null}
          seed={seed?.id ?? null}
        />
      )}
      {modal === "unsaved" && (
        <Dialog
          name={saved ? "Leave this session?" : "Discard unsaved changes?"}
          className="fluid-modal"
          onClose={closeToPrompt}
        >
          <h2>{saved ? "Leave this session?" : "Discard unsaved changes?"}</h2>
          {!saved && (
            <p>
              Fluid couldn’t save this version on your device. Leaving it will discard your unsaved changes
              and prompts.
            </p>
          )}
          {!activity && saved && <p>Start a blank canvas. You can open a fresh CRM with Try live demo.</p>}
          {activity && (
            <p>
              Leaving clears the work you entered in this app.{" "}
              {saved && !!draft?.revision && "Your saved design and prompts will still be in History."}
            </p>
          )}
          <div className="fluid-row">
            <button onClick={closeToPrompt}>Keep editing</button>
            <button className="fluid-action fluid-danger" onClick={() => change(pending, true)}>
              {saved ? "Leave session" : "Discard changes"}
            </button>
          </div>
        </Dialog>
      )}
      {modal === "share" && (
        <ShareDialog draft={draft} seed={seed?.id ?? null} close={() => setModal(null)} />
      )}
    </main>
  );
}
