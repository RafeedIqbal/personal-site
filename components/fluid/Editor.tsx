"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  ArrowUp,
  ChevronDown,
  History as HistoryIcon,
  LoaderCircle,
  PenLine,
  Plus,
  Share,
  Square,
  X,
} from "lucide-react";
import { MAX_PROMPT, readDesign, seedPattern, type Design, type Edit } from "@/lib/fluid/design";
import Canvas from "./Canvas";
import Dialog from "./Dialog";
import { History, Share as ShareDialog } from "./Library";
import { Conflict, fetchSeed, loadDraft, post, saveDraft, ServiceError, type Draft } from "./history";

type Loading = "loading" | "missing" | "offline" | "ready";
const unsaved =
  "This design is open but hasn’t been saved. Allow browser storage and retry to enable sharing.";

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
  const [modal, setModal] = useState<"history" | "share" | "unsaved" | null>(null);
  const [pending, setPending] = useState<Draft | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [phase, setPhase] = useState<"idle" | "generating" | "saving">("idle");
  const [stale, setStale] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const reopen = useRef<HTMLButtonElement>(null);
  const controller = useRef<AbortController | null>(null);
  const design = draft?.design ?? seed?.design ?? null;
  const floating = !!design;
  const busy = phase !== "idle";
  const saved = !draft || savedRevision === draft.revision;
  const focus = () => requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));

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
      .then((design) => {
        if (abort.signal.aborted) return;
        setSeed({ id, design });
        setLoad("ready");
      })
      .catch((e) => {
        if (!abort.signal.aborted)
          setLoad(e instanceof ServiceError && e.status === 404 ? "missing" : "offline");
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
  }, [collapsed, load, floating, text, message, busy, saved]);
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
      const offset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      root.current?.style.setProperty("--fluid-keyboard", offset + "px");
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
    controller.current?.abort();
    setPhase("idle");
    leaveSeed();
    setDraft(next);
    setSavedRevision(next?.revision ?? 0);
    setInstance((n) => n + 1);
    setModal(null);
    setCollapsed(false);
    if (!next || !stale || next.id !== draft?.id) setText("");
    setStale(false);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "instant" });
    focus();
  }
  function cancel() {
    if (phase !== "generating") return;
    controller.current?.abort();
    controller.current = null;
    setPhase("idle");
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
        setStale(true);
      }
    } finally {
      setPhase("idle");
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    const prompt = text.trim();
    if (busy || !prompt || controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    setMessage("");
    setPhase("generating");
    try {
      if (draft && savedRevision) {
        const latest = await loadDraft(draft.id).catch(() => draft);
        if (latest?.revision !== savedRevision) throw new Conflict();
      }
      abort.signal.throwIfAborted();
      const result = await post<Edit>(
        "/edit",
        { prompt, id: crypto.randomUUID(), design, focus: draft?.focus ?? "" },
        abort.signal,
      );
      abort.signal.throwIfAborted();
      const checked = readDesign(result.design);
      if (!checked || (result.focus !== "page" && !checked.parts.some((p) => p.id === result.focus))) {
        throw new ServiceError("That edit couldn’t be verified. Try a smaller change.", 422);
      }
      const next: Draft = {
        id: draft?.id ?? crypto.randomUUID(),
        revision: (draft?.revision ?? 0) + 1,
        updated: Date.now(),
        design: checked,
        prompts: [...(draft?.prompts ?? []), prompt],
        focus: result.focus,
      };
      setPhase("saving");
      await persist(next);
      abort.signal.throwIfAborted();
      setDraft(next);
      if (seed) leaveSeed();
      setStale(false);
      // The prompt stays mounted. Refocusing on the next frame can steal
      // the first keystroke from a field in the just-rendered page.
      setText("");
      setMessage(result.note || (seed ? "You’re now editing your own copy." : ""));
    } catch (e) {
      if (abort.signal.aborted) return;
      setStale(e instanceof Conflict);
      setMessage(
        e instanceof ServiceError || e instanceof Conflict
          ? e.message
          : "Couldn’t finish that edit. Check your connection and try again.",
      );
      setCollapsed(false);
      if (document.activeElement === document.body || document.activeElement === reopen.current) focus();
    } finally {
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
            <h1>{load === "missing" ? "This shared design is unavailable" : "Couldn’t open this design"}</h1>
            <p>
              {load === "missing"
                ? "The link may have been deleted or copied incorrectly."
                : "Check your connection, then try again."}
            </p>
            <div className="fluid-row">
              {load === "offline" && (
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
    setCollapsed(true);
    requestAnimationFrame(() => reopen.current?.focus({ preventScroll: true }));
  };
  return (
    <main className="fluid-editor" data-blank={!design} ref={root} aria-label="Fluid website builder">
      {design && <Canvas key={instance} design={design} />}
      <div ref={dock} className="fluid-dock" data-floating={!!design} data-collapsed={collapsed}>
        {collapsed ? (
          <button
            className="fluid-edit"
            onClick={() => {
              setCollapsed(false);
              focus();
            }}
            ref={reopen}
          >
            {busy ? <LoaderCircle size={17} className="fluid-spin" /> : <PenLine size={17} />} Edit
            {(message || !saved) && <span className="fluid-dot" aria-label="Update available" />}
          </button>
        ) : (
          <>
            {(!saved || message || busy) && (
              <div className="fluid-status" role="status">
                {busy ? (
                  <>
                    <LoaderCircle size={17} className="fluid-spin" />
                    {phase === "saving" ? "Saving…" : design ? "Updating your page…" : "Building your page…"}
                  </>
                ) : (
                  <>
                    <span>{message || unsaved}</span>
                    {message ? (
                      <button aria-label="Dismiss message" onClick={() => setMessage("")}>
                        <X size={16} />
                      </button>
                    ) : (
                      <button onClick={retrySave}>Retry save</button>
                    )}
                  </>
                )}
              </div>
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
                    : "What would you like to build?"
                }
                value={text}
                readOnly={!hydrated || busy}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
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
              <div className="fluid-tools">
                {!design && (
                  <span className="fluid-identity" aria-hidden="true">
                    <svg
                      viewBox="0 0 30 26"
                      fill="none"
                      width="25"
                      height="22"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                    >
                      <path d="M2 13C8 13 7 3 14 3s6 10 14 10M2 18C9 18 8 8 14 8s6 10 14 10M2 23c8 0 6-10 12-10s6 10 14 10" />
                    </svg>
                    Fluid
                  </span>
                )}
                {design && (
                  <button
                    disabled={busy}
                    className="fluid-tool fluid-reset"
                    type="button"
                    aria-label="New design"
                    title="New design"
                    onClick={() => change(null)}
                  >
                    <Plus size={19} />
                  </button>
                )}
                <button
                  type="button"
                  disabled={!hydrated || busy}
                  className="fluid-tool fluid-clock"
                  aria-label="History"
                  title="History"
                  onClick={() => setModal("history")}
                >
                  <HistoryIcon size={19} />
                </button>
                {design && (
                  <button
                    type="button"
                    disabled={busy || !saved}
                    className="fluid-tool fluid-share"
                    aria-label="Share"
                    title="Share a snapshot"
                    onClick={() => setModal("share")}
                  >
                    <Share size={18} />
                    <span>Share</span>
                  </button>
                )}
                {busy ? (
                  <button
                    key="stop"
                    type="button"
                    className="fluid-send"
                    disabled={phase === "saving"}
                    aria-label="Stop generation"
                    onClick={cancel}
                  >
                    <Square fill="currentColor" size={14} />
                  </button>
                ) : (
                  <button
                    key="send"
                    className="fluid-send"
                    type="submit"
                    disabled={!text.trim()}
                    aria-label="Send prompt"
                  >
                    <ArrowUp size={21} strokeWidth={2.25} />
                  </button>
                )}
              </div>
            </form>
          </>
        )}
      </div>
      {modal === "history" && (
        <History
          close={() => setModal(null)}
          resume={change}
          reset={() => change(null)}
          current={draft?.id}
          seed={seed?.id ?? null}
        />
      )}
      {modal === "unsaved" && (
        <Dialog name="Discard unsaved changes?" className="fluid-modal" onClose={() => setModal(null)}>
          <h2>Discard unsaved changes?</h2>
          <p>
            Fluid couldn’t save this version on your device. Leaving it will discard your unsaved changes and
            prompts.
          </p>
          <div className="fluid-row">
            <button
              onClick={() => {
                setModal(null);
                focus();
              }}
            >
              Keep editing
            </button>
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
