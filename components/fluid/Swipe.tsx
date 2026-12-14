import { useLayoutEffect, useRef, type ReactNode } from "react";

// The browser handles horizontal swipes, trackpads and vertical page scrolling.
// Keep arrow controls, focus and the live counter in sync with the snapped item.
export default function Swipe({
  label,
  active,
  select,
  children,
}: {
  label: string;
  active: number;
  select: (index: number) => void;
  children: ReactNode[];
}) {
  const strip = useRef<HTMLDivElement>(null);
  const count = children.length;
  useLayoutEffect(() => {
    const el = strip.current;
    if (!el || active < 0) return;
    const current = el.children[active] as HTMLElement | undefined;
    if (!current) return;
    const width = () => Math.min(current.offsetLeft, el.scrollWidth - el.clientWidth);
    let timer: number;
    const read = () => {
      const selected = Array.from(el.children).reduce(
        (best, item, index) => {
          const delta = Math.abs((item as HTMLElement).offsetLeft - el.scrollLeft);
          return delta < best.delta ? { index, delta } : best;
        },
        { index: active, delta: Infinity },
      );
      if (selected.index !== active && selected.index < count) select(selected.index);
    };
    const scroll = () => {
      clearTimeout(timer);
      timer = window.setTimeout(read, 120);
    };
    // Programmatic changes do not scroll the outer document. The browser
    // retains the snap position on resize and native momentum scroll.
    if (Math.abs(el.scrollLeft - width()) > 1) el.scrollTo({ left: width(), behavior: "instant" });
    el.addEventListener("scroll", scroll);
    el.addEventListener("scrollend", read);
    return () => {
      el.removeEventListener("scrollend", read);
      el.removeEventListener("scroll", scroll);
      clearTimeout(timer);
    };
  }, [active, count, select]);
  if (count < 2) return children;
  return (
    <div
      className="fd-swipe"
      ref={strip}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          select((active + count + (e.key === "ArrowRight" ? 1 : -1)) % count);
        }
      }}
    >
      {children.map((node, index) => (
        <div
          className="fd-slide"
          key={index}
          role="group"
          aria-roledescription="slide"
          aria-label={index + 1 + " of " + count}
          inert={active !== index}
          aria-hidden={active !== index}
        >
          {node}
        </div>
      ))}
    </div>
  );
}
