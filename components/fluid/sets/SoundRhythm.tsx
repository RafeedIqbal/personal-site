import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, Circle, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { Choices } from "../Collections";
import { limit } from "../extra/common";
import {
  Field,
  Slider,
  TAU,
  neighbor,
  useCanvas,
  useFrame,
  useMotion,
  useScheme,
  useWidth,
  type Scheme,
  type View,
} from "./LabKit";
import { Run, Strike, Volume, named, pitch, useClock, useSound } from "./SoundKit";

/* Metronome */

const paces: [number, string][] = [
  [60, "largo"],
  [76, "adagio"],
  [108, "andante"],
  [120, "moderato"],
  [168, "allegro"],
  [999, "presto"],
];
const splits: Record<string, number> = { quarters: 1, eighths: 2, triplets: 3, sixteenths: 4 };
const accentNames = ["silent", "normal", "accented"];
export function Metronome(props: View) {
  const { mode } = props;
  const sound = useSound();
  const animated = useMotion(props.motion);
  const [tempo, setTempo] = useState(96);
  const [meter, setMeter] = useState(4);
  const [split, setSplit] = useState("quarters");
  const [accents, setAccents] = useState([2, 1, 1, 1, 1, 1, 1, 1, 1]);
  const [running, setRunning] = useState(false);
  const [swing, setSwing] = useState({ beat: -1, count: 0, at: 0 });
  const [now, setNow] = useState(0);
  const [taps, setTaps] = useState<number[]>([]);
  const parts = splits[split];
  useClock(
    sound.engine,
    running,
    () => 60 / tempo / parts,
    (step, when, show) => {
      const place = step % (meter * parts);
      const beat = Math.floor(place / parts);
      if (place % parts) sound.engine.drum("tock", { when, gain: 0.2 });
      else {
        const accent = accents[beat];
        if (accent) sound.engine.drum(accent > 1 ? "tick" : "tock", { when, gain: accent > 1 ? 0.9 : 0.55 });
        show(() => setSwing({ beat, count: step / parts, at: when }));
      }
    },
  );
  useFrame(animated && running && mode === "pendulum", () => setNow(sound.engine.time()));
  const toggle = () => {
    sound.engine.wake();
    setSwing({ beat: -1, count: 0, at: 0 });
    setRunning(!running);
  };
  // The arm reaches one side on each beat and crosses to the other by the next.
  const progress = running && swing.beat >= 0 ? limit((now - swing.at) / (60 / tempo), 0, 1) : 0.5;
  const lean = animated ? Math.cos(progress * Math.PI) * 26 * (swing.count % 2 ? -1 : 1) : 0;
  function tap() {
    const time = performance.now();
    const recent = [...taps.filter((old) => time - old < 2400), time].slice(-6);
    sound.engine.drum("tick", { gain: 0.6 });
    setTaps(recent);
    if (recent.length > 1)
      setTempo(limit(Math.round((60000 * (recent.length - 1)) / (time - recent[0])), 30, 240));
  }
  const pace = paces.find(([most]) => tempo < most)![1];
  const beatText = running && swing.beat >= 0 ? "Beat " + (swing.beat + 1) + " of " + meter : "Stopped";
  const readout = (
    <strong>
      {tempo}
      <small>beats a minute</small>
    </strong>
  );
  return (
    <div className="lab">
      {mode === "pendulum" && (
        <div className="lab-stage snd-face">
          <svg
            viewBox="0 10 200 200"
            role="img"
            aria-label={"Pendulum metronome at " + tempo + " beats a minute. " + beatText}
          >
            <path className="snd-case" d="M66 180L90 20h20l24 160z" />
            <path className="snd-base" d="M56 180h88v8H56z" />
            <g className="snd-scale">
              {Array.from({ length: 11 }, (_, i) => (
                <path key={i} d={`M${i % 2 ? 95 : 92} ${36 + i * 11}h${i % 2 ? 10 : 16}`} />
              ))}
            </g>
            <g transform={`rotate(${lean.toFixed(2)} 100 164)`}>
              <path className="snd-rod" d="M100 164V24" />
              <path className="snd-weight" d={`M89 ${30 + ((tempo - 30) / 210) * 104}h22l-3 15h-16z`} />
            </g>
            <circle className="snd-pivot" cx="100" cy="164" r="5" />
          </svg>
          <p className="snd-caption">{beatText}</p>
        </div>
      )}
      {mode === "lights" && (
        <div className="lab-stage snd-face snd-tall snd-readout">
          {readout}
          <div className="snd-beats" role="group" aria-label="Beats. Press one to change its accent.">
            {Array.from({ length: meter }, (_, i) => (
              <button
                key={i}
                type="button"
                data-on={running && swing.beat === i}
                data-accent={accents[i]}
                aria-label={"Beat " + (i + 1) + ", " + accentNames[accents[i]]}
                onClick={() => setAccents(accents.map((level, at) => (at === i ? (level + 2) % 3 : level)))}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p>{beatText}. Press a beat to make it accented, normal or silent.</p>
        </div>
      )}
      {mode === "tap" && (
        <div className="lab-stage snd-face snd-tall snd-readout">
          {readout}
          <Strike className="snd-tap" play={tap}>
            Tap the beat
          </Strike>
          <p>
            {taps.length < 2
              ? "Tap at least twice, in time with the music."
              : "Averaged over your last " + taps.length + " taps."}
          </p>
        </div>
      )}
      <div className="fx-panel lab-console">
        <Slider label="Tempo" value={tempo} set={setTempo} min={30} max={240} text={tempo + " · " + pace} />
        <Slider label="Beats in a bar" value={meter} set={setMeter} min={1} max={9} />
        <Field label="Clicks">
          <Choices label="Clicks" labels={Object.keys(splits)} active={split} select={setSplit} />
        </Field>
        <div className="fx-actions">
          <Run running={running} toggle={toggle} label="Start" />
          {mode === "tap" && (
            <>
              <button disabled={tempo < 60} onClick={() => setTempo(Math.round(tempo / 2))}>
                Half
              </button>
              <button disabled={tempo > 120} onClick={() => setTempo(tempo * 2)}>
                Double
              </button>
              <button disabled={!taps.length} onClick={() => setTaps([])}>
                <RotateCcw size={16} />
                Forget taps
              </button>
            </>
          )}
        </div>
        <Volume sound={sound} />
        {mode !== "lights" && (
          <p className="lab-note">The first beat of every bar clicks higher and louder than the rest.</p>
        )}
      </div>
    </div>
  );
}

/* Drum kit */

const drums: [name: string, label: string, key: string, short: string][] = [
  ["crash", "Crash", "q", "Crash"],
  ["high", "High tom", "w", "High"],
  ["mid", "Mid tom", "e", "Mid"],
  ["ride", "Ride", "r", "Ride"],
  ["open", "Open hat", "a", "Open"],
  ["clap", "Clap", "s", "Clap"],
  ["rim", "Rim", "d", "Rim"],
  ["low", "Low tom", "f", "Low"],
  ["hat", "Closed hat", "z", "Hat"],
  ["snare", "Snare", "x", "Snare"],
  ["kick", "Kick", "c", "Kick"],
  ["cowbell", "Cow bell", "v", "Bell"],
];
// The kit seen from above, with the player at the bottom: center and width of
// each piece on a stage 100 units wide and 120 tall.
const layout: Record<string, number[]> = {
  crash: [22, 17, 32],
  ride: [78, 18, 34],
  open: [12, 47, 22],
  high: [37, 46, 22],
  mid: [62, 46, 23],
  cowbell: [88, 58, 21.2],
  hat: [14, 74, 25],
  kick: [50, 74, 36],
  snare: [31, 103, 27],
  low: [83, 94, 30],
};
const looped = ["high", "open", "clap", "rim", "low", "hat", "snare", "kick"];
const LOOP = 32;
type Hit = { step: number; name: string; layer: number };
const groove: Hit[] = [0, 10, 16, 22, 26]
  .map((step) => ({ step, name: "kick", layer: 0 }))
  .concat([4, 12, 20, 28].map((step) => ({ step, name: "snare", layer: 0 })))
  .concat(
    Array.from({ length: 16 }, (_, i) => ({ step: i * 2, name: i % 4 === 3 ? "open" : "hat", layer: 0 })),
  );
export function DrumKit(props: View) {
  const { mode } = props;
  const sound = useSound();
  const [last, setLast] = useState({ name: "", count: 0 });
  const [tempo, setTempo] = useState(96);
  const [running, setRunning] = useState(false);
  const [recording, setRecording] = useState(false);
  const [click, setClick] = useState(true);
  const [grid, setGrid] = useState("sixteenths");
  const [loop, setLoop] = useState(groove);
  const [layer, setLayer] = useState(1);
  const [step, setStep] = useState(-1);
  const heard = useRef({ step: 0, when: 0 });
  const span = 60 / tempo / 4;
  const looping = running && mode === "looper";
  useClock(
    sound.engine,
    looping,
    () => span,
    (index, when, show) => {
      const place = index % LOOP;
      heard.current = { step: index, when };
      for (const hit of loop) if (hit.step === place) sound.engine.drum(hit.name, { when });
      if (click && place % 4 === 0) sound.engine.drum(place % 16 ? "tock" : "tick", { when, gain: 0.3 });
      show(() => setStep(place));
    },
  );
  const shown = drums.filter(([name]) =>
    mode === "kit" ? layout[name] : mode !== "looper" || looped.includes(name),
  );
  function hit(name: string) {
    sound.engine.drum(name);
    setLast((old) => ({ name, count: old.count + 1 }));
    if (!looping || !recording) return;
    // Place the hit where it was played, pulled to the nearest grid line.
    const snap = grid === "eighths" ? 2 : 1;
    const exact = heard.current.step + (sound.engine.time() - heard.current.when) / span;
    const place = (((Math.round(exact / snap) * snap) % LOOP) + LOOP) % LOOP;
    setLoop((old) =>
      old.some((item) => item.step === place && item.name === name)
        ? old
        : [...old, { step: place, name, layer }],
    );
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    const drum = shown.find(([, , key]) => key === event.key.toLowerCase());
    if (!drum || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    hit(drum[0]);
  }
  const pads = (
    <div className={mode === "kit" ? "snd-kit" : "snd-pads"} role="group" aria-label="Drums" onKeyDown={keys}>
      {mode === "kit" && <i className="snd-throne" aria-hidden="true" />}
      {shown.map(([name, label, key, short]) => (
        <Strike
          key={name}
          data-drum={name}
          data-last={last.name === name}
          style={
            mode === "kit"
              ? {
                  left: layout[name][0] + "%",
                  top: layout[name][1] / 1.2 + "%",
                  width: layout[name][2] + "%",
                }
              : undefined
          }
          aria-label={label}
          aria-keyshortcuts={key}
          play={() => hit(name)}
        >
          {last.name === name && <i key={last.count} />}
          <span>{mode === "kit" ? short : label}</span>
          <kbd aria-hidden="true" data-key={key} />
        </Strike>
      ))}
    </div>
  );
  const toggle = () => {
    sound.engine.wake();
    setRunning(!running);
    setStep(-1);
  };
  return (
    <div className="lab">
      <div className={"lab-stage snd-face" + (mode === "kit" ? " lab-square snd-drums" : " snd-tall")}>
        {mode === "looper" && (
          <svg
            viewBox="0 0 200 200"
            className="snd-loop"
            role="img"
            aria-label={"Two-bar loop holding " + loop.length + " hits"}
          >
            <circle cx="100" cy="100" r="93" />
            {Array.from({ length: LOOP }, (_, i) => (
              <path
                key={i}
                d={`M100 ${i % 4 ? 11 : 8}v${i % 4 ? 4 : 9}`}
                transform={`rotate(${(i * 360) / LOOP} 100 100)`}
              />
            ))}
            {loop.map((item) => {
              const ring = looped.indexOf(item.name);
              const angle = (item.step / LOOP) * TAU - Math.PI / 2;
              const reach = 76 - ring * 7.6;
              return (
                <circle
                  key={item.step + item.name}
                  className="snd-hit"
                  data-on={item.step === step}
                  cx={100 + Math.cos(angle) * reach}
                  cy={100 + Math.sin(angle) * reach}
                  r={item.step === step ? 4.6 : 3.2}
                />
              );
            })}
            {step >= 0 && (
              <path
                className="snd-hand"
                d="M100 100V8"
                transform={`rotate(${(step * 360) / LOOP} 100 100)`}
              />
            )}
          </svg>
        )}
        {pads}
      </div>
      <div className="fx-panel lab-console">
        {mode === "looper" && (
          <>
            <div className="lab-sliders">
              <Slider label="Tempo" value={tempo} set={setTempo} min={60} max={150} text={tempo + " bpm"} />
            </div>
            <Field label="Snap hits to">
              <Choices
                label="Snap hits to"
                labels={["sixteenths", "eighths"]}
                active={grid}
                select={setGrid}
              />
            </Field>
            <div className="fx-actions">
              <Run running={running} toggle={toggle} label="Play loop" />
              <button
                aria-pressed={recording}
                onClick={() => {
                  if (!recording) setLayer(layer + 1);
                  setRecording(!recording);
                }}
              >
                <Circle size={14} />
                Record
              </button>
              <button aria-pressed={click} onClick={() => setClick(!click)}>
                Click
              </button>
              <button
                disabled={!loop.some((item) => item.layer)}
                onClick={() =>
                  setLoop(loop.filter((item) => item.layer !== Math.max(...loop.map((old) => old.layer))))
                }
              >
                <Undo2 size={16} />
                Undo take
              </button>
              <button disabled={!loop.length} onClick={() => setLoop([])}>
                <Trash2 size={16} />
                Clear
              </button>
            </div>
            <p className="lab-note" role="status">
              {recording
                ? running
                  ? "Recording. Every drum you play joins the loop."
                  : "Press Play loop, then play along to record."
                : "The loop holds " + loop.length + " hits over two bars. Press Record to add your own."}
            </p>
          </>
        )}
        <Volume sound={sound} />
        <p className="lab-note">
          Press a drum to play it.
          <span className="snd-typed">
            {" "}
            With the drums focused, the letter shown on each one plays it too.
          </span>
          {last.name && " Last played: " + drums.find(([name]) => name === last.name)![1].toLowerCase() + "."}
        </p>
      </div>
    </div>
  );
}

/* Music box */

const STEPS = 32;
const comb = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19].map((step) => 72 + step);
// An original tune: for each step, the teeth that are plucked.
const tune = [
  [2, 0],
  [4],
  [7],
  [],
  [8, 4],
  [],
  [6],
  [],
  [5, 3],
  [],
  [3],
  [5],
  [4, 0],
  [],
  [2],
  [],
  [3, 1],
  [5],
  [8],
  [],
  [7, 5],
  [],
  [5],
  [],
  [4, 1],
  [6],
  [8],
  [11],
  [7, 2, 0],
  [],
  [4],
  [],
];
// The pinned cylinder or punched disc, turned to a step and a fraction past it.
function Barrel({
  disc,
  roll,
  turn,
  rung,
  colors,
  label,
}: {
  disc: boolean;
  roll: number[][];
  turn: number;
  rung: number[];
  colors: Scheme;
  label: string;
}) {
  const { ref } = useCanvas(({ ctx, w, h }) => {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    // How far a step still has to travel to reach the comb, in steps.
    const ahead = (index: number) => (((index - turn) % STEPS) + STEPS) % STEPS;
    if (disc) {
      // Steps run around the disc and teeth run outward. The reading arm stays at the top.
      const reach = Math.min(w, h) * 0.45;
      ctx.translate(w / 2, h / 2);
      ctx.fillStyle = colors.paper;
      ctx.strokeStyle = colors.ink;
      ctx.beginPath();
      ctx.arc(0, 0, reach, 0, TAU);
      ctx.fill();
      ctx.stroke();
      for (let index = 0; index < STEPS; index += 4) {
        const angle = (ahead(index) / STEPS) * TAU - Math.PI / 2;
        ctx.strokeStyle = colors.rule;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * reach * 0.24, Math.sin(angle) * reach * 0.24);
        ctx.lineTo(Math.cos(angle) * reach * 0.96, Math.sin(angle) * reach * 0.96);
        ctx.stroke();
      }
      ctx.fillStyle = colors.ink;
      roll.forEach((teeth, index) => {
        const angle = (ahead(index) / STEPS) * TAU - Math.PI / 2;
        for (const tooth of teeth) {
          const ring = reach * (0.3 + (tooth / comb.length) * 0.64);
          ctx.beginPath();
          ctx.arc(Math.cos(angle) * ring, Math.sin(angle) * ring, Math.max(2, reach * 0.024), 0, TAU);
          ctx.fill();
        }
      });
      ctx.beginPath();
      ctx.arc(0, 0, reach * 0.07, 0, TAU);
      ctx.fill();
      // The arm, with a marker over every tooth that is sounding.
      ctx.strokeStyle = colors.strong;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -reach * 0.24);
      ctx.lineTo(0, -reach * 1.06);
      ctx.stroke();
      ctx.fillStyle = colors.accent;
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 1.5;
      for (const tooth of rung) {
        ctx.beginPath();
        ctx.arc(0, -reach * (0.3 + (tooth / comb.length) * 0.64), Math.max(3.5, reach * 0.036), 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      return;
    }
    // A drum seen from the front. Pins come over the top and travel down to the comb.
    const left = w * 0.12;
    const span = w * 0.7;
    const radius = h * 0.3;
    const middle = h * 0.4;
    const width = span / comb.length;
    ctx.strokeStyle = colors.ink;
    ctx.beginPath();
    ctx.moveTo(left - w * 0.05, middle);
    ctx.lineTo(left + span + w * 0.09, middle);
    ctx.stroke();
    ctx.fillStyle = colors.paper;
    ctx.beginPath();
    ctx.roundRect(left, middle - radius, span, radius * 2, 6);
    ctx.fill();
    ctx.stroke();
    for (let index = 0; index < STEPS; index += 4) {
      if (ahead(index) > STEPS / 2) continue;
      const y = middle + Math.sin(Math.PI / 2 - (ahead(index) / STEPS) * TAU) * radius;
      ctx.strokeStyle = colors.rule;
      ctx.beginPath();
      ctx.moveTo(left + 3, y);
      ctx.lineTo(left + span - 3, y);
      ctx.stroke();
    }
    ctx.fillStyle = colors.ink;
    roll.forEach((teeth, index) => {
      if (ahead(index) > STEPS / 2) return;
      const angle = Math.PI / 2 - (ahead(index) / STEPS) * TAU;
      const tall = Math.max(1.5, width * 0.42 * Math.cos(angle));
      for (const tooth of teeth) {
        ctx.fillRect(
          left + (tooth + 0.29) * width,
          middle + Math.sin(angle) * radius - tall,
          width * 0.42,
          tall,
        );
      }
    });
    // The crank turns once for every eight steps.
    const crank = (turn / 8) * TAU;
    const axle = left + span + w * 0.09;
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(axle, middle);
    ctx.lineTo(axle, middle + Math.sin(crank) * h * 0.12);
    ctx.stroke();
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(axle, middle + Math.sin(crank) * h * 0.12, Math.max(5, w * 0.018), 0, TAU);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Long teeth sound low and short teeth sound high. They share one steel plate.
    const foot = middle + radius + 3;
    ctx.fillStyle = colors.wash;
    ctx.beginPath();
    ctx.moveTo(left, foot + h * 0.2);
    ctx.lineTo(left + span, foot + h * 0.08);
    ctx.lineTo(left + span, foot + h * 0.28);
    ctx.lineTo(left, foot + h * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    comb.forEach((_, tooth) => {
      const on = rung.includes(tooth);
      ctx.fillStyle = on ? colors.accent : colors.wash;
      ctx.beginPath();
      ctx.roundRect(
        left + (tooth + 0.16) * width,
        middle + radius + 3 + (on ? 3 : 0),
        width * 0.68,
        h * (0.24 - tooth * 0.011),
        3,
      );
      ctx.fill();
      ctx.stroke();
    });
  }, false);
  return <canvas ref={ref} role="img" aria-label={label} />;
}
export function MusicBox(props: View) {
  const { mode } = props;
  const sound = useSound();
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [frame, width] = useWidth<HTMLDivElement>();
  const [roll, setRoll] = useState(tune);
  const [tempo, setTempo] = useState(100);
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [spring, setSpring] = useState(0);
  const [backward, setBackward] = useState(false);
  const [spot, setSpot] = useState(0);
  const [clock, setClock] = useState(0);
  const [spun, setSpun] = useState({ at: 0, span: 0.3 });
  const grid = useRef<HTMLDivElement>(null);
  // The next step to pluck, and how many steps the spring has left.
  const head = useRef(0);
  const wound = useRef(0);
  const sprung = mode === "cylinder";
  const reverse = backward && mode === "disc";
  const live = running && (!sprung || spring > 0);
  // A spring slows the tune as it runs down.
  const gap = (30 / tempo) * (sprung ? 1 + Math.max(0, 6 - spring) * 0.22 : 1);
  const play = (index: number, when?: number) =>
    roll[index].forEach((tooth) =>
      sound.engine.bell(comb[tooth], { when, metal: "tine", long: 1.7, gain: 0.34 }),
    );
  useClock(
    sound.engine,
    live,
    () => gap,
    (_, when, show) => {
      if (sprung && wound.current < 1) return;
      if (sprung) wound.current--;
      const left = wound.current;
      const place = head.current;
      head.current = (place + (reverse ? STEPS - 1 : 1)) % STEPS;
      play(place, when);
      show(() => {
        setSpun({ at: when, span: gap });
        setStep(place);
        if (sprung) setSpring(left);
      });
    },
  );
  useFrame(animated && live && mode !== "strip", () => setClock(sound.engine.time()));
  const toggle = (index: number, tooth: number) => {
    const on = roll[index].includes(tooth);
    if (!on) sound.engine.bell(comb[tooth], { metal: "tine", long: 1.7, gain: 0.34 });
    setRoll(
      roll.map((teeth, i) =>
        i !== index ? teeth : on ? teeth.filter((old) => old !== tooth) : [...teeth, tooth],
      ),
    );
  };
  // Move the tune to a step and pluck it, as turning the handle by hand would.
  const seek = (next: number) => {
    head.current = (next + (reverse ? STEPS - 1 : 1)) % STEPS;
    play(next);
    setStep(next);
  };
  // How many steps of the strip fit, at a size a finger can press.
  const shown = width > 800 ? 32 : width > 400 ? 16 : 8;
  const page = Math.floor(step / shown);
  const pages = Array.from({ length: STEPS / shown }, (_, i) => i * shown + 1 + "–" + (i + 1) * shown);
  const cursor = Math.min(spot, shown * comb.length - 1);
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const next = neighbor(event.key, cursor, shown, shown * comb.length);
    if (next === null) return;
    setSpot(next);
    grid.current?.querySelector<HTMLElement>(`[data-cell="${next}"]`)?.focus();
  }
  // The fraction of a step since the last pluck, for smooth turning.
  const glide = animated && live ? limit((clock - spun.at) / spun.span, 0, 1) : 0;
  const notes = roll[step].map((tooth) => named(comb[tooth])).join(" and ") || "a rest";
  return (
    <div className="lab">
      {mode === "strip" ? (
        <div className="lab-stage snd-face snd-tall" ref={frame}>
          <div
            ref={grid}
            className="snd-strip"
            role="group"
            aria-label={"Paper strip, steps " + pages[page] + " of " + STEPS}
            style={{ "--cells": shown } as CSSProperties}
            onKeyDown={keys}
          >
            {[...comb].reverse().flatMap((midi, row) => [
              <span key={midi} aria-hidden="true">
                {pitch(midi)}
              </span>,
              ...Array.from({ length: shown }, (_, column) => {
                const index = page * shown + column;
                const tooth = comb.length - 1 - row;
                const cell = row * shown + column;
                return (
                  <button
                    key={midi + "-" + column}
                    type="button"
                    data-cell={cell}
                    data-now={index === step}
                    data-beat={index % 4 === 0}
                    tabIndex={cell === cursor ? 0 : -1}
                    aria-pressed={roll[index].includes(tooth)}
                    aria-label={"Step " + (index + 1) + ", " + named(midi)}
                    onClick={() => {
                      setSpot(cell);
                      toggle(index, tooth);
                    }}
                  />
                );
              }),
            ])}
          </div>
        </div>
      ) : (
        <div className="lab-stage snd-face" ref={frame}>
          <Barrel
            disc={mode === "disc"}
            roll={roll}
            turn={step + glide * (reverse ? -1 : 1)}
            rung={glide < 0.7 ? roll[step] : []}
            colors={colors}
            label={
              (mode === "disc" ? "Punched disc" : "Pinned cylinder") +
              (" at step " + (step + 1) + " of " + STEPS + ", playing " + notes)
            }
          />
        </div>
      )}
      <div className="fx-panel lab-console">
        {mode !== "strip" ? (
          <Field label={"Teeth plucked at step " + (step + 1)}>
            <div className="snd-set" role="group" aria-label={"Teeth plucked at step " + (step + 1)}>
              {comb.map((midi, tooth) => (
                <button
                  key={midi}
                  type="button"
                  aria-pressed={roll[step].includes(tooth)}
                  onClick={() => toggle(step, tooth)}
                >
                  {named(midi)}
                </button>
              ))}
            </div>
          </Field>
        ) : (
          pages.length > 1 && (
            <Field label="Steps shown">
              <Choices
                label="Steps shown"
                labels={pages}
                active={pages[page]}
                select={(name) => seek(pages.indexOf(name) * shown)}
              />
            </Field>
          )
        )}
        <div className="lab-sliders">
          <Slider label="Speed" value={tempo} set={setTempo} min={50} max={160} text={tempo + " bpm"} />
        </div>
        <div className="fx-actions">
          {sprung && (
            <button
              disabled={spring >= 64}
              onClick={() => {
                sound.engine.wake();
                wound.current = Math.min(64, wound.current + 16);
                setSpring(wound.current);
                setRunning(true);
              }}
            >
              <RotateCcw size={16} />
              Wind the spring
            </button>
          )}
          <Run
            running={live}
            disabled={sprung && !spring}
            label={sprung ? "Release" : "Play"}
            toggle={() => {
              sound.engine.wake();
              setRunning(!live);
            }}
          />
          <button aria-label="Turn back one step" onClick={() => seek((step + STEPS - 1) % STEPS)}>
            <ChevronLeft size={17} />
          </button>
          <button aria-label="Turn on one step" onClick={() => seek((step + 1) % STEPS)}>
            <ChevronRight size={17} />
          </button>
          {mode === "disc" && (
            <button
              aria-pressed={backward}
              onClick={() => {
                head.current = (step + (backward ? 1 : STEPS - 1)) % STEPS;
                setBackward(!backward);
              }}
            >
              Spin backward
            </button>
          )}
          <button onClick={() => setRoll(roll.map(() => []))}>
            <Trash2 size={16} />
            Clear
          </button>
          <button onClick={() => setRoll(tune)}>Restore tune</button>
        </div>
        <p className="lab-note" role={live ? undefined : "status"}>
          {sprung
            ? spring
              ? "The spring is wound for " + spring + " more steps."
              : "The spring has run down. Wind it to play."
            : "Step " + (step + 1) + " of " + STEPS + " plays " + notes + "."}
        </p>
        <Volume sound={sound} />
        <p className="lab-note">
          {mode === "strip"
            ? "Each punched hole plucks one tooth of the comb. Press a square to punch or fill it."
            : "Turn the " +
              (mode === "disc" ? "disc" : "cylinder") +
              " a step at a time, and change which teeth it plucks there."}
        </p>
      </div>
    </div>
  );
}
