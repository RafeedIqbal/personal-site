import type { CSSProperties, ReactNode } from "react";
import { compositions, type Composition } from "@/lib/fluid/compositions";
import { images, type ImageId } from "@/lib/fluid/images";
import { Picture } from "./Collections";
import { point } from "./sets/geometry";

const copies: Partial<Record<Composition, number>> = {
  pavilion: 1,
  columns: 2,
  hourmark: 1,
  handset: 1,
  collage: 2,
  film: 2,
  concertina: 2,
  prism: 3,
  panels: 3,
  rails: 3,
  shards: 3,
  orbits: 3,
  lattice: 8,
};
const marks: Partial<Record<Composition, number>> = {
  tickets: 1,
  disc: 1,
  postage: 1,
  fieldnotes: 1,
  cardfile: 2,
  monitor: 2,
  browser: 3,
  dashboard: 2,
  loupe: 4,
  wrap: 1,
  crescent: 1,
  vault: 1,
  tunnel: 5,
  obelisk: 1,
};

function Inscription({ layout }: { layout: Composition }) {
  if (layout === "porthole" || layout === "radar") {
    return (
      <svg aria-hidden className="fh-calibration" viewBox="0 0 300 300">
        {Array.from({ length: 72 }, (_, n) => (
          <path
            key={n}
            stroke="currentColor"
            strokeWidth={n % 6 ? 1 : 2}
            d={"M" + point(n * 5, 147) + "L" + point(n * 5, n % 6 ? 143 : 135)}
          />
        ))}
        {layout === "radar" && (
          <>
            {[44, 88, 128].map((r) => (
              <circle key={r} cx="150" cy="150" r={r} fill="none" stroke="currentColor" />
            ))}
            <path d="M150 20V280M20 150H280" stroke="currentColor" strokeDasharray="5 3" />
            <path d="M150 150L243 62 A128 128 0 0 1 278 150 Z" fill="var(--accent)" opacity=".5" />
          </>
        )}
      </svg>
    );
  }
  if (layout === "player") {
    return (
      <svg className="fh-wave" aria-hidden viewBox="0 0 360 90">
        {Array.from({ length: 72 }, (_, i) => {
          const a = 4 + 39 * Math.abs(Math.sin(i / 8) * Math.cos(i * 0.29) * Math.sin(i * 2.53));
          return (
            <path
              key={i}
              d={"M" + (2 + i * 5) + " " + (45 - a) + "v" + 2 * a}
              stroke={i > 47 ? "var(--field)" : "var(--strong)"}
              strokeLinecap="round"
              strokeWidth="2.7"
            />
          );
        })}
      </svg>
    );
  }
  if (layout === "blossom") {
    return (
      <svg className="fh-petals" aria-hidden viewBox="0 0 100 100">
        {Array.from({ length: 16 }, (_, n) => (
          <path
            key={n}
            transform={"rotate(" + n * 22.5 + " 50 50)"}
            d="M50 1C56 14 55 16 50 24C45 16 44 14 50 1Z"
            fill="var(--accent)"
          />
        ))}
      </svg>
    );
  }
  return null;
}

// Echoes are decorative crops of the same allowlisted photo. Only one real
// picture contributes alt text. A graphic replaces it when the visitor removes it.
export function CompositionHero({
  layout,
  art,
  title,
  heading,
  caption,
  hasCaption,
}: {
  layout: Composition;
  art: ImageId | null;
  title: string;
  heading: ReactNode;
  caption: ReactNode;
  hasCaption: boolean;
}) {
  const layoutInfo = compositions[layout];
  const count = copies[layout] ?? 0;
  const ticks = marks[layout] ?? 0;
  const bitmap = art ? 'url("' + images[art].src + '")' : undefined;
  return (
    <div
      className="fd-hero fh"
      data-layout={layout}
      data-family={layoutInfo.family}
      data-art={!!art}
      data-photo={
        (art && !images[art].src.endsWith(".svg") && !["nightwave", "disc"].includes(art)) || undefined
      }
      data-caption={hasCaption}
      style={{ "--still": bitmap } as CSSProperties}
    >
      <div className="fd-hero-copy fh-title">{heading}</div>
      <div className="fh-art">
        {layout === "letterform" ? (
          <span className="fh-initial" aria-hidden>
            {Array.from(title.trim())[0]}
          </span>
        ) : (
          <span className="fh-tile fh-original">
            {art ? <Picture image={art} priority /> : <span aria-hidden className="fh-graphic" />}
          </span>
        )}
        {Array.from({ length: count }, (_, i) => (
          <span className={"fh-tile fh-repeat fh-repeat-" + (i + 1)} aria-hidden key={i} />
        ))}
        {Array.from({ length: ticks }, (_, i) => (
          <i key={"tick" + i} className={"fh-mark fh-mark-" + (i + 1)} aria-hidden />
        ))}
        <Inscription layout={layout} />
      </div>
      {hasCaption && <div className="fh-deck">{caption}</div>}
    </div>
  );
}
