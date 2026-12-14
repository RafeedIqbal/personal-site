"use client";

import { flushSync } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { ChevronDown, LoaderCircle, PenLine } from "lucide-react";
import PromptTools from "./PromptTools";
// Slash takes focus in the same input event, even on a cold visit.
import Explore from "./Explore";
import dynamic from "next/dynamic";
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
  combineReceipt,
  recordChange,
  showEdit,
  warmCommand,
  prepareCanvas,
  revealEdit,
  type Step,
} from "./session";
import Canvas from "./Canvas";
import Dialog from "./Dialog";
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
} from "./history";

const EditCopy = dynamic(() => import("./EditCopy"), { ssr: false });

type Loading = "loading" | "missing" | "offline" | "ready" | "unsupported" | "busy" | "outage";

// Keep the prerendered input visible but do not accept a submission until
// React owns its value and has attached keyboard and submit handlers.
const subscribe = () => () => {};
export default function Editor({ shared = false }: { shared?: boolean }) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [draft, setDraft] = useState<Draft | null>(null);
  const [seed, setSeed] = useState<{ id: string; design: Design } | null>(null);
  const [load, setLoad] = useState<Loading>(shared ? "loading" : "ready");
  const [attempt, setAttempt] = useState(0);
  const [instance, setInstance] = useState(0);
  const [savedRevision, setSavedRevision] = useState(0);
  const [modal, setModal] = useState<"history" | "share" | "unsaved" | "explore" | "usage" | "copy" | null>(
    null,
  );
  const [exploreQuery, setExploreQuery] = useState("");
  const [pending, setPending] = useState<Draft | null>(null);
  const [collapsed, setCollapsed] = useState(shared);
  const [device, setDevice] = useState<Device>("auto");
  const [picking, setPicking] = useState(false);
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
  const composing = useRef(false);
  const [message, setMessage] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [stale, setStale] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const reopen = useRef<HTMLButtonElement>(null);
  const controller = useRef<AbortController | null>(null);
  const pendingReveal = useRef<{ draft: Draft; focusUndo: boolean } | null>(null);
  const design = draft?.design ?? seed?.design ?? null;
  const floating = !!design;
  const busy = phase !== "idle";
  const saved = !draft || savedRevision === draft.revision;
  const target = picked ?? draft?.focus ?? "";
  const selected = design?.parts.find((p) => p.id === picked);
  const options =
    suggesting && !busy && !collapsed && !modal && !picking ? suggestions(text, design, target) : [];
  const showing = options.length > 0;
  const previewDesign = usePreview(options[cursor], design, target);
  const rendered = previewDesign ?? design;
  function dismiss() {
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
      if (dock.current?.querySelector(".fluid-status:is(:focus-within, :hover)"))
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
    fetchSeed(id, abort.signal)
      .then(async (design) => {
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
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = el.scrollHeight + "px";
  }, [text, collapsed, floating, load]);
  // Set the reserved space before paint when the text or notice changes.
  // ResizeObserver alone can otherwise run one frame after the user scrolls.
  useLayoutEffect(() => {
    if (!collapsed && dock.current)
      root.current?.style.setProperty("--dock-height", dock.current.offsetHeight + "px");
  }, [collapsed, load, floating, text, message, busy, saved, receipt, picking, showing]);
  // A frame can run before React mounts a new section, especially without a
  // view transition. Schedule the reveal only once this revision is on screen.
  useLayoutEffect(() => {
    const reveal = pendingReveal.current;
    if (!reveal || reveal.draft !== draft) return;
    pendingReveal.current = null;
    const frame = requestAnimationFrame(() => {
      revealEdit(root.current, reveal.draft);
      if (reveal.focusUndo && document.activeElement === document.body)
        dock.current?.querySelector<HTMLButtonElement>(".fluid-undo")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [draft]);
  useLayoutEffect(() => {
    const el = dock.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (!collapsed) root.current?.style.setProperty("--dock-height", el.offsetHeight + "px");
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
      observer.disconnect();
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
    };
  }, [collapsed, load]);
  useEffect(() => {
    if (saved) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saved]);
  function leaveSeed() {
    if (window.location.pathname !== "/fluid") window.history.replaceState(null, "", "/fluid");
    setSeed(null);
    setLoad("ready");
  }
  function change(next: Draft | null, confirmed = false) {
    if (!saved && !confirmed) {
      setPending(next);
      setModal("unsaved");
      return;
    }
    setPending(null);
    setTimeline(emptyTimeline);
    setPicked(null);
    setPicking(false);
    setLooks([]);
    setDevice("auto");
    retry.current = null;
    orphaned.current = [];
    clearNotice();
    dismiss();
    controller.current?.abort();
    setPhase("idle");
    leaveSeed();
    setDraft(next);
    setSavedRevision(next?.revision ?? 0);
    setInstance((n) => n + 1);
    setCollapsed(false);
    if (!next || !stale || next.id !== draft?.id) setText("");
    setStale(false);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "instant" });
    if (modal) closeToPrompt();
    else focus();
  }
  function cancel() {
    if (phase !== "generating") return;
    controller.current?.abort();
    controller.current = null;
    setPhase("idle");
    setError(false);
    setMessage("Stopped. Your prompt is ready to edit.");
    focus();
  }
  async function persist(next: Draft) {
    try {
      await saveDraft(next, savedRevision);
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
    focus();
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
    action: "edit" | "look" | "undo" | "redo" | "section",
    note = "",
    alternatives?: Theme[],
  ) {
    const next = recordChange(draft, step, usage, action);
    const before = design ? { design, focus: target || "page", description: step.description } : null;
    const past = timeline.past,
      future = timeline.future;
    setPhase("saving");
    // Section actions reuse the current fonts and widgets. Keep the toolbar
    // interactive between moves instead of capturing the whole document.
    const section = action === "section";
    await Promise.all([persist(next), section ? undefined : prepareCanvas(step.design)]);
    await showEdit(section ? { ...step.design.theme, motion: false } : step.design.theme, () => {
      if (before) {
        if (action === "undo")
          setTimeline({
            past: past.slice(0, -1),
            future: [...future, { ...before, description: past.at(-1)!.description }],
          });
        else if (action === "redo")
          setTimeline({
            past: [...past, { ...before, description: future.at(-1)!.description }],
            future: future.slice(0, -1),
          });
        else setTimeline({ past: [...past.slice(-19), before], future: [] });
      }
      if (!design && alternatives?.length) {
        const valid = alternatives.slice(0, 2).filter((theme) => readDesign({ ...step.design, theme }));
        setLooks([step.design.theme, ...valid]);
      }
      setChanges(design ? changesBetween(design, step.design, step.focus) : []);
      pendingReveal.current = {
        draft: next,
        focusUndo: section && !!before && before.design.parts.length > step.design.parts.length,
      };
      setDraft(next);
      if (seed) leaveSeed();
      setStale(false);
      setPicked(action === "section" ? step.focus : null);
      setPicking(false);
      setReceipt(usage);
      setMessage(note || (seed ? "You’re now editing your own copy." : ""));
      // Preserve a partly typed prompt when undoing or trying out a look.
      if (action === "edit") setText("");
      setPhase("idle");
    });
  }
  async function local(step: Step, action: "look" | "undo" | "redo" | "section") {
    if ((!draft && !(seed && action === "section")) || busy || controller.current) return;
    dismiss();
    clearNotice();
    try {
      await commit(step, { route: "direct", calls: [] }, action);
    } catch (e) {
      report(e);
    } finally {
      setPhase("idle");
    }
  }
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
    void local(
      { ...step, description: (redo ? "Redo" : "Undo") + " “" + step.description + "”" },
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
  async function submit(event?: FormEvent, selected?: string) {
    event?.preventDefault();
    const prompt = (selected ?? text).trim();
    if (busy || !prompt || controller.current) return;
    if (selected) setText(selected);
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
      const input = JSON.stringify([draft?.id ?? seed?.id, draft?.revision, target, prompt]);
      if (retry.current?.input !== input)
        retry.current = { input, id: crypto.randomUUID(), recovery: randomHex(32) };
      timeout = setTimeout(() => {
        timedOut = true;
        abort.abort();
      }, 60000);
      const engine = await loadLocal;
      abort.signal.throwIfAborted();
      const result =
        engine?.tryLocal(prompt, design, target, retry.current.id) ??
        (await post<Edit & EditUsage & { looks?: Theme[] }>(
          "/edit",
          { prompt, id: retry.current.id, recovery: retry.current.recovery, design, focus: target },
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
      await commit(
        { design: checked, focus: result.focus, description: prompt },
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
        controller.current = null;
        setPhase("idle");
      }
    }
  }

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
    dismiss();
    setPicking(false);
    setCollapsed(true);
    requestAnimationFrame(() => reopen.current?.focus({ preventScroll: true }));
  };
  return (
    <main
      className="fluid-editor"
      data-blank={!design}
      data-previewing={!!previewDesign}
      data-device={device}
      data-picking={picking}
      ref={root}
      aria-label="Fluid website builder"
      onKeyDown={(e) => {
        if (e.key === "Escape" && picking) {
          e.preventDefault();
          setPicking(false);
          focus();
        }
        if (
          !modal &&
          !busy &&
          draft &&
          !text &&
          !e.nativeEvent.isComposing &&
          (e.metaKey || e.ctrlKey) &&
          e.key.toLowerCase() === "z" &&
          (e.target === field.current ||
            !(e.target as Element).closest(".fd-page,input,textarea,select,[contenteditable=true]"))
        ) {
          e.preventDefault();
          travel(e.shiftKey);
        }
      }}
    >
      {rendered && (
        <div
          inert={!!previewDesign}
          className="fluid-stage"
          onPointerDownCapture={(e) => {
            if (picking && e.pointerType === "mouse") e.preventDefault();
          }}
          onClickCapture={(e) => {
            const node = (e.target as Element).closest("h1,h2,h3,p,figcaption,blockquote");
            if (!picking) {
              if (!node || node.closest("a,button,summary,form,dialog,[role=button]")) return;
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
          <Canvas
            key={instance}
            design={rendered}
            selected={collapsed || showing || picking ? undefined : selected?.id}
          />
        </div>
      )}
      {comparing && timeline.past.length > 0 && <Compare design={timeline.past.at(-1)!.design} />}
      <div ref={dock} className="fluid-dock" data-floating={!!design} data-collapsed={collapsed}>
        <Notice
          phase={phase}
          hidden={collapsed || showing || picking}
          floating={floating}
          error={error}
          message={message}
          receipt={receipt}
          saved={saved}
          changes={changes}
          go={(id) => {
            pick(id, true);
            if (id === "page") window.scrollTo({ top: 0, behavior: "instant" });
          }}
          dismiss={clearNotice}
          retry={retrySave}
          info={() => setModal("usage")}
        />
        {collapsed ? (
          <button
            className="fluid-edit"
            onClick={() => {
              setCollapsed(false);
              focus();
            }}
            aria-label={(seed ? "Remix" : "Edit") + (error || !saved ? " · Update available" : "")}
            ref={reopen}
          >
            {busy ? <LoaderCircle size={17} className="fluid-spin" /> : <PenLine size={17} />}{" "}
            {seed ? "Remix" : "Edit"}
            {(error || !saved) && <span className="fluid-dot" aria-hidden />}
          </button>
        ) : (
          <>
            {showing && (
              <Completions items={options} current={cursor} accept={complete} previewing={!!previewDesign} />
            )}
            {design && selected && !showing && !picking && (
              <SectionTools
                busy={busy}
                design={design}
                part={selected}
                change={arrange}
                editText={() => openCopy(selected.id)}
              />
            )}
            {design && !showing && (
              <Inspector
                design={design}
                target={target}
                picking={picking}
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
            <form className="fluid-composer" onSubmit={submit} aria-label="Fluid prompt">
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
                aria-label="Describe your website or edit"
                placeholder={
                  design
                    ? seed
                      ? "Edit your own copy…"
                      : "What would you like to change?"
                    : "Describe a website or type / for ideas"
                }
                value={text}
                readOnly={!hydrated || busy}
                aria-autocomplete="list"
                aria-controls={showing ? "fluid-options" : undefined}
                aria-activedescendant={showing && cursor >= 0 ? "fluid-option-" + cursor : undefined}
                aria-describedby={showing ? "fluid-hint" : undefined}
                autoComplete="off"
                onBlur={dismiss}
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
                    else if (design) minimize();
                  }
                }}
              />
              <PromptTools
                floating={floating}
                hydrated={hydrated}
                saved={saved}
                phase={phase}
                canSubmit={!!text.trim()}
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
            writePrompt(value);
          }}
        />
      )}
      {(modal === "history" || modal === "usage") && (
        <History
          close={() => setModal(null)}
          resume={change}
          reset={() => change(null)}
          current={draft?.id}
          details={modal === "usage" ? draft : null}
          seed={seed?.id ?? null}
        />
      )}
      {modal === "unsaved" && (
        <Dialog name="Discard unsaved changes?" className="fluid-modal" onClose={closeToPrompt}>
          <h2>Discard unsaved changes?</h2>
          <p>
            Fluid couldn’t save this version on your device. Leaving it will discard your unsaved changes and
            prompts.
          </p>
          <div className="fluid-row">
            <button onClick={closeToPrompt}>Keep editing</button>
            <button className="fluid-action fluid-danger" onClick={() => change(pending, true)}>
              Discard changes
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
