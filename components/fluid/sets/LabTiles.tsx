import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Dices, Pause, Play, Plus, RotateCcw, Sun } from "lucide-react";
import { Choices } from "../Collections";
import { limit } from "../extra/common";
import {
  Field,
  Handle,
  Slider,
  TAU,
  lerp,
  locate,
  mix,
  neighbor,
  noise,
  percent,
  pixel,
  ramp,
  random,
  raster,
  show,
  useCanvas,
  useFrame,
  useMotion,
  useScheme,
  type Raster,
  type View,
} from "./LabKit";

type Spot = { x: number; y: number };
const at = (p: Spot, scale = 100) => (p.x * scale).toFixed(2) + " " + (p.y * scale).toFixed(2);

/* Voronoi */

// Everything nearer to one seed than to any other, cut from the unit square
// one neighbor at a time.
function region(seeds: Spot[], index: number) {
  let shape: Spot[] = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];
  const home = seeds[index];
  for (let j = 0; j < seeds.length && shape.length; j++) {
    if (j === index) continue;
    const nx = seeds[j].x - home.x;
    const ny = seeds[j].y - home.y;
    const middle = (nx * (home.x + seeds[j].x) + ny * (home.y + seeds[j].y)) / 2;
    const beyond = (p: Spot) => nx * p.x + ny * p.y - middle;
    const kept: Spot[] = [];
    shape.forEach((p, k) => {
      const q = shape[(k + 1) % shape.length];
      const from = beyond(p);
      const to = beyond(q);
      if (from <= 0) kept.push(p);
      if ((from < 0 && to > 0) || (from > 0 && to < 0)) {
        const t = from / (from - to);
        kept.push({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) });
      }
    });
    shape = kept;
  }
  return shape;
}
function centroid(shape: Spot[]) {
  let area = 0;
  let x = 0;
  let y = 0;
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length];
    const cross = p.x * q.y - q.x * p.y;
    area += cross;
    x += (p.x + q.x) * cross;
    y += (p.y + q.y) * cross;
  });
  return area ? { x: x / (3 * area), y: y / (3 * area) } : shape[0];
}
type Seed = Spot & { hue: number; tone: number };
// The roomiest of a few random spots: the one farthest from every seed so
// far. Seeds placed this way never start on top of each other.
function apart(taken: Spot[], next: () => number): Spot {
  let best: Spot = { x: 0.5, y: 0.5 };
  let room = -1;
  for (let attempt = 0; attempt < 8; attempt++) {
    const spot = { x: 0.06 + next() * 0.88, y: 0.06 + next() * 0.88 };
    const near = Math.min(2, ...taken.map((other) => Math.hypot(other.x - spot.x, other.y - spot.y)));
    if (near > room) [best, room] = [spot, near];
  }
  return best;
}
function scatter(seed: number, count: number): Seed[] {
  const next = random(seed);
  const seeds: Seed[] = [];
  for (let i = 0; i < count; i++) seeds.push({ ...apart(seeds, next), hue: i % 6, tone: next() });
  return seeds;
}
function Glass(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [seeds, setSeeds] = useState(() => scatter(5, 14));
  const [lead, setLead] = useState(10);
  const [round, setRound] = useState(6);
  const [settling, setSettling] = useState(0);
  const cells = useMemo(() => seeds.map((_, i) => region(seeds, i)), [seeds]);
  // Lloyd relaxation: every seed moves toward the middle of its own cell.
  const relax = (amount: number) =>
    setSeeds((list) =>
      list.map((seed, i) => {
        const shape = region(list, i);
        const middle = shape.length > 2 ? centroid(shape) : seed;
        return { ...seed, x: lerp(seed.x, middle.x, amount), y: lerp(seed.y, middle.y, amount) };
      }),
    );
  useFrame(animated && settling > 0, (dt) => {
    relax(Math.min(1, dt * 3.5));
    setSettling((left) => Math.max(0, left - dt));
  });
  const add = (spot: Spot) =>
    setSeeds([...seeds, { ...spot, hue: (seeds.length * 5 + 2) % 6, tone: (seeds.length * 0.37) % 1 }]);
  return (
    <div className="lab">
      <div className="lab-stage lab-square" role="group" aria-label="Stained glass">
        <svg
          viewBox="0 0 100 100"
          role="img"
          aria-label={seeds.length + " panes. Each holds every point that is nearest to its seed."}
          onClick={(event) => {
            if (seeds.length < 24) add(locate(event, event.currentTarget));
          }}
        >
          <g className="lab-leaded" style={{ strokeWidth: lead / 10 }}>
            {cells.map((shape, i) => (
              <polygon
                key={i}
                points={shape.map((p) => at(p)).join(" ")}
                fill={mix(colors.hues[seeds[i].hue], colors.paper, seeds[i].tone * 0.5)}
              />
            ))}
          </g>
        </svg>
        {seeds.map((seed, i) => (
          <Handle
            key={i}
            x={seed.x}
            y={seed.y}
            shape="dot"
            label={"Seed " + (i + 1) + ", " + percent(seed.x) + " across, " + percent(seed.y) + " down"}
            move={(x, y) => setSeeds(seeds.map((old, j) => (j === i ? { ...old, x, y } : old)))}
            remove={seeds.length > 3 ? () => setSeeds(seeds.filter((_, j) => j !== i)) : undefined}
          />
        ))}
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider label="Lead" value={lead} set={setLead} min={2} max={26} />
        </div>
        <div className="fx-actions">
          <button
            disabled={seeds.length >= 24}
            onClick={() => add(apart(seeds, random(round * 31 + seeds.length)))}
          >
            <Plus size={16} />
            Add seed
          </button>
          <button onClick={() => (animated ? setSettling(1.4) : relax(1))}>Even out</button>
          <button
            onClick={() => {
              setSeeds(scatter(round, seeds.length));
              setRound(round + 1);
            }}
          >
            <Dices size={16} />
            Scatter
          </button>
        </div>
        <p className="lab-note">
          Drag a seed or move it with the arrow keys and its neighbors give way. Click the glass to add a
          pane, or press Delete on a seed to remove one.
        </p>
      </div>
    </div>
  );
}
// Delaunay triangles by insertion: each new point removes the triangles whose
// circle it falls inside, then fans out to the edge of the hole they leave.
function delaunay(points: Spot[]) {
  const all = [...points, { x: -20, y: -20 }, { x: 21, y: -20 }, { x: 0.5, y: 30 }];
  const count = points.length;
  const inside = (t: number[], p: Spot) => {
    const [a, b, c] = t.map((i) => all[i]);
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < 1e-12) return false;
    const [a2, b2, c2] = [a, b, c].map((v) => v.x * v.x + v.y * v.y);
    const ux = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
    const uy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
    return (p.x - ux) ** 2 + (p.y - uy) ** 2 < (a.x - ux) ** 2 + (a.y - uy) ** 2;
  };
  let triangles = [[count, count + 1, count + 2]];
  for (let i = 0; i < count; i++) {
    const rim = new Map<string, number[]>();
    const kept: number[][] = [];
    for (const t of triangles) {
      if (!inside(t, all[i])) {
        kept.push(t);
        continue;
      }
      // An edge shared by two removed triangles is inside the hole, not on its rim.
      for (let e = 0; e < 3; e++) {
        const edge = [t[e], t[(e + 1) % 3]];
        const name = Math.min(...edge) + "-" + Math.max(...edge);
        if (!rim.delete(name)) rim.set(name, edge);
      }
    }
    for (const [a, b] of rim.values()) kept.push([a, b, i]);
    triangles = kept;
  }
  return triangles.filter((t) => t.every((i) => i < count));
}
function Mesh(props: View) {
  const colors = useScheme(props);
  const [count, setCount] = useState(36);
  const [relief, setRelief] = useState(60);
  const [seed, setSeed] = useState(3);
  const [light, setLight] = useState<Spot>({ x: 0.24, y: 0.2 });
  const [edges, setEdges] = useState(false);
  const mesh = useMemo(() => {
    const next = random(seed * 53 + 1);
    const rim = [0, 0.25, 0.5, 0.75].flatMap((t) => [
      { x: t, y: 0 },
      { x: 1, y: t },
      { x: 1 - t, y: 1 },
      { x: 0, y: 1 - t },
    ]);
    const inner = Array.from({ length: count }, () => ({ x: 0.04 + next() * 0.92, y: 0.04 + next() * 0.92 }));
    const points = [...rim, ...inner];
    return { points, triangles: delaunay(points) };
  }, [count, seed]);
  const land = noise(seed + 11);
  const height = (p: Spot) => land(p.x * 2.4, p.y * 2.4, 3) * (relief / 100) * 0.7;
  const low = mix(colors.hues[0], colors.dark ? colors.paper : colors.ink, 0.72);
  const high = mix(colors.hues[0], colors.dark ? colors.ink : colors.paper, 0.82);
  // Flat shading: one normal for each facet, lit from the lamp above the sheet.
  function shade(corners: Spot[]) {
    const [a, b, c] = corners.map((p) => [p.x, p.y, height(p)]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (normal[2] < 0) normal = normal.map((n) => -n);
    const ray = [light.x - (a[0] + b[0] + c[0]) / 3, light.y - (a[1] + b[1] + c[1]) / 3, 0.42];
    const lit =
      (normal[0] * ray[0] + normal[1] * ray[1] + normal[2] * ray[2]) /
      (Math.hypot(...normal) * Math.hypot(...ray));
    const tone = limit(lit * 1.25 - 0.2, 0, 1);
    return tone < 0.5 ? mix(low, colors.hues[0], tone * 2) : mix(colors.hues[0], high, tone * 2 - 1);
  }
  return (
    <div className="lab">
      <div className="lab-stage lab-square" role="group" aria-label="Triangle mesh">
        <svg
          viewBox="0 0 100 100"
          role="img"
          aria-label={mesh.triangles.length + " facets folded from " + mesh.points.length + " points"}
        >
          <g className="lab-facets" data-edges={edges}>
            {mesh.triangles.map((triangle, i) => {
              const corners = triangle.map((n) => mesh.points[n]);
              const fill = shade(corners);
              return (
                <polygon key={i} points={corners.map((p) => at(p)).join(" ")} fill={fill} stroke={fill} />
              );
            })}
          </g>
        </svg>
        <Handle
          x={light.x}
          y={light.y}
          label={"Lamp, " + percent(light.x) + " across, " + percent(light.y) + " down"}
          move={(x, y) => setLight({ x, y })}
        >
          <Sun size={15} />
        </Handle>
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider label="Points" value={count} set={setCount} min={8} max={90} />
          <Slider label="Relief" value={relief} set={setRelief} text={relief + "%"} />
        </div>
        <div className="fx-actions">
          <button aria-pressed={edges} onClick={() => setEdges(!edges)}>
            Show edges
          </button>
          <button onClick={() => setSeed(seed + 1)}>
            <Dices size={16} />
            New sheet
          </button>
        </div>
        <p className="lab-note">
          The same seeds joined to their nearest neighbors make triangles. Move the lamp to change which
          facets catch the light.
        </p>
      </div>
    </div>
  );
}
const GRAIN = 230;
type Growth = { key: string; owner: Uint8Array; reach: Float32Array; seam: Uint8Array; far: number };
// For every pixel, the crystal that reaches it first and how long that takes.
function crystallize(seed: number, count: number, habit: string, key: string): Growth {
  const next = random(seed * 91 + 3);
  const spots = Array.from({ length: count }, () => [next(), next(), 0.6 + next() * 0.8]);
  const owner = new Uint8Array(GRAIN * GRAIN);
  const reach = new Float32Array(GRAIN * GRAIN);
  const seam = new Uint8Array(GRAIN * GRAIN);
  let far = 0;
  for (let y = 0; y < GRAIN; y++) {
    for (let x = 0; x < GRAIN; x++) {
      let first = Infinity;
      let second = Infinity;
      let winner = 0;
      for (let i = 0; i < count; i++) {
        const dx = Math.abs((x + 0.5) / GRAIN - spots[i][0]);
        const dy = Math.abs((y + 0.5) / GRAIN - spots[i][1]);
        const span =
          habit === "diamond" ? dx + dy : habit === "square" ? Math.max(dx, dy) : Math.hypot(dx, dy);
        const time = span / spots[i][2];
        if (time < first) {
          second = first;
          first = time;
          winner = i;
        } else if (time < second) second = time;
      }
      const i = y * GRAIN + x;
      owner[i] = winner;
      reach[i] = first;
      seam[i] = second - first < 0.007 ? 1 : 0;
      far = Math.max(far, first);
    }
  }
  return { key, owner, reach, seam, far };
}
function Crystal(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [count, setCount] = useState(16);
  const [habit, setHabit] = useState("round");
  const [rings, setRings] = useState(9);
  const [seed, setSeed] = useState(2);
  const [grown, setGrown] = useState(100);
  const [growing, setGrowing] = useState(true);
  const image = useRef<Raster | null>(null);
  const growth = useRef<Growth | null>(null);
  // The first growth starts part of the way in, so the stage is never bare.
  const began = useRef<number | null>(-2.4);
  const live = animated && growing;
  const { ref } = useCanvas((frame) => {
    const key = [seed, count, habit].join();
    if (growth.current?.key !== key) growth.current = crystallize(seed, count, habit, key);
    const { owner, reach, seam, far } = growth.current;
    began.current ??= frame.time;
    const age = live ? (frame.time - began.current) / 7 : grown / 100;
    if (live && age >= 1) {
      setGrowing(false);
      setGrown(100);
    }
    const front = Math.min(1, age) * far * 1.01;
    const out = raster(image, GRAIN, GRAIN);
    const bands = colors.hues.map((hue) => ramp([hue, mix(hue, colors.paper, 0.5), hue]));
    const empty = pixel(colors.soft);
    const line = pixel(colors.ink);
    const edge = pixel(mix(colors.soft, colors.ink, 0.6));
    for (let i = 0; i < reach.length; i++) {
      const time = reach[i];
      if (time > front) out.pixels[i] = empty;
      else if (seam[i]) out.pixels[i] = line;
      else if (front < far && time > front - 0.006) out.pixels[i] = edge;
      else out.pixels[i] = bands[owner[i] % 6][Math.floor(time * rings * 3 * 256) & 255];
    }
    show(frame, out);
  }, live);
  const regrow = () => {
    began.current = null;
    setGrowing(true);
  };
  return (
    <div className="lab">
      <div className="lab-stage">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            count + " crystals with " + habit + " faces, grown until they meet along straight seams"
          }
        />
      </div>
      <div className="fx-panel lab-console">
        <Field label="Crystal faces">
          <Choices
            label="Crystal faces"
            labels={["round", "diamond", "square"]}
            active={habit}
            select={setHabit}
          />
        </Field>
        <div className="lab-sliders">
          <Slider label="Crystals" value={count} set={setCount} min={4} max={36} />
          <Slider label="Rings" value={rings} set={setRings} min={2} max={20} />
          {!live && <Slider label="Growth" value={grown} set={setGrown} text={grown + "%"} />}
        </div>
        <div className="fx-actions">
          {animated && (
            <button onClick={regrow}>
              <Play size={16} />
              Grow again
            </button>
          )}
          <button onClick={() => setSeed(seed + 1)}>
            <Dices size={16} />
            Scatter
          </button>
        </div>
        <p className="lab-note">
          Each crystal spreads at its own pace and stops where it meets a neighbor. The rings record how far
          it had grown at each moment.
        </p>
      </div>
    </div>
  );
}
export function Voronoi(props: View) {
  if (props.mode === "mesh") return <Mesh {...props} />;
  return props.mode === "crystal" ? <Crystal {...props} /> : <Glass {...props} />;
}

/* Tessellation */

const ROW = 12;
const tiles: Record<string, string[]> = {
  // Each arc runs a hair past its tile, so no seam shows where two tiles meet.
  arcs: [
    "M5-.2V0A5 5 0 0 1 0 5H-.2M10.2 5H10A5 5 0 0 0 5 10V10.2",
    "M5-.2V0A5 5 0 0 0 10 5H10.2M-.2 5H0A5 5 0 0 1 5 10V10.2",
  ],
  bands: ["M5 0L0 5M10 5L5 10", "M5 0L10 5M0 5L5 10"],
  wedges: ["M0 0H10V10Z", "M10 0V10H0Z", "M10 10H0V0Z", "M0 10V0H10Z"],
};
const deal = (seed: number) => {
  const next = random(seed);
  return Array.from({ length: ROW * ROW }, () => Math.floor(next() * 4));
};
function Truchet() {
  const [style, setStyle] = useState("arcs");
  const [size, setSize] = useState(8);
  const [turns, setTurns] = useState(() => deal(4));
  const [round, setRound] = useState(5);
  const [spot, setSpot] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  const faces = tiles[style];
  const cursor = Math.min(spot, size * size - 1);
  // Tiles keep their place when the grid grows, so each sits in a 12-wide sheet.
  const slot = (i: number) => Math.floor(i / size) * ROW + (i % size);
  const arrange = (rule: (row: number, column: number) => number) =>
    setTurns(turns.map((_, i) => rule(Math.floor(i / ROW), i % ROW)));
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const next = neighbor(event.key, cursor, size, size * size);
    if (next === null) return;
    setSpot(next);
    grid.current?.querySelector<HTMLElement>(`[data-cell="${next}"]`)?.focus();
  }
  return (
    <div className="lab">
      <div className="lab-stage lab-sheet lab-square">
        <div
          ref={grid}
          className="lab-tiles"
          role="group"
          aria-label={size + " by " + size + " tiles. Press one to turn it."}
          data-style={style}
          style={{ "--cells": size } as CSSProperties}
          onKeyDown={keys}
        >
          {Array.from({ length: size * size }, (_, i) => {
            const face = turns[slot(i)] % faces.length;
            return (
              <button
                key={i}
                type="button"
                data-cell={i}
                tabIndex={i === cursor ? 0 : -1}
                aria-label={
                  "Row " +
                  (Math.floor(i / size) + 1) +
                  ", column " +
                  ((i % size) + 1) +
                  ", facing " +
                  (face + 1) +
                  " of " +
                  faces.length
                }
                onClick={() => {
                  setSpot(i);
                  setTurns(turns.map((turn, j) => (j === slot(i) ? turn + 1 : turn)));
                }}
              >
                <svg viewBox="0 0 10 10" aria-hidden="true">
                  <path d={faces[face]} />
                </svg>
              </button>
            );
          })}
        </div>
      </div>
      <div className="fx-panel lab-console">
        <Field label="Tile">
          <Choices label="Tile" labels={["arcs", "bands", "wedges"]} active={style} select={setStyle} />
        </Field>
        <div className="lab-sliders">
          <Slider label="Tiles across" value={size} set={setSize} min={3} max={ROW} />
        </div>
        <div className="fx-actions">
          <button
            onClick={() => {
              setTurns(deal(round));
              setRound(round + 1);
            }}
          >
            <Dices size={16} />
            Shuffle
          </button>
          <button onClick={() => arrange((row, column) => (row + column) % 2)}>Checker</button>
          <button onClick={() => arrange((row) => row % 2)}>Rows</button>
          <button onClick={() => arrange((row, column) => (row % 2 ? 3 - (column % 2) : column % 2))}>
            Pinwheel
          </button>
        </div>
        <p className="lab-note">
          One tile, turned. Press any tile to turn it, or move between tiles with the arrow keys and press
          Space.
        </p>
      </div>
    </div>
  );
}
// A smooth path through points, starting where the pen already is.
function thread(points: Spot[], smooth: boolean) {
  let path = "";
  for (let i = 1; i < points.length; i++) {
    const [before, from, to, after] = [i - 2, i - 1, i, i + 1].map(
      (n) => points[limit(n, 0, points.length - 1)],
    );
    path += smooth
      ? "C" +
        at({ x: from.x + (to.x - before.x) / 6, y: from.y + (to.y - before.y) / 6 }, 1) +
        " " +
        at({ x: to.x - (after.x - from.x) / 6, y: to.y - (after.y - from.y) / 6 }, 1) +
        " " +
        at(to, 1)
      : "L" + at(to, 1);
  }
  return path;
}
const bends: Record<string, number[][]> = {
  square: [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  waves: [
    [0, -0.2, 0, 0.2],
    [0.2, 0, -0.2, 0],
  ],
  teeth: [
    [0.12, -0.24, -0.12, -0.24],
    [-0.24, 0.12, -0.24, -0.12],
  ],
  birds: [
    [-0.1, -0.26, 0.04, 0.14],
    [0.2, -0.08, -0.16, 0.1],
  ],
};
function Interlock() {
  const [bend, setBend] = useState(bends.birds);
  const [size, setSize] = useState(4);
  const [smooth, setSmooth] = useState(true);
  const [round, setRound] = useState(2);
  const [top, left] = bend;
  // Opposite sides are the same line moved across the tile, so the outline of
  // one tile is exactly the gap its neighbors leave.
  const above = [
    { x: 0, y: 0 },
    { x: 1 / 3 + top[0], y: top[1] },
    { x: 2 / 3 + top[2], y: top[3] },
    { x: 1, y: 0 },
  ];
  const beside = [
    { x: 0, y: 0 },
    { x: left[0], y: 1 / 3 + left[1] },
    { x: left[2], y: 2 / 3 + left[3] },
    { x: 0, y: 1 },
  ];
  const outline =
    "M0 0" +
    thread(above, smooth) +
    thread(
      beside.map((p) => ({ x: p.x + 1, y: p.y })),
      smooth,
    ) +
    thread(above.map((p) => ({ x: p.x, y: p.y + 1 })).reverse(), smooth) +
    thread([...beside].reverse(), smooth) +
    "Z";
  const span = 100 / size;
  const places = Array.from({ length: (size + 2) * (size + 2) }, (_, i) => [
    (i % (size + 2)) - 1,
    Math.floor(i / (size + 2)) - 1,
  ]);
  const knob = (side: number, index: number) => {
    const along = (index + 1) / 3;
    const [dx, dy] = [bend[side][index * 2], bend[side][index * 2 + 1]];
    const spot = side
      ? { x: (1 + dx) / size, y: (1 + along + dy) / size }
      : { x: (1 + along + dx) / size, y: (1 + dy) / size };
    return (
      <Handle
        key={side + "-" + index}
        x={spot.x}
        y={spot.y}
        shape="dot"
        label={
          (side ? "Left" : "Top") +
          " edge point " +
          (index + 1) +
          ", " +
          percent(spot.x) +
          " across, " +
          percent(spot.y) +
          " down"
        }
        move={(x, y) => {
          const next = bend.map((list) => [...list]);
          next[side][index * 2] = limit(x * size - 1 - (side ? 0 : along), -0.3, 0.3);
          next[side][index * 2 + 1] = limit(y * size - 1 - (side ? along : 0), -0.3, 0.3);
          setBend(next);
        }}
      />
    );
  };
  return (
    <div className="lab">
      <div className="lab-stage lab-sheet lab-square" role="group" aria-label="Interlocking tiles">
        <svg
          viewBox="0 0 100 100"
          role="img"
          aria-label={"One shape repeated " + size * size + " times with no gaps and no overlaps"}
        >
          <g className="lab-interlock">
            {places.map(([column, row]) => (
              <path
                key={column + " " + row}
                d={outline}
                data-tone={(column + row + 2) % 2}
                transform={`translate(${column * span} ${row * span}) scale(${span})`}
              />
            ))}
            <path d={outline} className="lab-home" transform={`translate(${span} ${span}) scale(${span})`} />
          </g>
        </svg>
        {[0, 1].flatMap((side) => [0, 1].map((index) => knob(side, index)))}
      </div>
      <div className="fx-panel lab-console">
        <Field label="Start from">
          <div className="fd-choices" role="group" aria-label="Starting shape">
            {Object.keys(bends).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={bend === bends[name]}
                onClick={() => setBend(bends[name])}
              >
                {name}
              </button>
            ))}
          </div>
        </Field>
        <div className="lab-sliders">
          <Slider label="Tiles across" value={size} set={setSize} min={3} max={6} />
        </div>
        <div className="fx-actions">
          <button aria-pressed={smooth} onClick={() => setSmooth(!smooth)}>
            Smooth edges
          </button>
          <button
            onClick={() => {
              const next = random(round * 17);
              setBend([0, 1].map(() => Array.from({ length: 4 }, () => (next() - 0.5) * 0.46)));
              setRound(round + 1);
            }}
          >
            <Dices size={16} />
            Shuffle
          </button>
        </div>
        <p className="lab-note">
          Push a point on the top or left edge of the outlined tile. The opposite edge follows, so the tiles
          always lock together.
        </p>
      </div>
    </div>
  );
}
// The polygons of a tiling that reach into the unit square.
function tiling(name: string, repeats: number) {
  const shapes: Spot[][] = [];
  const ring = (cx: number, cy: number, radius: number, sides: number, start: number) =>
    Array.from({ length: sides }, (_, i) => ({
      x: cx + radius * Math.cos(start + (i * TAU) / sides),
      y: cy + radius * Math.sin(start + (i * TAU) / sides),
    }));
  const unit = 1 / repeats;
  if (name === "hexagons") {
    const radius = unit / 1.5;
    const rise = Math.sqrt(3) * radius;
    for (let i = -1; i <= repeats + 1; i++) {
      for (let j = -1; j * rise <= 1 + rise; j++)
        shapes.push(ring(1.5 * radius * i, rise * (j + (i % 2 ? 0.5 : 0)), radius, 6, 0));
    }
  } else if (name === "octagons") {
    const edge = unit * (Math.SQRT2 - 1);
    for (let i = -1; i <= repeats; i++) {
      for (let j = -1; j <= repeats; j++) {
        shapes.push(
          ring((i + 0.5) * unit, (j + 0.5) * unit, unit / 2 / Math.cos(Math.PI / 8), 8, Math.PI / 8),
        );
        shapes.push(ring((i + 1) * unit, (j + 1) * unit, edge / Math.SQRT2, 4, 0));
      }
    }
  } else {
    for (let i = -1; i <= repeats; i++) {
      for (let j = -1; j <= repeats; j++)
        shapes.push(ring((i + 0.5) * unit, (j + 0.5) * unit, unit / Math.SQRT2, 4, Math.PI / 4));
    }
  }
  return shapes;
}
// Polygons in contact: two lines leave the middle of every edge at the contact
// angle and stop where they meet the lines from the edges beside them.
function rays(shape: Spot[], angle: number) {
  const count = shape.length;
  const cx = shape.reduce((sum, p) => sum + p.x, 0) / count;
  const cy = shape.reduce((sum, p) => sum + p.y, 0) / count;
  const middles = shape.map((p, i) => ({
    x: (p.x + shape[(i + 1) % count].x) / 2,
    y: (p.y + shape[(i + 1) % count].y) / 2,
  }));
  return middles.flatMap((a, i) => {
    const corner = shape[(i + 1) % count];
    const b = middles[(i + 1) % count];
    // Aim at the shared corner, then swing toward the middle of the polygon.
    const aim = (from: Spot) => {
      const dx = corner.x - from.x;
      const dy = corner.y - from.y;
      const swing = Math.sign(dx * (cy - from.y) - dy * (cx - from.x)) * angle;
      return {
        x: dx * Math.cos(swing) - dy * Math.sin(swing),
        y: dx * Math.sin(swing) + dy * Math.cos(swing),
      };
    };
    const u = aim(a);
    const v = aim(b);
    const cross = u.x * v.y - u.y * v.x;
    const t = Math.abs(cross) < 1e-9 ? 0 : ((b.x - a.x) * v.y - (b.y - a.y) * v.x) / cross;
    return [a, t > 0 ? { x: a.x + u.x * t, y: a.y + u.y * t } : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }];
  });
}
const steepest: Record<string, number> = { squares: 44, hexagons: 60, octagons: 45 };
function Star(props: View) {
  const animated = useMotion(props.motion);
  const [base, setBase] = useState("octagons");
  const [angle, setAngle] = useState(36);
  const [repeats, setRepeats] = useState(4);
  const [weight, setWeight] = useState(14);
  const [outlines, setOutlines] = useState(false);
  const [breathing, setBreathing] = useState(false);
  const [clock, setClock] = useState(0);
  const most = steepest[base];
  useFrame(animated && breathing, (dt) => setClock((time) => time + dt));
  const contact =
    animated && breathing ? lerp(12, most, 0.5 - 0.5 * Math.cos(clock * 0.8)) : Math.min(angle, most);
  const shapes = useMemo(() => tiling(base, repeats), [base, repeats]);
  const outline = (points: Spot[]) => "M" + points.map((p) => at(p)).join("L") + "Z";
  const stars = shapes.map((shape) => outline(rays(shape, (contact * Math.PI) / 180))).join("");
  return (
    <div className="lab">
      <div className="lab-stage lab-sheet">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid slice"
          className="lab-stars"
          role="img"
          aria-label={
            "Star pattern drawn inside a tiling of " +
            base +
            ", with lines leaving each edge at " +
            Math.round(contact) +
            " degrees"
          }
          style={{ "--weight": weight / 10 } as CSSProperties}
        >
          <path d={stars} data-star="fill" />
          {outlines && <path d={shapes.map(outline).join("")} className="lab-guide" />}
          <path d={stars} data-star="band" />
          <path d={stars} data-star="core" />
        </svg>
      </div>
      <div className="fx-panel lab-console">
        <Field label="Drawn inside">
          <Choices
            label="Tiling"
            labels={["squares", "hexagons", "octagons"]}
            active={base}
            select={setBase}
          />
        </Field>
        <div className="lab-sliders">
          <Slider
            label="Contact angle"
            value={Math.round(contact)}
            set={(next) => {
              setAngle(next);
              setBreathing(false);
            }}
            min={12}
            max={most}
            text={Math.round(contact) + "°"}
          />
          <Slider label="Repeats" value={repeats} set={setRepeats} min={2} max={7} />
          <Slider label="Band" value={weight} set={setWeight} min={6} max={30} />
        </div>
        <div className="fx-actions">
          {animated && (
            <button aria-pressed={breathing} onClick={() => setBreathing(!breathing)}>
              {breathing ? <Pause size={16} /> : <Play size={16} />}
              Open and close
            </button>
          )}
          <button aria-pressed={outlines} onClick={() => setOutlines(!outlines)}>
            Show tiling
          </button>
          <button
            onClick={() => {
              setAngle(36);
              setWeight(14);
              setBreathing(false);
            }}
          >
            <RotateCcw size={16} />
            Reset
          </button>
        </div>
        <p className="lab-note">
          Two lines leave the middle of every tile edge and stop where they meet. Changing only their angle
          turns the tiling into stars.
        </p>
      </div>
    </div>
  );
}
export function Tessellation(props: View) {
  if (props.mode === "interlock") return <Interlock />;
  return props.mode === "star" ? <Star {...props} /> : <Truchet />;
}
