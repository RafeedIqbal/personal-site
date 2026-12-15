import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Dices, Pause, Play } from "lucide-react";
import { Choices } from "../Collections";
import { limit } from "../extra/common";
import {
  Field,
  Slider,
  TAU,
  alpha,
  mix,
  noise,
  useCanvas,
  useFrame,
  useMotion,
  useScheme,
  type View,
} from "./LabKit";

type Vec = [number, number, number];
const plus = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scaled = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec) => scaled(a, 1 / (Math.hypot(...a) || 1));

// How far the eye sits from the middle of the model, in model units.
const EYE = 4.4;
// Turn the model about its upright axis, tip it toward the viewer, then let
// far points draw nearer the middle.
function camera(yaw: number, tilt: number, w: number, h: number, zoom: number) {
  const [cy, sy] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180)];
  const [ct, st] = [Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)];
  const size = Math.min(w, h) * zoom;
  const turn = ([x, y, z]: Vec): Vec => {
    const deep = z * cy - x * sy;
    return [x * cy + z * sy, y * ct - deep * st, y * st + deep * ct];
  };
  const flat = ([x, y, z]: Vec) => {
    const near = EYE / (EYE + z);
    return [w / 2 + x * near * size, h / 2 - y * near * size];
  };
  return { turn, flat };
}
// Shared orientation: a slow spin, two sliders and a drag on the stage.
function useTurn(animated: boolean, lean: number) {
  const [yaw, setYaw] = useState(28);
  const [tilt, setTilt] = useState(lean);
  const [spinning, setSpinning] = useState(true);
  const grip = useRef({ x: 0, y: 0 });
  useFrame(animated && spinning, (dt) => setYaw((angle) => (angle + dt * 20) % 360));
  const drag = {
    onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
      grip.current = { x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const dx = event.clientX - grip.current.x;
      const dy = event.clientY - grip.current.y;
      grip.current = { x: event.clientX, y: event.clientY };
      setYaw((angle) => (angle + dx * 0.5 + 360) % 360);
      setTilt((angle) => limit(angle + dy * 0.4, -85, 85));
    },
  };
  return { yaw, tilt, setYaw, setTilt, spinning, setSpinning, drag };
}
function Turning({ turn, animated }: { turn: ReturnType<typeof useTurn>; animated: boolean }) {
  return (
    <>
      <div className="lab-sliders">
        <Slider
          label="Turn"
          value={Math.round(turn.yaw)}
          set={turn.setYaw}
          max={360}
          text={Math.round(turn.yaw) + "°"}
        />
        <Slider
          label="Tilt"
          value={Math.round(turn.tilt)}
          set={turn.setTilt}
          min={-85}
          max={85}
          text={Math.round(turn.tilt) + "°"}
        />
      </div>
      {animated && (
        <div className="fx-actions">
          <button aria-pressed={turn.spinning} onClick={() => turn.setSpinning(!turn.spinning)}>
            {turn.spinning ? <Pause size={16} /> : <Play size={16} />}
            Spin
          </button>
        </div>
      )}
    </>
  );
}

/* Regular solids */

const PHI = (1 + Math.sqrt(5)) / 2;
// Every way to flip the signs of a point's coordinates.
const signs = (point: number[]) =>
  point.reduce<number[][]>(
    (all, value) =>
      all.flatMap((head) =>
        value
          ? [
              [...head, value],
              [...head, -value],
            ]
          : [[...head, 0]],
      ),
    [[]],
  ) as Vec[];
const turns = ([a, b, c]: number[]) => [
  [a, b, c],
  [c, a, b],
  [b, c, a],
];
const corners: Record<string, Vec[]> = {
  tetrahedron: [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
  ],
  cube: signs([1, 1, 1]),
  octahedron: turns([1, 0, 0]).flatMap(signs),
  dodecahedron: [...signs([1, 1, 1]), ...turns([0, 1 / PHI, PHI]).flatMap(signs)],
  icosahedron: turns([0, 1, PHI]).flatMap(signs),
};
type Solid = { points: Vec[]; faces: number[][]; edges: number[][] };
const middle = (points: Vec[]) => scaled(points.reduce(plus), 1 / points.length);
// Faces and edges of a convex solid, found from its corners alone. A plane
// through three corners is a face when every other corner lies on one side.
function build(points: Vec[]): Solid {
  const found = new Map<string, number[]>();
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      for (let k = j + 1; k < points.length; k++) {
        const normal = cross(minus(points[j], points[i]), minus(points[k], points[i]));
        if (Math.hypot(...normal) < 1e-9) continue;
        const sides = points.map((p) => dot(normal, minus(p, points[i])));
        if (sides.some((side) => side > 1e-7) && sides.some((side) => side < -1e-7)) continue;
        const members = sides.flatMap((side, n) => (Math.abs(side) < 1e-7 ? [n] : []));
        found.set(members.join(), members);
      }
    }
  }
  // Walk each face's corners in order, counterclockwise as seen from outside.
  const faces = [...found.values()].map((members) => {
    const center = middle(members.map((n) => points[n]));
    const across = minus(points[members[0]], center);
    const along = cross(unit(center), across);
    const angle = (n: number) =>
      Math.atan2(dot(minus(points[n], center), along), dot(minus(points[n], center), across));
    return [...members].sort((a, b) => angle(a) - angle(b));
  });
  const shared = new Map<string, number[]>();
  faces.forEach((face, f) =>
    face.forEach((a, i) => {
      const b = face[(i + 1) % face.length];
      const name = Math.min(a, b) + "-" + Math.max(a, b);
      shared.set(name, [...(shared.get(name) ?? [a, b]), f]);
    }),
  );
  return { points, faces, edges: [...shared.values()] };
}
// The dual puts a corner over every face. Sized this way, its edges cross the
// first solid's edges at right angles.
function dual(solid: Solid) {
  const [a, b] = solid.edges[0];
  const reach = dot(middle([solid.points[a], solid.points[b]]), middle([solid.points[a], solid.points[b]]));
  return build(
    solid.faces.map((face) => {
      const center = middle(face.map((n) => solid.points[n]));
      return scaled(center, reach / dot(center, center));
    }),
  );
}
function Solids(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const turn = useTurn(animated, 18);
  const [name, setName] = useState("dodecahedron");
  const [twin, setTwin] = useState(false);
  const [filled, setFilled] = useState(true);
  const solid = useMemo(() => build(corners[name].map(unit)), [name]);
  const other = useMemo(() => dual(solid), [solid]);
  const { ref } = useCanvas(({ ctx, w, h }) => {
    ctx.clearRect(0, 0, w, h);
    const view = camera(turn.yaw, turn.tilt, w, h, twin ? 0.33 : 0.4);
    const sketch = (shape: Solid, ink: string) => {
      const turned = shape.points.map(view.turn);
      const flat = turned.map(view.flat);
      // A face is seen when its outer side looks back toward the eye.
      const seen = shape.faces.map((face) => {
        const [a, b, c] = face.map((n) => turned[n]);
        return dot(cross(minus(b, a), minus(c, a)), [a[0], a[1], a[2] + EYE]) < 0;
      });
      const line = (a: number, b: number) => {
        ctx.beginPath();
        ctx.moveTo(flat[a][0], flat[a][1]);
        ctx.lineTo(flat[b][0], flat[b][1]);
        ctx.stroke();
      };
      ctx.lineCap = "round";
      ctx.strokeStyle = alpha(ink, 0.34);
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 5]);
      for (const [a, b, first, second] of shape.edges) if (!seen[first] && !seen[second]) line(a, b);
      ctx.setLineDash([]);
      if (filled) {
        shape.faces.forEach((face, f) => {
          if (!seen[f]) return;
          const [a, b, c] = face.map((n) => turned[n]);
          const tone = Math.abs(unit(cross(minus(b, a), minus(c, a)))[2]);
          ctx.fillStyle = alpha(ink, 0.08 + 0.2 * tone);
          ctx.beginPath();
          face.forEach((n) => ctx.lineTo(flat[n][0], flat[n][1]));
          ctx.fill();
        });
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      for (const [a, b, first, second] of shape.edges) if (seen[first] || seen[second]) line(a, b);
      ctx.fillStyle = ink;
      shape.faces.forEach((face, f) => {
        if (!seen[f]) return;
        for (const n of face) {
          ctx.beginPath();
          ctx.arc(flat[n][0], flat[n][1], 3.4, 0, TAU);
          ctx.fill();
        }
      });
    };
    sketch(solid, colors.strong);
    if (twin) sketch(other, colors.hues[3]);
  }, false);
  return (
    <div className="lab">
      <div className="lab-stage lab-turn">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            "Wireframe " +
            name +
            (twin ? " with its dual solid through it" : "") +
            ", turned " +
            Math.round(turn.yaw) +
            " degrees"
          }
          {...turn.drag}
        />
      </div>
      <div className="fx-panel lab-console">
        <Field label="Solid">
          <Choices label="Solid" labels={Object.keys(corners)} active={name} select={setName} />
        </Field>
        <Turning turn={turn} animated={animated} />
        <div className="fx-actions">
          <button aria-pressed={filled} onClick={() => setFilled(!filled)}>
            Shade faces
          </button>
          <button aria-pressed={twin} onClick={() => setTwin(!twin)}>
            Show dual
          </button>
        </div>
        <p className="lab-note">
          {solid.faces.length} faces, {solid.edges.length} edges and {solid.points.length} corners. Faces plus
          corners is always edges plus two. Drag the model to turn it.
        </p>
      </div>
    </div>
  );
}

/* Surfaces */

type Sheet = { label: string; grid: number[]; at: (u: number, v: number, turns: number) => Vec };
const sheets: Record<string, Sheet> = {
  torus: {
    label: "Thickness",
    grid: [2, 1],
    at(u, v, turns) {
      const tube = 0.14 + turns * 0.07;
      const ring = 0.8 + tube * Math.cos(v * TAU);
      return [ring * Math.cos(u * TAU), tube * Math.sin(v * TAU), ring * Math.sin(u * TAU)];
    },
  },
  ribbon: {
    label: "Half twists",
    grid: [3, 0.34],
    at(u, v, turns) {
      const across = (v - 0.5) * 0.72;
      const bend = (u * TAU * turns) / 2;
      const ring = 0.86 + across * Math.cos(bend);
      return [ring * Math.cos(u * TAU), across * Math.sin(bend), ring * Math.sin(u * TAU)];
    },
  },
  shell: {
    label: "Whorls",
    grid: [3, 1],
    at(u, v, turns) {
      const angle = u * TAU * (1 + turns * 0.5);
      const grown = Math.exp((u - 1) * (1.1 + turns * 0.5));
      const tube = 0.4 * grown;
      const ring = 0.5 * grown + tube * Math.cos(v * TAU);
      return [ring * Math.cos(angle), 0.85 - grown * 1.35 + tube * Math.sin(v * TAU), ring * Math.sin(angle)];
    },
  },
  knot: {
    label: "Lobes",
    grid: [6, 0.5],
    at(u, v, turns) {
      // A path that winds around a ring, wrapped in a tube.
      const path = (t: number): Vec => {
        const ring = 0.64 + 0.27 * Math.cos((2 * turns + 1) * t);
        return [ring * Math.cos(2 * t), 0.27 * Math.sin((2 * turns + 1) * t), ring * Math.sin(2 * t)];
      };
      const here = path(u * TAU);
      const ahead = unit(minus(path(u * TAU + 0.01), here));
      const out = unit(minus(here, scaled(ahead, dot(here, ahead))));
      const up = cross(ahead, out);
      return plus(here, plus(scaled(out, 0.1 * Math.cos(v * TAU)), scaled(up, 0.1 * Math.sin(v * TAU))));
    },
  },
};
// Draw four-cornered patches from the farthest to the nearest, so nearer
// patches cover the lines behind them.
function patches(
  ctx: CanvasRenderingContext2D,
  quads: { corners: number[][]; depth: number; fill: string | null; line: string }[],
) {
  quads.sort((a, b) => b.depth - a.depth);
  ctx.lineJoin = "round";
  ctx.lineWidth = 1;
  for (const quad of quads) {
    ctx.beginPath();
    for (const [x, y] of quad.corners) ctx.lineTo(x, y);
    ctx.closePath();
    if (quad.fill) {
      ctx.fillStyle = quad.fill;
      ctx.fill();
    }
    ctx.strokeStyle = quad.line;
    ctx.stroke();
  }
}
function Surface(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const turn = useTurn(animated, 24);
  const [name, setName] = useState("torus");
  const [turns, setTurns] = useState(2);
  const [density, setDensity] = useState(14);
  const [open, setOpen] = useState(false);
  const sheet = sheets[name];
  const mesh = useMemo(() => {
    const across = Math.round(density * sheet.grid[0]);
    const around = Math.max(3, Math.round(density * sheet.grid[1]));
    const points = Array.from({ length: (across + 1) * (around + 1) }, (_, i) =>
      sheet.at((i % (across + 1)) / across, Math.floor(i / (across + 1)) / around, turns),
    );
    return { across, around, points };
  }, [sheet, density, turns]);
  const { ref } = useCanvas(({ ctx, w, h }) => {
    ctx.clearRect(0, 0, w, h);
    const view = camera(turn.yaw, turn.tilt, w, h, 0.42);
    const turned = mesh.points.map(view.turn);
    const flat = turned.map(view.flat);
    const quads = [];
    for (let j = 0; j < mesh.around; j++) {
      for (let i = 0; i < mesh.across; i++) {
        const a = j * (mesh.across + 1) + i;
        const ring = [a, a + 1, a + mesh.across + 2, a + mesh.across + 1];
        const depth = ring.reduce((sum, n) => sum + turned[n][2], 0) / 4;
        const facing = Math.abs(
          unit(cross(minus(turned[ring[1]], turned[a]), minus(turned[ring[3]], turned[a])))[2],
        );
        quads.push({
          corners: ring.map((n) => flat[n]),
          depth,
          fill: open ? null : mix(colors.strong, colors.soft, 0.6 + 0.4 * facing),
          line: open ? alpha(colors.strong, limit(0.62 - depth * 0.4, 0.2, 1)) : colors.strong,
        });
      }
    }
    patches(ctx, quads);
  }, false);
  return (
    <div className="lab">
      <div className="lab-stage lab-turn">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            "Wire mesh " +
            name +
            " made of " +
            mesh.across * mesh.around +
            " patches, turned " +
            Math.round(turn.yaw) +
            " degrees"
          }
          {...turn.drag}
        />
      </div>
      <div className="fx-panel lab-console">
        <Field label="Surface">
          <Choices label="Surface" labels={Object.keys(sheets)} active={name} select={setName} />
        </Field>
        <div className="lab-sliders">
          <Slider label={sheet.label} value={turns} set={setTurns} min={1} max={4} />
          <Slider label="Mesh" value={density} set={setDensity} min={8} max={24} />
        </div>
        <Turning turn={turn} animated={animated} />
        <div className="fx-actions">
          <button aria-pressed={open} onClick={() => setOpen(!open)}>
            See through
          </button>
        </div>
        <p className="lab-note">
          Two numbers place every point: one runs around the form and one across it. The mesh is those two
          sets of lines.
        </p>
      </div>
    </div>
  );
}

/* Terrain */

const LAND = 34;
function Terrain(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const turn = useTurn(animated, 32);
  const [seed, setSeed] = useState(6);
  const [rough, setRough] = useState(50);
  const [lift, setLift] = useState(60);
  const [sea, setSea] = useState(38);
  const heights = useMemo(() => {
    const land = noise(seed * 7 + 2);
    const reach = 1.2 + (rough / 100) * 3;
    return Float32Array.from({ length: (LAND + 1) * (LAND + 1) }, (_, i) =>
      land(((i % (LAND + 1)) / LAND) * reach, (Math.floor(i / (LAND + 1)) / LAND) * reach, 4),
    );
  }, [seed, rough]);
  const { ref } = useCanvas(({ ctx, w, h }) => {
    ctx.clearRect(0, 0, w, h);
    const view = camera(turn.yaw, turn.tilt, w, h, 0.5);
    const level = sea / 100;
    const turned = Array.from(heights, (height, i) =>
      view.turn([
        ((i % (LAND + 1)) / LAND) * 2 - 1,
        (Math.max(height, level) - level) * (lift / 100) * 1.5 - 0.12,
        (Math.floor(i / (LAND + 1)) / LAND) * 2 - 1,
      ]),
    );
    const flat = turned.map(view.flat);
    const water = mix(colors.soft, colors.hues[0], 0.2);
    const quads = [];
    for (let j = 0; j < LAND; j++) {
      for (let i = 0; i < LAND; i++) {
        const a = j * (LAND + 1) + i;
        const ring = [a, a + 1, a + LAND + 2, a + LAND + 1];
        const top = Math.max(...ring.map((n) => heights[n]));
        const wet = top <= level;
        quads.push({
          corners: ring.map((n) => flat[n]),
          depth: ring.reduce((sum, n) => sum + turned[n][2], 0) / 4,
          fill: wet ? water : mix(colors.soft, colors.strong, limit((top - level) * 0.55, 0, 0.3)),
          line: wet ? mix(water, colors.strong, 0.3) : colors.strong,
        });
      }
    }
    patches(ctx, quads);
  }, false);
  return (
    <div className="lab">
      <div className="lab-stage lab-wide lab-turn">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            "Wireframe landscape with hills rising from flat water, turned " +
            Math.round(turn.yaw) +
            " degrees"
          }
          {...turn.drag}
        />
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider label="Roughness" value={rough} set={setRough} text={rough + "%"} />
          <Slider label="Height" value={lift} set={setLift} min={10} text={lift + "%"} />
          <Slider label="Water level" value={sea} set={setSea} max={70} text={sea + "%"} />
        </div>
        <Turning turn={turn} animated={animated} />
        <div className="fx-actions">
          <button onClick={() => setSeed(seed + 1)}>
            <Dices size={16} />
            New land
          </button>
        </div>
        <p className="lab-note">
          A grid of heights, drawn from the back row forward so nearer hills hide what lies behind them.
        </p>
      </div>
    </div>
  );
}
export function Wireform(props: View) {
  if (props.mode === "surface") return <Surface {...props} />;
  return props.mode === "terrain" ? <Terrain {...props} /> : <Solids {...props} />;
}
