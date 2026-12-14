import { useEffect, useLayoutEffect, useRef } from "react";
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
}: {
  disabled: boolean;
  description?: string;
  undo: () => void;
  peek: (show: boolean) => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const down = useRef(false);
  useEffect(() => {
    const reset = () => {
      if (timer.current) clearTimeout(timer.current);
      down.current = false;
      peek(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && down.current) {
        held.current = true;
        reset();
      }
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
  }, [peek]);
  function begin() {
    if (down.current || disabled) return;
    down.current = true;
    held.current = false;
    timer.current = setTimeout(() => {
      held.current = true;
      peek(true);
    }, 320);
  }
  function end() {
    if (timer.current) clearTimeout(timer.current);
    down.current = false;
    if (held.current) peek(false);
  }
  return (
    <button
      type="button"
      className="fluid-undo"
      disabled={disabled}
      aria-label="Undo"
      aria-describedby="fluid-compare-hint"
      title={description ? "Undo · " + description + " · Hold to compare" : "Undo"}
      onPointerDown={(e) => {
        if (e.button === 0 && e.isPrimary) {
          e.currentTarget.setPointerCapture(e.pointerId);
          begin();
        }
      }}
      onPointerUp={end}
      onLostPointerCapture={end}
      onPointerCancel={end}
      onBlur={end}
      onKeyDown={(e) => {
        if (e.key === " " && !e.repeat) begin();
      }}
      onKeyUp={(e) => {
        if (e.key === " ") end();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (!held.current) undo();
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
