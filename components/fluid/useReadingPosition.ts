import { useLayoutEffect, useRef, useState } from "react";
import type { Design } from "@/lib/fluid/design";

// A numbered index follows the reader, including when content above the
// current section changes height. Only sample layout once per frame, and
// only for an index that's actually on screen (a drawer may be closed).
export function useReadingPosition(on: boolean, design: Design) {
  const index = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState("top");
  useLayoutEffect(() => {
    const list = index.current;
    const page = list?.closest(".fd-page");
    if (!on || !list || !page) return;
    const read = () => {
      if (!list.getClientRects().length) return;
      const readingLine = Math.min(window.innerHeight * 0.36, 320);
      let current = "top";
      if (page.getBoundingClientRect().top < -8) {
        for (const link of list.querySelectorAll<HTMLAnchorElement>("a[href]")) {
          const id = link.hash.slice(4);
          if (id === "top") continue;
          const el = document.getElementById("fd-" + id);
          if (!el || !page.contains(el)) continue;
          const box = el.getBoundingClientRect();
          if (box.top <= readingLine) current = id;
          if (el === document.activeElement && box.top < innerHeight && box.bottom > 0) {
            current = id;
            break;
          }
        }
      }
      setActive(current);
    };
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(page);
    observer.observe(list);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    page.addEventListener("focusin", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      page.removeEventListener("focusin", schedule);
    };
  }, [on, design]);
  return { index, current: on ? active : undefined };
}
