import { useRowOrder, useRowSet } from "../RowState";
import { useId, useState, type CSSProperties, type PointerEvent } from "react";
import { Check, Expand, Plus, RotateCcw, X } from "lucide-react";
import type { optics } from "@/lib/fluid/sets/optics";
import { images, type ImageId } from "@/lib/fluid/images";
import { Picture } from "../Collections";
import Dialog from "../Dialog";
import { limit, Switcher, usePick } from "../extra/common";
import { Choices, collection, shuffle, Slider, swap, useScratch, type ViewProps } from "./common";
import "./Optics.css";

// Geometry in percentages keeps the same focal point after a view switch or resize.
const photo = (id: ImageId) => 'url("' + images[id].src + '")';
const pct = (value: number) => value + "%";
const position = (x: number, y: number) => pct(x) + " " + pct(y);
function useFocus() {
  const [x, setX] = useState(50),
    [y, setY] = useState(50);
  function move(e: PointerEvent<HTMLDivElement>) {
    if (e.type === "pointermove" && !e.buttons) return;
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    setX(limit(Math.round((100 * (e.clientX - r.left)) / r.width)));
    setY(limit(Math.round((100 * (e.clientY - r.top)) / r.height)));
  }
  return {
    x,
    y,
    events: { onPointerDown: move, onPointerMove: move },
    dials: (
      <>
        <Slider name="Horizontal" value={x} set={setX} unit="%" />
        <Slider name="Vertical" value={y} set={setY} unit="%" />
      </>
    ),
  };
}
function Loupe({ part, index }: ViewProps) {
  const image = part.image ?? "leaf";
  const { x, y, events, dials } = useFocus();
  const [zoom, set] = useState(3);
  const view = (
    <div
      className="fo-lens"
      style={{
        backgroundImage: photo(image),
        backgroundSize: pct((zoom * 100) / (index === 0 ? 0.36 : 1)),
        backgroundPosition: position(x, y),
      }}
    />
  );
  return (
    <div className="fa-stack">
      <div className={"fo-zoom fo-zoom-" + index} style={{ "--x": pct(x), "--y": pct(y) } as CSSProperties}>
        <div {...events} className="fo-touch">
          <Picture image={image} />
          {index === 0 ? view : <i />}
        </div>
        {index !== 0 && view}
      </div>
      <div className="fa-flex">
        {dials}
        <Slider name="Zoom" min={2} max={7} unit="×" value={zoom} set={set} />
      </div>
    </div>
  );
}
function Darkroom({ part, index }: ViewProps) {
  const image = part.image ?? "fjord";
  const [light, brighten] = useState(106),
    [color, wash] = useState(75),
    [contrast, boost] = useState(120);
  const [before, compare] = useState(false);
  const filter =
    "brightness(" +
    light +
    "%) saturate(" +
    color +
    "%) contrast(" +
    contrast +
    "%) " +
    ["", "invert(1)", "grayscale(1)"][index];
  return (
    <div className={"fo-develop fo-develop-" + index}>
      <div className="fo-proof">
        <figure style={{ filter: before ? "none" : filter }}>
          <Picture image={image} />
        </figure>
        {index === 0 && <Picture image={image} thumbnail />}
      </div>
      <div className="fa-stack">
        <Slider name="Exposure" set={brighten} value={light} max={200} unit="%" />
        <Slider
          name={index === 2 ? "Color response" : "Saturation"}
          set={wash}
          value={color}
          max={250}
          unit="%"
        />
        <Slider name="Contrast" set={boost} value={contrast} max={200} unit="%" />
        <div className="fa-choices">
          <button aria-pressed={before} onClick={() => compare(!before)}>
            Original
          </button>
          <button
            onClick={() => {
              brighten(100);
              wash(100);
              boost(100);
              compare(false);
            }}
          >
            <RotateCcw size={16} />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
function Slices({ part, index, motion }: ViewProps) {
  const { active, select, step } = usePick(part.items.length);
  return (
    <div className="fa-stack">
      <div className={"fo-slices fo-slices-" + index} data-tween={motion}>
        {part.items.map((p, i) => (
          <button
            key={i}
            type="button"
            aria-label={String(i + 1).padStart(2, "0") + " · " + p.title}
            aria-pressed={active === i}
            onClick={() => select(i)}
          >
            <Picture image={p.image ?? "shore"} thumbnail={i !== active} />
            <span>{active === i ? p.title : String(i + 1).padStart(2, "0")}</span>
          </button>
        ))}
      </div>
      <div className="fa-spread">
        <span>{part.items[active].text}</span>
        <Switcher active={active} size={part.items.length} step={step} name="picture" />
      </div>
    </div>
  );
}
function Panorama({ part, index }: ViewProps) {
  const image = part.image ?? "shore";
  const [pan, set] = useState(40);
  const [zoom, enlarge] = useState(2);
  return (
    <div className={"fa-stack fo-pan fo-pan-" + index}>
      <div
        className="fo-window"
        role="img"
        aria-label={images[image].alt}
        style={{
          backgroundImage: photo(image),
          backgroundSize: pct(zoom * 100) + " auto",
          backgroundPosition: position(pan, 50),
        }}
      />
      <div className="fo-nav">
        <div className="fo-atlas" style={{ backgroundImage: photo(image) }}>
          <i style={{ width: pct(100 / zoom), left: pct(pan * (1 - 1 / zoom)) }} />
        </div>
        <div className="fa-flex">
          <Slider name="Pan" set={set} value={pan} unit="%" />
          <Slider name="Magnification" value={zoom} min={2} max={6} set={enlarge} unit="×" />
        </div>
      </div>
    </div>
  );
}
function LightTable({ part, index }: ViewProps) {
  const chosen = useRowSet();
  const { active, select, step } = usePick(part.items.length);
  const [open, show] = useState(false);
  const item = part.items[active];
  const tools = (
    <div className="fa-spread">
      <button
        className="fa-key"
        aria-pressed={chosen.values.includes(active)}
        onClick={() => chosen.toggle(active)}
      >
        <Check size={16} />
        Select print
      </button>
      <Switcher active={active} size={part.items.length} step={step} name="print" />
    </div>
  );
  return (
    <div className={"fa-stack fo-table fo-table-" + index}>
      {index === 2 && (
        <button className="fo-screen" aria-label="Enlarge print" onClick={() => show(true)}>
          <Picture image={item.image ?? "cliff"} />
          <Expand />
        </button>
      )}
      <div className="fo-contact">
        {part.items.map((p, i) => (
          <button key={i} aria-pressed={active === i} onClick={() => select(i)}>
            <Picture image={p.image ?? "cliff"} thumbnail={index !== 0} />
            <span>
              {chosen.values.includes(i) && <Check size={16} />}
              {index !== 0 ? "#" + (i + 1) : p.title}
            </span>
          </button>
        ))}
      </div>
      <div className="fa-spread">
        <button className="fd-button" onClick={() => show(true)}>
          <Expand size={16} />
          Inspect {item.title}
        </button>
        <span>{chosen.values.filter((i) => part.items[i]).length} selected</span>
      </div>
      {tools}
      {open && (
        <Dialog name="Inspect print" onClose={() => show(false)} onArrow={step}>
          <div className="fa-stack fo-large">
            <Picture image={item.image ?? "cliff"} />
            <span>{item.title}</span>
            {tools}
          </div>
        </Dialog>
      )}
    </div>
  );
}
function Matting({ part, index }: ViewProps) {
  const [wood, pick] = useState(1),
    [size, set] = useState(62),
    [border, mat] = useState(10);
  return (
    <div className="fa-stack">
      <div
        className={"fo-wall fo-wall-" + index}
        style={{ "--wood": ["#c49c75", "#35251f", "#fcf7ec", "#141416"][wood] } as CSSProperties}
      >
        <div style={{ width: pct(size) }}>
          <div style={{ padding: pct(border) }}>
            <Picture image={part.image ?? "sail"} />
          </div>
        </div>
      </div>
      <Choices name="Frame finish" value={wood} choose={pick} options={["Oak", "Walnut", "Ivory", "Black"]} />
      <div className="fa-flex">
        <Slider name="Mount" value={border} set={mat} min={0} max={24} unit="%" />
        <Slider name="Print size" value={size} set={set} min={25} max={95} unit="%" />
      </div>
    </div>
  );
}

const inks = ["#191952", "#c34126", "#cddd58", "#0f5131", "#f3adbc", "#ffeecb"];
function Duotone({ part, index }: ViewProps) {
  const [dark, setDark] = useState(0),
    [light, setLight] = useState(4),
    [tone, set] = useState(46);
  const id = "tint" + useId().replace(/[^a-z0-9]/gi, "");
  const channel = (color: string, n: number) => parseInt(color.slice(n, n + 2), 16) / 255;
  const stops = [inks[dark], ...(index === 1 ? [inks[(light + 2) % inks.length]] : []), inks[light]];
  const threshold = 1 - tone / 100;
  return (
    <div className={"fo-print fo-print-" + index}>
      <svg viewBox="0 0 600 450" role="img" aria-label={images[part.image ?? "cliff"].alt}>
        <defs>
          <filter id={id} colorInterpolationFilters="sRGB">
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              {[1, 3, 5].map((n, i) => {
                const Channel = ["feFuncR", "feFuncG", "feFuncB"] as const;
                const Tag = Channel[i];
                return (
                  <Tag
                    key={n}
                    type="linear"
                    slope={index === 2 ? 50 : 1.3}
                    intercept={0.5 - threshold * (index === 2 ? 50 : 1.3)}
                  />
                );
              })}
            </feComponentTransfer>
            <feComponentTransfer>
              <feFuncR type="table" tableValues={stops.map((c) => channel(c, 1)).join(" ")} />
              <feFuncG type="table" tableValues={stops.map((c) => channel(c, 3)).join(" ")} />
              <feFuncB type="table" tableValues={stops.map((c) => channel(c, 5)).join(" ")} />
            </feComponentTransfer>
          </filter>
        </defs>
        <image
          href={images[part.image ?? "cliff"].src}
          width="600"
          height="450"
          preserveAspectRatio="xMidYMid slice"
          filter={"url(#" + id + ")"}
        />
      </svg>
      <div className="fa-stack">
        {[setDark, setLight].map((change, i) => (
          <div key={i}>
            <span>{i ? "Highlights" : "Shadows"}</span>
            <div className="fa-flex">
              {inks.map((c, n) => (
                <button
                  key={n}
                  aria-label={
                    (i ? "Highlight " : "Shadow ") + ["Indigo", "Rust", "Lime", "Forest", "Rose", "Cream"][n]
                  }
                  aria-pressed={(i ? light : dark) === n}
                  disabled={(i ? dark : light) === n}
                  style={{ background: c }}
                  onClick={() => change(n)}
                />
              ))}
            </div>
          </div>
        ))}
        <Slider name="Ink balance" value={tone} set={set} unit="%" />
        <button
          className="fa-key"
          onClick={() => {
            setDark(light);
            setLight(dark);
          }}
        >
          Reverse inks
        </button>
      </div>
    </div>
  );
}
function Flipbook({ part, index }: ViewProps) {
  const { active, select, step } = usePick(part.items.length);
  const p = part.items[active];
  return (
    <div className={"fo-book fa-stack fo-book-" + index}>
      <div className="fo-pages">
        <Picture image={p.image ?? "shore"} />
        <div>
          <span>
            {index === 2 ? "Day " : "Plate "}
            {active + 1}
          </span>
          <h3>{p.title}</h3>
          <p>{p.text}</p>
        </div>
      </div>
      <div className="fa-spread">
        <Choices
          name="Pages"
          value={active}
          choose={select}
          options={part.items.map((_, i) => String(i + 1))}
        />
        <Switcher active={active} size={part.items.length} step={step} name="page" />
      </div>
    </div>
  );
}

function Exhibit({ part, index }: ViewProps) {
  const [order, orderBy] = useRowOrder(part, "hanging", []);
  const [target, pick] = useState<number | null>(null);
  const slots = [
    ...order.filter((i) => part.items[i]),
    ...part.items.flatMap((_, i) => (order.includes(i) ? [] : [i])),
  ];
  return (
    <div className="fa-stack">
      <div className={"fo-exhibit fo-exhibit-" + index}>
        {slots.map((id, i) => {
          const p = part.items[id];
          return (
            <button
              key={id}
              aria-label={"Position " + (i + 1) + ", " + p.title}
              aria-pressed={target === i}
              onClick={() => {
                if (target === null) pick(i);
                else {
                  orderBy(swap(slots, target, i));
                  pick(null);
                }
              }}
            >
              <Picture image={p.image ?? "mist"} />
              <span>{p.title}</span>
            </button>
          );
        })}
      </div>
      <div className="fa-spread">
        <span role="status">{target === null ? "Choose a print to move." : "Choose its new position."}</span>
        <button
          className="fa-key"
          onClick={() => {
            orderBy([]);
            pick(null);
          }}
        >
          Original hang
        </button>
      </div>
    </div>
  );
}
function Cropper({ part, index }: ViewProps) {
  const image = part.image ?? "sail",
    src = images[image];
  const { x, y, events, dials } = useFocus();
  const [size, resize] = useState(65);
  const aspect = [0.75, 1.6, 1][index];
  const scale = src.width / src.height / aspect;
  const w = size / Math.max(1, scale),
    h = w * scale;
  return (
    <div className={"fo-crop fa-stack fo-crop-" + index}>
      <div className="fo-crops">
        <div
          className="fo-touch"
          style={{ aspectRatio: src.width / src.height, backgroundImage: photo(image) }}
          {...events}
        >
          <div
            style={{
              width: pct(w),
              height: pct(h),
              left: pct(x * (1 - w / 100)),
              top: pct(y * (1 - h / 100)),
            }}
          />
        </div>
        <div
          className="fo-result"
          role="img"
          aria-label={"Crop of " + src.alt}
          style={{
            aspectRatio: aspect,
            backgroundImage: photo(image),
            backgroundSize: position(10000 / w, 10000 / h),
            backgroundPosition: position(x, y),
          }}
        />
      </div>
      <div className="fa-flex">
        {dials}
        <Slider name="Crop size" value={size} set={resize} unit="%" min={12} />
      </div>
    </div>
  );
}
function Booth({ part, index }: ViewProps) {
  const [strip, arrange] = useRowOrder(
    part,
    "strip",
    part.items.slice(0, 3).map((_, i) => i),
  );
  const ids = strip.filter((n) => part.items[n]);
  return (
    <div className={"fo-booth fo-booth-" + index}>
      <div className="fa-stack">
        <b>{ids.length} of 6 prints</b>
        <div className="fo-pool">
          {part.items.map((p, i) => (
            <button
              key={i}
              disabled={ids.length >= 6}
              onClick={() => arrange([...ids, i])}
              aria-label={"Add " + p.title}
            >
              <Picture image={p.image ?? "mist"} thumbnail />
              <Plus size={18} />
            </button>
          ))}
        </div>
        <span className="fa-quiet">Pick up to six. Tap a print to remove it from the strip.</span>
        <button className="fa-key" onClick={() => arrange([])}>
          Clear strip
        </button>
      </div>
      <div className="fo-booth-frame">
        {ids.map((n, i) => (
          <button
            key={i}
            onClick={() => arrange(ids.filter((_, j) => j !== i))}
            aria-label={"Remove print " + (i + 1)}
          >
            <Picture image={part.items[n].image ?? "mist"} />
            <X size={15} />
          </button>
        ))}
        {!ids.length && "Choose a photo"}
      </div>
    </div>
  );
}
function Triptych({ part, index }: ViewProps) {
  const img = part.image ?? "mist";
  const [gap, set] = useState(3),
    [offset, move] = useState(9);
  return (
    <div className="fa-stack">
      <div
        className={"fo-panels fo-panels-" + index}
        role="img"
        aria-label={images[img].alt}
        style={{ gap: pct(gap) }}
      >
        {[0, 1, 2].map((i) => (
          <i
            key={i}
            style={{
              backgroundImage: photo(img),
              backgroundPosition: position(50 * i, 50),
              transform: "translateY(" + (i === 1 ? -offset : offset) / 2 + "%)",
            }}
          />
        ))}
      </div>
      <div className="fa-flex">
        <Slider name="Gutter" max={10} value={gap} set={set} unit="%" />
        <Slider name="Stagger" min={-22} max={22} value={offset} set={move} unit="%" />
      </div>
    </div>
  );
}
function Iris({ part, index }: ViewProps) {
  const [v, open] = useState(54);
  const image = part.image ?? "falls";
  const veil = [
    { clipPath: "circle(" + v * 0.72 + "%)" },
    { clipPath: "inset(0 " + (100 - v) + "% 0 0)" },
    { maskImage: "repeating-linear-gradient(#000 0 " + v / 7 + "%, transparent " + v / 7 + "% 14.286%)" },
  ][index];
  return (
    <div className="fa-stack">
      <div className="fo-iris">
        <div>{part.label || images[image].alt}</div>
        <div style={veil}>
          <Picture image={image} />
        </div>
      </div>
      <Slider name="Reveal" value={v} set={open} unit="%" />
    </div>
  );
}
function Exposure({ part, index }: ViewProps) {
  const [gain, expose] = useState(78),
    [offset, align] = useState(0),
    [flip, reverse] = useState(false);
  const a = part.items[0].image ?? "skyline",
    b = part.items[1]?.image ?? "blossom";
  const blends = ["screen", "multiply", "difference"] as const;
  return (
    <div className={"fo-mix fo-mix-" + index}>
      <div>
        <Picture image={flip ? b : a} />
        <div
          style={{
            opacity: gain / 100,
            transform: "translateX(" + offset + "%)",
            mixBlendMode: blends[index],
          }}
        >
          <Picture image={flip ? a : b} />
        </div>
      </div>
      <div className="fa-stack">
        <div className="fa-flex">
          {(flip ? [b, a] : [a, b]).map((src, i) => (
            <Picture thumbnail image={src} key={i} />
          ))}
        </div>
        <Slider name="Exposure" value={gain} set={expose} unit="%" />
        <Slider name="Offset" value={offset} set={align} min={-40} max={40} unit="%" />
        <button className="fa-key" onClick={() => reverse(!flip)}>
          Swap layers
        </button>
      </div>
    </div>
  );
}
function Puzzle({ part, index }: ViewProps) {
  const image = part.image ?? "sail";
  const [grid, change] = useScratch(part, "tiles", [4, 0, 6, 5, 3, 8, 1, 7, 2]);
  const [first, pick] = useState<number | null>(null);
  const [moves, count] = useScratch(part, "moves", 0);
  const [peek, set] = useState(false);
  const complete = grid.every((n, i) => n === i);
  const cols = [3, 1, 9][index],
    rows = 9 / cols;
  return (
    <div className={"fo-game fa-stack fo-game-" + index}>
      <div className="fo-tiles" style={{ gridTemplateColumns: "repeat(" + cols + ",minmax(0,1fr))" }}>
        {grid.map((n, i) => {
          const tile = peek ? i : n;
          return (
            <button
              key={i}
              aria-label={"Slot " + (i + 1) + ", tile " + (n + 1)}
              disabled={peek}
              aria-pressed={first === i}
              style={{
                backgroundImage: photo(image),
                backgroundSize: position(cols * 100, rows * 100),
                backgroundPosition: position(
                  ((tile % cols) * 100) / Math.max(1, cols - 1),
                  (Math.floor(tile / cols) * 100) / Math.max(1, rows - 1),
                ),
              }}
              onClick={() => {
                if (first === null) pick(i);
                else {
                  if (first !== i) {
                    change(swap(grid, first, i));
                    count(moves + 1);
                  }
                  pick(null);
                }
              }}
            >
              <span>{tile + 1}</span>
            </button>
          );
        })}
      </div>
      <div className="fa-spread">
        <span role="status">
          {complete ? "Picture complete" : first === null ? "Select a pair to swap" : "Pick the second tile"}{" "}
          · {moves} moves
        </span>
        <div className="fa-choices">
          <button aria-pressed={peek} onClick={() => set(!peek)}>
            Peek
          </button>
          <button
            onClick={() => {
              change(shuffle(grid));
              pick(null);
              count(0);
              set(false);
            }}
          >
            Shuffle
          </button>
        </div>
      </div>
    </div>
  );
}
function ColorPrint({ part, index }: ViewProps) {
  const [x, move] = useState(9),
    [y, drift] = useState(3);
  const id = "channel" + useId().replace(/[^a-z0-9]/gi, "");
  const src = images[part.image ?? "skyline"];
  return (
    <div className={"fo-channels fa-stack fo-channels-" + index}>
      <svg viewBox="0 0 660 410" role="img" aria-label={"Separated color channels of " + src.alt}>
        <defs>
          {[0, 1, 2].map((n) => (
            <filter colorInterpolationFilters="sRGB" key={n} id={id + n}>
              <feColorMatrix
                values={
                  [0, 1, 2]
                    .map(
                      (row) =>
                        [0, 1, 2].map((col) => Number(row === col && row === n)).join(" ") +
                        " 0 " +
                        Number(index === 1 && row !== n),
                    )
                    .join(" ") + " 0 0 0 1 0"
                }
              />
            </filter>
          ))}
        </defs>
        {[0, 1, 2].map((n) => (
          <image
            key={n}
            href={src.src}
            width={index === 2 ? 220 : 660}
            height="410"
            x={(index === 2 ? 220 * n : 0) + x * (n - 1)}
            y={y * (n - 1)}
            filter={"url(#" + id + n + ")"}
            style={{ mixBlendMode: index === 1 ? "multiply" : "screen" }}
            preserveAspectRatio="xMidYMid slice"
          />
        ))}
      </svg>
      <div className="fa-flex">
        <Slider name="Red shift" value={x} set={move} min={-60} max={60} />
        <Slider name="Vertical shift" value={y} set={drift} min={-40} max={40} />
        <button
          className="fa-key"
          onClick={() => {
            move(0);
            drift(0);
          }}
        >
          Register
        </button>
      </div>
    </div>
  );
}

export default collection<keyof typeof optics>({
  loupe: Loupe,
  darkroom: Darkroom,
  slices: Slices,
  panhead: Panorama,
  lightbox: LightTable,
  matting: Matting,
  duotone: Duotone,
  flipbook: Flipbook,
  exhibit: Exhibit,
  cropper: Cropper,
  photobooth: Booth,
  triptych: Triptych,
  iris: Iris,
  multiexposure: Exposure,
  photopuzzle: Puzzle,
  colorprint: ColorPrint,
});
