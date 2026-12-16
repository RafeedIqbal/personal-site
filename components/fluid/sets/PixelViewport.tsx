import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Grid2X2 } from "lucide-react";
import { useWidth } from "./LabKit";
import "./PixelViewport.css";

const regions = ["top left", "top right", "bottom left", "bottom right"];

// Keep every pixel at the original resolution. A narrow editor starts with
// a full proof. Opening a quadrant only changes which cells are rendered.
// Cursor and pointer coordinates always belong to the full sheet.
export default function PixelViewport({
  side,
  cursor,
  select,
  preview,
  children,
}: {
  side: number;
  cursor: number;
  select: (index: number) => void;
  preview: ReactNode;
  children: (columns: number, visible: (cell: number) => boolean) => ReactNode;
}) {
  const [measure, width] = useWidth<HTMLDivElement>();
  const root = useRef<HTMLDivElement>(null);
  const [detail, setDetail] = useState(false);
  const compact = width > 0 && width < side * 25;
  const half = side / 2;
  const quadrant = (cell: number) => Number(cell % side >= half) + 2 * Number(cell >= side * half);
  const current = quadrant(cursor);
  const overview = compact && !detail;
  const follow = useRef(false);

  useLayoutEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    const selector = overview ? '[data-area="' + current + '"]' : '[data-cell="' + cursor + '"]';
    root.current?.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true });
  }, [overview, current, cursor]);

  function zoom(area: number) {
    follow.current = true;
    select(area === current ? cursor : (area % 2) * half + Math.floor(area / 2) * half * side);
    setDetail(true);
  }
  return (
    <div
      className="lab-pixel-view"
      ref={root}
      onKeyDownCapture={(e) => {
        if (e.key.startsWith("Arrow") && (e.target as HTMLElement).hasAttribute("data-cell"))
          follow.current = true;
      }}
    >
      <div className="lab-pixel-surface" ref={measure}>
        {overview ? (
          <div className="lab-quadrants" role="group" aria-label={side + " by " + side + " pixel canvas"}>
            {preview}
            {regions.map((name, index) => (
              <button
                type="button"
                data-area={index}
                key={name}
                aria-label={"Edit " + name + " pixels"}
                onClick={() => zoom(index)}
              />
            ))}
          </div>
        ) : (
          children(compact ? half : side, (cell) => !compact || quadrant(cell) === current)
        )}
      </div>
      {compact && (
        <div className="lab-pixel-pan">
          {overview ? (
            <span>Choose a quarter to zoom in and paint.</span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  follow.current = true;
                  setDetail(false);
                }}
              >
                <Grid2X2 size={16} aria-hidden /> Full drawing
              </button>
              <span>{regions[current]}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
