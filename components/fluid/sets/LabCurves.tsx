import { useMemo, useRef, useState } from "react";
import { Dices, Layers, Minus, Pause, Play, Plus, Trash2 } from "lucide-react";
import { Choices } from "../Collections";
import { CopyText, Stepper, limit } from "../extra/common";
import {
  Field,
  Handle,
  Inks,
  Slider,
  TAU,
  alpha,
  gcd,
  lerp,
  mix,
  percent,
  random,
  useCanvas,
  useFrame,
  useMotion,
  useScheme,
  useWidth,
  type View,
} from "./LabKit";
import { contrast } from "@/lib/fluid/colors";

type Path2 = Float32Array;
// Stroke the first `count` points of a flat x,y list in the current transform.
function stroke(ctx: CanvasRenderingContext2D, points: Path2, count = points.length / 2) {
  if (count < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 1; i < count; i++) ctx.lineTo(points[i * 2], points[i * 2 + 1]);
  ctx.stroke();
}

/* Spirograph */

type Layer = { mode: string; ring: number; wheel: number; pen: number; tint: number };
// A wheel rolling inside or around a fixed ring. Everything is scaled so the
// ring, the wheel and the pen stay within a radius of one.
function roulette(mode: string, ring: number, wheel: number, pen: number, limitSteps = 9000) {
  const outside = mode === "outside";
  const turns = wheel / gcd(ring, wheel);
  const arm = outside ? ring + wheel : ring - wheel;
  const reach = (pen / 100) * wheel;
  const scale = 1 / (outside ? ring + 2 * wheel : ring);
  const steps = Math.min(limitSteps, Math.ceil(turns * limit((40 * ring) / wheel, 120, 480)));
  const points = new Float32Array((steps + 1) * 2);
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * TAU * turns;
    const spin = (arm / wheel) * t;
    points[i * 2] = (arm * Math.cos(t) + (outside ? -reach : reach) * Math.cos(spin)) * scale;
    points[i * 2 + 1] = (arm * Math.sin(t) - reach * Math.sin(spin)) * scale;
  }
  return { points, steps, turns, lobes: ring / gcd(ring, wheel), arm: arm * scale, scale };
}
export function Spirograph(props: View) {
  const { mode } = props;
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [ring, setRing] = useState(96);
  const [wheel, setWheel] = useState(52);
  const [pen, setPen] = useState(80);
  const [copies, setCopies] = useState(6);
  const [spread, setSpread] = useState(45);
  const [tint, setTint] = useState(0);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [shown, setShown] = useState(1);
  const [tracing, setTracing] = useState(false);
  const rosette = mode === "rosette";
  // Inside the ring, the wheel has to be smaller than the ring it rolls in.
  const teeth = mode === "outside" ? wheel : Math.min(wheel, ring - 8);
  const curve = useMemo(() => roulette(mode, ring, teeth, pen), [mode, ring, teeth, pen]);
  const progress = tracing && !animated ? 1 : shown;
  const inks = [colors.strong, colors.hues[1], colors.hues[2], colors.hues[3]];
  useFrame(tracing && animated, (dt) => {
    const next = Math.min(1, shown + dt / (2.4 + curve.turns * 0.22));
    setShown(next);
    if (next >= 1) setTracing(false);
  });
  const { ref } = useCanvas(({ ctx, w, h }) => {
    const size = Math.min(w, h) / 2 - 10;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(size, size);
    ctx.lineJoin = "round";
    if (rosette) {
      // Phase-shifted copies with shrinking reach build a banknote guilloche.
      for (let k = 0; k < copies; k++) {
        const part = roulette("inside", ring, teeth, pen * (1 - (spread / 100) * (k / copies)), 3600);
        ctx.save();
        ctx.rotate((k * TAU) / part.lobes / copies);
        ctx.lineWidth = 0.9 / size;
        ctx.strokeStyle = alpha(mix(colors.strong, colors.hues[1], k / Math.max(1, copies - 1)), 0.8);
        stroke(ctx, part.points, Math.round(progress * part.steps) + 1);
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    ctx.lineWidth = 1.3 / size;
    for (const layer of layers) {
      ctx.strokeStyle = alpha(inks[layer.tint], 0.85);
      stroke(ctx, roulette(layer.mode, layer.ring, layer.wheel, layer.pen).points);
    }
    const count = Math.round(progress * curve.steps);
    ctx.strokeStyle = inks[tint];
    ctx.lineWidth = 1.6 / size;
    stroke(ctx, curve.points, count + 1);
    // The gears: fixed ring, rolling wheel, and the pen hole that draws.
    const t = (count / curve.steps) * TAU * curve.turns;
    const cx = curve.arm * Math.cos(t);
    const cy = curve.arm * Math.sin(t);
    const gear = (x: number, y: number, radius: number, cogs: number, turn: number) => {
      const tooth = (TAU * radius) / cogs / 2;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.setLineDash([tooth, tooth]);
      ctx.lineDashOffset = turn * radius;
      ctx.lineWidth = 5 / size;
      ctx.strokeStyle = alpha(colors.ink, 0.22);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1 / size;
      ctx.strokeStyle = alpha(colors.ink, 0.4);
      ctx.stroke();
    };
    gear(0, 0, ring * curve.scale, ring, 0);
    gear(cx, cy, teeth * curve.scale, teeth, (curve.arm / (teeth * curve.scale)) * t);
    const px = curve.points[count * 2];
    const py = curve.points[count * 2 + 1];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, py);
    ctx.strokeStyle = alpha(colors.ink, 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 4.5 / size, 0, TAU);
    ctx.fillStyle = inks[tint];
    ctx.fill();
    ctx.restore();
  }, false);
  function shuffle() {
    const next = [72, 84, 96, 105, 120, 144][Math.floor(Math.random() * 6)];
    setRing(next);
    setWheel(15 + Math.floor(Math.random() * Math.min(75, next - 27)));
    setPen(35 + Math.floor(Math.random() * 66));
    setShown(1);
  }
  return (
    <div className="lab">
      <div className="lab-stage">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            (rosette ? "Rosette of " + copies + " layered curves" : "Spirograph curve") +
            " with " +
            curve.lobes +
            " points, drawn by a wheel of " +
            teeth +
            " teeth " +
            (mode === "outside" ? "around" : "inside") +
            " a ring of " +
            ring
          }
        />
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider label="Ring teeth" value={ring} set={setRing} min={48} max={144} />
          <Slider label="Wheel teeth" value={teeth} set={setWheel} min={12} max={90} />
          <Slider label="Pen reach" value={pen} set={setPen} min={10} max={100} text={pen + "%"} />
          {rosette && <Slider label="Copies" value={copies} set={setCopies} min={2} max={12} />}
          {rosette && <Slider label="Taper" value={spread} set={setSpread} max={80} text={spread + "%"} />}
          <Slider
            label="Trace"
            value={Math.round(progress * 100)}
            set={(n) => {
              setTracing(false);
              setShown(n / 100);
            }}
            text={Math.round(progress * 100) + "%"}
          />
        </div>
        {!rosette && <Inks label="Pen color" colors={inks} active={tint} select={setTint} />}
        <div className="fx-actions">
          {animated && (
            <button
              onClick={() => {
                setShown(0);
                setTracing(true);
              }}
            >
              <Play size={16} />
              Draw
            </button>
          )}
          <button onClick={shuffle}>
            <Dices size={16} />
            Shuffle
          </button>
          {!rosette && (
            <button
              disabled={layers.length >= 4}
              onClick={() => {
                setLayers([...layers, { mode, ring, wheel: teeth, pen, tint }]);
                setTint((tint + 1) % inks.length);
              }}
            >
              <Layers size={16} />
              Keep layer
            </button>
          )}
          {!rosette && (
            <button aria-label="Clear kept layers" disabled={!layers.length} onClick={() => setLayers([])}>
              <Trash2 size={16} />
            </button>
          )}
        </div>
        <p className="lab-note">
          {curve.lobes} points after {curve.turns} {curve.turns === 1 ? "turn" : "turns"} around the ring
          {layers.length ? " · " + layers.length + " kept" : ""}
        </p>
      </div>
    </div>
  );
}

/* Lissajous scope */

function figure(a: number, b: number, phase: number, steps: number) {
  const points = new Float32Array((steps + 1) * 2);
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * TAU;
    points[i * 2] = Math.sin(a * t + phase);
    points[i * 2 + 1] = -Math.sin(b * t);
  }
  return points;
}
function Scope(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [a, setA] = useState(3);
  const [b, setB] = useState(2);
  const [phase, setPhase] = useState(90);
  const [drift, setDrift] = useState(true);
  // A glass screen is always dark. Tint it and its beam from the palette.
  const glass = mix(colors.dark ? colors.paper : colors.ink, "#000000", 0.4);
  const beam = contrast(glass, colors.accent) >= 5 ? colors.accent : mix(colors.accent, "#ffffff", 0.68);
  const { ref } = useCanvas(({ ctx, w, h, time }) => {
    ctx.fillStyle = glass;
    ctx.fillRect(0, 0, w, h);
    const size = Math.min(w, h) / 2 - 16;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i++) {
      ctx.strokeStyle = alpha(beam, i ? 0.12 : 0.3);
      ctx.beginPath();
      ctx.moveTo((i * size) / 4, -size);
      ctx.lineTo((i * size) / 4, size);
      ctx.moveTo(-size, (i * size) / 4);
      ctx.lineTo(size, (i * size) / 4);
      ctx.stroke();
    }
    ctx.scale(size * 0.92, size * 0.92);
    const turn = (phase * Math.PI) / 180 + (drift ? time * 0.55 : 0);
    const points = figure(a, b, turn, 540);
    ctx.lineJoin = "round";
    for (const [width, opacity] of [
      [9, 0.14],
      [4, 0.32],
      [1.6, 1],
    ]) {
      ctx.lineWidth = width / size;
      ctx.strokeStyle = alpha(opacity === 1 ? mix(beam, "#ffffff", 0.35) : beam, opacity);
      stroke(ctx, points);
    }
    const dot = Math.floor(((time * 0.11) % 1) * 540);
    ctx.beginPath();
    ctx.arc(points[dot * 2], points[dot * 2 + 1], 5 / size, 0, TAU);
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = beam;
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.restore();
  }, animated && drift);
  return (
    <div className="lab">
      <div className="lab-stage lab-glass" style={{ background: glass }}>
        <canvas ref={ref} role="img" aria-label={"Lissajous figure with a ratio of " + a + " to " + b} />
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider label="Across" value={a} set={setA} min={1} max={9} text={a + " Hz"} />
          <Slider label="Up and down" value={b} set={setB} min={1} max={9} text={b + " Hz"} />
          <Slider label="Phase" value={phase} set={setPhase} max={360} step={5} text={phase + "°"} />
        </div>
        <div className="fx-actions">
          {animated && (
            <button aria-pressed={drift} onClick={() => setDrift(!drift)}>
              {drift ? <Pause size={16} /> : <Play size={16} />}
              Drift
            </button>
          )}
          <button
            onClick={() => {
              setA(1 + Math.floor(Math.random() * 7));
              setB(1 + Math.floor(Math.random() * 7));
            }}
          >
            <Dices size={16} />
            Shuffle
          </button>
        </div>
        <p className="lab-note">
          Ratio {a / gcd(a, b)}:{b / gcd(a, b)}. The figure closes after {a / gcd(a, b)} sweeps across and{" "}
          {b / gcd(a, b)} up.
        </p>
      </div>
    </div>
  );
}
// Two swinging pendulums lose energy, so each loop lands inside the last one.
function Harmonograph(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [a, setA] = useState(3);
  const [b, setB] = useState(2);
  const [detune, setDetune] = useState(6);
  const [decay, setDecay] = useState(14);
  const [twist, setTwist] = useState(20);
  const [shown, setShown] = useState(1);
  const [swinging, setSwinging] = useState(false);
  const progress = swinging && !animated ? 1 : shown;
  const steps = 7000;
  const points = useMemo(() => {
    const list = new Float32Array((steps + 1) * 2);
    const slow = b * (1 + detune / 1000);
    const fall = decay / 4000;
    const spin = (a + slow) / 2;
    const size = 1 + twist / 100;
    for (let i = 0; i <= steps; i++) {
      const t = i * 0.045;
      const fade = Math.exp(-fall * t);
      const table = (twist / 100) * Math.exp(-fall * 0.6 * t);
      list[i * 2] = (Math.sin(a * t * 0.5 + 1.2) * fade + Math.sin(spin * t * 0.5) * table) / size;
      list[i * 2 + 1] = (Math.sin(slow * t * 0.5) * fade + Math.cos(spin * t * 0.5) * table) / size;
    }
    return list;
  }, [a, b, detune, decay, twist]);
  useFrame(swinging && animated, (dt) => {
    const next = Math.min(1, shown + dt / 9);
    setShown(next);
    if (next >= 1) setSwinging(false);
  });
  const { ref } = useCanvas(({ ctx, w, h }) => {
    const size = Math.min(w, h) / 2 - 14;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(size, size);
    ctx.lineWidth = 0.85 / size;
    ctx.lineJoin = "round";
    ctx.strokeStyle = alpha(colors.strong, 0.62);
    stroke(ctx, points, Math.round(progress * steps) + 1);
    ctx.restore();
  }, false);
  return (
    <div className="lab">
      <div className="lab-stage">
        <canvas
          ref={ref}
          role="img"
          aria-label={"Harmonograph drawing from pendulums swinging " + a + " to " + b}
        />
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider label="First pendulum" value={a} set={setA} min={1} max={6} />
          <Slider label="Second pendulum" value={b} set={setB} min={1} max={6} />
          <Slider label="Detune" value={detune} set={setDetune} min={-20} max={20} text={detune / 10 + "%"} />
          <Slider label="Friction" value={decay} set={setDecay} min={4} max={40} />
          <Slider label="Turntable" value={twist} set={setTwist} max={80} text={twist + "%"} />
          <Slider
            label="Trace"
            value={Math.round(progress * 100)}
            set={(n) => {
              setSwinging(false);
              setShown(n / 100);
            }}
            text={Math.round(progress * 100) + "%"}
          />
        </div>
        <div className="fx-actions">
          {animated && (
            <button
              onClick={() => {
                setShown(0);
                setSwinging(true);
              }}
            >
              <Play size={16} />
              Swing
            </button>
          )}
          <button
            onClick={() => {
              setA(1 + Math.floor(Math.random() * 5));
              setB(1 + Math.floor(Math.random() * 5));
              setDetune(Math.floor(Math.random() * 30) - 15);
              setTwist(Math.floor(Math.random() * 70));
              setShown(1);
            }}
          >
            <Dices size={16} />
            Shuffle
          </button>
        </div>
      </div>
    </div>
  );
}
// Every pairing of two frequencies at once. Pick one to study it.
function Table(props: View) {
  const animated = useMotion(props.motion);
  const [frame, width] = useWidth<HTMLDivElement>();
  const [phase, setPhase] = useState(90);
  const [drift, setDrift] = useState(false);
  const [pick, setPick] = useState([3, 2]);
  const size = width && width < 380 ? 4 : width > 640 ? 6 : 5;
  const turn = (phase * Math.PI) / 180;
  const path = (a: number, b: number, steps: number) => {
    const points = figure(a, b, turn, steps);
    let d = "";
    for (let i = 0; i <= steps; i++)
      d += (i ? "L" : "M") + points[i * 2].toFixed(3) + " " + points[i * 2 + 1].toFixed(3);
    return d;
  };
  useFrame(drift && animated, (dt) => setPhase((phase + dt * 40) % 360));
  const numbers = Array.from({ length: size }, (_, i) => i + 1);
  const [a, b] = [Math.min(pick[0], size), Math.min(pick[1], size)];
  return (
    <div className="lab">
      <div
        ref={frame}
        className="lab-table"
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
      >
        {numbers.map((row) =>
          numbers.map((column) => (
            <button
              key={row + ":" + column}
              aria-label={column + ":" + row + ", " + column + " across to " + row + " up"}
              aria-pressed={a === column && b === row}
              onClick={() => setPick([column, row])}
            >
              <svg viewBox="-1.2 -1.2 2.4 2.4" aria-hidden="true">
                <path d={path(column, row, 24 * Math.max(column, row) + 24)} />
              </svg>
              <small>
                {column}:{row}
              </small>
            </button>
          )),
        )}
      </div>
      <div className="fx-panel lab-console">
        <svg
          className="lab-figure"
          viewBox="-1.15 -1.15 2.3 2.3"
          role="img"
          aria-label={"Figure " + a + " to " + b}
        >
          <path d={path(a, b, 360)} />
        </svg>
        <div className="lab-sliders">
          <Slider
            label="Phase"
            value={Math.round(phase)}
            set={setPhase}
            max={360}
            step={5}
            text={Math.round(phase) + "°"}
          />
        </div>
        <div className="fx-actions">
          {animated && (
            <button aria-pressed={drift} onClick={() => setDrift(!drift)}>
              {drift ? <Pause size={16} /> : <Play size={16} />}
              Drift
            </button>
          )}
        </div>
        <p className="lab-note">
          {a} across to {b} up. Equal pairs draw a circle that folds into a line as the phase turns.
        </p>
      </div>
    </div>
  );
}
export function Lissajous(props: View) {
  if (props.mode === "harmonograph") return <Harmonograph {...props} />;
  if (props.mode === "table") return <Table {...props} />;
  return <Scope {...props} />;
}

/* Polar rose */

export function PolarRose(props: View) {
  const { mode } = props;
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [petals, setPetals] = useState(5);
  const [divide, setDivide] = useState(1);
  const [core, setCore] = useState(0);
  const [stride, setStride] = useState(71);
  const [seeds, setSeeds] = useState(700);
  const [angle, setAngle] = useState(137.5);
  const [dot, setDot] = useState(60);
  const [open, setOpen] = useState(1);
  const [moving, setMoving] = useState(false);
  const bloom = moving && !animated ? 1 : open;
  useFrame(moving && animated, (dt) => {
    if (mode === "maurer") setStride((stride + dt * 3) % 180 || 1);
    else if (mode === "sunflower") setAngle(limit(angle + dt * 0.08, 100, 180));
    else {
      const next = Math.min(1, open + dt / 1.8);
      setOpen(next);
      if (next >= 1) setMoving(false);
    }
  });
  const shared = gcd(petals, divide);
  const lobes =
    core >= 100 || ((petals / shared) * (divide / shared)) % 2 ? petals / shared : (2 * petals) / shared;
  const { ref } = useCanvas(({ ctx, w, h }) => {
    const size = Math.min(w, h) / 2 - 14;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(size, size);
    ctx.lineJoin = "round";
    ctx.lineWidth = 1 / size;
    ctx.strokeStyle = colors.rule;
    if (mode !== "sunflower") {
      // Polar graph paper: range rings and a spoke every thirty degrees.
      for (let ring = 1; ring <= 4; ring++) {
        ctx.beginPath();
        ctx.arc(0, 0, ring / 4, 0, TAU);
        ctx.stroke();
      }
      ctx.beginPath();
      for (let spoke = 0; spoke < 12; spoke++) {
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos((spoke * TAU) / 12), Math.sin((spoke * TAU) / 12));
      }
      ctx.stroke();
    }
    if (mode === "sunflower") {
      const inks = [colors.strong, colors.hues[1], colors.hues[2]];
      const turn = (angle * Math.PI) / 180;
      for (let tone = 0; tone < 3; tone++) {
        ctx.fillStyle = inks[tone];
        ctx.beginPath();
        for (let i = 1; i <= seeds; i++) {
          if ((i % 21) % 3 !== tone) continue;
          const r = Math.sqrt(i / seeds);
          const x = r * Math.cos(i * turn) * 0.97;
          const y = r * Math.sin(i * turn) * 0.97;
          const radius = ((0.72 * dot) / 100 / Math.sqrt(seeds)) * (0.5 + 0.6 * r);
          ctx.moveTo(x + radius, y);
          ctx.arc(x, y, radius, 0, TAU);
        }
        ctx.fill();
      }
    } else if (mode === "maurer") {
      const walk = new Float32Array(722);
      for (let k = 0; k <= 360; k++) {
        const t = (k * stride * Math.PI) / 180;
        const r = Math.sin(petals * t);
        walk[k * 2] = r * Math.cos(t);
        walk[k * 2 + 1] = -r * Math.sin(t);
      }
      ctx.lineWidth = 0.9 / size;
      ctx.strokeStyle = alpha(colors.hues[1], 0.8);
      stroke(ctx, walk);
      const outline = new Float32Array(1442);
      for (let k = 0; k <= 720; k++) {
        const t = (k / 720) * TAU;
        const r = Math.sin(petals * t);
        outline[k * 2] = r * Math.cos(t);
        outline[k * 2 + 1] = -r * Math.sin(t);
      }
      ctx.lineWidth = 2 / size;
      ctx.strokeStyle = colors.strong;
      stroke(ctx, outline);
    } else {
      const k = petals / divide;
      const offset = core / 100;
      const steps = Math.min(5000, Math.ceil(divide * Math.max(1, k) * 160));
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * TAU * divide;
        const r = ((offset + Math.cos(k * t)) / (1 + offset)) * bloom;
        ctx.lineTo(r * Math.cos(t), -r * Math.sin(t));
      }
      ctx.closePath();
      ctx.fillStyle = alpha(colors.accent, 0.24);
      ctx.fill("evenodd");
      ctx.lineWidth = 2 / size;
      ctx.strokeStyle = colors.strong;
      ctx.stroke();
    }
    ctx.restore();
  }, false);
  const label =
    mode === "sunflower"
      ? "Sunflower head of " + seeds + " seeds turned " + angle.toFixed(1) + " degrees apart"
      : mode === "maurer"
        ? "Maurer rose with " + petals + " petals joined every " + Math.round(stride) + " degrees"
        : "Rose curve with " + lobes + " petals";
  return (
    <div className="lab">
      <div className="lab-stage">
        <canvas ref={ref} role="img" aria-label={label} />
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          {mode !== "sunflower" && (
            <Slider
              label="Petal count"
              value={petals}
              set={setPetals}
              min={mode === "maurer" ? 2 : 1}
              max={12}
            />
          )}
          {mode === "rose" && <Slider label="Divide by" value={divide} set={setDivide} min={1} max={9} />}
          {mode === "rose" && (
            <Slider label="Open center" value={core} set={setCore} max={150} text={core + "%"} />
          )}
          {mode === "maurer" && (
            <Slider
              label="Step"
              value={Math.round(stride)}
              set={setStride}
              min={1}
              max={179}
              text={Math.round(stride) + "°"}
            />
          )}
          {mode === "sunflower" && (
            <>
              <Slider
                label="Turn"
                value={angle}
                set={setAngle}
                min={100}
                max={180}
                step={0.1}
                text={angle.toFixed(1) + "°"}
              />
              <Slider label="Seeds" value={seeds} set={setSeeds} min={100} max={1600} step={50} />
              <Slider label="Seed size" value={dot} set={setDot} min={25} max={100} text={dot + "%"} />
            </>
          )}
        </div>
        <div className="fx-actions">
          {animated && mode === "rose" && (
            <button
              onClick={() => {
                setOpen(0);
                setMoving(true);
              }}
            >
              <Play size={16} />
              Bloom
            </button>
          )}
          {animated && mode !== "rose" && (
            <button aria-pressed={moving} onClick={() => setMoving(!moving)}>
              {moving ? <Pause size={16} /> : <Play size={16} />}
              {mode === "maurer" ? "Sweep" : "Drift"}
            </button>
          )}
          {mode === "sunflower" && <button onClick={() => setAngle(137.5)}>Golden angle</button>}
          {mode !== "sunflower" && (
            <button
              onClick={() => {
                setPetals(2 + Math.floor(Math.random() * 10));
                setDivide(1 + Math.floor(Math.random() * 5));
                setStride(1 + Math.floor(Math.random() * 178));
              }}
            >
              <Dices size={16} />
              Shuffle
            </button>
          )}
        </div>
        <p className="lab-note">
          {mode === "sunflower"
            ? "Near 137.5° every seed finds a gap. A tenth of a degree away, spokes appear."
            : mode === "maurer"
              ? "361 straight chords walk the rose in " + Math.round(stride) + "° strides."
              : "r = cos(" + (divide > 1 ? petals + "/" + divide : petals) + "θ) draws " + lobes + " petals."}
        </p>
      </div>
    </div>
  );
}

/* Bezier explorer */

type Point = { x: number; y: number };
// The drawing is 400 by 300 and the stage keeps that ratio, so a handle placed
// in percentages sits exactly on its point.
const spot = (p: Point) => (p.x * 400).toFixed(1) + " " + (p.y * 300).toFixed(1);
const between = (a: Point, b: Point, t: number) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
const place = (p: Point) => percent(p.x) + " across, " + percent(p.y) + " down";
function update(list: Point[], index: number, x: number, y: number) {
  return list.map((p, i) => (i === index ? { x, y } : p));
}
function Cubic({ animated }: { animated: boolean }) {
  const [points, setPoints] = useState<Point[]>([
    { x: 0.1, y: 0.82 },
    { x: 0.26, y: 0.14 },
    { x: 0.72, y: 0.12 },
    { x: 0.9, y: 0.8 },
  ]);
  const [t, setT] = useState(0.38);
  const [playing, setPlaying] = useState(false);
  const [build, setBuild] = useState(true);
  const heading = useRef(1);
  useFrame(playing && animated, (dt) => {
    const next = t + heading.current * dt * 0.3;
    if (next >= 1 || next <= 0) heading.current *= -1;
    setT(limit(next, 0, 1));
  });
  const [p0, p1, p2, p3] = points;
  const first = [between(p0, p1, t), between(p1, p2, t), between(p2, p3, t)];
  const second = [between(first[0], first[1], t), between(first[1], first[2], t)];
  const pen = between(second[0], second[1], t);
  return (
    <div className="lab">
      <div className="lab-stage lab-plot" role="group" aria-label="Cubic curve with four movable points">
        <svg viewBox="0 0 400 300" aria-hidden="true">
          <polyline className="lab-guide" points={points.map(spot).join(" ")} />
          <path className="lab-line" d={"M" + spot(p0) + "C" + spot(p1) + " " + spot(p2) + " " + spot(p3)} />
          {build && (
            <>
              <polyline className="lab-build" points={first.map(spot).join(" ")} />
              <polyline className="lab-build" data-level="2" points={second.map(spot).join(" ")} />
              {[...first, ...second].map((p, i) => (
                <circle key={i} className="lab-node" cx={p.x * 400} cy={p.y * 300} r="4" />
              ))}
            </>
          )}
          <circle className="lab-pen" cx={pen.x * 400} cy={pen.y * 300} r="7" />
        </svg>
        {points.map((p, i) => (
          <Handle
            key={i}
            x={p.x}
            y={p.y}
            shape={i % 3 ? "ring" : "square"}
            label={(i % 3 ? "Control point " + i : i ? "End point" : "Start point") + ", " + place(p)}
            move={(x, y) => setPoints(update(points, i, x, y))}
          />
        ))}
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider
            label="Position t"
            value={Math.round(t * 100)}
            set={(n) => setT(n / 100)}
            text={t.toFixed(2)}
          />
        </div>
        <div className="fx-actions">
          {animated && (
            <button aria-pressed={playing} onClick={() => setPlaying(!playing)}>
              {playing ? <Pause size={16} /> : <Play size={16} />}
              Travel
            </button>
          )}
          <button aria-pressed={build} onClick={() => setBuild(!build)}>
            Construction
          </button>
        </div>
        <p className="lab-note">
          Each pair of points is split at t = {t.toFixed(2)}, then the splits are split again. The last split
          is the pen, now {place(pen)}.
        </p>
      </div>
    </div>
  );
}
const eases: Record<string, number[]> = {
  ease: [0.25, 0.1, 0.25, 1],
  in: [0.42, 0, 1, 1],
  out: [0, 0, 0.58, 1],
  "in-out": [0.42, 0, 0.58, 1],
  back: [0.34, 1.4, 0.64, 1],
  linear: [0.25, 0.25, 0.75, 0.75],
};
const curve1 = (t: number, a: number, b: number) =>
  3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
// Output of a CSS cubic-bezier timing function for a time between 0 and 1.
function eased([x1, y1, x2, y2]: number[], time: number) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 22; i++) {
    const middle = (low + high) / 2;
    if (curve1(middle, x1, x2) < time) low = middle;
    else high = middle;
  }
  return curve1((low + high) / 2, y1, y2);
}
function Easing({ animated }: { animated: boolean }) {
  const [value, setValue] = useState(eases.ease);
  const [clock, setClock] = useState(0);
  const [playing, setPlaying] = useState(false);
  useFrame(playing && animated, (dt) => setClock((clock + dt / 2.2) % 1));
  // The unit square sits inside the stage with headroom for overshoot.
  const graph = (x: number, y: number) => ({ x: 0.14 + 0.72 * x, y: 0.78 - 0.56 * y });
  const origin = graph(0, 0);
  const end = graph(1, 1);
  const one = graph(value[0], value[1]);
  const two = graph(value[2], value[3]);
  const css = "cubic-bezier(" + value.map((n) => +n.toFixed(2)).join(", ") + ")";
  const name = Object.keys(eases).find((key) => eases[key].every((n, i) => Math.abs(n - value[i]) < 0.005));
  const moveTo = (index: number) => (x: number, y: number) => {
    const next = [...value];
    next[index] = +limit((x - 0.14) / 0.72, 0, 1).toFixed(2);
    next[index + 1] = +limit((0.78 - y) / 0.56, -0.35, 1.35).toFixed(2);
    setValue(next);
  };
  // Travel covers the first two thirds of each loop, then the dot rests.
  const travel = Math.min(1, clock / 0.66);
  const along = (time: number) => 8 + 84 * ((eased(value, time) + 0.35) / 1.7) + "%";
  return (
    <div className="lab">
      <div className="lab-stage lab-plot" role="group" aria-label="Easing curve with two movable handles">
        <svg viewBox="0 0 400 300" aria-hidden="true">
          <rect className="lab-frame" x={origin.x * 400} y={end.y * 300} width={288} height={168} />
          <line
            className="lab-guide"
            x1={origin.x * 400}
            y1={origin.y * 300}
            x2={end.x * 400}
            y2={end.y * 300}
          />
          <polyline className="lab-build" points={spot(origin) + " " + spot(one)} />
          <polyline className="lab-build" points={spot(end) + " " + spot(two)} />
          <path
            className="lab-line"
            d={"M" + spot(origin) + "C" + spot(one) + " " + spot(two) + " " + spot(end)}
          />
          <text className="lab-axis" x={origin.x * 400} y={origin.y * 300 + 20}>
            time
          </text>
          <text className="lab-axis" x={origin.x * 400 - 8} y={end.y * 300 + 4} textAnchor="end">
            end
          </text>
        </svg>
        <Handle x={one.x} y={one.y} label={"First handle, " + value[0] + ", " + value[1]} move={moveTo(0)} />
        <Handle x={two.x} y={two.y} label={"Second handle, " + value[2] + ", " + value[3]} move={moveTo(2)} />
      </div>
      <div className="fx-panel lab-console">
        <Field label="Preset">
          <Choices
            label="Easing preset"
            labels={Object.keys(eases)}
            active={name ?? ""}
            select={(key) => setValue(eases[key])}
          />
        </Field>
        <div className="lab-track" role="img" aria-label="Eleven even moments along the motion">
          {Array.from({ length: 11 }, (_, i) => (
            <i key={i} style={{ left: along(i / 10) }} />
          ))}
          {playing && animated && <b style={{ left: along(travel) }} />}
        </div>
        <div className="fx-actions">
          {animated && (
            <button aria-pressed={playing} onClick={() => setPlaying(!playing)}>
              {playing ? <Pause size={16} /> : <Play size={16} />}
              Preview
            </button>
          )}
          <CopyText value={css} />
        </div>
        <code className="lab-code">{css}</code>
      </div>
    </div>
  );
}
function Spline({ animated }: { animated: boolean }) {
  const [points, setPoints] = useState<Point[]>([
    { x: 0.1, y: 0.62 },
    { x: 0.3, y: 0.2 },
    { x: 0.52, y: 0.72 },
    { x: 0.72, y: 0.3 },
    { x: 0.9, y: 0.6 },
  ]);
  const [tension, setTension] = useState(0);
  const [closed, setClosed] = useState(false);
  const [clock, setClock] = useState(0.3);
  const [playing, setPlaying] = useState(false);
  useFrame(playing && animated, (dt) => setClock((clock + dt / 5) % 1));
  const count = points.length;
  const spans = closed ? count : count - 1;
  const get = (i: number) => (closed ? points[(i + count) % count] : points[limit(i, 0, count - 1)]);
  const pull = (1 - tension / 100) / 6;
  const segments = Array.from({ length: spans }, (_, i) => {
    const [before, from, to, after] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    return [
      from,
      { x: from.x + (to.x - before.x) * pull, y: from.y + (to.y - before.y) * pull },
      { x: to.x - (after.x - from.x) * pull, y: to.y - (after.y - from.y) * pull },
      to,
    ];
  });
  const d =
    "M" +
    spot(points[0]) +
    segments.map((s) => "C" + spot(s[1]) + " " + spot(s[2]) + " " + spot(s[3])).join("");
  const index = Math.min(spans - 1, Math.floor(clock * spans));
  const local = clock * spans - index;
  const [s0, s1, s2, s3] = segments[index];
  const pen = between(
    between(between(s0, s1, local), between(s1, s2, local), local),
    between(between(s1, s2, local), between(s2, s3, local), local),
    local,
  );
  function add() {
    const length = (k: number) => Math.hypot(get(k + 1).x - get(k).x, get(k + 1).y - get(k).y);
    let longest = 0;
    for (let i = 1; i < spans; i++) if (length(i) > length(longest)) longest = i;
    const middle = between(get(longest), get(longest + 1), 0.5);
    setPoints([...points.slice(0, longest + 1), middle, ...points.slice(longest + 1)]);
  }
  return (
    <div className="lab">
      <div
        className="lab-stage lab-plot"
        role="group"
        aria-label={"Smooth path through " + count + " movable points"}
      >
        <svg viewBox="0 0 400 300" aria-hidden="true">
          <polyline
            className="lab-guide"
            points={[...points, ...(closed ? [points[0]] : [])].map(spot).join(" ")}
          />
          <path className="lab-line" d={d + (closed ? "Z" : "")} />
          <circle className="lab-pen" cx={pen.x * 400} cy={pen.y * 300} r="7" />
        </svg>
        {points.map((p, i) => (
          <Handle
            key={i}
            x={p.x}
            y={p.y}
            label={"Point " + (i + 1) + " of " + count + ", " + place(p)}
            move={(x, y) => setPoints(update(points, i, x, y))}
            remove={count > 3 ? () => setPoints(points.filter((_, j) => j !== i)) : undefined}
          >
            {i + 1}
          </Handle>
        ))}
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider label="Tension" value={tension} set={setTension} text={tension + "%"} />
          <Slider
            label="Position"
            value={Math.round(clock * 100)}
            set={(n) => setClock(Math.min(0.999, n / 100))}
            text={Math.round(clock * 100) + "%"}
          />
        </div>
        <div className="fx-actions">
          <button disabled={count >= 8} onClick={add}>
            <Plus size={16} />
            Add point
          </button>
          <button disabled={count <= 3} onClick={() => setPoints(points.slice(0, -1))}>
            <Minus size={16} />
            Remove point
          </button>
          <button aria-pressed={closed} onClick={() => setClosed(!closed)}>
            Closed loop
          </button>
          {animated && (
            <button aria-pressed={playing} onClick={() => setPlaying(!playing)}>
              {playing ? <Pause size={16} /> : <Play size={16} />}
              Travel
            </button>
          )}
        </div>
        <p className="lab-note">
          The path passes through all {count} points. More tension pulls it toward straight lines.
        </p>
      </div>
    </div>
  );
}
export function Bezier(props: View) {
  const animated = useMotion(props.motion);
  if (props.mode === "easing") return <Easing animated={animated} />;
  if (props.mode === "spline") return <Spline animated={animated} />;
  return <Cubic animated={animated} />;
}

/* Fractal tree */

function Branches(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [depth, setDepth] = useState(9);
  const [spread, setSpread] = useState(26);
  const [shrink, setShrink] = useState(72);
  const [lean, setLean] = useState(4);
  const [fork, setFork] = useState("two");
  const [wind, setWind] = useState(false);
  const [grown, setGrown] = useState(1);
  const [growing, setGrowing] = useState(false);
  const levels = Math.min(depth, fork === "three" ? 7 : 11);
  const size = growing && !animated ? 1 : grown;
  useFrame(growing && animated, (dt) => {
    const next = Math.min(1, grown + dt / 2.6);
    setGrown(next);
    if (next >= 1) setGrowing(false);
  });
  const { ref } = useCanvas(({ ctx, w, h, time }) => {
    ctx.clearRect(0, 0, w, h);
    const reach = levels * size;
    const ratio = shrink / 100;
    // Batch segments by generation so each one is stroked in a single pass.
    const batches: number[][] = Array.from({ length: levels + 1 }, () => []);
    const tips: number[] = [];
    let total = 0;
    for (let i = 0; i < levels; i++) total += Math.pow(ratio, i);
    const trunk = (Math.min(h * 0.86, w * 0.8) / total) * 0.98;
    const grow = (x: number, y: number, angle: number, length: number, level: number) => {
      const part = limit(reach - level, 0, 1);
      if (!part) return;
      const sway = wind ? Math.sin(time * 1.4 + level * 0.8 + x * 0.01) * 0.035 * (level + 1) : 0;
      const tilt = angle + sway;
      const tx = x + Math.sin(tilt) * length * part;
      const ty = y - Math.cos(tilt) * length * part;
      batches[level].push(x, y, tx, ty);
      if (level + 1 >= levels || part < 1) {
        tips.push(tx, ty);
        return;
      }
      const arms = fork === "three" ? [-1, 0, 1] : [-1, 1];
      for (const arm of arms)
        grow(tx, ty, tilt + ((arm * spread + lean) * Math.PI) / 180, length * ratio, level + 1);
    };
    grow(w / 2, h - 10, 0, trunk, 0);
    ctx.lineCap = "round";
    batches.forEach((segments, level) => {
      ctx.beginPath();
      for (let i = 0; i < segments.length; i += 4) {
        ctx.moveTo(segments[i], segments[i + 1]);
        ctx.lineTo(segments[i + 2], segments[i + 3]);
      }
      ctx.lineWidth = Math.max(0.7, (trunk / 11) * Math.pow(0.68, level));
      ctx.strokeStyle = mix(colors.ink, colors.strong, level / Math.max(1, levels - 1));
      ctx.stroke();
    });
    if (levels > 3) {
      ctx.fillStyle = alpha(colors.hues[2], 0.8);
      ctx.beginPath();
      const leaf = limit(trunk / 28, 1.3, 4);
      for (let i = 0; i < tips.length; i += 2) {
        ctx.moveTo(tips[i] + leaf, tips[i + 1]);
        ctx.arc(tips[i], tips[i + 1], leaf, 0, TAU);
      }
      ctx.fill();
    }
  }, animated && wind);
  return (
    <div className="lab">
      <div className="lab-stage">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            "Tree that forks in " + fork + " for " + levels + " generations at " + spread + " degrees"
          }
        />
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider label="Generations" value={levels} set={setDepth} min={1} max={fork === "three" ? 7 : 11} />
          <Slider label="Fork angle" value={spread} set={setSpread} min={6} max={70} text={spread + "°"} />
          <Slider
            label="Branch length"
            value={shrink}
            set={setShrink}
            min={50}
            max={82}
            text={shrink + "%"}
          />
          <Slider label="Lean" value={lean} set={setLean} min={-30} max={30} text={lean + "°"} />
        </div>
        <Field label="Each branch forks in">
          <Choices label="Branches per fork" labels={["two", "three"]} active={fork} select={setFork} />
        </Field>
        <div className="fx-actions">
          {animated && (
            <button
              onClick={() => {
                setGrown(0);
                setGrowing(true);
              }}
            >
              <Play size={16} />
              Grow
            </button>
          )}
          {animated && (
            <button aria-pressed={wind} onClick={() => setWind(!wind)}>
              Wind
            </button>
          )}
        </div>
        <p className="lab-note">
          {Math.pow(fork === "three" ? 3 : 2, levels - 1).toLocaleString("en-US")} twigs from one rule
          repeated {levels} times.
        </p>
      </div>
    </div>
  );
}
// Four affine maps chosen at random. The first three numbers of each row
// transform x, the next three transform y, and the last is how often it is used.
const species: Record<string, number[][]> = {
  lady: [
    [0, 0, 0, 0, 0.16, 0, 0.01],
    [0.85, 0.04, 0, -0.04, 0.85, 1.6, 0.85],
    [0.2, -0.26, 0, 0.23, 0.22, 1.6, 0.07],
    [-0.15, 0.28, 0, 0.26, 0.24, 0.44, 0.07],
  ],
  maidenhair: [
    [0, 0, 0, 0, 0.25, -0.4, 0.02],
    [0.95, 0.005, -0.002, -0.005, 0.93, 0.5, 0.84],
    [0.035, -0.2, -0.09, 0.16, 0.04, 0.02, 0.07],
    [-0.04, 0.2, 0.083, 0.16, 0.04, 0.12, 0.07],
  ],
  sword: [
    [0, 0, 0, 0, 0.25, -0.14, 0.02],
    [0.85, 0.02, 0, -0.02, 0.83, 1, 0.84],
    [0.09, -0.28, 0, 0.3, 0.11, 0.6, 0.07],
    [-0.09, 0.28, 0, 0.3, 0.09, 0.7, 0.07],
  ],
};
function Fern(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [kind, setKind] = useState("lady");
  const [curl, setCurl] = useState(0);
  const [density, setDensity] = useState(40);
  const [wind, setWind] = useState(false);
  const { ref } = useCanvas(({ ctx, w, h, time }) => {
    ctx.clearRect(0, 0, w, h);
    const maps = species[kind];
    const bend = curl / 100 + (wind ? Math.sin(time * 0.9) * 0.03 : 0);
    const count = density * 1000;
    const next = random(7);
    // Find the frond first, then draw it centered at the largest size that fits.
    const xs = new Float32Array(count);
    const ys = new Float32Array(count);
    let x = 0;
    let y = 0;
    let [left, right, top] = [0, 0, 0];
    for (let i = 0; i < count; i++) {
      const roll = next();
      let pick = 0;
      let odds = maps[0][6];
      while (pick < 3 && roll > odds) odds += maps[++pick][6];
      const m = maps[pick];
      const turn = pick === 1 ? bend : 0;
      const nx = m[0] * x + (m[1] + turn) * y + m[2];
      y = (m[3] - turn) * x + m[4] * y + m[5];
      x = nx;
      xs[i] = x;
      ys[i] = y;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.max(top, y);
    }
    const scale = Math.min((w - 24) / (right - left || 1), (h - 24) / (top || 1));
    const startX = (w - (right + left) * scale) / 2;
    const dot = Math.max(1, scale / 90);
    for (let band = 0; band < 3; band++) {
      ctx.fillStyle = alpha(mix(colors.strong, colors.hues[2], band / 2), 0.7);
      ctx.beginPath();
      for (let i = 20 + band; i < count; i += 3)
        ctx.rect(startX + xs[i] * scale, h - 12 - ys[i] * scale, dot, dot);
      ctx.fill();
    }
  }, animated && wind);
  return (
    <div className="lab">
      <div className="lab-stage">
        <canvas ref={ref} role="img" aria-label={"Fern frond made of " + density + " thousand points"} />
      </div>
      <div className="fx-panel lab-console">
        <Field label="Species">
          <Choices label="Fern species" labels={Object.keys(species)} active={kind} select={setKind} />
        </Field>
        <div className="lab-sliders">
          <Slider label="Curl" value={curl} set={setCurl} min={-8} max={8} />
          <Slider
            label="Points"
            value={density}
            set={setDensity}
            min={5}
            max={80}
            step={5}
            text={density + "k"}
          />
        </div>
        <div className="fx-actions">
          {animated && (
            <button aria-pressed={wind} onClick={() => setWind(!wind)}>
              Wind
            </button>
          )}
        </div>
        <p className="lab-note">
          Four small rules, chosen by chance {(density * 1000).toLocaleString("en-US")} times, settle into a
          frond.
        </p>
      </div>
    </div>
  );
}
// Rewriting rules. Letters in `draw` move the pen forward, + and - turn it.
const curves: Record<
  string,
  { start: string; rules: Record<string, string>; turn: number; draw: string; max: number }
> = {
  snowflake: { start: "F--F--F", rules: { F: "F+F--F+F" }, turn: 60, draw: "F", max: 5 },
  dragon: { start: "FX", rules: { X: "X+YF+", Y: "-FX-Y" }, turn: 90, draw: "F", max: 12 },
  arrowhead: { start: "A", rules: { A: "B-A-B", B: "A+B+A" }, turn: 60, draw: "AB", max: 7 },
  hilbert: { start: "A", rules: { A: "+BF-AFA-FB+", B: "-AF+BFB+FA-" }, turn: 90, draw: "F", max: 6 },
  levy: { start: "F", rules: { F: "+F--F+" }, turn: 45, draw: "F", max: 12 },
};
function rewrite(name: string, rounds: number) {
  const { start, rules, turn, draw } = curves[name];
  let text = start;
  for (let i = 0; i < rounds; i++) text = text.replace(/[A-Z]/g, (letter) => rules[letter] ?? letter);
  const path = [0, 0];
  let [x, y, heading] = [0, 0, 0];
  for (const letter of text) {
    if (letter === "+") heading += turn;
    else if (letter === "-") heading -= turn;
    else if (draw.includes(letter)) {
      x += Math.cos((heading * Math.PI) / 180);
      y += Math.sin((heading * Math.PI) / 180);
      path.push(x, y);
    }
  }
  return new Float32Array(path);
}
function Curve(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [name, setName] = useState("dragon");
  const [rounds, setRounds] = useState(9);
  const [shown, setShown] = useState(1);
  const [tracing, setTracing] = useState(false);
  const steps = Math.min(rounds, curves[name].max);
  const points = useMemo(() => rewrite(name, steps), [name, steps]);
  const progress = tracing && !animated ? 1 : shown;
  useFrame(tracing && animated, (dt) => {
    const next = Math.min(1, shown + dt / 4);
    setShown(next);
    if (next >= 1) setTracing(false);
  });
  const { ref } = useCanvas(({ ctx, w, h }) => {
    ctx.clearRect(0, 0, w, h);
    let [left, right, top, bottom] = [0, 0, 0, 0];
    for (let i = 0; i < points.length; i += 2) {
      left = Math.min(left, points[i]);
      right = Math.max(right, points[i]);
      top = Math.min(top, points[i + 1]);
      bottom = Math.max(bottom, points[i + 1]);
    }
    const scale = Math.min((w - 28) / (right - left || 1), (h - 28) / (bottom - top || 1));
    ctx.save();
    ctx.translate((w - (right + left) * scale) / 2, (h - (bottom + top) * scale) / 2);
    ctx.scale(scale, scale);
    ctx.lineWidth = limit(scale / 5, 1, 2.4) / scale;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // Color runs along the path so the order of drawing stays readable.
    const total = Math.round((points.length / 2 - 1) * progress);
    const bands = 28;
    for (let band = 0; band < bands; band++) {
      const from = Math.floor((total * band) / bands);
      const to = Math.floor((total * (band + 1)) / bands);
      if (to <= from) continue;
      ctx.strokeStyle = mix(colors.strong, colors.hues[1], band / (bands - 1));
      ctx.beginPath();
      ctx.moveTo(points[from * 2], points[from * 2 + 1]);
      for (let i = from + 1; i <= to; i++) ctx.lineTo(points[i * 2], points[i * 2 + 1]);
      ctx.stroke();
    }
    ctx.restore();
  }, false);
  return (
    <div className="lab">
      <div className="lab-stage">
        <canvas ref={ref} role="img" aria-label={name + " curve after " + steps + " rounds of rewriting"} />
      </div>
      <div className="fx-panel lab-console">
        <Field label="Curve">
          <Choices
            label="Curve"
            labels={Object.keys(curves)}
            active={name}
            select={(key) => {
              setName(key);
              setShown(1);
            }}
          />
        </Field>
        <div className="fx-row">
          <span>Rounds</span>
          <Stepper name="Rounds" value={steps} onValue={setRounds} min={0} max={curves[name].max} />
        </div>
        <div className="fx-actions">
          {animated && (
            <button
              onClick={() => {
                setShown(0);
                setTracing(true);
              }}
            >
              <Play size={16} />
              Trace
            </button>
          )}
        </div>
        <p className="lab-note">
          {(points.length / 2 - 1).toLocaleString("en-US")} strokes. Every round replaces each stroke with a
          smaller copy of the whole rule.
        </p>
      </div>
    </div>
  );
}
export function Fractal(props: View) {
  if (props.mode === "fern") return <Fern {...props} />;
  if (props.mode === "curve") return <Curve {...props} />;
  return <Branches {...props} />;
}
