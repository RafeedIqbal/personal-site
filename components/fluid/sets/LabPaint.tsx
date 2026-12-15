import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Droplets, Minus, Pause, Play, Plus, Trash2, Undo2 } from "lucide-react";
import PixelViewport from "./PixelViewport";
import { Choices } from "../Collections";
import {
  Field,
  Handle,
  Inks,
  Slider,
  TAU,
  alpha,
  lerp,
  locate,
  names,
  neighbor,
  percent,
  pixel,
  random,
  useCanvas,
  useMotion,
  useScheme,
  type View,
} from "./LabKit";

type Spot = { x: number; y: number };

/* Symmetry painter */

// A stroke through its points, or a splash of round blobs. Positions and
// widths are fractions of the paper, so a drawing survives any resize.
type Mark = { ink: number; width: number; points: Spot[]; blobs?: number[][] };
// x′ = a·x + c·y + e and y′ = b·x + d·y + f, in the order canvas uses.
type Matrix = [number, number, number, number, number, number];
type Lens = { ctx: CanvasRenderingContext2D; scale: number; dpr: number };
type Rules = {
  mode: string;
  spokes: number;
  mirror: boolean;
  twice: boolean;
  repeats: number;
  motif: string;
};

const same: Matrix = [1, 0, 0, 1, 0, 0];
const flipX = (cx: number): Matrix => [-1, 0, 0, 1, 2 * cx, 0];
const flipY = (cy: number): Matrix => [1, 0, 0, -1, 0, 2 * cy];
function turn(angle: number, cx: number, cy: number): Matrix {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [cos, sin, -sin, cos, cx - cos * cx + sin * cy, cy - sin * cx - cos * cy];
}
// The placement that applies `first` and then `next`.
const join = (first: Matrix, next: Matrix): Matrix => [
  next[0] * first[0] + next[2] * first[1],
  next[1] * first[0] + next[3] * first[1],
  next[0] * first[2] + next[2] * first[3],
  next[1] * first[2] + next[3] * first[3],
  next[0] * first[4] + next[2] * first[5] + next[4],
  next[1] * first[4] + next[3] * first[5] + next[5],
];
function bounds(mark: Mark) {
  const spots = mark.blobs ?? mark.points.map((p) => [p.x, p.y, mark.width / 2]);
  return [
    Math.min(...spots.map(([x, , r]) => x - r)),
    Math.min(...spots.map(([, y, r]) => y - r)),
    Math.max(...spots.map(([x, , r]) => x + r)),
    Math.max(...spots.map(([, y, r]) => y + r)),
  ];
}
// Whether a placed box still touches the paper.
function visible([left, top, right, bottom]: number[], m: Matrix) {
  const xs = [left, right].flatMap((x) => [top, bottom].map((y) => m[0] * x + m[2] * y + m[4]));
  const ys = [left, right].flatMap((x) => [top, bottom].map((y) => m[1] * x + m[3] * y + m[5]));
  return Math.max(...xs) > 0 && Math.min(...xs) < 1 && Math.max(...ys) > 0 && Math.min(...ys) < 1;
}
// Every placement of one mark under the current symmetry.
function copies(mark: Mark, rules: Rules): Matrix[] {
  if (rules.mode === "mandala") {
    const turns = Array.from({ length: rules.spokes }, (_, i) => turn((i * TAU) / rules.spokes, 0.5, 0.5));
    return rules.mirror ? [...turns, ...turns.map((m) => join(flipX(0.5), m))] : turns;
  }
  if (rules.mode === "blot") {
    const fold = [same, flipX(0.5)];
    return rules.twice ? [...fold, ...fold.map((m) => join(m, flipY(0.5)))] : fold;
  }
  // A wallpaper repeats the motif made in the cell where the mark began.
  const cell = 1 / rules.repeats;
  const column = Math.floor(mark.points[0].x / cell);
  const row = Math.floor(mark.points[0].y / cell);
  const cx = (column + 0.5) * cell;
  const cy = (row + 0.5) * cell;
  const motif =
    rules.motif === "mirror"
      ? [same, flipX(cx), flipY(cy), join(flipX(cx), flipY(cy))]
      : rules.motif === "turn"
        ? [0, 1, 2, 3].map((quarter) => turn((quarter * TAU) / 4, cx, cy))
        : [same];
  const box = bounds(mark);
  const placed: Matrix[] = [];
  for (let i = -1 - column; i <= rules.repeats - column; i++) {
    for (let j = -1 - row; j <= rules.repeats - row; j++) {
      for (const m of motif) {
        const copy = join(m, [1, 0, 0, 1, i * cell, j * cell]);
        if (visible(box, copy)) placed.push(copy);
      }
    }
  }
  return placed;
}
// Ink pools where the pen slows down and thins where it hurries.
function pool(mark: Mark) {
  const widths = [mark.width];
  for (let i = 1; i < mark.points.length; i++) {
    const gap = Math.hypot(mark.points[i].x - mark.points[i - 1].x, mark.points[i].y - mark.points[i - 1].y);
    widths.push(lerp(widths[i - 1], mark.width * (0.45 + 1.25 * Math.exp(-gap * 55)), 0.3));
  }
  return widths;
}
// Draw a mark in every placement. `from` skips the points already on paper.
function stamp(lens: Lens, mark: Mark, placed: Matrix[], color: string, pooled: boolean, from = 0) {
  const { ctx, scale } = lens;
  const { points } = mark;
  const widths = pooled ? pool(mark) : null;
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineCap = ctx.lineJoin = "round";
  for (const m of placed) {
    ctx.setTransform(scale * m[0], scale * m[1], scale * m[2], scale * m[3], scale * m[4], scale * m[5]);
    ctx.beginPath();
    if (mark.blobs) {
      for (const [x, y, r] of mark.blobs) {
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
    } else if (points.length === 1) {
      ctx.arc(points[0].x, points[0].y, mark.width / 2, 0, TAU);
      ctx.fill();
    } else if (widths) {
      for (let i = Math.max(1, from); i < points.length; i++) {
        ctx.lineWidth = widths[i];
        ctx.beginPath();
        ctx.moveTo(points[i - 1].x, points[i - 1].y);
        ctx.lineTo(points[i].x, points[i].y);
        ctx.stroke();
      }
    } else {
      const start = Math.max(0, from - 1);
      ctx.lineWidth = mark.width;
      ctx.moveTo(points[start].x, points[start].y);
      for (let i = start + 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
    }
  }
  ctx.setTransform(lens.dpr, 0, 0, lens.dpr, 0, 0);
}
// Faint lines along the folds, spokes or cell edges.
function guide({ ctx, scale, dpr }: Lens, rules: Rules, color: string) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.lineWidth = dpr / scale;
  ctx.strokeStyle = color;
  ctx.beginPath();
  const line = (x: number, y: number, toX: number, toY: number) => {
    ctx.moveTo(x, y);
    ctx.lineTo(toX, toY);
  };
  if (rules.mode === "mandala") {
    const lines = rules.spokes * (rules.mirror ? 2 : 1);
    for (let i = 0; i < lines; i++) {
      const angle = (i * TAU) / lines - Math.PI / 2;
      line(0.5, 0.5, 0.5 + Math.cos(angle) * 0.75, 0.5 + Math.sin(angle) * 0.75);
    }
  } else if (rules.mode === "blot") {
    line(0.5, 0, 0.5, 1);
    if (rules.twice) line(0, 0.5, 1, 0.5);
  } else {
    for (let i = 1; i < rules.repeats; i++) {
      line(i / rules.repeats, 0, i / rules.repeats, 1);
      line(0, i / rules.repeats, 1, i / rules.repeats);
    }
  }
  ctx.stroke();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
// A first drawing, so each symmetry has something to show before anyone draws.
function flourish(): Mark[] {
  const arm = Array.from({ length: 44 }, (_, i) => {
    const t = i / 43;
    const angle = -2.5 + t * 3.3;
    return { x: 0.5 + (0.05 + 0.31 * t) * Math.cos(angle), y: 0.5 + (0.05 + 0.31 * t) * Math.sin(angle) };
  });
  const leaf = Array.from({ length: 30 }, (_, i) => {
    const t = (i / 29) * TAU;
    return { x: 0.3 + 0.07 * Math.sin(t), y: 0.27 + 0.045 * Math.sin(2 * t) };
  });
  const drops = [
    [0.36, 0.7, 0.03],
    [0.4, 0.74, 0.012],
    [0.31, 0.66, 0.009],
    [0.39, 0.655, 0.006],
  ];
  return [
    { ink: 1, width: 0.014, points: arm },
    { ink: 3, width: 0.008, points: leaf },
    { ink: 2, width: 0.06, points: [{ x: 0.36, y: 0.7 }], blobs: drops },
  ];
}
export function Symmetry(props: View) {
  const { mode } = props;
  const colors = useScheme(props);
  const [marks, setMarks] = useState(flourish);
  const [tint, setTint] = useState(1);
  const [brush, setBrush] = useState(12);
  const [spokes, setSpokes] = useState(8);
  const [mirror, setMirror] = useState(true);
  const [twice, setTwice] = useState(false);
  const [repeats, setRepeats] = useState(3);
  const [motif, setMotif] = useState("turn");
  const [guides, setGuides] = useState(true);
  const [pen, setPen] = useState<Spot>({ x: 0.64, y: 0.36 });
  const [down, setDown] = useState(false);
  const [splashes, setSplashes] = useState(1);
  const live = useRef<Mark | null>(null);
  const lens = useRef<Lens | null>(null);
  const shown = useRef<{ marks: Mark[]; key: string } | null>(null);
  const palette = [colors.ink, ...colors.hues];
  const rules: Rules = { mode, spokes, mirror, twice, repeats, motif };
  const pooled = mode === "blot";
  const key = JSON.stringify([rules, guides, palette]);
  // The paper keeps its ink between renders. Only a change to the drawing,
  // its symmetry or its size replays every mark.
  const { ref } = useCanvas(({ ctx, w, h, dpr, fresh }) => {
    const view = (lens.current = { ctx, scale: w * dpr, dpr });
    if (!fresh && shown.current?.marks === marks && shown.current.key === key) return;
    shown.current = { marks, key };
    ctx.clearRect(0, 0, w, h);
    if (guides) guide(view, rules, colors.rule);
    for (const mark of live.current ? [...marks, live.current] : marks)
      stamp(view, mark, copies(mark, rules), palette[mark.ink], pooled);
  }, false);
  // Add fresh ink straight onto the paper, and note that it is already there.
  function lay(mark: Mark, next: Mark[], from: number) {
    if (lens.current) stamp(lens.current, mark, copies(mark, rules), palette[mark.ink], pooled, from);
    if (shown.current) shown.current.marks = next;
  }
  function begin(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    live.current = { ink: tint, width: brush / 1000, points: [locate(event, event.currentTarget)] };
    setDown(false);
    lay(live.current, marks, 0);
  }
  function extend(event: PointerEvent<HTMLCanvasElement>) {
    const mark = live.current;
    if (!mark || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const at = locate(event, event.currentTarget);
    const last = mark.points[mark.points.length - 1];
    if (Math.hypot(at.x - last.x, at.y - last.y) < 0.004) return;
    mark.points.push(at);
    lay(mark, marks, mark.points.length - 1);
  }
  function finish() {
    const mark = live.current;
    if (!mark) return;
    live.current = null;
    const next = [...marks, mark];
    if (shown.current) shown.current.marks = next;
    setMarks(next);
    setPen(mark.points[mark.points.length - 1]);
  }
  // The pen is the keyboard's way to draw: lower it, then steer.
  function steer(x: number, y: number) {
    setPen({ x, y });
    const last = marks[marks.length - 1];
    if (!down || !last) return;
    const mark = { ...last, points: [...last.points, { x, y }] };
    const next = [...marks.slice(0, -1), mark];
    lay(mark, next, mark.points.length - 1);
    setMarks(next);
  }
  function lower() {
    setDown(!down);
    if (down) return;
    const mark = { ink: tint, width: brush / 1000, points: [pen] };
    const next = [...marks, mark];
    lay(mark, next, 0);
    setMarks(next);
  }
  function splash() {
    const next = random(splashes * 131 + 7);
    const x = 0.12 + next() * 0.3;
    const y = 0.15 + next() * 0.7;
    const size = 0.03 + next() * 0.035;
    const blobs = [[x, y, size]];
    for (let i = 0; i < 12; i++) {
      const angle = next() * TAU;
      const reach = size * (0.8 + next() * 2.6);
      const drop = size * (0.1 + next() * 0.42) * (1.25 - reach / (size * 3.6));
      blobs.push([x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, drop]);
    }
    setMarks([...marks, { ink: tint, width: size * 2, points: [{ x, y }], blobs }]);
    setSplashes(splashes + 1);
    setDown(false);
  }
  const plan =
    mode === "mandala"
      ? "turned around " + spokes + " spokes" + (mirror ? " and mirrored" : "")
      : mode === "blot"
        ? "folded " + (twice ? "twice" : "once") + " like an ink blot"
        : "repeated as wallpaper in " + repeats + " by " + repeats + " cells";
  return (
    <div className="lab">
      <div className="lab-stage lab-sheet lab-square lab-draw" role="group" aria-label="Drawing paper">
        <canvas
          ref={ref}
          role="img"
          aria-label={"Drawing of " + marks.length + (marks.length === 1 ? " mark, " : " marks, ") + plan}
          onPointerDown={begin}
          onPointerMove={extend}
          onPointerUp={finish}
          onPointerCancel={finish}
        />
        <Handle
          x={pen.x}
          y={pen.y}
          shape="dot"
          label={
            "Pen, " +
            (down ? "drawing" : "lifted") +
            ", " +
            percent(pen.x) +
            " across, " +
            percent(pen.y) +
            " down"
          }
          move={steer}
          press={lower}
        />
      </div>
      <div className="fx-panel lab-console">
        <Field label="Ink">
          <Inks label="Ink" colors={palette} active={tint} select={setTint} />
        </Field>
        <div className="lab-sliders">
          <Slider label="Brush" value={brush} set={setBrush} min={3} max={36} />
          {mode === "mandala" && <Slider label="Spokes" value={spokes} set={setSpokes} min={2} max={16} />}
          {mode === "wallpaper" && (
            <Slider label="Repeats" value={repeats} set={setRepeats} min={2} max={6} />
          )}
        </div>
        {mode === "wallpaper" && (
          <Field label="Each cell">
            <Choices
              label="Motif symmetry"
              labels={["slide", "mirror", "turn"]}
              active={motif}
              select={setMotif}
            />
          </Field>
        )}
        <div className="fx-actions">
          {mode === "mandala" && (
            <button aria-pressed={mirror} onClick={() => setMirror(!mirror)}>
              Mirror
            </button>
          )}
          {mode === "blot" && (
            <button aria-pressed={twice} onClick={() => setTwice(!twice)}>
              Fold twice
            </button>
          )}
          {mode === "blot" && (
            <button onClick={splash}>
              <Droplets size={16} />
              Splash
            </button>
          )}
          <button aria-pressed={guides} onClick={() => setGuides(!guides)}>
            Guides
          </button>
          <button
            disabled={!marks.length}
            onClick={() => {
              setMarks(marks.slice(0, -1));
              setDown(false);
            }}
          >
            <Undo2 size={16} />
            Undo
          </button>
          <button
            disabled={!marks.length}
            onClick={() => {
              setMarks([]);
              setDown(false);
            }}
          >
            <Trash2 size={16} />
            Clear
          </button>
        </div>
        <p className="lab-note">
          Draw on the paper and the symmetry repeats each mark. With a keyboard, focus the pen dot, press
          Space to lower it and steer with the arrow keys.
        </p>
      </div>
    </div>
  );
}

/* Pixel editor */

type Sheet = number[];
type Books = Record<string, Sheet[]>;
const SIDE: Record<string, number> = { sprite: 16, pattern: 8, flipbook: 12 };
const parse = (rows: string[]) =>
  rows.flatMap((row) => [...row].map((cell) => (cell === "." ? 0 : Number(cell))));
const sprout = parse([
  "................",
  "....11....11....",
  "...1331..1331...",
  "..133331133331..",
  "..133333333331..",
  "...1333333331...",
  "....11311311....",
  ".......11.......",
  ".......11.......",
  "...1111111111...",
  "...1222222221...",
  "...1272222221...",
  "....12722221....",
  "....12222221....",
  ".....111111.....",
  "................",
]);
const jewel = parse([
  "4......4",
  ".4....4.",
  "..4224..",
  "..2112..",
  "..2112..",
  "..4224..",
  ".4....4.",
  "4......4",
]);
// Six frames of a ball that drops, flattens against the floor and springs back.
function bounce(): Sheet[] {
  const poses = [
    [3, 2.6, 2.6],
    [5, 2.6, 2.6],
    [8, 2.6, 2.6],
    [9.6, 3.6, 1.9],
    [8, 2.6, 2.6],
    [5, 2.6, 2.6],
  ];
  return poses.map(([cy, rx, ry]) =>
    Array.from({ length: 144 }, (_, i) => {
      const x = (i % 12) + 0.5;
      const y = Math.floor(i / 12) + 0.5;
      if (y > 11) return 1;
      return ((x - 6) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1 ? 0 : 2;
    }),
  );
}
const starters = (): Books => ({ sprite: [sprout], pattern: [jewel], flipbook: bounce() });
function flood(sheet: Sheet, side: number, start: number, value: number) {
  const from = sheet[start];
  if (from === value) return sheet;
  const next = sheet.slice();
  const queue = [start];
  next[start] = value;
  while (queue.length) {
    const at = queue.pop()!;
    const column = at % side;
    for (const step of [-side, side, column ? -1 : 0, column < side - 1 ? 1 : 0]) {
      const to = at + step;
      if (!step || to < 0 || to >= next.length || next[to] !== from) continue;
      next[to] = value;
      queue.push(to);
    }
  }
  return next;
}
// Cells crossed on the way from one cell to another, so a fast stroke has no gaps.
function between(from: number, to: number, side: number) {
  const [x0, y0, x1, y1] = [from % side, Math.floor(from / side), to % side, Math.floor(to / side)];
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  return Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps;
    return Math.round(lerp(y0, y1, t)) * side + Math.round(lerp(x0, x1, t));
  });
}
function plot(target: HTMLCanvasElement, sheet: Sheet, side: number, palette: string[]) {
  target.width = target.height = side;
  const ctx = target.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(side, side);
  const pixels = new Uint32Array(image.data.buffer);
  sheet.forEach((cell, i) => {
    pixels[i] = cell ? pixel(palette[cell - 1]) : 0;
  });
  ctx.putImageData(image, 0, 0);
}
// One sheet at its true resolution, scaled up with hard edges.
function Thumb({
  sheet,
  side,
  palette,
  scale,
  label,
}: {
  sheet: Sheet;
  side: number;
  palette: string[];
  scale: number;
  label?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) plot(ref.current, sheet, side, palette);
  });
  return (
    <canvas
      ref={ref}
      className="lab-thumb"
      style={{ width: side * scale, height: side * scale }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
function Reel({
  frames,
  side,
  palette,
  speed,
  active,
  page,
}: {
  frames: Sheet[];
  side: number;
  palette: string[];
  speed: number;
  active: boolean;
  page: number;
}) {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setBeat((n) => n + 1), 1000 / speed);
    return () => clearInterval(timer);
  }, [active, speed]);
  const shown = active ? beat % frames.length : page;
  return (
    <Thumb
      sheet={frames[shown]}
      side={side}
      palette={palette}
      scale={7}
      label={active ? "Animation playing" : "Frame " + (shown + 1) + " of " + frames.length}
    />
  );
}
function Tiles({
  sheet,
  side,
  palette,
  layout,
}: {
  sheet: Sheet;
  side: number;
  palette: string[];
  layout: string;
}) {
  const tile = useRef<HTMLCanvasElement | null>(null);
  const { ref } = useCanvas(({ ctx, w, h, dpr }) => {
    const source = (tile.current ??= document.createElement("canvas"));
    plot(source, sheet, side, palette);
    // Whole device pixels per cell keep every repeat crisp.
    const size = (Math.max(1, Math.round((w * dpr) / (side * 6.5))) * side) / dpr;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    for (let row = -1; row * size < h; row++) {
      for (let column = -1; column * size < w; column++) {
        const x = column * size + (layout === "brick" && row % 2 ? size / 2 : 0);
        const y = row * size + (layout === "drop" && column % 2 ? size / 2 : 0);
        ctx.drawImage(source, x, y, size, size);
      }
    }
  }, false);
  return <canvas ref={ref} role="img" aria-label={"The tile repeated as a " + layout + " pattern"} />;
}
export function PixelArt(props: View) {
  const kind = props.mode in SIDE ? props.mode : "sprite";
  const side = SIDE[kind];
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [books, setBooks] = useState(starters);
  const [past, setPast] = useState<Books[]>([]);
  const [page, setPage] = useState(0);
  const [tool, setTool] = useState("pencil");
  const [tint, setTint] = useState(1);
  const [mirror, setMirror] = useState(false);
  const [onion, setOnion] = useState(true);
  const [spot, setSpot] = useState(0);
  const [layout, setLayout] = useState("grid");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(6);
  const grid = useRef<HTMLDivElement>(null);
  const trail = useRef<number | null>(null);
  const palette = [colors.ink, ...colors.hues.slice(0, 5), colors.paper];
  const labels = names(palette);
  const frames = books[kind];
  const at = kind === "flipbook" ? Math.min(page, frames.length - 1) : 0;
  const sheet = frames[at];
  const ghost = kind === "flipbook" && onion ? frames[(at + frames.length - 1) % frames.length] : null;
  const cursor = Math.min(spot, sheet.length - 1);
  const value = tool === "eraser" ? 0 : tint + 1;
  const remember = () => setPast((list) => [...list.slice(-39), books]);
  function paint(cells: number[], first: boolean) {
    if (first) remember();
    setBooks((prev) => {
      const pages = prev[kind];
      let next = pages[at];
      if (tool === "fill") next = flood(next, side, cells[0], value);
      else {
        next = next.slice();
        for (const cell of cells) {
          next[cell] = value;
          if (mirror && kind === "sprite") next[cell - (cell % side) + side - 1 - (cell % side)] = value;
        }
      }
      return { ...prev, [kind]: pages.map((old, i) => (i === at ? next : old)) };
    });
  }
  function turnPages(pages: Sheet[], to: number) {
    remember();
    setBooks({ ...books, [kind]: pages });
    setPage(to);
  }
  function cellAt(event: PointerEvent) {
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const cell =
      under instanceof HTMLElement && grid.current?.contains(under) ? under.dataset.cell : undefined;
    return cell === undefined ? null : Number(cell);
  }
  function press(event: PointerEvent<HTMLDivElement>) {
    const cell = event.button ? null : cellAt(event);
    if (cell === null) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    trail.current = tool === "fill" ? null : cell;
    setSpot(cell);
    paint([cell], true);
  }
  function drag(event: PointerEvent<HTMLDivElement>) {
    const from = trail.current;
    const cell = from === null ? null : cellAt(event);
    if (from === null || cell === null || cell === from) return;
    trail.current = cell;
    paint(between(from, cell, side), false);
  }
  function lift() {
    trail.current = null;
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const next = neighbor(event.key, cursor, side, sheet.length);
    if (next === null) return;
    setSpot(next);
    if (event.shiftKey) paint([next], true);
  }
  const editor = (
    <PixelViewport
      key={kind}
      side={side}
      cursor={cursor}
      select={setSpot}
      preview={<Thumb sheet={sheet} side={side} palette={palette} scale={1} />}
    >
      {(columns, visible) => (
        <div
          ref={grid}
          className="lab-pixels"
          role="group"
          aria-label={
            side + " by " + side + " pixel canvas" + (kind === "flipbook" ? ", frame " + (at + 1) : "")
          }
          style={{ "--cells": columns } as CSSProperties}
          onPointerDown={press}
          onPointerMove={drag}
          onPointerUp={lift}
          onPointerCancel={lift}
          onKeyDown={keys}
        >
          {sheet.map(
            (cell, i) =>
              visible(i) && (
                <button
                  key={i}
                  type="button"
                  data-cell={i}
                  tabIndex={i === cursor ? 0 : -1}
                  aria-label={
                    "Row " +
                    (Math.floor(i / side) + 1) +
                    ", column " +
                    ((i % side) + 1) +
                    ", " +
                    (cell ? labels[cell - 1] : "empty")
                  }
                  style={
                    cell
                      ? { background: palette[cell - 1] }
                      : ghost?.[i]
                        ? { background: alpha(palette[ghost[i] - 1], 0.3) }
                        : undefined
                  }
                  onClick={(event) => {
                    // Pointers paint as they press. A click with no pointer is a key or a screen reader.
                    if (!event.detail) paint([i], true);
                  }}
                />
              ),
          )}
        </div>
      )}
    </PixelViewport>
  );
  return (
    <div className="lab">
      {kind === "pattern" ? (
        <div className="lab-stage lab-sheet">
          <Tiles sheet={sheet} side={side} palette={palette} layout={layout} />
        </div>
      ) : (
        editor
      )}
      <div className="fx-panel lab-console">
        {kind === "pattern" && <Field label="Tile">{editor}</Field>}
        <Field label="Tool">
          <Choices label="Tool" labels={["pencil", "eraser", "fill"]} active={tool} select={setTool} />
        </Field>
        <Field label="Color">
          <Inks
            label="Color"
            colors={palette}
            active={tint}
            select={(index) => {
              setTint(index);
              if (tool === "eraser") setTool("pencil");
            }}
          />
        </Field>
        {kind === "pattern" && (
          <Field label="Repeat">
            <Choices label="Repeat" labels={["grid", "brick", "drop"]} active={layout} select={setLayout} />
          </Field>
        )}
        {kind === "sprite" && (
          <Field label="Proofs">
            <div className="lab-proofs">
              <span>
                <Thumb sheet={sheet} side={side} palette={palette} scale={1} label="Sprite at true size" />
              </span>
              <span>
                <Thumb sheet={sheet} side={side} palette={palette} scale={3} label="Sprite on paper" />
              </span>
              <span>
                <Thumb sheet={sheet} side={side} palette={palette} scale={3} label="Sprite on ink" />
              </span>
            </div>
          </Field>
        )}
        {kind === "flipbook" && (
          <Field label="Frames">
            <div className="lab-frames" role="group" aria-label="Frames">
              {frames.map((frame, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={"Frame " + (i + 1)}
                  aria-pressed={i === at}
                  onClick={() => setPage(i)}
                >
                  <Thumb sheet={frame} side={side} palette={palette} scale={3} />
                </button>
              ))}
            </div>
          </Field>
        )}
        {kind === "flipbook" && (
          <div className="lab-proofs">
            <span>
              <Reel
                frames={frames}
                side={side}
                palette={palette}
                speed={speed}
                active={animated && playing}
                page={at}
              />
            </span>
            {animated && <Slider label="Frames a second" value={speed} set={setSpeed} min={2} max={12} />}
          </div>
        )}
        <div className="fx-actions">
          {kind === "sprite" && (
            <button aria-pressed={mirror} onClick={() => setMirror(!mirror)}>
              Mirror
            </button>
          )}
          {kind === "flipbook" && animated && (
            <button aria-pressed={playing} onClick={() => setPlaying(!playing)}>
              {playing ? <Pause size={16} /> : <Play size={16} />}
              Play
            </button>
          )}
          {kind === "flipbook" && (
            <button aria-pressed={onion} onClick={() => setOnion(!onion)}>
              Onion skin
            </button>
          )}
          {kind === "flipbook" && (
            <button
              disabled={frames.length >= 8}
              onClick={() => turnPages([...frames.slice(0, at + 1), sheet, ...frames.slice(at + 1)], at + 1)}
            >
              <Plus size={16} />
              Add frame
            </button>
          )}
          {kind === "flipbook" && (
            <button
              disabled={frames.length <= 2}
              onClick={() =>
                turnPages(
                  frames.filter((_, i) => i !== at),
                  Math.max(0, at - 1),
                )
              }
            >
              <Minus size={16} />
              Remove frame
            </button>
          )}
          <button
            disabled={!past.length}
            onClick={() => {
              setBooks(past[past.length - 1]);
              setPast(past.slice(0, -1));
            }}
          >
            <Undo2 size={16} />
            Undo
          </button>
          <button
            onClick={() => {
              remember();
              setBooks({ ...books, [kind]: frames.map((old, i) => (i === at ? old.map(() => 0) : old)) });
            }}
          >
            <Trash2 size={16} />
            Clear
          </button>
        </div>
        <p className="lab-note">
          Drag across the squares to paint. With a keyboard, arrow keys move, Space paints, and Shift with an
          arrow paints along the way.
        </p>
      </div>
    </div>
  );
}
