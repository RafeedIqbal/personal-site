import { useLayoutEffect, useRef } from "react";
import { ArrowUpLeft, Layers, Palette, PencilLine, Sparkles } from "lucide-react";
import { Picture } from "./Collections";
import { warmTheme } from "./session";
import type { Suggestion } from "@/lib/fluid/suggestions";

const marks = { image: Layers, idea: Sparkles, theme: Palette, element: Layers, edit: PencilLine };

export default function Completions({
  items,
  current,
  previewing,
  accept,
}: {
  items: Suggestion[];
  current: number;
  previewing: boolean;
  accept: (index: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = list.current;
    const option = el?.children[current] as HTMLElement | undefined;
    if (!el) return;
    if (!option) {
      el.scrollTop = 0;
      return;
    }
    const style = items[current]?.style;
    if (style) void warmTheme({ style });
    const top = option.offsetTop;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + option.offsetHeight > el.scrollTop + el.clientHeight)
      el.scrollTop = top + option.offsetHeight - el.clientHeight;
  }, [current, items]);
  return (
    <div className="fluid-completions" onMouseDown={(e) => e.preventDefault()}>
      <div className="fluid-suggest-head" id="fluid-hint">
        <span>
          {previewing ? (
            <>
              Preview<span className="fluid-key-hint"> · Enter to apply</span>
            </>
          ) : (
            "Suggestions"
          )}
        </span>
        <span className="fluid-key-hint">
          {previewing ? "Esc to cancel · Tab to complete" : "↑ ↓ Choose · Tab to complete"}
        </span>
      </div>
      <div role="listbox" id="fluid-options" aria-label="Prompt suggestions" ref={list}>
        {items.map(({ text, type, colors, style, image }, i) => {
          const Icon = marks[type];
          return (
            <div
              role="option"
              key={text}
              id={"fluid-option-" + i}
              aria-selected={i === current}
              onPointerEnter={() => {
                if (style) void warmTheme({ style });
              }}
              onClick={() => accept(i)}
            >
              {image ? (
                <i className="fluid-preview-thumb" aria-hidden>
                  <Picture thumbnail image={image} />
                </i>
              ) : (
                <Icon size={16} aria-hidden />
              )}
              <span>{text}</span>
              {colors && (
                <i aria-hidden>
                  {colors.map((c) => (
                    <i key={c} style={{ backgroundColor: c }} />
                  ))}
                </i>
              )}
              <ArrowUpLeft aria-hidden size={16} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
