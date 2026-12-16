import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Dices, Droplets, Minus, Pause, Play, Plus, RotateCcw, StepForward } from "lucide-react";
import { Choices } from "../Collections";
import { limit } from "../extra/common";
import {
  Field,
  Handle,
  Slider,
  TAU,
  alpha,
  locate,
  mix,
  noise,
  percent,
  ramp,
  random,
  raster,
  show,
  useCanvas,
  useMotion,
  useScheme,
  type Raster,
  type Scheme,
  type View,
} from "./LabKit";

type Spot = { x: number; y: number };
const moved = (list: Spot[], index: number, x: number, y: number) =>
  list.map((spot, i) => (i === index ? { x, y } : spot));

/* Kaleidoscope */

const CELL = 512;
// Where each output pixel looks in the mirrored cell, or -1 outside the tube.
function mirrors(mode: string, count: number, width: number, height: number) {
  const map = new Int32Array(width * height);
  const radius = Math.min(width, height) / 2;
  const side = (2 / count) * (mode === "prism" ? 1.3 : 1);
  const root = Math.sqrt(3);
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      let x = (px - width / 2 + 0.5) / radius;
      let y = (py - height / 2 + 0.5) / radius;
      let u = 0;
      let v = 0;
      if (mode === "square") {
        // A triangle wave reflects every other tile.
        u = 1 - Math.abs(((((x / side) % 2) + 2) % 2) - 1);
        v = 1 - Math.abs(((((y / side) % 2) + 2) % 2) - 1);
      } else if (mode === "prism") {
        // Reflect across the three sides of one triangle until the point is inside it.
        x += side / 2;
        y += (side * root) / 6;
        for (let i = 0; i < 48; i++) {
          if (y < 0) y = -y;
          else if (root * x - y < 0) {
            const along = x / 2 + (y * root) / 2;
            x = along - x;
            y = along * root - y;
          } else if (root * (x - side) + y > 0) {
            const along = -(x - side) / 2 + (y * root) / 2;
            x = side - along - (x - side);
            y = along * root - y;
          } else break;
        }
        u = x / side;
        v = y / side;
      } else {
        const reach = Math.hypot(x, y);
        if (reach > 1) {
          map[py * width + px] = -1;
          continue;
        }
        const wedge = Math.PI / count;
        let angle = (((Math.atan2(y, x) + Math.PI / 2) % (2 * wedge)) + 2 * wedge) % (2 * wedge);
        if (angle > wedge) angle = 2 * wedge - angle;
        u = 0.5 + (reach * Math.cos(angle)) / 2;
        v = 0.5 + (reach * Math.sin(angle)) / 2;
      }
      const sx = limit(Math.round(u * (CELL - 1)), 0, CELL - 1);
      const sy = limit(Math.round(v * (CELL - 1)), 0, CELL - 1);
      map[py * width + px] = sy * CELL + sx;
    }
  }
  return map;
}
// Loose colored shards in the object chamber. Turning the tube tumbles them.
function chamber(ctx: CanvasRenderingContext2D, seed: number, turn: number, colors: Scheme) {
  const next = random(seed);
  ctx.globalAlpha = 1;
  ctx.fillStyle = colors.soft;
  ctx.fillRect(0, 0, CELL, CELL);
  for (let i = 0; i < 28; i++) {
    const [x, y, size, spin, pace, tone, shape] = [next(), next(), next(), next(), next(), next(), next()];
    const orbit = turn * (0.35 + pace) * (i % 2 ? 1 : -1);
    const dx = x - 0.5;
    const dy = y - 0.5;
    ctx.save();
    ctx.translate(
      CELL * (0.5 + dx * Math.cos(orbit) - dy * Math.sin(orbit)),
      CELL * (0.5 + dx * Math.sin(orbit) + dy * Math.cos(orbit)),
    );
    ctx.rotate(turn * (spin - 0.5) * 5 + spin * TAU);
    const reach = CELL * (0.06 + size * 0.15);
    ctx.globalAlpha = 0.84;
    ctx.fillStyle = colors.hues[Math.floor(tone * 6)];
    ctx.strokeStyle = ctx.fillStyle;
    ctx.beginPath();
    if (shape < 0.3) {
      ctx.moveTo(0, -reach);
      ctx.lineTo(reach * 0.9, reach * 0.7);
      ctx.lineTo(-reach * 0.9, reach * 0.7);
      ctx.fill();
    } else if (shape < 0.55) {
      ctx.fillRect(-reach, -reach * 0.28, reach * 2, reach * 0.56);
    } else if (shape < 0.8) {
      ctx.arc(0, 0, reach * 0.6, 0, TAU);
      ctx.fill();
    } else {
      ctx.lineWidth = reach * 0.3;
      ctx.arc(0, 0, reach * 0.7, 0, Math.PI * 1.3);
      ctx.stroke();
    }
    ctx.restore();
  }
}
export function Kaleidoscope(props: View) {
  const { mode } = props;
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [count, setCount] = useState(6);
  const [turn, setTurn] = useState(40);
  const [seed, setSeed] = useState(11);
  const [turning, setTurning] = useState(true);
  const cell = useRef<Raster | null>(null);
  const view = useRef<Raster | null>(null);
  const folds = useRef({ key: "", map: new Int32Array(0) });
  const grab = useRef(0);
  const sides = mode === "wedge" ? Math.max(count, 3) : Math.min(count, 6);
  const { ref } = useCanvas((frame) => {
    const { ctx, w, h, dpr, time } = frame;
    const fit = Math.min(dpr, 520 / Math.max(w, h));
    const width = Math.max(40, Math.round(w * fit));
    const height = Math.max(40, Math.round(h * fit));
    const key = [mode, sides, width, height].join();
    if (folds.current.key !== key) folds.current = { key, map: mirrors(mode, sides, width, height) };
    const source = raster(cell, CELL, CELL, true);
    chamber(source.ctx, seed, (turn * Math.PI) / 180 + (turning ? time * 0.3 : 0), colors);
    const from = new Uint32Array(source.ctx.getImageData(0, 0, CELL, CELL).data.buffer);
    const out = raster(view, width, height);
    const { map } = folds.current;
    for (let i = 0; i < map.length; i++) out.pixels[i] = map[i] < 0 ? 0 : from[map[i]];
    ctx.clearRect(0, 0, w, h);
    show(frame, out);
    if (mode === "wedge") {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, TAU);
      ctx.lineWidth = 2;
      ctx.strokeStyle = colors.ink;
      ctx.stroke();
    }
  }, animated && turning);
  function drag(event: PointerEvent<HTMLCanvasElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    setTurn((((turn + (event.clientX - grab.current) * 0.5) % 360) + 360) % 360);
    grab.current = event.clientX;
  }
  return (
    <div className="lab">
      <div className="lab-stage lab-turn">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            mode === "wedge"
              ? "Kaleidoscope with " + sides * 2 + " mirrored wedges"
              : "Kaleidoscope tiled by " +
                (mode === "prism" ? "three mirrors in a triangle" : "four mirrors in a square")
          }
          onPointerDown={(event) => {
            grab.current = event.clientX;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={drag}
        />
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider
            label={mode === "wedge" ? "Mirrors" : "Repeats"}
            value={sides}
            set={setCount}
            min={mode === "wedge" ? 3 : 2}
            max={mode === "wedge" ? 12 : 6}
          />
          <Slider
            label="Turn"
            value={Math.round(turn)}
            set={setTurn}
            max={360}
            text={Math.round(turn) + "°"}
          />
        </div>
        <div className="fx-actions">
          {animated && (
            <button aria-pressed={turning} onClick={() => setTurning(!turning)}>
              {turning ? <Pause size={16} /> : <Play size={16} />}
              Keep turning
            </button>
          )}
          <button onClick={() => setSeed(seed + 1)}>
            <Dices size={16} />
            New shards
          </button>
        </div>
        <p className="lab-note">
          Drag across the view or move Turn to tumble the shards between the mirrors.
        </p>
      </div>
    </div>
  );
}

/* Particle attractor */

type Swarm = {
  key: string;
  next: () => number;
  x: Float32Array;
  y: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
};
const jong = [
  [-2, -2, -1.2, 2],
  [1.4, -2.3, 2.4, -2.1],
  [2.01, -2.53, 1.61, -0.33],
  [-2.7, -0.09, -0.86, -2.2],
  [-0.83, -1.64, 1.66, -0.94],
  [1.64, 1.9, 0.32, 1.53],
];
// The square that holds the figure a set of terms settles into.
function extent([a, b, c, d]: number[]) {
  let x = 0.1;
  let y = 0.1;
  const box = [2, 2, -2, -2];
  for (let i = 0; i < 5000; i++) {
    const nx = Math.sin(a * y) - Math.cos(b * x);
    y = Math.sin(c * x) - Math.cos(d * y);
    x = nx;
    if (i < 20) continue;
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  }
  const span = Math.max(box[2] - box[0], box[3] - box[1], 0.4) * 1.12;
  return { left: (box[0] + box[2] - span) / 2, top: (box[1] + box[3] - span) / 2, span };
}
function Strange(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [terms, setTerms] = useState(jong[2]);
  const [drift, setDrift] = useState(false);
  const image = useRef<Raster | null>(null);
  const tally = useRef(new Uint32Array(0));
  const view = useMemo(() => extent(terms), [terms]);
  const { ref } = useCanvas(({ ctx, w, h, dpr, time }) => {
    const moving = animated && drift;
    const size = Math.min(w, h);
    const grid = limit(Math.round(size * dpr * 0.8), 220, 520);
    const out = raster(image, grid, grid);
    if (tally.current.length !== grid * grid) tally.current = new Uint32Array(grid * grid);
    const counts = tally.current.fill(0);
    const [a, b, c, d] = moving
      ? [terms[0] + Math.sin(time * 0.31) * 0.25, terms[1], terms[2] + Math.cos(time * 0.23) * 0.25, terms[3]]
      : terms;
    const scale = grid / view.span;
    let x = 0.1;
    let y = 0.1;
    let peak = 1;
    // Each point only decides where the next one lands. Density is the picture.
    for (let i = 0; i < (moving ? 110000 : 360000); i++) {
      const nx = Math.sin(a * y) - Math.cos(b * x);
      y = Math.sin(c * x) - Math.cos(d * y);
      x = nx;
      const column = Math.floor((x - view.left) * scale);
      const row = Math.floor((y - view.top) * scale);
      if (column < 0 || row < 0 || column >= grid || row >= grid) continue;
      if (++counts[row * grid + column] > peak) peak = counts[row * grid + column];
    }
    const table = ramp([colors.soft, mix(colors.soft, colors.strong, 0.55), colors.strong, colors.hues[1]]);
    const tone = 255 / Math.log(peak + 1);
    for (let i = 0; i < counts.length; i++) out.pixels[i] = table[Math.round(Math.log(counts[i] + 1) * tone)];
    ctx.clearRect(0, 0, w, h);
    out.ctx.putImageData(out.image, 0, 0);
    ctx.drawImage(out.canvas, (w - size) / 2, (h - size) / 2, size, size);
  }, animated && drift);
  const names = ["a", "b", "c", "d"];
  return (
    <div className="lab">
      <div className="lab-stage">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            "Strange attractor density for " + terms.map((n, i) => names[i] + " " + n.toFixed(2)).join(", ")
          }
        />
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          {names.map((name, i) => (
            <Slider
              key={name}
              label={"Term " + name}
              value={terms[i]}
              set={(n) => setTerms(terms.map((old, j) => (j === i ? n : old)))}
              min={-3}
              max={3}
              step={0.01}
              text={terms[i].toFixed(2)}
            />
          ))}
        </div>
        <div className="fx-actions">
          <button onClick={() => setTerms(jong[(jong.indexOf(terms) + 1) % jong.length])}>
            <StepForward size={16} />
            Next shape
          </button>
          {animated && (
            <button aria-pressed={drift} onClick={() => setDrift(!drift)}>
              {drift ? <Pause size={16} /> : <Play size={16} />}
              Drift
            </button>
          )}
        </div>
        <p className="lab-note">
          x′ = sin(a·y) − cos(b·x), y′ = sin(c·x) − cos(d·y), repeated several hundred thousand times.
        </p>
      </div>
    </div>
  );
}
function Swarming(props: View) {
  const flow = props.mode === "flow";
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [wells, setWells] = useState<Spot[]>([
    { x: 0.36, y: 0.44 },
    { x: 0.68, y: 0.6 },
  ]);
  const [pull, setPull] = useState(50);
  const [trail, setTrail] = useState(70);
  const [grain, setGrain] = useState(40);
  const [seed, setSeed] = useState(3);
  const swarm = useRef<Swarm | null>(null);
  const { ref, restart } = useCanvas(({ ctx, w, h, time, dt, fresh }) => {
    const count = (w < 420 ? 420 : 760) + (flow ? 420 : 0);
    const wide = w / h;
    const still = !animated;
    const field = noise(seed);
    const gravity = (4 + pull * 0.26) / 1e6;
    const key = [flow, seed, count].join();
    const place = (i: number, data: Swarm) => {
      if (flow || !wells.length) {
        data.x[i] = data.next() * wide;
        data.y[i] = data.next();
        data.vx[i] = data.vy[i] = 0;
        return;
      }
      // Start each particle on a near-circular orbit around one of the wells.
      const well = wells[i % wells.length];
      const reach = 0.05 + data.next() * 0.3;
      const angle = data.next() * TAU;
      const speed = Math.sqrt(gravity / reach) * (0.75 + data.next() * 0.4) * (i % 2 ? -1 : 1);
      data.x[i] = well.x * wide + Math.cos(angle) * reach;
      data.y[i] = well.y + Math.sin(angle) * reach;
      data.vx[i] = -Math.sin(angle) * speed;
      data.vy[i] = Math.cos(angle) * speed;
    };
    // A still picture restarts from the same particles every time, so a
    // repaint shows the same long exposure rather than a new accident.
    let s = swarm.current;
    if (!s || s.key !== key || still) {
      s = swarm.current = {
        key,
        next: random(seed * 977 + 5),
        x: new Float32Array(count),
        y: new Float32Array(count),
        vx: new Float32Array(count),
        vy: new Float32Array(count),
      };
      for (let i = 0; i < count; i++) place(i, s);
    }
    ctx.fillStyle = fresh || still ? colors.soft : alpha(colors.soft, 0.34 - (trail / 100) * 0.28);
    ctx.fillRect(0, 0, w, h);
    const inks = [colors.strong, colors.hues[1], colors.hues[2]];
    const rounds = still ? (flow ? 170 : 210) : 1;
    const pace = still ? 1 : limit(dt * 60, 0.25, 2);
    const hold = Math.pow(0.9, pace);
    const zoom = 1.5 + (grain / 100) * 5;
    ctx.lineWidth = still ? 0.8 : 1.15;
    ctx.lineCap = "round";
    ctx.globalAlpha = still ? 0.2 : 0.9;
    for (let round = 0; round < rounds; round++) {
      for (let tone = 0; tone < 3; tone++) {
        ctx.strokeStyle = inks[tone];
        ctx.beginPath();
        for (let i = tone; i < count; i += 3) {
          const fromX = s.x[i];
          const fromY = s.y[i];
          if (flow) {
            const angle = field(fromX * zoom, fromY * zoom + time * 0.04, 2) * TAU * 2.4;
            s.vx[i] = s.vx[i] * hold + Math.cos(angle) * 0.0006 * pace;
            s.vy[i] = s.vy[i] * hold + Math.sin(angle) * 0.0006 * pace;
          } else {
            for (const well of wells) {
              const dx = well.x * wide - fromX;
              const dy = well.y - fromY;
              const reach = dx * dx + dy * dy + 0.0016;
              const force = (gravity * pace) / (reach * Math.sqrt(reach));
              s.vx[i] += dx * force;
              s.vy[i] += dy * force;
            }
          }
          s.x[i] += s.vx[i] * pace;
          s.y[i] += s.vy[i] * pace;
          const lost = s.x[i] < -0.3 || s.x[i] > wide + 0.3 || s.y[i] < -0.3 || s.y[i] > 1.3;
          if (lost || (flow && s.next() < 0.01 * pace)) place(i, s);
          else {
            ctx.moveTo(fromX * h, fromY * h);
            ctx.lineTo(s.x[i] * h, s.y[i] * h);
          }
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }, animated);
  return (
    <div className="lab">
      <div
        className="lab-stage"
        role="group"
        aria-label={flow ? "Particles following a flow field" : "Particles orbiting gravity wells"}
      >
        <canvas
          ref={ref}
          role="img"
          aria-label={
            flow ? "Trails combed by a turbulent flow" : "Trails circling " + wells.length + " wells"
          }
          onClick={(event) => {
            if (flow || wells.length >= 4) return;
            setWells([...wells, locate(event, event.currentTarget)]);
            restart();
          }}
        />
        {!flow &&
          wells.map((well, i) => (
            <Handle
              key={i}
              x={well.x}
              y={well.y}
              label={"Well " + (i + 1) + ", " + percent(well.x) + " across, " + percent(well.y) + " down"}
              move={(x, y) => setWells(moved(wells, i, x, y))}
              remove={wells.length > 1 ? () => setWells(wells.filter((_, j) => j !== i)) : undefined}
            >
              {i + 1}
            </Handle>
          ))}
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          {flow ? (
            <Slider label="Turbulence" value={grain} set={setGrain} text={grain + "%"} />
          ) : (
            <Slider label="Gravity" value={pull} set={setPull} min={5} text={pull + "%"} />
          )}
          {animated && <Slider label="Trail length" value={trail} set={setTrail} text={trail + "%"} />}
        </div>
        <div className="fx-actions">
          {!flow && (
            <button
              disabled={wells.length >= 4}
              onClick={() => {
                setWells([...wells, { x: 0.2 + 0.2 * wells.length, y: 0.28 + 0.14 * wells.length }]);
                restart();
              }}
            >
              <Plus size={16} />
              Add well
            </button>
          )}
          {!flow && (
            <button disabled={wells.length <= 1} onClick={() => setWells(wells.slice(0, -1))}>
              <Minus size={16} />
              Remove well
            </button>
          )}
          <button
            onClick={() => {
              setSeed(seed + 1);
              restart();
            }}
          >
            <RotateCcw size={16} />
            {flow ? "New field" : "Scatter again"}
          </button>
        </div>
        <p className="lab-note">
          {flow
            ? "Each particle steers by the smooth noise under it, so neighbors travel together."
            : "Drag a numbered well, or focus it and use the arrow keys. Click the field to add up to four."}
        </p>
      </div>
    </div>
  );
}
export function Attractor(props: View) {
  return props.mode === "strange" ? <Strange {...props} /> : <Swarming {...props} />;
}

/* Moire */

export function Moire(props: View) {
  const { mode } = props;
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [pitch, setPitch] = useState(10);
  const [twist, setTwist] = useState(6);
  const [stretch, setStretch] = useState(4);
  const [at, setAt] = useState<Spot>({ x: 0.56, y: 0.47 });
  const [drifting, setDrifting] = useState(true);
  const { ref } = useCanvas(({ ctx, w, h, time }) => {
    ctx.clearRect(0, 0, w, h);
    const reach = Math.hypot(w, h);
    const sway = animated && drifting ? time : 0;
    const screen = (x: number, y: number, turn: number, gap: number, ink: string) => {
      const angle = (turn * Math.PI) / 180;
      ctx.beginPath();
      if (mode === "dots") {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const rise = (gap * Math.sqrt(3)) / 2;
        const rows = Math.ceil(reach / rise);
        const columns = Math.ceil(reach / gap);
        for (let row = -rows; row <= rows; row++) {
          for (let column = -columns; column <= columns; column++) {
            const dx = (column + (row % 2 ? 0.5 : 0)) * gap;
            const dotX = x + dx * cos - row * rise * sin;
            const dotY = y + dx * sin + row * rise * cos;
            if (dotX < -gap || dotY < -gap || dotX > w + gap || dotY > h + gap) continue;
            ctx.moveTo(dotX + gap * 0.27, dotY);
            ctx.arc(dotX, dotY, gap * 0.27, 0, TAU);
          }
        }
        ctx.fillStyle = ink;
        ctx.fill();
        return;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      if (mode === "rings") {
        for (let r = gap / 2; r < reach; r += gap) {
          ctx.moveTo(r, 0);
          ctx.arc(0, 0, r, 0, TAU);
        }
      } else {
        for (let line = -reach; line < reach; line += gap) {
          ctx.moveTo(line, -reach);
          ctx.lineTo(line, reach);
        }
      }
      ctx.lineWidth = gap * 0.42;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.restore();
    };
    const gap = mode === "dots" ? pitch * 1.5 : pitch;
    screen(w * 0.45, h * 0.52, 0, gap, colors.ink);
    screen(
      at.x * w + Math.sin(sway * 0.5) * pitch * 1.6,
      at.y * h + Math.cos(sway * 0.37) * pitch * 1.6,
      (mode === "rings" ? 0 : twist) + Math.sin(sway * 0.21) * 1.5,
      gap * (1 + stretch / 100),
      colors.strong,
    );
  }, animated && drifting);
  return (
    <div className="lab">
      <div className="lab-stage" role="group" aria-label={"Two overlapping screens of " + mode}>
        <canvas ref={ref} role="img" aria-label={"Moire fringes between two screens of " + mode} />
        <Handle
          x={at.x}
          y={at.y}
          label={"Top screen, " + percent(at.x) + " across, " + percent(at.y) + " down"}
          move={(x, y) => setAt({ x, y })}
        />
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider label="Spacing" value={pitch} set={setPitch} min={6} max={22} text={pitch + " px"} />
          {mode !== "rings" && (
            <Slider label="Twist" value={twist} set={setTwist} min={-30} max={30} text={twist + "°"} />
          )}
          <Slider label="Stretch" value={stretch} set={setStretch} max={20} text={stretch + "%"} />
        </div>
        <div className="fx-actions">
          {animated && (
            <button aria-pressed={drifting} onClick={() => setDrifting(!drifting)}>
              {drifting ? <Pause size={16} /> : <Play size={16} />}
              Drift
            </button>
          )}
          <button
            onClick={() => {
              setAt({ x: 0.45, y: 0.52 });
              setTwist(0);
              setStretch(0);
            }}
          >
            <RotateCcw size={16} />
            Align screens
          </button>
        </div>
        <p className="lab-note">
          Neither screen contains the large bands. They appear where the two fall in and out of step.
        </p>
      </div>
    </div>
  );
}

/* Halftone */

// Brightness from 0 to 1 of a procedural subject lit from one direction.
// Positions are in stage heights, measured from the middle of the stage.
function subject(name: string, seed: (x: number, y: number, octaves?: number) => number) {
  return (x: number, y: number, light: number) => {
    const lx = Math.cos(light);
    const ly = Math.sin(light);
    if (name === "waves") {
      const reach = Math.hypot(x - lx * 0.2, y - ly * 0.2);
      return 0.5 + 0.5 * Math.sin(reach * 30) * Math.exp(-reach * 1.5);
    }
    if (name === "clouds") {
      const lift = seed(x * 4 + lx * 0.4, y * 4 + ly * 0.4, 4);
      const lit = seed(x * 4 + lx * 0.5, y * 4 + ly * 0.5, 4);
      return limit(0.5 + (lift - 0.5) * 2.1 + (lit - lift) * 5, 0, 1);
    }
    const dx = x / 0.33;
    const dy = (y + 0.05) / 0.33;
    const inside = dx * dx + dy * dy;
    if (inside < 1) {
      const facing = (dx * lx + dy * ly) * 0.72 + Math.sqrt(1 - inside) * 0.69;
      return 0.14 + 0.86 * Math.pow(limit(facing, 0, 1), 0.85);
    }
    // A wall behind the ball, and a floor that takes its shadow.
    if (y < 0.15) return 0.88 - (y + 0.5) * 0.14;
    const sx = (x + lx * 0.24) / 0.4;
    const sy = (y - 0.29) / 0.07;
    return (0.62 + (y - 0.15) * 0.5) * (1 - 0.66 * Math.exp(-(sx * sx + sy * sy) * 1.3));
  };
}
export function Halftone(props: View) {
  const { mode } = props;
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [name, setName] = useState("sphere");
  const [cell, setCell] = useState(11);
  const [tilt, setTilt] = useState(mode === "lines" ? 20 : 45);
  const [light, setLight] = useState(215);
  const [orbit, setOrbit] = useState(false);
  const { ref } = useCanvas(({ ctx, w, h, time }) => {
    ctx.clearRect(0, 0, w, h);
    const tone = subject(name, noise(4));
    const reach = Math.hypot(w, h) / 2;
    const steps = Math.ceil(reach / cell) + 1;
    const from = ((light + (animated && orbit ? time * 40 : 0)) * Math.PI) / 180;
    // On dark paper the ink is light, so marks grow with brightness instead.
    const depth = (x: number, y: number) => {
      if (x < 0 || y < 0 || x > w || y > h) return 0;
      const value = tone((x - w / 2) / h, (y - h / 2) / h, from);
      return colors.dark ? value : 1 - value;
    };
    // A tritone gives light tones one ink and stacks the others as tones deepen.
    const plates =
      mode === "rosette"
        ? [
            { turn: tilt + 30, ink: colors.hues[3], start: 0, curve: 0.75 },
            { turn: tilt - 30, ink: colors.hues[1], start: 0.3, curve: 1 },
            { turn: tilt, ink: colors.strong, start: 0.58, curve: 1.2 },
          ]
        : [{ turn: tilt, ink: colors.ink, start: 0, curve: 1 }];
    ctx.globalCompositeOperation = mode === "rosette" ? (colors.dark ? "screen" : "multiply") : "source-over";
    for (const plate of plates) {
      const cos = Math.cos((plate.turn * Math.PI) / 180);
      const sin = Math.sin((plate.turn * Math.PI) / 180);
      const spot = (column: number, row: number) => [
        w / 2 + column * cell * cos - row * cell * sin,
        h / 2 + column * cell * sin + row * cell * cos,
      ];
      const cover = (x: number, y: number) =>
        Math.pow(Math.max(0, (depth(x, y) - plate.start) / (1 - plate.start)), plate.curve);
      ctx.fillStyle = plate.ink;
      ctx.beginPath();
      for (let row = -steps; row <= steps; row++) {
        if (mode === "lines") {
          // One ribbon per row: out along one edge and back along the other.
          const upper: number[][] = [];
          const lower: number[][] = [];
          for (let column = -steps; column <= steps; column += 0.34) {
            const [x, y] = spot(column, row);
            const half = cell * 0.5 * cover(x, y);
            upper.push([x - sin * half, y + cos * half]);
            lower.push([x + sin * half, y - cos * half]);
          }
          ctx.moveTo(upper[0][0], upper[0][1]);
          for (const [x, y] of upper) ctx.lineTo(x, y);
          for (const [x, y] of lower.reverse()) ctx.lineTo(x, y);
          ctx.closePath();
          continue;
        }
        for (let column = -steps; column <= steps; column++) {
          const [x, y] = spot(column, row);
          const radius = cell * 0.72 * Math.sqrt(cover(x, y));
          if (radius < 0.35) continue;
          ctx.moveTo(x + radius, y);
          ctx.arc(x, y, radius, 0, TAU);
        }
      }
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }, animated && orbit);
  return (
    <div className="lab">
      <div className="lab-stage lab-wide lab-sheet">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            "A " +
            (name === "sphere" ? "lit ball" : name === "waves" ? "pool of ripples" : "bank of clouds") +
            " printed in halftone " +
            (mode === "rosette" ? "with three overlapping screens" : mode)
          }
        />
      </div>
      <div className="fx-panel lab-console">
        <Field label="Subject">
          <Choices label="Subject" labels={["sphere", "waves", "clouds"]} active={name} select={setName} />
        </Field>
        <div className="lab-sliders">
          <Slider label="Screen size" value={cell} set={setCell} min={6} max={24} text={cell + " px"} />
          <Slider label="Screen angle" value={tilt} set={setTilt} max={90} text={tilt + "°"} />
          <Slider label="Light from" value={light} set={setLight} max={360} step={5} text={light + "°"} />
        </div>
        <div className="fx-actions">
          {animated && (
            <button aria-pressed={orbit} onClick={() => setOrbit(!orbit)}>
              {orbit ? <Pause size={16} /> : <Play size={16} />}
              Circle the light
            </button>
          )}
        </div>
        <p className="lab-note">
          {mode === "rosette"
            ? "Three inks on screens turned 30° apart. Light tones take one ink and shadows stack all three."
            : "One ink only. Tone comes from how much of each cell the " +
              (mode === "lines" ? "line" : "dot") +
              " covers."}
        </p>
      </div>
    </div>
  );
}

/* Ripple tank */

const TANK = [176, 132];
type Waves = { key: string; a: Float32Array; b: Float32Array };
function Tank(props: View) {
  const slits = props.mode === "slits";
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [sources, setSources] = useState<Spot[]>([
    { x: 0.36, y: 0.5 },
    { x: 0.64, y: 0.5 },
  ]);
  const [length, setLength] = useState(12);
  const [gaps, setGaps] = useState(2);
  const [spread, setSpread] = useState(30);
  const [phase, setPhase] = useState(0);
  const [view, setView] = useState("waves");
  const [running, setRunning] = useState(true);
  const image = useRef<Raster | null>(null);
  const waves = useRef<Waves>({ key: "", a: new Float32Array(0), b: new Float32Array(0) });
  const [width, height] = TANK;
  const wall = Math.round(width * 0.26);
  // Centers of the openings, spaced evenly about the middle of the wall.
  const openings = Array.from(
    { length: gaps },
    (_, i) => height / 2 + (i - (gaps - 1) / 2) * (spread / 100) * height,
  );
  const { ref } = useCanvas(
    (frame) => {
      const { ctx, w, h, time } = frame;
      const out = raster(image, width, height);
      const wave = TAU / length;
      const points = slits
        ? openings.flatMap((y) => [-2, -1, 0, 1, 2].map((offset) => ({ x: wall, y: y + offset })))
        : sources.map((s) => ({ x: s.x * width, y: s.y * height }));
      const key = JSON.stringify([slits, points, length]);
      // Each source contributes sin(kr - wt). Splitting that into two fixed
      // fields leaves only a rotation to do per frame.
      if (waves.current.key !== key) {
        const a = new Float32Array(width * height);
        const b = new Float32Array(width * height);
        const gain = 2.4 / Math.sqrt(points.length);
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const i = y * width + x;
            if (slits && x < wall) {
              a[i] = Math.sin(wave * (x - wall)) * 0.8;
              b[i] = Math.cos(wave * (x - wall)) * 0.8;
              continue;
            }
            for (const point of points) {
              const reach = Math.hypot(x - point.x, y - point.y);
              const fade = gain / Math.sqrt(reach + 3);
              a[i] += Math.sin(wave * reach) * fade;
              b[i] += Math.cos(wave * reach) * fade;
            }
          }
        }
        waves.current = { key, a, b };
      }
      const { a, b } = waves.current;
      const turn = (phase * Math.PI) / 180 + (animated && running ? time * 5 : 0);
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const steady = view === "strength";
      const table = steady
        ? ramp([colors.soft, colors.wash, colors.strong])
        : ramp([mix(colors.soft, colors.ink, 0.5), colors.soft, colors.strong]);
      for (let i = 0; i < a.length; i++) {
        const value = steady ? Math.hypot(a[i], b[i]) * 1.4 - 1 : a[i] * cos - b[i] * sin;
        out.pixels[i] = table[Math.round(limit(value * 0.5 + 0.5, 0, 1) * 255)];
      }
      show(frame, out);
      if (!slits) return;
      // The wall, then the brightness arriving at the far side of the tank.
      const scale = h / height;
      ctx.fillStyle = colors.ink;
      let top = 0;
      for (const y of [...openings, height + 3]) {
        ctx.fillRect(
          (wall - 1.5) * (w / width),
          top * scale,
          3 * (w / width),
          Math.max(0, y - 2.5 - top) * scale,
        );
        top = y + 2.5;
      }
      ctx.fillStyle = colors.accent;
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w, 0);
      for (let y = 0; y < height; y++) {
        const i = y * width + width - 2;
        ctx.lineTo(w - Math.min(1, Math.hypot(a[i], b[i]) * 0.9) * w * 0.13, (y + 0.5) * scale);
      }
      ctx.lineTo(w, h);
      ctx.fill();
      ctx.stroke();
    },
    animated && running && view === "waves",
  );
  return (
    <div className="lab">
      <div className="lab-stage lab-wide" role="group" aria-label="Ripple tank">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            slits
              ? "Waves passing " + gaps + (gaps === 1 ? " slit" : " slits") + " and spreading into bands"
              : "Rings from " + sources.length + " sources crossing into bands of calm and motion"
          }
        />
        {!slits &&
          sources.map((source, i) => (
            <Handle
              key={i}
              x={source.x}
              y={source.y}
              label={
                "Source " + (i + 1) + ", " + percent(source.x) + " across, " + percent(source.y) + " down"
              }
              move={(x, y) => setSources(moved(sources, i, x, y))}
              remove={sources.length > 1 ? () => setSources(sources.filter((_, j) => j !== i)) : undefined}
            >
              {i + 1}
            </Handle>
          ))}
      </div>
      <div className="fx-panel lab-console">
        <Field label="Show">
          <Choices label="Display" labels={["waves", "strength"]} active={view} select={setView} />
        </Field>
        <div className="lab-sliders">
          <Slider label="Wavelength" value={length} set={setLength} min={6} max={28} />
          {slits && <Slider label="Slits" value={gaps} set={setGaps} min={1} max={3} />}
          {slits && gaps > 1 && (
            <Slider
              label="Slit spacing"
              value={spread}
              set={setSpread}
              min={8}
              max={40}
              text={spread + "%"}
            />
          )}
          {view === "waves" && !(animated && running) && (
            <Slider label="Moment" value={phase} set={setPhase} max={360} step={10} text={phase + "°"} />
          )}
        </div>
        <div className="fx-actions">
          {animated && view === "waves" && (
            <button aria-pressed={running} onClick={() => setRunning(!running)}>
              {running ? <Pause size={16} /> : <Play size={16} />}
              Run
            </button>
          )}
          {!slits && (
            <button
              disabled={sources.length >= 4}
              onClick={() => setSources([...sources, { x: 0.5, y: 0.22 + 0.18 * sources.length }])}
            >
              <Plus size={16} />
              Add source
            </button>
          )}
          {!slits && (
            <button disabled={sources.length <= 1} onClick={() => setSources(sources.slice(0, -1))}>
              <Minus size={16} />
              Remove source
            </button>
          )}
        </div>
        <p className="lab-note">
          {slits
            ? "Each opening acts as a new source. The curve on the right shows where the crossing waves add up."
            : "Where a crest meets a trough the water stays flat. Strength shows those calm lines at a glance."}
        </p>
      </div>
    </div>
  );
}
// A real wave simulation: each cell is pulled toward the average of its neighbors.
function Pond(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [calm, setCalm] = useState(40);
  const [rain, setRain] = useState(true);
  const [drops, setDrops] = useState(3);
  const image = useRef<Raster | null>(null);
  const [width, height] = TANK;
  const water = useRef<{ level: Float32Array; speed: Float32Array } | null>(null);
  function pool() {
    if (water.current) return water.current;
    const fresh = { level: new Float32Array(width * height), speed: new Float32Array(width * height) };
    water.current = fresh;
    const next = random(21);
    for (let i = 0; i < 3; i++) drop(0.2 + next() * 0.6, 0.2 + next() * 0.6);
    advance(46, 0.4);
    return fresh;
  }
  function drop(x: number, y: number) {
    const { level } = pool();
    const cx = Math.round(x * (width - 1));
    const cy = Math.round(y * (height - 1));
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const px = cx + dx;
        const py = cy + dy;
        if (px > 0 && py > 0 && px < width - 1 && py < height - 1)
          level[py * width + px] -= 1.6 * Math.exp(-(dx * dx + dy * dy) / 5);
      }
    }
  }
  function advance(rounds: number, damping: number) {
    const { level, speed } = pool();
    const keep = 1 - 0.0008 - damping * 0.01;
    for (let round = 0; round < rounds; round++) {
      for (let y = 1; y < height - 1; y++) {
        for (let i = y * width + 1; i < (y + 1) * width - 1; i++) {
          speed[i] =
            (speed[i] +
              (level[i - 1] + level[i + 1] + level[i - width] + level[i + width] - 4 * level[i]) * 0.24) *
            keep;
        }
      }
      for (let i = 0; i < level.length; i++) level[i] += speed[i];
    }
  }
  const { ref, redraw } = useCanvas((frame) => {
    const { level } = pool();
    if (frame.dt) {
      if (rain && Math.random() < frame.dt * 1.4)
        drop(0.08 + Math.random() * 0.84, 0.08 + Math.random() * 0.84);
      advance(2, calm / 100);
    }
    const out = raster(image, width, height);
    const table = ramp([mix(colors.soft, colors.ink, 0.55), colors.soft, colors.strong]);
    // Shade by slope, as light catches the near side of each ripple.
    for (let i = 0; i < level.length; i++) {
      const slope = (level[i + 1] ?? 0) - (level[i - 1] ?? 0) + level[i] * 0.6;
      out.pixels[i] = table[Math.round(limit(slope * 2.1 + 0.5, 0, 1) * 255)];
    }
    show(frame, out);
  }, animated);
  function toss(x: number, y: number) {
    drop(x, y);
    if (!animated) advance(10, calm / 100);
    setDrops(drops + 1);
    redraw();
  }
  return (
    <div className="lab">
      <div className="lab-stage lab-wide lab-tap">
        <canvas
          ref={ref}
          role="img"
          aria-label={"Pond surface after " + drops + " drops. Ripples spread and bounce off the edges."}
          onClick={(event) => {
            const at = locate(event, event.currentTarget);
            toss(at.x, at.y);
          }}
        />
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider label="Stillness" value={calm} set={setCalm} text={calm + "%"} />
        </div>
        <div className="fx-actions">
          <button onClick={() => toss(0.1 + Math.random() * 0.8, 0.1 + Math.random() * 0.8)}>
            <Droplets size={16} />
            Drop a pebble
          </button>
          {animated ? (
            <button aria-pressed={rain} onClick={() => setRain(!rain)}>
              Rain
            </button>
          ) : (
            <button
              onClick={() => {
                advance(10, calm / 100);
                redraw();
              }}
            >
              <StepForward size={16} />
              Advance
            </button>
          )}
          <button
            onClick={() => {
              pool().level.fill(0);
              pool().speed.fill(0);
              setDrops(0);
              redraw();
            }}
          >
            <RotateCcw size={16} />
            Calm the water
          </button>
        </div>
        <p className="lab-note">Press anywhere on the water to drop a pebble. {drops} dropped so far.</p>
      </div>
    </div>
  );
}
export function Ripples(props: View) {
  return props.mode === "pond" ? <Pond {...props} /> : <Tank {...props} />;
}
