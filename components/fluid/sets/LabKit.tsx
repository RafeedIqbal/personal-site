import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { contrast } from "@/lib/fluid/colors";
import { limit, type Props } from "../extra/common";
import { tokens } from "../theme";
import "./LabKit.css";

// Every device receives its named mode as a prop. Switching modes never
// remounts the device, so settings and work in progress carry across.
export type View = Props & { mode: string };

/* Color */

type Rgb = [number, number, number];
export const rgb = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) as Rgb;
const hex = (parts: number[]) =>
  "#" +
  parts
    .map((v) =>
      Math.round(limit(v, 0, 255))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
export function mix(from: string, to: string, amount: number) {
  const a = rgb(from);
  const b = rgb(to);
  return hex(a.map((v, i) => v + (b[i] - v) * amount));
}
export function alpha(color: string, opacity: number) {
  return `rgba(${rgb(color).join(",")},${opacity})`;
}
function hsl(color: string) {
  const [r, g, b] = rgb(color).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function fromHsl(h: number, s: number, l: number) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ][Math.floor((((h % 360) + 360) % 360) / 60)];
  return hex([r, g, b].map((v) => (v + m) * 255));
}

// Six marks that belong to the section palette and stay visible on its paper.
// A neutral accent gets tonal steps instead of invented hues.
function spectrum(paper: string, ink: string, accent: string, dark: boolean) {
  const [hue, saturation] = hsl(accent);
  if (saturation < 0.16) return [0, 0.24, 0.42, 0.12, 0.34, 0.5].map((t) => mix(ink, paper, t));
  return [0, 38, -44, 170, 204, 96].map((turn, i) => {
    if (!i && contrast(paper, accent) >= 2.6) return accent;
    let light = dark ? 0.66 : 0.46;
    let color = fromHsl(hue + turn, limit(saturation, 0.5, 0.88), light);
    for (let n = 0; n < 10 && contrast(paper, color) < 2.6; n++) {
      light += dark ? 0.035 : -0.035;
      color = fromHsl(hue + turn, limit(saturation, 0.5, 0.88), light);
    }
    return color;
  });
}
// A plain name for a color, so swatches and painted cells can be announced.
function named(color: string) {
  const [h, s, l] = hsl(color);
  if (s < 0.12) return l < 0.2 ? "black" : l > 0.85 ? "white" : "gray";
  const hues = [
    "red",
    "orange",
    "yellow",
    "lime",
    "green",
    "teal",
    "cyan",
    "blue",
    "indigo",
    "purple",
    "pink",
    "rose",
  ];
  return (l < 0.3 ? "dark " : l > 0.72 ? "light " : "") + hues[Math.round(h / 30) % 12];
}
// Names for a whole palette. Repeats are numbered so every swatch stays distinct.
export function names(colors: string[]) {
  const all = colors.map(named);
  return all.map((name, i) => {
    const before = all.slice(0, i).filter((other) => other === name).length;
    return before ? name + " " + (before + 1) : name;
  });
}
export type Scheme = {
  paper: string;
  ink: string;
  accent: string;
  onAccent: string;
  strong: string;
  soft: string;
  wash: string;
  muted: string;
  rule: string;
  dark: boolean;
  hues: string[];
};
// Canvas drawing cannot read CSS variables. Resolve the same tokens the
// section uses, so a recolored theme repaints every device on the next render.
export function useScheme({ theme, part }: Props): Scheme {
  return useMemo(() => {
    const css = tokens(theme, part) as Record<string, string>;
    const paper = css["--paper"];
    const ink = css["--ink"];
    const accent = css["--accent"];
    const dark = contrast(paper, "#ffffff") > contrast(paper, "#000000");
    return {
      paper,
      ink,
      accent,
      onAccent: css["--on-accent"],
      strong: css["--strong"],
      soft: css["--soft"],
      wash: css["--wash"],
      muted: css["--muted"],
      rule: mix(paper, ink, 0.17),
      dark,
      hues: spectrum(paper, ink, accent, dark),
    };
  }, [theme, part]);
}

/* Numbers */

export const TAU = Math.PI * 2;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : Math.abs(a);
}
// Small seeded generator. A device stays the same picture between renders
// until its seed changes.
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Smooth value noise in 0–1, with optional octaves.
export function noise(seed: number) {
  const corner = (x: number, y: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const single = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    return lerp(
      lerp(corner(ix, iy), corner(ix + 1, iy), u),
      lerp(corner(ix, iy + 1), corner(ix + 1, iy + 1), u),
      v,
    );
  };
  return (x: number, y: number, octaves = 1) => {
    let sum = 0;
    let scale = 1;
    let total = 0;
    for (let i = 0; i < octaves; i++) {
      sum += single(x / scale, y / scale) * scale;
      total += scale;
      scale /= 2;
    }
    return sum / total;
  };
}

/* Motion and drawing */

const reduced = "(prefers-reduced-motion: reduce)";
function watchMotion(notify: () => void) {
  const media = window.matchMedia(reduced);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}
// True only when both the section and the visitor allow animation.
export function useMotion(motion: boolean) {
  const still = useSyncExternalStore(
    watchMotion,
    () => window.matchMedia(reduced).matches,
    () => false,
  );
  return motion && !still;
}

export type Frame = {
  ctx: CanvasRenderingContext2D;
  /** Size in CSS pixels. The context is already scaled for the display. */
  w: number;
  h: number;
  dpr: number;
  /** Seconds of animation so far. It only advances while animating. */
  time: number;
  /** Seconds since the previous frame, or 0 for a still repaint. */
  dt: number;
  /** A resize cleared the bitmap, so accumulated drawing must start over. */
  fresh: boolean;
};
// One canvas lifecycle for every device: fit to the element, repaint after
// each render, and run a frame loop only while animating and on screen.
export function useCanvas(paint: (frame: Frame) => void, animate: boolean) {
  const ref = useRef<HTMLCanvasElement>(null);
  const state = useRef({ paint, time: 0, fresh: true, draw: (dt: number) => void dt });
  useEffect(() => {
    state.current.paint = paint;
  });
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const s = state.current;
    let w = 0;
    let h = 0;
    let dpr = 1;
    s.draw = (dt) => {
      if (!w || !h) return;
      s.time += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const fresh = s.fresh;
      s.fresh = false;
      s.paint({ ctx, w, h, dpr, time: s.time, dt, fresh });
    };
    const fit = () => {
      const box = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(box.width * dpr);
      const height = Math.round(box.height * dpr);
      if (!width || !height) return;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        s.fresh = true;
      }
      w = box.width;
      h = box.height;
      s.draw(0);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    fit();
    return () => {
      observer.disconnect();
      s.draw = () => {};
    };
  }, []);
  useEffect(() => {
    const canvas = ref.current;
    if (!animate || !canvas) return;
    let frame = 0;
    let last = 0;
    let seen = true;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (seen) state.current.draw(dt);
    };
    const watcher = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
    });
    watcher.observe(canvas);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
    };
  }, [animate]);
  useEffect(() => {
    if (!animate) state.current.draw(0);
  });
  const redraw = useCallback(() => state.current.draw(0), []);
  // Accumulating devices call this when their model changes underneath them.
  const restart = useCallback(() => {
    state.current.fresh = true;
    state.current.draw(0);
  }, []);
  return { ref, redraw, restart };
}
// A small pixel buffer for fields computed per pixel. It is drawn scaled up
// to the canvas, which keeps per-frame work independent of the display size.
export type Raster = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  image: ImageData;
  pixels: Uint32Array;
};
export function raster(store: { current: Raster | null }, width: number, height: number, read = false) {
  const held = store.current;
  if (held && held.canvas.width === width && held.canvas.height === height) return held;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: read })!;
  const image = ctx.createImageData(width, height);
  return (store.current = { canvas, ctx, image, pixels: new Uint32Array(image.data.buffer) });
}
export function show({ ctx, w, h }: Frame, buffer: Raster) {
  buffer.ctx.putImageData(buffer.image, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(buffer.canvas, 0, 0, w, h);
}
// One opaque pixel in the byte order ImageData uses.
export function pixel(color: string) {
  const [r, g, b] = rgb(color);
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}
// A 256-step lookup table blended across evenly spaced colors.
export function ramp(stops: string[]) {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const at = (i / 255) * (stops.length - 1);
    const from = Math.min(stops.length - 2, Math.floor(at));
    table[i] = pixel(mix(stops[from], stops[from + 1], at - from));
  }
  return table;
}
// Advance component state once per animation frame while active.
export function useFrame(active: boolean, step: (dt: number) => void) {
  const latest = useRef(step);
  useEffect(() => {
    latest.current = step;
  });
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (last) latest.current(Math.min(0.05, (now - last) / 1000));
      last = now;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);
}
// Position of a pointer inside an element, as 0–1 fractions.
export function locate(event: { clientX: number; clientY: number }, element: Element) {
  const box = element.getBoundingClientRect();
  return {
    x: limit((event.clientX - box.left) / box.width, 0, 1),
    y: limit((event.clientY - box.top) / box.height, 0, 1),
  };
}
// The cell an arrow key leads to in a grid of buttons, or null at an edge.
export function neighbor(key: string, index: number, columns: number, count: number) {
  const steps: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -columns,
    ArrowDown: columns,
  };
  const step = steps[key];
  const column = index % columns;
  const next = index + (step ?? 0);
  const blocked = (step === -1 && !column) || (step === 1 && column === columns - 1);
  return !step || blocked || next < 0 || next >= count ? null : next;
}
// Width of an element, for layouts that change what they render. The ref may
// move to another element when a device swaps its stage.
export function useWidth<T extends Element>() {
  const [element, ref] = useState<T | null>(null);
  const [width, set] = useState(0);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => set(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [ref, width] as const;
}

/* Controls */

export function Slider({
  label,
  value,
  set,
  min = 0,
  max = 100,
  step = 1,
  text,
  say,
}: {
  label: string;
  value: number;
  set: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  text?: string;
  /** Read out in place of a visible value that is abbreviated. */
  say?: string;
}) {
  const shown = text ?? String(value);
  return (
    <label className="lab-slider">
      <span>
        {label}
        <b aria-hidden="true">{shown}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={say ?? shown}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
    </label>
  );
}
// Swatches that choose one ink. The choice wears a ring, so its color stays visible.
export function Inks({
  label,
  colors,
  active,
  select,
}: {
  label: string;
  colors: string[];
  active: number;
  select: (index: number) => void;
}) {
  const labels = names(colors);
  return (
    <div className="lab-inks" role="group" aria-label={label}>
      {colors.map((color, i) => (
        <button
          key={i}
          type="button"
          aria-label={labels[i]}
          aria-pressed={active === i}
          style={{ color }}
          onClick={() => select(i)}
        />
      ))}
    </div>
  );
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="lab-field">
      <small>{label}</small>
      {children}
    </div>
  );
}
// A point on the stage that moves by drag, touch or arrow keys. Enter and
// Space press it, Delete removes it. Only the handle blocks touch scrolling.
export function Handle({
  x,
  y,
  label,
  move,
  press,
  remove,
  shape,
  children,
}: {
  x: number;
  y: number;
  label: string;
  move: (x: number, y: number) => void;
  press?: () => void;
  remove?: () => void;
  shape?: "ring" | "dot" | "square";
  children?: ReactNode;
}) {
  const dragged = useRef(false);
  function drag(event: PointerEvent<HTMLButtonElement>) {
    const stage = event.currentTarget.parentElement;
    if (!stage || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const at = locate(event, stage);
    dragged.current = true;
    move(at.x, at.y);
  }
  function key(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 0.1 : 0.02;
    const turn: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (turn[event.key]) {
      event.preventDefault();
      move(limit(x + turn[event.key][0], 0, 1), limit(y + turn[event.key][1], 0, 1));
    } else if (remove && (event.key === "Delete" || event.key === "Backspace")) {
      event.preventDefault();
      remove();
    }
  }
  return (
    <button
      type="button"
      className="lab-handle"
      data-shape={shape ?? "ring"}
      style={{ left: x * 100 + "%", top: y * 100 + "%" }}
      aria-label={label}
      aria-roledescription="movable point"
      onPointerDown={(event) => {
        dragged.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={drag}
      onClick={() => {
        if (!dragged.current) press?.();
        dragged.current = false;
      }}
      onKeyDown={key}
    >
      {children}
    </button>
  );
}
export const percent = (value: number) => Math.round(value * 100) + "%";
