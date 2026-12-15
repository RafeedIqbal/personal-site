"use client";
import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from "react";
import {
  ArrowUp,
  Check,
  ChevronDown,
  CopyCheck,
  LoaderCircle,
  Maximize2,
  MessageSquare,
  Monitor,
  MousePointer2,
  PencilLine,
  Play,
  Redo2,
  Smartphone,
  Square,
  Tablet,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { FluidError, MAX_PROMPT, type Design } from "@/lib/fluid/design";
import { labelFor } from "@/lib/fluid/suggestions";
import { editSection, type Arrangement } from "@/lib/fluid/sections";
import {
  changeCopy,
  copyLimit,
  describePin,
  relativePoint,
  selectedPrompt,
  toggleSelection,
  visualEdit,
  type Pin,
  type Target,
} from "@/lib/fluid/visual";
import { hitTest, inlineStyle, sectionNode, useAreas, type Box, type Hit, type Stage } from "./VisualTargets";
import { markTextEdit } from "./Interactions";
import VisualProperties, { type Mutate } from "./VisualProperties";
import { editingText } from "./usePromptShortcut";
import type { Device } from "./Inspector";
import type { Timeline, Step } from "./session";
import Dialog from "./Dialog";

const modes = [
  ["select", "Select", MousePointer2],
  ["text", "Edit text", Type],
  ["draw", "Draw", PencilLine],
  ["comment", "Comment", MessageSquare],
] as const;
type Mode = (typeof modes)[number][0];

type Props = {
  base: Design;
  design: Design;
  stage: Stage;
  initial?: string;
  timeline: Timeline;
  device: Device;
  setDevice: (value: Device) => void;
  travel: (redo: boolean) => void;
  preview: (value: Design | null) => void;
  stageView: RefObject<((next: Design) => void) | null>;
  playing: boolean;
  play: (value: boolean) => void;
  close: () => void;
  save: (value: Step) => Promise<boolean>;
  busy: boolean;
  status: string;
  cancel: () => void;
  text: string;
  write: (value: string) => void;
  ask: (value: string, focus: string, ids: string[], command: string) => Promise<void>;
};

function Tag({ box, label, hover }: { box: Box; label: string; hover?: boolean }) {
  return (
    <div aria-hidden className="fve-mark" data-hover={hover} style={box}>
      <span style={{ top: box.top > 32 ? -25 : 2, left: Math.max(0, Math.min(box.width - 122, 6)) }}>
        {label}
      </span>
    </div>
  );
}
function Markup({
  pin,
  index,
  area,
  editing,
  activate,
}: {
  pin: Pin;
  index: number;
  area: Box;
  editing: boolean;
  activate: () => void;
}) {
  const { x, y } = pin.points[0];
  return (
    <>
      {pin.points.length > 1 && (
        <svg
          className="fve-linework"
          style={area}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
        >
          <polyline
            points={pin.points.map((p) => p.x + "," + p.y).join(" ")}
            vectorEffect="non-scaling-stroke"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      )}
      <button
        type="button"
        aria-label={"Open annotation " + index}
        title={pin.note || "Annotation " + index}
        aria-pressed={editing}
        className="fve-pin"
        style={{ left: area.left + (area.width * x) / 100, top: area.top + (area.height * y) / 100 }}
        onClick={activate}
      >
        {index}
      </button>
    </>
  );
}

export default function VisualEditor({
  base,
  design,
  stage,
  initial,
  timeline,
  device,
  setDevice,
  travel,
  preview,
  stageView,
  playing,
  play,
  close,
  save,
  busy,
  status,
  cancel,
  text,
  write,
  ask,
}: Props) {
  const [mode, setMode] = useState<Mode>("select");
  const [selected, setSelected] = useState<Target[]>([{ id: initial ?? "page" }]);
  const [multi, setMulti] = useState(false);
  const [hover, setHover] = useState<Hit>();
  const [inline, setInline] = useState<ReturnType<typeof inlineStyle> & { target: Target }>();
  const [pins, setPins] = useState<Pin[]>([]);
  const [active, setActive] = useState<number>();
  const [line, setLine] = useState<Pin>();
  const [notice, notify] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [folded, fold] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const toolbar = useRef<HTMLButtonElement>(null);
  const gesture = useRef<{ id: number; start: Box; pin: Pin }>(null);
  const nextPin = useRef(0);
  const suppress = useRef(false);
  const [steps, setSteps] = useState({ undo: false, redo: false });
  const history = useRef<{ before: Design[]; after: Design[]; group?: string }>({ before: [], after: [] });
  const area = useAreas(stage, design, !playing);
  const panelId = useId();
  const dirty = useMemo(
    () => design !== base && JSON.stringify(design) !== JSON.stringify(base),
    [design, base],
  );
  const noteField = useRef<HTMLTextAreaElement>(null);
  const inlineStart = useRef<{ design: Design; before: Design[]; after: Design[] } | null>(null);
  const lastTap = useRef<{ time: number; x: number; y: number } | null>(null);
  const [marquee, boxSelect] = useState<Box>();
  const corner = useRef<{ x: number; y: number; pointer: number } | null>(null);
  const sheet = () => matchMedia("(max-width: 959px)").matches;
  const valid = selected.filter((t) => t.id === "page" || design.parts.some((p) => p.id === t.id));
  const targets: Target[] = valid.length ? valid : [{ id: "page" }];
  const first = targets[0];
  const selectedPart = design.parts.find((p) => p.id === first.id);
  const pin = pins.find((p) => p.key === active && p.id === first.id);
  const name = (id: string) => {
    const p = design.parts.find((p) => p.id === id);
    return p ? labelFor(p.kind) : "Page";
  };
  const label = targets.length > 1 ? targets.length + " sections" : name(first.id);
  // A reset can match the saved design exactly and still have steps to undo.
  const canUndo = steps.undo || (!dirty && !!timeline.past.length);
  const canRedo = steps.redo || (!dirty && !!timeline.future.length);
  function refreshHistory() {
    const { before, after } = history.current;
    setSteps({ undo: before.length > 0, redo: after.length > 0 });
  }
  const placing = mode === "draw" || mode === "comment";

  useEffect(() => {
    toolbar.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (inline) {
      editor.current?.focus({ preventScroll: true });
      if (inline.caret === null) editor.current?.select();
      else editor.current?.setSelectionRange(inline.caret, inline.caret);
    }
  }, [inline]);
  useEffect(() => {
    if (playing) return;
    // Keep editing through virtual keyboard, viewport and scroll events.
    function reset() {
      setHover(undefined);
    }
    window.addEventListener("scroll", reset);
    window.addEventListener("resize", reset);
    return () => {
      window.removeEventListener("scroll", reset);
      window.removeEventListener("resize", reset);
    };
  }, [playing]);

  useEffect(() => {
    if (active !== undefined) noteField.current?.focus({ preventScroll: true });
  }, [active]);
  // Preview uses the same draft and undo history as the property panel.
  useImperativeHandle(stageView, () => stageChange);
  function fail(e: unknown) {
    notify(e instanceof FluidError ? e.message : "Keep a valid value for this control.");
  }
  function publish(next: Design | null) {
    if (next) for (const p of next.parts) markTextEdit(next, p.id);
    preview(next === base ? null : next);
  }
  function stageChange(next: Design, group?: string) {
    if (!group || history.current.group !== group)
      history.current.before = [...history.current.before.slice(-29), design];
    history.current.after = [];
    refreshHistory();
    history.current.group = group;
    publish(next);
  }
  const update: Mutate = (fn, group) => {
    if (busy) return false;
    try {
      const next = visualEdit(design, fn);
      notify(next.note ?? "");
      if (JSON.stringify(next.design) !== JSON.stringify(design)) stageChange(next.design, group);
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  };
  function undo(redo: boolean) {
    if (busy) return;
    const h = history.current;
    const item = (redo ? h.after : h.before).pop();
    h.group = undefined;
    if (item) {
      (redo ? h.before : h.after).push(design);
      refreshHistory();
      publish(item);
      notify("");
    } else if (!dirty) {
      history.current = { before: [], after: [] };
      refreshHistory();
      travel(redo);
    }
    setInline(undefined);
  }
  function reset() {
    history.current = { before: [], after: [] };
    refreshHistory();
    notify("");
    setInline(undefined);
    publish(null);
  }
  function choose(next: Target, multiple = false, keepFolded = false) {
    history.current.group = undefined;
    setInline(undefined);
    setHover(undefined);
    setSelected(toggleSelection(targets, next, multiple));
    setActive(undefined);
    if (!keepFolded) fold(false);
    notify("");
    if (panel.current) panel.current.scrollTop = 0;
  }
  function visit(target: Target) {
    choose(target);
    if (target.id === "page") window.scrollTo({ top: 0, behavior: "instant" });
    else sectionNode(stage, target.id)?.scrollIntoView({ block: "center", behavior: "instant" });
  }
  function arrange(id: string, action: Arrangement) {
    try {
      const { design: next, focus } = editSection(design, id, action);
      stageChange(next);
      choose({ id: focus });
      if (focus !== "page")
        requestAnimationFrame(() =>
          sectionNode(stage, focus)?.scrollIntoView({ block: "center", behavior: "instant" }),
        );
    } catch (e) {
      fail(e);
    }
  }
  function exit() {
    if (busy) return;
    if (dirty || pins.length) setConfirm(true);
    else close();
  }
  async function apply(andClose = false) {
    if (!dirty || busy) return;
    const step = {
      design,
      focus: targets.length === 1 ? first.id : "page",
      description: "Visual edits · " + (selectedPart && targets.length === 1 ? selectedPart.title : label),
    };
    if (await save(step)) {
      reset();
      setConfirm(false);
      if (andClose) close();
      else notify("Saved in History");
    }
  }
  function switchTool(next: Mode) {
    setMode(next);
    setInline(undefined);
    setHover(undefined);
    setActive(undefined);
    notify("");
    play(false);
    if (next !== "select") setMulti(false);
    if (window.matchMedia("(max-width: 959px)").matches) fold(true);
  }
  function editAt(hit: Hit, x: number, y: number) {
    choose(hit.target);
    if (hit.target.field && hit.target.field !== "image") {
      inlineStart.current = { design, before: history.current.before, after: history.current.after };
      setInline({ ...inlineStyle(hit, design, x, y), target: hit.target });
      if (matchMedia("(max-width: 959px)").matches) fold(true);
    } else if (!hit.target.field) {
      // Calculated values and controls do not map to editable copy.
      // Bring the visitor to a real control rather than silently dropping the click.
      notify("This is part of the running app. Use the section controls to adjust it.");
      requestAnimationFrame(() => {
        const control = panel.current?.querySelector<HTMLElement>(
          '[aria-label="Layout"],[aria-label="Edit content"],.fve-text textarea',
        );
        control?.focus({ preventScroll: true });
        control?.scrollIntoView({ block: "nearest" });
      });
    }
  }
  function point(e: PointerEvent<HTMLDivElement>) {
    if (busy || playing || !e.isPrimary || e.button !== 0) return;
    setHover(undefined);
    suppress.current = placing;
    if (!placing) {
      if (mode === "select" && e.pointerType === "mouse") {
        corner.current = { x: e.clientX, y: e.clientY, pointer: e.pointerId };
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      return;
    }
    const hit = hitTest(stage, design, e.clientX, e.clientY);
    if (!hit) return;
    const id = hit.node.closest<HTMLElement>("[data-id]")?.dataset.id ?? hit.target.id;
    const box = area[id];
    if (!box) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pin: Pin = {
      id,
      key: ++nextPin.current,
      points: [relativePoint(e.clientX, e.clientY, box)],
      note: "",
      field: hit.target.field,
      row: hit.target.id === id ? hit.target.row : undefined,
    };
    gesture.current = { id: e.pointerId, start: box, pin };
    setLine(pin);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const start = corner.current;
    if (start && start.pointer === e.pointerId && e.buttons === 1) {
      const width = Math.abs(start.x - e.clientX),
        height = Math.abs(start.y - e.clientY);
      if (width + height > 9) {
        setHover(undefined);
        boxSelect({ left: Math.min(e.clientX, start.x), top: Math.min(e.clientY, start.y), width, height });
        suppress.current = true;
      }
      return;
    }
    const g = gesture.current;
    if (g && mode === "draw" && g.id === e.pointerId) {
      if (g.pin.points.length >= 512) return;
      const p = relativePoint(e.clientX, e.clientY, g.start);
      g.pin = { ...g.pin, points: [...g.pin.points, p] };
      setLine(g.pin);
      return;
    }
    if (!placing && e.pointerType === "mouse" && !busy && !inline) {
      const hit = hitTest(stage, design, e.clientX, e.clientY);
      if (hit?.node !== hover?.node) setHover(hit);
    }
  }
  function finishLine(e: PointerEvent<HTMLDivElement>) {
    const start = corner.current;
    if (start && start.pointer === e.pointerId) {
      corner.current = null;
      boxSelect(undefined);
      if (suppress.current) {
        const left = Math.min(start.x, e.clientX),
          top = Math.min(start.y, e.clientY);
        const right = Math.max(start.x, e.clientX),
          bottom = Math.max(start.y, e.clientY);
        const ids = new Set(
          multi || e.shiftKey || e.ctrlKey || e.metaKey
            ? targets.map((t) => t.id).filter((id) => id !== "page")
            : [],
        );
        for (const part of design.parts) {
          const b = area[part.id];
          if (b && b.left < right && b.left + b.width > left && b.top < bottom && b.top + b.height > top)
            ids.add(part.id);
        }
        if (ids.size) {
          choose({ id: "page" });
          setSelected([...ids].map((id) => ({ id })));
        }
      }
      return;
    }
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    setLine(undefined);
    addNote(g.pin);
  }
  function addNote(mark: Pin) {
    choose({ id: mark.id });
    setPins((items) => [...items, mark]);
    setActive(mark.key);
    setMode("select");
    setMulti(false);
  }

  // Clicking the picking surface, applying or deleting a section can
  // return focus to the document. Keep shortcuts available in that state.
  const keyDown = useEffectEvent((e: KeyboardEvent) => {
    if (
      e.isComposing ||
      confirm ||
      e.defaultPrevented ||
      !(e.target instanceof Element) ||
      e.target.closest("dialog")
    )
      return;
    if (playing && (e.key !== "Escape" || e.target.closest(".fluid-stage") || editingText(e.target))) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (inline) setInline(undefined);
      else if (playing) play(false);
      else if (mode !== "select") switchTool("select");
      else if (pin) setActive(undefined);
      else exit();
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      void apply();
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !editingText(e.target)) {
      e.preventDefault();
      undo(e.shiftKey);
    }
  });
  useEffect(() => {
    const run = (e: KeyboardEvent) => keyDown(e);
    document.addEventListener("keydown", run);
    return () => document.removeEventListener("keydown", run);
  }, []);
  function send() {
    if (!text.trim() || busy || dirty) return;
    try {
      const prompt = selectedPrompt(
        text,
        targets.map((t) => t.id),
        pin,
      );
      notify("");
      history.current = { before: [], after: [] };
      refreshHistory();
      void ask(
        prompt,
        targets.length === 1 ? first.id : "page",
        targets.map((t) => t.id),
        text.trim(),
      );
    } catch (e) {
      fail(e);
    }
  }
  const visiblePins = pins.filter((item) => area[item.id]);
  const togglePlay = () => {
    setHover(undefined);
    setInline(undefined);
    setActive(undefined);
    play(!playing);
    if (!playing) fold(true);
    else fold(false);
  };
  return (
    <div className="fve" data-mode={mode} data-folded={folded || playing} data-playing={playing}>
      {!playing && (
        <>
          <span role="status" className="sr-only" aria-atomic="true">
            {label} selected · {modes.find(([key]) => key === mode)?.[1]} ·{" "}
            {busy ? "Working" : dirty ? "Draft" : "Live"}
          </span>
          <div
            className="fve-plane"
            aria-hidden="true"
            onPointerDown={point}
            onPointerMove={move}
            onPointerUp={finishLine}
            onPointerCancel={() => {
              gesture.current = null;
              corner.current = null;
              boxSelect(undefined);
              setLine(undefined);
            }}
            onPointerLeave={() => setHover(undefined)}
            onClick={(e) => {
              if (placing || busy || suppress.current) {
                suppress.current = false;
                return;
              }
              const hit = hitTest(stage, design, e.clientX, e.clientY);
              if (!hit) {
                choose({ id: "page" });
                return;
              }
              const prev = lastTap.current;
              const touch =
                sheet() && (e.nativeEvent as MouseEvent & { pointerType?: string }).pointerType === "touch";
              const doubleTap =
                touch &&
                prev &&
                performance.now() - prev.time < 440 &&
                Math.hypot(prev.x - e.clientX, prev.y - e.clientY) < 23;
              lastTap.current =
                touch && !doubleTap ? { time: performance.now(), x: e.clientX, y: e.clientY } : null;
              if (mode === "text" || e.detail === 2 || doubleTap) editAt(hit, e.clientX, e.clientY);
              // Keep a deliberately folded sheet folded. Moving a button
              // under the finger can make the second tap delete a section.
              else choose(hit.target, multi || e.shiftKey || e.metaKey || e.ctrlKey, folded && sheet());
            }}
          />
          {marquee && <div aria-hidden="true" className="fve-marquee" style={marquee} />}
          {targets.map((t) => area[t.id] && <Tag key={t.id} box={area[t.id]} label={name(t.id)} />)}
          {hover && !placing && !inline && (
            <Tag
              hover
              box={hover.box}
              label={
                hover.target.field
                  ? hover.target.field === "meta"
                    ? "Value"
                    : hover.target.field
                  : name(hover.target.id) + " · Section controls"
              }
            />
          )}
          {visiblePins.map((mark, i) => (
            <Markup
              key={mark.key}
              index={i + 1}
              pin={mark}
              area={area[mark.id]}
              editing={mark.key === pin?.key}
              activate={() => {
                choose({ id: mark.id });
                setActive(mark.key);
              }}
            />
          ))}
          {line && area[line.id] && (
            <Markup
              index={visiblePins.length + 1}
              pin={line}
              area={area[line.id]}
              editing
              activate={() => {}}
            />
          )}
          {inline && (
            <textarea
              className="fve-inline"
              ref={editor}
              aria-label="Edit text on canvas"
              maxLength={copyLimit(inline.target)}
              style={inline.style}
              defaultValue={inline.value}
              onBlur={() => setInline(undefined)}
              onChange={(e) => {
                const next = e.currentTarget.value;
                update((d) => changeCopy(d, inline.target, next), "inline" + JSON.stringify(inline.target));
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  const initial = inlineStart.current;
                  if (initial) {
                    history.current = { before: initial.before, after: initial.after };
                    refreshHistory();
                    publish(initial.design);
                    notify("");
                  }
                  setInline(undefined);
                }
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  setInline(undefined);
                }
              }}
            />
          )}
        </>
      )}

      {!playing && folded && (dirty || (!inline && first.id !== "page")) && (
        <div className="fve-fold-bar">
          <button type="button" onClick={() => fold(false)}>
            {label} · Edit
          </button>
          {dirty && (
            <button type="button" className="fve-primary" onClick={() => void apply()} disabled={busy}>
              <Check size={15} />
              Apply changes
            </button>
          )}
        </div>
      )}
      <div className="fve-toolbar" role="group" aria-label="Visual editing tools">
        {!playing && (
          <>
            {modes.map(([key, label, Icon]) => (
              <button
                type="button"
                ref={key === "select" ? toolbar : undefined}
                key={key}
                aria-label={label}
                aria-pressed={key === mode}
                title={label}
                disabled={busy}
                onClick={(e) => {
                  switchTool(key);
                  if (e.detail === 0 && (key === "comment" || key === "draw")) fold(false);
                }}
              >
                <Icon size={17} />
                {key === mode && <span>{label}</span>}
              </button>
            ))}
            <button
              type="button"
              aria-label="Select multiple sections"
              title="Multiple sections · drag a box or Shift-click"
              aria-pressed={multi}
              disabled={busy}
              onClick={(e) => {
                switchTool("select");
                if (e.detail === 0) fold(false);
                setMulti(!multi);
              }}
            >
              <CopyCheck size={17} />
            </button>
            <i />
            <button
              type="button"
              aria-label="Undo"
              title="Undo"
              disabled={!canUndo || busy}
              onClick={() => undo(false)}
            >
              <Undo2 size={17} />
            </button>
            <button
              type="button"
              aria-label="Redo"
              title="Redo"
              disabled={!canRedo || busy}
              onClick={() => undo(true)}
            >
              <Redo2 size={17} />
            </button>
          </>
        )}
        <div className="fve-devices">
          <i />
          {(
            [
              ["auto", "Full width", Monitor],
              ["tablet", "Tablet preview", Tablet],
              ["phone", "Phone preview", Smartphone],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={device === key}
              onClick={() => setDevice(key)}
            >
              <Icon size={17} />
            </button>
          ))}
        </div>
        <i />
        <button
          type="button"
          className="fve-play"
          aria-label={playing ? "Back to editing" : "Test interactions"}
          title={playing ? "Back to editing" : "Test interactions"}
          onClick={togglePlay}
        >
          {playing ? (
            <>
              <Square size={14} fill="currentColor" />
              Back to editing
            </>
          ) : (
            <>
              <Play size={16} />
              <span>Test</span>
            </>
          )}
        </button>
        {!playing && (
          <button
            type="button"
            className="fve-show"
            aria-label={folded ? "Show properties" : "Hide properties"}
            aria-controls={panelId}
            aria-expanded={!folded}
            onClick={() => fold(!folded)}
          >
            {folded ? <Maximize2 size={16} /> : <ChevronDown size={17} />}
          </button>
        )}
      </div>
      {!playing && (
        <aside aria-label="Visual edits" className="fve-rail" id={panelId}>
          <header>
            <b>Visual edits</b>
            <span>{busy ? "Working…" : dirty ? "Draft" : "Live"}</span>
            <button
              type="button"
              className="fve-close"
              aria-label="Exit visual edits"
              title="Exit visual edits"
              disabled={busy}
              onClick={exit}
            >
              <X size={18} />
            </button>
          </header>
          <div className="fve-where">
            <select
              aria-label="Selected section"
              value={targets.length > 1 ? "many" : first.id}
              disabled={busy}
              onChange={(e) => visit({ id: e.target.value })}
            >
              <option value="page">Whole page</option>
              {targets.length > 1 && (
                <option value="many" disabled>
                  {label}
                </option>
              )}
              {design.parts.map((p, i) => (
                <option key={p.id} value={p.id}>
                  {i + 1}. {labelFor(p.kind)} · {p.title}
                </option>
              ))}
            </select>
            {targets.length > 1 && (
              <div className="fve-ids">
                {targets.map((t) => (
                  <button type="button" key={t.id} onClick={() => choose(t, true)}>
                    {t.id}
                    <X size={13} />
                  </button>
                ))}
              </div>
            )}
            <p>
              {mode === "draw"
                ? "Outline an area. Fluid receives its position when you send a prompt."
                : mode === "comment"
                  ? "Place a private note on the page."
                  : mode === "text"
                    ? "Click a heading, label or paragraph to write on the page."
                    : multi
                      ? "Select more sections, then change their shared styles."
                      : "Click a section, drag across several or double-click text to edit it."}
            </p>
          </div>
          <section className="fve-scroll" ref={panel} aria-label="Properties">
            <fieldset disabled={busy}>
              {multi && (
                <section className="fve-target-list" role="group" aria-label="Select sections">
                  <strong>Select sections</strong>
                  {design.parts.map((p, i) => (
                    <label key={p.id}>
                      <input
                        type="checkbox"
                        checked={targets.some((t) => t.id === p.id)}
                        onChange={() => {
                          history.current.group = undefined;
                          setSelected((current) => toggleSelection(current, { id: p.id }, true));
                        }}
                      />
                      {i + 1}. {labelFor(p.kind)} · {p.title}
                    </label>
                  ))}
                </section>
              )}
              {placing && (
                <div className="fve-line fve-note-action">
                  <button
                    type="button"
                    onClick={() => {
                      addNote({
                        id: first.id === "page" ? design.parts[0].id : first.id,
                        key: ++nextPin.current,
                        points: [{ x: 50, y: 50 }],
                        note: "",
                        field: first.field,
                        row: first.row,
                      });
                    }}
                  >
                    <MessageSquare size={14} aria-hidden />
                    Add note to {first.id === "page" ? "first section" : "selection"}
                  </button>
                </div>
              )}
              {pin && (
                <section className="fve-note">
                  <label>
                    Private note
                    <textarea
                      ref={noteField}
                      aria-label="Private note"
                      placeholder="Leave a note here…"
                      rows={2}
                      maxLength={500}
                      value={pin.note}
                      onChange={(e) => {
                        const next = e.target.value;
                        setPins((list) => list.map((p) => (p === pin ? { ...pin, note: next } : p)));
                      }}
                    />
                  </label>
                  <small>{describePin(pin)}. Notes are cleared when you exit.</small>
                  <div className="fve-line">
                    <button
                      type="button"
                      onClick={() => {
                        write(pin.note);
                        field.current?.focus();
                      }}
                      disabled={!pin.note.trim() || dirty}
                    >
                      Use in prompt
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPins((list) => list.filter((p) => p !== pin));
                        setActive(undefined);
                      }}
                    >
                      <Trash2 size={13} /> Delete note
                    </button>
                  </div>
                </section>
              )}
              {visiblePins.length > 0 && !pin && (
                <section className="fve-notes">
                  <strong>Annotations</strong>
                  {visiblePins.map((mark, i) => (
                    <button
                      type="button"
                      key={mark.key}
                      onClick={() => {
                        visit({ id: mark.id });
                        setActive(mark.key);
                      }}
                    >
                      {i + 1}. {mark.note || describePin(mark)}
                    </button>
                  ))}
                </section>
              )}
              <VisualProperties
                key={JSON.stringify(targets)}
                stage={stage}
                device={device}
                setDevice={setDevice}
                design={design}
                targets={targets}
                select={choose}
                update={update}
                arrange={arrange}
              />
            </fieldset>
          </section>
          <footer>
            {(notice || status) && <p role="status">{status || notice}</p>}
            {dirty ? (
              <div className="fve-save">
                <button type="button" onClick={reset} disabled={busy}>
                  Discard
                </button>
                <button type="button" className="fve-primary" onClick={() => void apply()} disabled={busy}>
                  <Check size={16} /> Apply changes
                </button>
              </div>
            ) : (
              <form
                aria-label="Edit selection with a prompt"
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
              >
                <textarea
                  ref={field}
                  rows={2}
                  maxLength={MAX_PROMPT}
                  readOnly={busy}
                  aria-label="Ask Fluid about selection"
                  placeholder={
                    "Ask Fluid to edit " +
                    (pin
                      ? "this area"
                      : first.id === "page"
                        ? "this page"
                        : targets.length > 1
                          ? "these sections"
                          : "this section") +
                    "…"
                  }
                  value={text}
                  onChange={(e) => write(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                {busy ? (
                  <button
                    key="stop"
                    type="button"
                    className="fve-send"
                    title="Stop"
                    aria-label="Stop"
                    onClick={(e) => {
                      e.preventDefault();
                      cancel();
                      field.current?.focus({ preventScroll: true });
                    }}
                  >
                    <LoaderCircle size={18} className="fluid-spin" />
                  </button>
                ) : (
                  <button
                    key="send"
                    type="submit"
                    className="fve-send"
                    aria-label="Send selection prompt"
                    disabled={!text.trim()}
                  >
                    <ArrowUp size={18} />
                  </button>
                )}
              </form>
            )}
          </footer>
        </aside>
      )}
      {confirm && (
        <Dialog
          name="Leave visual edits?"
          onClose={() => setConfirm(false)}
          className="fve-confirm fluid-modal"
        >
          <h2>{dirty ? "Keep your visual edits?" : "Leave your notes behind?"}</h2>
          {dirty && <p>Your changes are only in this preview.</p>}
          {!!pins.length && <p>Leaving clears your private notes and drawings.</p>}
          <div className="fve-line">
            <button
              type="button"
              onClick={() => {
                reset();
                close();
              }}
              disabled={busy}
            >
              {dirty ? "Discard edits" : "Clear notes and exit"}
            </button>
            <button
              className="fve-primary"
              type="button"
              onClick={() => (dirty ? void apply(true) : setConfirm(false))}
              disabled={busy}
            >
              {dirty ? "Apply and exit" : "Keep editing"}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
