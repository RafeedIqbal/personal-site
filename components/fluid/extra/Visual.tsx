import { useRowIndex } from "../RowState";
import { useEffect, useState, useRef, type PointerEvent } from "react";
import { Pause, Play, Undo2, Trash2 } from "lucide-react";
import { type Props, CopyText, usePick, Switcher } from "./common";
import { Picture } from "../Collections";
import { faces, visible } from "../theme";
import { fonts, type Font } from "@/lib/fluid/design";
import type { ImageId } from "@/lib/fluid/images";
import Dialog from "../Dialog";
import Swipe from "../Swipe";

const fallback: ImageId[] = ["cove", "shore", "cliff", "fjord", "meadow", "mist"];
function Compare({
  part: {
    items,
    title,
    settings: { variant },
  },
}: Props) {
  const [at, set] = useState(50);
  return (
    <div className="fx-compare">
      <Picture image={items[1].image ?? "shore"} />
      <div
        style={
          variant === "dissolve"
            ? { opacity: at / 100 }
            : variant === "aperture"
              ? { clipPath: "circle(" + at + "% at center)" }
              : { clipPath: `inset(0 ${100 - at}% 0 0)` }
        }
      >
        <Picture image={items[0].image ?? "cove"} />
      </div>
      {variant === "dissolve" || variant === "aperture" ? (
        <output>{at}%</output>
      ) : (
        <i style={{ left: at + "%" }} aria-hidden>
          <b>↔</b>
        </i>
      )}
      <input
        type="range"
        aria-label={"Compare " + title}
        aria-valuetext={at + "% " + items[0].title}
        value={at}
        onChange={(e) => set(+e.target.value)}
      />
      <span>{items[0].title}</span>
      <span>{items[1].title}</span>
    </div>
  );
}
function Hotspots({
  part: {
    items,
    title,
    image,
    settings: { variant },
  },
}: Props) {
  const [index, set] = useRowIndex(0);
  const item = items[index % items.length];
  return (
    <div className="fx-pins">
      <div>
        <Picture image={image ?? "desk"} />
        {items.slice(0, 8).map((r, i) => (
          <button
            type="button"
            key={i}
            aria-pressed={r === item}
            aria-label={i + 1 + " · " + r.title}
            style={{
              left: [22, 56, 81, 43, 20, 78, 51, 73][i] + "%",
              top: [31, 60, 26, 20, 77, 78, 84, 50][i] + "%",
            }}
            onClick={() => set(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <small>{title}</small>
        <h3>{item.title}</h3>
        <p>{item.text}</p>
        {(variant === "legend" || variant === "cards") && (
          <div className="fv-labels" role="group" aria-label="Choose a point">
            {items.slice(0, 8).map((r, i) => (
              <button key={i} aria-pressed={r === item} onClick={() => set(i)}>
                <span>{i + 1}</span> {r.title}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Specimen({ part }: Props) {
  const [size, set] = useState(58),
    [font, setFont] = useState<Font>("fine");
  const [draft, setDraft] = useState<{ source?: string; text: string }>();
  const sample = draft && draft.source === part.text ? draft.text : (part.text ?? "");
  return (
    <div className="fx-stack">
      <div className="fx-grid">
        <label>
          Typeface
          <select value={font} onChange={(e) => setFont(e.target.value as Font)}>
            {fonts.map((id) => (
              <option key={id} value={id}>
                {faces[id].split(",")[0].replaceAll('"', "").replace(" Variable", "")}
              </option>
            ))}
          </select>
        </label>
        <label>
          Size · {size}px
          <input type="range" min="18" max="124" value={size} onChange={(e) => set(+e.target.value)} />
        </label>
      </div>
      {part.settings.variant === "glyph" && (
        <div className="fv-glyph" aria-hidden="true" style={{ fontFamily: faces[font] }}>
          {Array.from(sample.trim() || "A")[0]}
        </div>
      )}
      <textarea
        className="fx-sample"
        aria-label="Sample text"
        maxLength={600}
        value={sample}
        placeholder="Try your own words"
        style={{ fontFamily: faces[font], fontSize: size }}
        onChange={(e) => setDraft({ source: part.text, text: e.target.value })}
      />
      {part.settings.variant === "scale" && (
        <div className="fv-scale" style={{ fontFamily: faces[font] }}>
          {[0.75, 0.5, 0.25].map((f) => {
            const px = Math.max(14, Math.round(size * f));
            return (
              <div key={f}>
                <small>{px}px</small>
                <span style={{ fontSize: px }}>{sample || "Aa"}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const colors = ["#1b163b", "#cc334f", "#1c64c1", "#13725e", "#ffae26"];
type Stroke = { d: string; color: string };
function Drawing() {
  const [paths, set] = useState<Stroke[]>([]);
  const [ink, pick] = useState(colors[0]);
  const drawing = useRef<number | null>(null);
  const [cursor, move] = useState({ x: 400, y: 215 });
  const [pen, lower] = useState(false);
  function point(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return (
      Math.round(((e.clientX - box.x) / box.width) * 800) +
      " " +
      Math.round(((e.clientY - box.y) / box.height) * 430)
    );
  }
  return (
    <div className="fx-stack">
      <div className="fx-actions fx-pens">
        {colors.map((c, i) => (
          <button
            key={c}
            aria-label={["Ink", "Red", "Blue", "Green", "Orange"][i] + " pencil"}
            aria-pressed={ink === c}
            onClick={() => pick(c)}
          >
            <i style={{ background: c }} />
          </button>
        ))}
        <button aria-label="Undo stroke" disabled={!paths.length} onClick={() => set((p) => p.slice(0, -1))}>
          <Undo2 size={18} />
        </button>
        <button aria-label="Clear drawing" disabled={!paths.length} onClick={() => set([])}>
          <Trash2 size={18} />
        </button>
      </div>
      <small>Draw with the pointer or use the arrow keys. Press Space to lower or lift the pencil.</small>
      <svg
        className="fx-draw"
        tabIndex={0}
        role="application"
        aria-label="Freehand drawing area. Move with the arrow keys. Space toggles the pencil."
        onBlur={() => lower(false)}
        onKeyDown={(e) => {
          const { x, y } = cursor;
          const step = e.shiftKey ? 40 : 10;
          const dx = e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0;
          const dy = e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0;
          if (!dx && !dy && ![" ", "Enter"].includes(e.key)) return;
          e.preventDefault();
          if (!dx && !dy) {
            if (e.repeat) return;
            if (!pen) set((p) => [...p.slice(-199), { d: "M" + x + " " + y + "l.1 .1", color: ink }]);
            lower(!pen);
            return;
          }
          const next = { x: Math.max(0, Math.min(800, x + dx)), y: Math.max(0, Math.min(430, y + dy)) };
          move(next);
          if (pen)
            set((p) => {
              const last = p.at(-1);
              if (!last || last.d.length > 60000) return p;
              return [...p.slice(0, -1), { ...last, d: last.d + "L" + next.x + " " + next.y }];
            });
        }}
        viewBox="0 0 800 430"
        preserveAspectRatio="none"
        onPointerDown={(e) => {
          if (drawing.current !== null) return;
          lower(false);
          drawing.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          const d = "M" + point(e) + "l.1 .1";
          set((p) => [...p.slice(-199), { d, color: ink }]);
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== drawing.current) return;
          const pointData = point(e);
          set((p) => {
            const last = p.at(-1);
            return last && last.d.length < 60000
              ? [...p.slice(0, -1), { ...last, d: last.d + "L" + pointData }]
              : p;
          });
        }}
        onLostPointerCapture={(e) => {
          if (e.pointerId === drawing.current) drawing.current = null;
        }}
      >
        {paths.map(({ d, color }, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={color}
            vectorEffect="non-scaling-stroke"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        <circle
          className="fx-pencil"
          cx={cursor.x}
          cy={cursor.y}
          r={pen ? 7 : 11}
          fill={pen ? ink : "white"}
          stroke="#161616"
          strokeWidth="3"
        />
      </svg>
    </div>
  );
}
function Swatches({ part: { items } }: Props) {
  const [at, pick] = useRowIndex(0);
  const tones = items.map((r, i) =>
    /^#[0-9a-f]{6}$/i.test(r.meta ?? "") ? r.meta! : colors[i % colors.length],
  );
  return (
    <div className="fx-stack">
      <div className="fx-swatches">
        {items.map((item, i) => (
          <button
            key={i}
            aria-pressed={at === i}
            onClick={() => pick(i)}
            style={{ background: tones[i], color: visible(tones[i], "#191919") }}
          >
            <strong>{item.title}</strong>
            <span>{tones[i]}</span>
          </button>
        ))}
      </div>
      <div className="fx-row">
        <strong>
          {items[at % items.length].title} · {tones[at % items.length]}
        </strong>
        <CopyText key={at} value={tones[at % items.length]} />
      </div>
    </div>
  );
}

function Viewer({ part: { kind, items, title }, motion }: Props) {
  const selector = usePick(items.length),
    { active, select, step } = selector;
  const [playing, setPlaying] = useState(false);
  const [modal, open] = useState(false);
  const current = items[active];
  const art = (i: number) => items[i].image ?? fallback[i % fallback.length];
  const canPlay = motion && kind === "showreel" && items.length > 1;
  useEffect(() => {
    if (!playing || !canPlay) return;
    const id = window.setInterval(() => select((n) => (n + 1) % items.length), 3500);
    return () => window.clearInterval(id);
  }, [playing, canPlay, select, items.length]);
  if (["collage", "bento", "polaroids"].includes(kind)) {
    return (
      <>
        <div className={"fx-prints fx-" + kind}>
          {items.map((r, i) => (
            <button
              key={i}
              onClick={() => {
                select(i);
                open(true);
              }}
              aria-haspopup="dialog"
            >
              {(kind !== "bento" || r.image) && <Picture image={art(i)} />}
              <span>
                {r.meta && <small>{r.meta}</small>}
                <strong>{r.title}</strong>
                {kind === "bento" && r.text && <span>{r.text}</span>}
              </span>
            </button>
          ))}
        </div>
        {modal && (
          <Dialog className="fx-preview" name={current.title} onClose={() => open(false)} onArrow={step}>
            <Picture image={art(active)} />
            <h3>{current.title}</h3>
            <p>{current.text}</p>
            <Switcher {...selector} size={items.length} name="print" />
          </Dialog>
        )}
      </>
    );
  }
  return (
    <div className={"fx-viewer fx-" + kind}>
      {kind === "stories" && (
        <div className="fx-story-line" aria-hidden>
          {items.map((r, i) => (
            <span data-filled={i <= active} key={i} />
          ))}
        </div>
      )}
      <figure>
        <Swipe label={title} active={active} select={select}>
          {items.map((item, i) => (
            <Picture key={i} image={art(i)} />
          ))}
        </Swipe>
        <figcaption>
          {current.tag && <small>{current.tag}</small>}
          <h3>{current.title}</h3>
          <p>{current.text}</p>
          {kind === "lookbook" && (
            <div className="fx-look-list">
              {items.map((r, i) => (
                <button key={i} onClick={() => select(i)} aria-pressed={active === i}>
                  {String(i + 1).padStart(2, "0")} &nbsp; {r.title}
                </button>
              ))}
            </div>
          )}
          <Switcher {...selector} name="slide" size={items.length}>
            {canPlay && (
              <button
                aria-label={playing ? "Pause slideshow" : "Play slideshow"}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <Pause size={17} /> : <Play size={17} />}
              </button>
            )}
          </Switcher>
        </figcaption>
      </figure>
      {kind === "filmstrip" && (
        <div className="fx-negatives">
          {items.map((r, i) => (
            <button
              aria-label={"№ " + (i + 1) + " · " + r.title}
              onClick={() => select(i)}
              key={i}
              aria-pressed={i === active}
            >
              <Picture image={art(i)} />
              <span>№ {i + 1}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export default function Visual(props: Props) {
  switch (props.part.kind) {
    case "compare":
      return <Compare {...props} />;
    case "hotspots":
      return <Hotspots {...props} />;
    case "specimen":
      return <Specimen {...props} />;
    case "drawing":
      return <Drawing />;
    case "swatches":
      return <Swatches {...props} />;
    default:
      return <Viewer {...props} />;
  }
}
