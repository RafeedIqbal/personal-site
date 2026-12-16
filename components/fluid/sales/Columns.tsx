import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useCrm } from "./controller";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Keep whole fields between the sticky name column and the right edge.
// Read the rendered header so zoom, density and the rail are accounted for.
function fitTable(el: HTMLElement) {
  const table = el.querySelector("table");
  const row = table?.tHead?.rows[0];
  if (!table || !row || row.cells.length < 3) return;
  const fixed = row.cells[0].getBoundingClientRect().width + row.cells[1].getBoundingClientRect().width;
  const free = el.getBoundingClientRect().width - fixed;
  if (!fixed || free <= 0) {
    table.style.removeProperty("--rs-grid-width");
    return;
  }
  const count = row.cells.length - 2;
  const visible = Math.min(count, Math.max(1, Math.floor((free + 0.1) / Number(table.dataset.minColumn))));
  const desired = visible === count ? "100%" : fixed + (count * free) / visible + "px";
  if (table.style.getPropertyValue("--rs-grid-width") !== desired) {
    const oldWidth = row.cells[2].getBoundingClientRect().width;
    const oldIndex = oldWidth ? Math.round(el.scrollLeft / oldWidth) : 0;
    table.style.setProperty("--rs-grid-width", desired);
    el.scrollLeft = (oldIndex * free) / visible;
  }
}

// Both the board and the data table support horizontal scrolling by
// mouse, touch and keyboard. Reveal a newly requested field or lane.
export function Columns({
  children,
  keys,
  board = false,
  label = "Deal columns",
}: {
  children: ReactNode;
  keys: string[];
  board?: boolean;
  label?: string;
}) {
  const columns = JSON.stringify(keys);
  const ref = useRef<HTMLDivElement>(null);
  const { rememberColumns } = useCrm();
  const [arrows, set] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      const end = el.scrollWidth - el.clientWidth;
      set((el.scrollLeft > 1 ? 1 : 0) + (el.scrollLeft < end - 1 ? 2 : 0));
    };
    if (!board) fitTable(el);
    const key = board ? "board" : "table";
    const current: string[] = JSON.parse(columns);
    const previous = rememberColumns(key, current);
    const added = current.find((k) => !previous.includes(k));
    if (added) {
      const cell = Array.from(el.querySelectorAll<HTMLElement>(board ? "[data-lane]" : "td[data-col]")).find(
        (node) => (board ? node.dataset.lane : node.dataset.col) === added,
      );
      if (cell && el.scrollWidth > el.clientWidth) {
        const target = cell.getBoundingClientRect();
        const bounds = el.getBoundingClientRect();
        if (target.right > bounds.right || !board) el.scrollLeft += target.right - bounds.right;
        else if (target.left < bounds.left) el.scrollLeft += target.left - bounds.left;
      }
    }
    const observer = new ResizeObserver(() => {
      if (!board) fitTable(el);
      check();
    });
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    el.addEventListener("scroll", check, { passive: true });
    check();
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, [columns, board, rememberColumns]);
  const shift = (direction: number) => {
    const el = ref.current;
    if (el) {
      const first = el.firstElementChild?.getBoundingClientRect().width ?? 0;
      if (board) {
        const step = first + 12;
        el.scrollLeft = (Math.round(el.scrollLeft / step) + direction) * step;
        return;
      }
      const cells = el.querySelector("table")?.tHead?.rows[0]?.cells;
      if (!cells || cells.length < 3) return;
      const step = cells[2].getBoundingClientRect().width;
      if (!step) return;
      const free =
        el.clientWidth - cells[0].getBoundingClientRect().width - cells[1].getBoundingClientRect().width;
      const page = Math.max(1, Math.round(free / step));
      el.scrollLeft = (Math.round(el.scrollLeft / step) + direction * page) * step;
    }
  };
  return (
    <>
      {!!arrows && (
        <div className="rs-pan">
          <span>{keys.length} columns</span>
          <button
            className="rs-btn"
            type="button"
            aria-label="Previous columns"
            disabled={!(arrows & 1)}
            onClick={() => shift(-1)}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            className="rs-btn"
            type="button"
            aria-label="Next columns"
            disabled={!(arrows & 2)}
            onClick={() => shift(1)}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      )}
      <div
        ref={ref}
        className={board ? "rs-lanes" : "rs-table-scroll"}
        data-cols={board ? keys.length : undefined}
        data-wide={board && keys.length > 5}
        data-scrolled={!!(arrows & 1)}
        role={arrows ? "region" : undefined}
        aria-label={arrows ? label : undefined}
        tabIndex={arrows ? 0 : undefined}
      >
        {children}
      </div>
    </>
  );
}
