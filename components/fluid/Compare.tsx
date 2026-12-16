import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { Undo2 } from "lucide-react";
import type { Design } from "@/lib/fluid/design";
import Canvas from "./Canvas";

// The live canvas stays mounted while comparing. A held pointer never performs
// a real undo, even if it is released outside the button or the tab loses focus.
export function Undo({
  disabled,
  description,
  undo,
  peek,
  compare = true,
}: {
  disabled: boolean;
  compare?: boolean;
  description?: string;
  undo: () => void;
  peek: (show: boolean) => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const pressing = useRef<"keyboard" | number | null>(null);
  const end = useCallback(
    (cancel = false) => {
      if (pressing.current === null) return;
      if (timer.current) clearTimeout(timer.current);
      pressing.current = null;
      if (cancel) held.current = true;
      if (held.current) peek(false);
    },
    [peek],
  );
  useEffect(() => {
    const reset = () => end(true);
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") reset();
    };
    window.addEventListener("blur", reset);
    window.addEventListener("keydown", escape);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("blur", reset);
      window.removeEventListener("keydown", escape);
      document.removeEventListener("visibilitychange", reset);
      reset();
    };
  }, [end]);
  function begin(input: "keyboard" | number) {
    if (pressing.current !== null || disabled) return;
    pressing.current = input;
    held.current = false;
    if (!compare) return;
    timer.current = setTimeout(() => {
      held.current = true;
      peek(true);
    }, 320);
  }
  return (
    <button
      type="button"
      className="fluid-undo"
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : undefined}
      aria-label="Undo"
      aria-describedby={compare?"fluid-compare-hint":undefined}
      title={description ? "Undo · " + description + (compare?" · Hold to compare":"") : "Undo"}
      onPointerDown={(e) => {
        if (e.button === 0 && e.isPrimary) {
          e.currentTarget.setPointerCapture(e.pointerId);
          begin(e.pointerId);
        }
      }}
      onPointerUp={(e) => {
        if (pressing.current !== e.pointerId) return;
        // Pointer capture also delivers releases outside the button. Treat
        // a slide off as cancellation, just like an ordinary button.
        const box = e.currentTarget.getBoundingClientRect();
        end(e.clientX < box.left || e.clientX >= box.right || e.clientY < box.top || e.clientY >= box.bottom);
      }}
      onLostPointerCapture={(e) => {
        if (pressing.current === e.pointerId) end(true);
      }}
      onPointerCancel={(e) => {
        if (pressing.current === e.pointerId) end(true);
      }}
      onBlur={() => {
        // WebKit may blur the focused button on a new pointer down.
        if (pressing.current === "keyboard") end(true);
      }}
      onKeyDown={(e) => {
        if (e.key === " " && !e.repeat) begin("keyboard");
        if (e.key === "Enter" && pressing.current === null) held.current = false;
      }}
      onKeyUp={(e) => {
        if (e.key === " " && pressing.current === "keyboard") end();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (!disabled && !held.current && pressing.current === null) undo();
        held.current = false;
      }}
    >
      <Undo2 size={17} />
      <span className="sr-only" id="fluid-compare-hint">
        Hold the button or space bar to compare with the previous design.
      </span>
    </button>
  );
}

export function Compare({ design }: { design: Design }) {
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = window.scrollY;
  }, []);
  return (
    <>
      <div className="fluid-compare" ref={scroller} inert>
        <div className="fluid-stage">
          <Canvas design={design} comparing />
        </div>
      </div>
      <span className="fluid-compare-label" role="status">
        Previous version · Release to return
      </span>
    </>
  );
}
