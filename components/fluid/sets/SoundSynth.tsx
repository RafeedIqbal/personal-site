import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { X } from "lucide-react";
import { Choices } from "../Collections";
import { limit } from "../extra/common";
import {
  Field,
  Handle,
  Slider,
  TAU,
  locate,
  neighbor,
  percent,
  useCanvas,
  useMotion,
  useScheme,
  useWidth,
  type Frame,
  type Scheme,
  type View,
} from "./LabKit";
import {
  Keys,
  NOTES,
  Pick,
  Run,
  SCALES,
  Volume,
  ceiling,
  hertz,
  named,
  pitch,
  roll,
  spell,
  useClock,
  useSound,
  type Engine,
  type Held,
} from "./SoundKit";
import { diatonic } from "./SoundTheory";

const wrap = (note: number) => ((note % 12) + 12) % 12;

/* Theremin */

const voicings: Record<string, OscillatorType> = {
  pure: "sine",
  soft: "triangle",
  bright: "sawtooth",
  hollow: "square",
};
const snaps: Record<string, number[] | null> = {
  free: null,
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  major: SCALES.major,
  minor: SCALES.minor,
  pentatonic: SCALES.pentatonic,
};
const registers = ["low", "middle", "high"];
// The nearest pitch that belongs to a scale. A free pitch stays where it is.
function settle(midi: number, tonic: number, steps: number[] | null) {
  if (!steps) return midi;
  let best = Infinity;
  for (let note = Math.floor(midi) - 6; note <= midi + 7; note++) {
    if (steps.includes(wrap(note - tonic)) && Math.abs(note - midi) < Math.abs(best - midi)) best = note;
  }
  return best;
}
// One keyboard step along the pitch axis: the next note of the scale, or half
// a semitone when the pitch is free. A big step is an octave.
function along(from: number, tonic: number, steps: number[] | null, way: number, big: boolean) {
  if (!steps) return from + way * (big ? 12 : 0.5);
  let note = from;
  for (let left = big ? steps.length : 1; left > 0; left--) {
    do note += way;
    while (!steps.includes(wrap(note - tonic)));
  }
  return note;
}
// Loudness as the ear hears it: half the distance is far less than half the gain.
const loud = (level: number) => level ** 2 * 0.5;
export function Theremin(props: View) {
  const { mode } = props;
  const sound = useSound();
  const [frame, width] = useWidth<HTMLDivElement>();
  const [tone, setTone] = useState("pure");
  const [snap, setSnap] = useState("free");
  const [key, setKey] = useState("C");
  const [vibrato, setVibrato] = useState(14);
  const [glide, setGlide] = useState(90);
  const [register, setRegister] = useState("middle");
  const [hand, setHand] = useState({ pitch: 69, level: 0.6 });
  const [sounding, setSounding] = useState<{ mode: string; latched: boolean } | null>(null);
  const voice = useRef<Held | null>(null);
  // A tone belongs to the mode it began in, so swapping modes always ends it.
  const on = sounding?.mode === mode;
  const latched = on && !!sounding?.latched;
  const ribbon = mode === "ribbon";
  const tonic = NOTES.indexOf(key);
  const steps = snaps[snap];
  const names = steps && steps.length < 12 ? spell(tonic, steps) : NOTES;
  const span = ribbon && width <= 560 ? 24 : 36;
  const low = ribbon ? 36 + registers.indexOf(register) * 12 : 48;
  const raw = limit(hand.pitch, low, low + span);
  const sung = settle(raw, tonic, steps);
  const slide = ribbon ? glide / 3000 + 0.004 : 0.02;
  const shown = limit((sung - low) / span, 0, 1);
  const top = ribbon ? 0.5 : 1 - hand.level;
  useEffect(
    () => () => {
      voice.current?.stop();
      voice.current = null;
    },
    [mode],
  );
  // Every change to the hand or the settings reaches the sounding tone here.
  useEffect(() => {
    voice.current?.tune(hertz(sung), slide);
    voice.current?.level(loud(hand.level));
    voice.current?.shape(voicings[tone]);
    voice.current?.vibrato(vibrato);
  }, [sung, slide, hand.level, tone, vibrato]);
  function begin(from: number) {
    if (voice.current) return;
    const audio = sound.engine.wake();
    if (!audio) return;
    // A gentle low-pass keeps the brighter voices from sounding harsh.
    const soften = audio.ctx.createBiquadFilter();
    soften.frequency.value = 3200;
    soften.connect(audio.out);
    voice.current = sound.engine.hold(hertz(from), {
      type: voicings[tone],
      gain: loud(hand.level),
      to: soften,
    });
    voice.current?.vibrato(vibrato);
  }
  function end() {
    voice.current?.stop(0.15);
    voice.current = null;
    setSounding(null);
  }
  function latch() {
    if (latched) return end();
    begin(sung);
    setSounding({ mode, latched: true });
  }
  const reach = (event: PointerEvent<HTMLDivElement>) => {
    const at = locate(event, event.currentTarget);
    setHand({ pitch: low + at.x * span, level: mode === "field" ? 1 - at.y : hand.level });
  };
  // Pressing the playing surface sounds the tone for as long as the press lasts.
  const surface = {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (event.button) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      // A ribbon note slides in from the one before it.
      begin(ribbon ? sung : low + locate(event, event.currentTarget).x * span);
      reach(event);
      setSounding({ mode, latched });
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) reach(event);
    },
    onPointerUp: () => !latched && end(),
    onPointerCancel: () => !latched && end(),
  };
  // Arrow keys on the hand arrive as a small move. Each becomes one musical step.
  function nudge(x: number, y: number) {
    const across = Math.round((x - shown) * 1000);
    const down = Math.round((y - top) * 1000);
    const big = Math.abs(across) > 50 || Math.abs(down) > 50;
    setHand({
      pitch: across ? limit(along(sung, tonic, steps, Math.sign(across), big), low, low + span) : hand.pitch,
      level: limit(hand.level - Math.sign(down) * (big ? 0.2 : 0.05), 0, 1),
    });
  }
  const nearest = Math.round(sung);
  const cents = Math.round((sung - nearest) * 100);
  const told = named(nearest, names) + (cents ? (cents > 0 ? " +" : " −") + Math.abs(cents) + " cents" : "");
  const state = told + ", " + percent(hand.level) + " loud";
  const marks = Array.from({ length: span + 1 }, (_, n) => low + n).filter((note) =>
    (steps ?? SCALES.major).includes(wrap(note - (steps ? tonic : 0))),
  );
  const ends = marks.filter((note) => wrap(note - (steps ? tonic : 0)) === 0);
  const place = (note: number) => ((note - low) / span) * 100;
  const fingertip = (
    <Handle
      x={shown}
      y={top}
      label={
        "Hand at " + state + ". Arrow keys move it. Press to " + (latched ? "release" : "hold") + " the tone."
      }
      move={nudge}
      press={latch}
    />
  );
  return (
    <div className="lab" ref={frame}>
      {mode === "field" && (
        <div className="lab-stage lab-wide snd-air" data-on={on} {...surface}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {marks.map((note) => (
              <path key={note} data-root={ends.includes(note)} d={`M${place(note)} 0V100`} />
            ))}
          </svg>
          <small>louder ↑</small>
          {ends.map((note) => (
            <span key={note} style={{ left: place(note) + "%", translate: -place(note) + "%" }}>
              {named(note, names)}
            </span>
          ))}
          {fingertip}
        </div>
      )}
      {ribbon && (
        <div className="lab-stage snd-face snd-tall snd-ribbon" data-on={on}>
          <div className="snd-ruler" aria-hidden="true">
            {Array.from({ length: span + 1 }, (_, n) => (
              <i
                key={n}
                data-black={[1, 3, 6, 8, 10].includes(wrap(low + n))}
                data-lit={!!steps && steps.includes(wrap(low + n - tonic))}
                data-edge={n ? (n === span ? "end" : undefined) : "start"}
                style={{
                  left: (Math.max(0, n - 0.5) / span) * 100 + "%",
                  width: (n % span ? 100 : 50) / span + "%",
                }}
              >
                {wrap(low + n) === 0 && named(low + n)}
              </i>
            ))}
          </div>
          <div className="snd-band" {...surface}>
            {fingertip}
          </div>
        </div>
      )}
      {mode === "antennas" && (
        <div className="lab-stage lab-wide snd-antennas" data-on={on}>
          <svg viewBox="0 0 200 150" aria-hidden="true">
            <path
              className="snd-field"
              d="M158 44a14 20 0 0 0 0 40M149 35a24 29 0 0 0 0 58M140 26a34 38 0 0 0 0 76"
            />
            <path className="snd-rod" d="M168 100V22M44 108H25a7 7 0 0 0 0 14H44" />
            <path className="snd-rod" d="M62 128l-7 19M158 128l7 19" />
            <rect className="snd-case" x="44" y="100" width="132" height="28" rx="6" />
            <circle className="snd-pivot" cx="96" cy="114" r="4.5" />
            <circle className="snd-pivot" cx="124" cy="114" r="4.5" />
            <text x="160" y="16" textAnchor="end">
              pitch
            </text>
            <text x="14" y="140">
              volume
            </text>
          </svg>
          <Handle
            x={0.38 + ((raw - low) / span) * 0.4}
            y={0.42}
            label={"Right hand, near the pitch antenna: " + told + ". Left and right arrows move it."}
            move={(x) => setHand({ ...hand, pitch: low + limit((x - 0.38) / 0.4, 0, 1) * span })}
            press={latch}
          >
            R
          </Handle>
          <Handle
            x={0.15}
            y={0.66 - hand.level * 0.46}
            label={
              "Left hand, over the volume loop: " + percent(hand.level) + " loud. Up and down arrows move it."
            }
            move={(_, y) => setHand({ ...hand, level: limit((0.66 - y) / 0.46, 0, 1) })}
            press={latch}
          >
            L
          </Handle>
        </div>
      )}
      <div className="fx-panel lab-console">
        <p className="snd-reading">
          <strong>{told}</strong>
          {Math.round(hertz(sung))} Hz · {percent(hand.level)} loud
        </p>
        <Field label="Voice">
          <Choices label="Voice" labels={Object.keys(voicings)} active={tone} select={setTone} />
        </Field>
        <div className="lab-sliders">
          <Pick label="Snap to" value={snap} set={setSnap} options={Object.keys(snaps)} />
          <Pick label="Key" value={key} set={setKey} options={NOTES} />
        </div>
        {ribbon && (
          <Field label="Register">
            <Choices label="Register" labels={registers} active={register} select={setRegister} />
          </Field>
        )}
        <div className="lab-sliders">
          {mode === "antennas" && (
            <Slider
              label="Right hand"
              value={Math.round(((raw - low) / span) * 200) / 2}
              set={(value) => setHand({ ...hand, pitch: low + (value / 100) * span })}
              step={0.5}
              text={told}
            />
          )}
          {mode !== "field" && (
            <Slider
              label={ribbon ? "Loudness" : "Left hand"}
              value={Math.round(hand.level * 100)}
              set={(value) => setHand({ ...hand, level: value / 100 })}
              text={percent(hand.level)}
            />
          )}
          {ribbon && (
            <Slider label="Glide" value={glide} set={setGlide} max={600} step={10} text={glide + " ms"} />
          )}
          <Slider label="Vibrato" value={vibrato} set={setVibrato} max={60} text={vibrato + " cents"} />
        </div>
        <div className="fx-actions">
          <button aria-pressed={latched} onClick={latch}>
            {mode === "antennas" ? (latched ? "Switch off" : "Switch on") : "Hold the tone"}
          </button>
        </div>
        <Volume sound={sound} />
        <p className="lab-note">
          {mode === "field" &&
            "Press and drag in the field: across for pitch, up for loudness. Hold keeps the tone sounding so the arrow keys can play it."}
          {ribbon &&
            "Press along the ribbon to play. Each note slides in from the last by the glide time, and the ruler above shows where the notes lie."}
          {mode === "antennas" &&
            "A theremin is played without touch. The right hand nears the upright antenna to raise the pitch, and the left hand lifts off the loop to grow louder."}
        </p>
      </div>
    </div>
  );
}

/* Modular synth */

const sources = ["VCO A", "VCO B", "Noise", "LFO", "Envelope"];
const targets = ["Mixer", "Pitch", "Cutoff", "Level"];
// Names short enough for the jacks of a patch bay on the narrowest screens.
const brief = [
  ["A", "B", "Noise", "LFO", "Env"],
  ["Mix", "Pitch", "Cut", "Level"],
];
// How far each patch point moves its target: signal into the mixer, cents of
// pitch, cents of cutoff, and gain. A zero is a connection that cannot be made.
const depths = [
  [0.3, 0, 2400, 0.5],
  [0.26, 900, 2400, 0.5],
  [0.2, 300, 1800, 0.4],
  [0, 200, 2400, 0.5],
  [0, 1200, 4200, 1],
];
const open = (source: number, target: number) => depths[source][target] > 0;
// A jack is named by what is printed on it, followed by the full name when the print is shortened.
const jack = (shown: string, full: string) => (full.split(" ").includes(shown) ? full : shown + ", " + full);
const waves = ["sine", "triangle", "sawtooth", "square"];
type Knobs = {
  waveA: string;
  octave: number;
  waveB: string;
  interval: number;
  rate: number;
  depth: number;
  attack: number;
  decay: number;
  cutoff: number;
  resonance: number;
};
// A slider position from 0 to 100 on a scale where each step multiplies.
const curve = (value: number, from: number, ratio: number) => from * ratio ** (value / 100);
const signed = (value: number) => (value > 0 ? "+" : "") + value;
const ranges: Record<string, [min: number, max: number, text: (value: number) => string]> = {
  octave: [-2, 2, signed],
  interval: [-12, 19, (value) => signed(value) + " semitones"],
  rate: [0, 100, (value) => curve(value, 0.2, 100).toFixed(1) + " Hz"],
  depth: [0, 100, (value) => value + "%"],
  attack: [0, 100, (value) => Math.round(curve(value, 2, 500)) + " ms"],
  decay: [0, 100, (value) => Math.round(curve(value, 60, 50)) + " ms"],
  cutoff: [0, 100, (value) => Math.round(curve(value, 80, 100)) + " Hz"],
  resonance: [0, 100, (value) => value + "%"],
};
// Starting points. Each pin is a source and a target by position, so "42"
// sends the envelope to the cutoff.
const patches: Record<string, { knobs: Knobs; pins: string }> = {
  pluck: {
    knobs: {
      waveA: "sawtooth",
      octave: -1,
      waveB: "square",
      interval: 12,
      rate: 40,
      depth: 0,
      attack: 0,
      decay: 44,
      cutoff: 30,
      resonance: 28,
    },
    pins: "00 10 42 43",
  },
  wobble: {
    knobs: {
      waveA: "sawtooth",
      octave: -2,
      waveB: "sawtooth",
      interval: 0,
      rate: 58,
      depth: 85,
      attack: 4,
      decay: 82,
      cutoff: 34,
      resonance: 52,
    },
    pins: "00 10 32 43",
  },
  bell: {
    knobs: {
      waveA: "sine",
      octave: 1,
      waveB: "sine",
      interval: 19,
      rate: 40,
      depth: 0,
      attack: 0,
      decay: 78,
      cutoff: 92,
      resonance: 4,
    },
    pins: "00 11 43",
  },
  wind: {
    knobs: {
      waveA: "sine",
      octave: 0,
      waveB: "sine",
      interval: 7,
      rate: 14,
      depth: 80,
      attack: 74,
      decay: 92,
      cutoff: 46,
      resonance: 62,
    },
    pins: "20 32 43",
  },
  warble: {
    knobs: {
      waveA: "triangle",
      octave: 0,
      waveB: "sine",
      interval: -12,
      rate: 72,
      depth: 100,
      attack: 30,
      decay: 70,
      cutoff: 70,
      resonance: 10,
    },
    pins: "00 10 31 43",
  },
};
const wired = (codes: string) =>
  sources.map((_, s) => targets.map((_, t) => codes.split(" ").includes("" + s + t)));
type Graph = {
  ctx: AudioContext;
  a: OscillatorNode;
  b: OscillatorNode;
  lfo: OscillatorNode;
  swing: GainNode;
  shape: GainNode;
  filter: BiquadFilterNode;
  amp: GainNode;
  gate: GainNode;
  /** What is heard, for the scope. */
  end: AudioNode;
  pins: (GainNode | null)[][];
};
// The whole instrument as one audio graph. Every possible patch point is a
// gain that stays at zero until its pin goes in.
function assemble({ ctx, out }: { ctx: AudioContext; out: GainNode }): Graph {
  const a = ctx.createOscillator();
  const b = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const swing = ctx.createGain();
  lfo.connect(swing);
  const grain = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = grain.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const hiss = ctx.createBufferSource();
  hiss.buffer = grain;
  hiss.loop = true;
  // The envelope is a steady signal whose gain rises and falls with each note.
  const level = ctx.createBuffer(1, 128, ctx.sampleRate);
  level.getChannelData(0).fill(1);
  const steady = ctx.createBufferSource();
  steady.buffer = level;
  steady.loop = true;
  const shape = ctx.createGain();
  shape.gain.value = 0;
  steady.connect(shape);
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const gate = ctx.createGain();
  gate.gain.value = 0;
  // Resonance and stacked patch points can multiply the level many times
  // over. The voice saturates like an overdriven amplifier instead.
  const top = ceiling(ctx, 0.35, 0.7);
  filter.connect(amp).connect(gate).connect(top.input);
  top.output.connect(out);
  const outs: AudioNode[] = [a, b, hiss, swing, shape];
  const pins = outs.map((from, source) =>
    targets.map((_, target) => {
      if (!open(source, target)) return null;
      const pin = ctx.createGain();
      pin.gain.value = 0;
      from.connect(pin);
      if (target === 0) pin.connect(filter);
      else if (target === 1) {
        pin.connect(a.detune);
        // An oscillator never bends its own pitch, which would close a loop.
        if (source > 1) pin.connect(b.detune);
      } else if (target === 2) pin.connect(filter.detune);
      else pin.connect(amp.gain);
      return pin;
    }),
  );
  for (const node of [a, b, lfo, hiss, steady]) node.start();
  return { ctx, a, b, lfo, swing, shape, filter, amp, gate, end: top.output, pins };
}
type Setup = { knobs: Knobs; pins: boolean[][]; drone: boolean; powered: boolean; note: number };
function tune(graph: Graph, { knobs, pins, drone, powered, note }: Setup) {
  const now = graph.ctx.currentTime;
  const set = (param: AudioParam, value: number) => param.setTargetAtTime(value, now, 0.012);
  graph.a.type = knobs.waveA as OscillatorType;
  graph.b.type = knobs.waveB as OscillatorType;
  set(graph.a.frequency, hertz(note + knobs.octave * 12));
  // The second oscillator sits a few cents sharp, which thickens a unison.
  set(graph.b.frequency, hertz(note + knobs.octave * 12 + knobs.interval + 0.05));
  set(graph.lfo.frequency, curve(knobs.rate, 0.2, 100));
  set(graph.swing.gain, knobs.depth / 100);
  set(graph.filter.frequency, curve(knobs.cutoff, 80, 100));
  set(graph.filter.Q, 0.5 + knobs.resonance * 0.17);
  set(graph.amp.gain, drone ? 0.7 : 0);
  set(graph.gate.gain, powered ? 1 : 0);
  graph.pins.forEach((row, source) =>
    row.forEach((pin, target) => pin && set(pin.gain, pins[source][target] ? depths[source][target] : 0)),
  );
}
const outlines: Record<string, (phase: number) => number> = {
  sine: (phase) => Math.sin(phase * TAU),
  triangle: (phase) => 1 - 4 * Math.abs(((phase + 0.25) % 1) - 0.5),
  sawtooth: (phase) => 2 * ((phase + 0.5) % 1) - 1,
  square: (phase) => (phase % 1 < 0.5 ? 1 : -1),
};
// The live output while the synth sounds. At rest, or with motion off, it
// draws the mixed wave that the current settings would make.
function Scope({
  engine,
  graph,
  colors,
  animate,
  outline,
}: {
  engine: Engine;
  graph: RefObject<Graph | null>;
  colors: Scheme;
  animate: boolean;
  outline: (phase: number) => number;
}) {
  const probe = useRef<{ from: AudioNode; node: AnalyserNode; data: Uint8Array<ArrayBuffer> } | null>(null);
  const paint = ({ ctx, w, h }: Frame) => {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1;
    ctx.strokeStyle = colors.rule;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    const made = graph.current;
    let live: Uint8Array | null = null;
    if (animate && made && made.ctx.state === "running") {
      if (probe.current?.from !== made.end) {
        const node = engine.scope(made.end);
        probe.current = node && { from: made.end, node, data: new Uint8Array(node.fftSize) };
      }
      const tap = probe.current;
      if (tap) {
        tap.node.getByteTimeDomainData(tap.data);
        if (tap.data.some((value) => Math.abs(value - 128) > 2)) live = tap.data;
      }
    }
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.strokeStyle = live ? colors.strong : colors.muted;
    ctx.beginPath();
    if (live) {
      // Begin at a rising crossing, so a steady tone holds still on screen.
      const count = live.length / 2;
      let from = 0;
      for (let i = 1; i < count && !from; i++) if (live[i - 1] < 128 && live[i] >= 128) from = i;
      for (let i = 0; i < count; i++)
        ctx.lineTo((i / (count - 1)) * w, h / 2 - ((live[from + i] - 128) / 128) * h * 0.47);
    } else for (let x = 0; x <= w; x += 2) ctx.lineTo(x, h / 2 - outline((x / w) * 2) * h * 0.34);
    ctx.stroke();
  };
  const { ref } = useCanvas(paint, animate);
  return <canvas ref={ref} role="img" aria-label="Oscilloscope showing the output wave" />;
}
function Module({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="snd-module" role="group" aria-label={name}>
      <b>{name}</b>
      {children}
    </div>
  );
}
export function Modular(props: View) {
  const { mode } = props;
  const sound = useSound();
  const colors = useScheme(props);
  const animate = useMotion(props.motion);
  const [frame, width] = useWidth<HTMLDivElement>();
  const [patch, setPatch] = useState("pluck");
  const [knobs, setKnobs] = useState(patches.pluck.knobs);
  const [pins, setPins] = useState(() => wired(patches.pluck.pins));
  const [drone, setDrone] = useState(false);
  const [powered, setPowered] = useState(false);
  const [note, setNote] = useState(48);
  const [spot, setSpot] = useState(0);
  const [cable, setCable] = useState<{ out: boolean; at: number } | null>(null);
  const [told, setTold] = useState("");
  const graph = useRef<Graph | null>(null);
  useEffect(() => {
    const made = graph.current;
    if (made && made.ctx.state !== "closed") tune(made, { knobs, pins, drone, powered, note });
  }, [knobs, pins, drone, powered, note]);
  // Builds the instrument the first time it is needed, inside a press.
  function wire(next: Partial<Setup>) {
    const audio = sound.engine.wake();
    if (!audio) return null;
    if (graph.current?.ctx !== audio.ctx) {
      graph.current = assemble(audio);
      tune(graph.current, { knobs, pins, drone, powered, note, ...next });
    }
    return graph.current;
  }
  function play(midi: number) {
    const made = wire({});
    setNote(midi);
    setPowered(true);
    if (!made) return;
    // The new pitch is set at once, so the envelope never opens on the old one.
    tune(made, { knobs, pins, drone, powered: true, note: midi });
    const now = made.ctx.currentTime;
    const attack = curve(knobs.attack, 2, 500) / 1000;
    made.shape.gain.cancelScheduledValues(now);
    made.shape.gain.setTargetAtTime(1, now, attack / 3);
    made.shape.gain.setTargetAtTime(0, now + attack, curve(knobs.decay, 60, 50) / 3000);
  }
  function flip(source: number, target: number) {
    const next = !pins[source][target];
    setPins(pins.map((row, s) => row.map((pin, t) => (s === source && t === target ? next : pin))));
    setPatch("");
    setTold(sources[source] + " → " + targets[target] + (next ? " connected." : " removed."));
  }
  function load(name: string) {
    setPatch(name);
    setKnobs(patches[name].knobs);
    setPins(wired(patches[name].pins));
    setCable(null);
    setTold("Loaded the " + name + " patch.");
  }
  // A cable is run by choosing one end and then the other, in either order.
  function plug(out: boolean, at: number) {
    if (!cable || cable.out === out)
      return setCable(cable?.out === out && cable.at === at ? null : { out, at });
    const [source, target] = out ? [at, cable.at] : [cable.at, at];
    setCable(null);
    if (open(source, target)) flip(source, target);
    else setTold(sources[source] + " cannot feed " + targets[target].toLowerCase() + ".");
  }
  function knob(name: keyof Knobs, label: string) {
    const value = knobs[name];
    const change = (next: number | string) => {
      setKnobs({ ...knobs, [name]: next });
      setPatch("");
    };
    if (typeof value === "string")
      return <Pick key={name} label={label} value={value} set={change} options={waves} />;
    const [min, max, text] = ranges[name];
    return (
      <Slider key={name} label={label} value={value} set={change} min={min} max={max} text={text(value)} />
    );
  }
  const sends = (source: number) => (
    <div className="snd-sends" role="group" aria-label={sources[source] + " feeds"}>
      <small>feeds</small>
      {targets.map(
        (target, t) =>
          open(source, t) && (
            <button key={target} type="button" aria-pressed={pins[source][t]} onClick={() => flip(source, t)}>
              {target}
            </button>
          ),
      )}
    </div>
  );
  const outline = (phase: number) => {
    const mixed =
      (pins[0][0] ? outlines[knobs.waveA](phase) * 0.6 : 0) +
      (pins[1][0] ? outlines[knobs.waveB](phase * 2 ** (knobs.interval / 12)) * 0.5 : 0) +
      (pins[2][0] ? Math.sin(phase * 913) * Math.sin(phase * 331) * 0.4 : 0);
    return limit(mixed, -1.3, 1.3);
  };
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    const next = neighbor(event.key, spot, targets.length, sources.length * targets.length);
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    if (next === null) return;
    setSpot(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-pin="${next}"]`)?.focus();
  }
  const cables = sources.flatMap((_, s) => targets.flatMap((_, t) => (pins[s][t] ? [[s, t]] : [])));
  const hue = (source: number) => colors.hues[source % colors.hues.length];
  const tight = width > 0 && width <= 300;
  return (
    <div className="lab" ref={frame}>
      <div className="lab-stage snd-face snd-tall snd-synth">
        {mode === "rack" && (
          <div className="snd-rack">
            <Module name="Oscillator A">
              {knob("waveA", "Wave")}
              {knob("octave", "Octave")}
              {sends(0)}
            </Module>
            <Module name="Oscillator B">
              {knob("waveB", "Wave")}
              {knob("interval", "Interval")}
              {sends(1)}
            </Module>
            <Module name="Noise">{sends(2)}</Module>
            <Module name="LFO">
              {knob("rate", "Rate")}
              {knob("depth", "Depth")}
              {sends(3)}
            </Module>
            <Module name="Envelope">
              {knob("attack", "Attack")}
              {knob("decay", "Decay")}
              {sends(4)}
            </Module>
            <Module name="Filter">
              {knob("cutoff", "Cutoff")}
              {knob("resonance", "Resonance")}
            </Module>
          </div>
        )}
        {mode === "matrix" && (
          <div
            className="snd-matrix"
            role="group"
            aria-label="Pin matrix: sources down the side, targets across the top"
            onKeyDown={keys}
          >
            <span />
            {targets.map((target) => (
              <b key={target}>{target}</b>
            ))}
            {sources.map((source, s) => [
              <b key={source}>{source}</b>,
              ...targets.map((target, t) => (
                <button
                  key={source + target}
                  type="button"
                  data-pin={s * targets.length + t}
                  tabIndex={spot === s * targets.length + t ? 0 : -1}
                  aria-pressed={pins[s][t]}
                  aria-disabled={!open(s, t)}
                  aria-label={source + " to " + target + (open(s, t) ? "" : ", cannot be connected")}
                  onFocus={() => setSpot(s * targets.length + t)}
                  onClick={() => open(s, t) && flip(s, t)}
                >
                  <i />
                </button>
              )),
            ])}
          </div>
        )}
        {mode === "cables" && (
          <>
            <div className="snd-bay">
              <div className="snd-jacks" role="group" aria-label="Outputs">
                {sources.map((source, s) => (
                  <button
                    key={source}
                    type="button"
                    aria-pressed={!!cable?.out && cable.at === s}
                    aria-label={jack(tight ? brief[0][s] : source, source) + " output"}
                    style={{ "--hue": hue(s) } as CSSProperties}
                    onClick={() => plug(true, s)}
                  >
                    {tight ? brief[0][s] : source}
                    <i />
                  </button>
                ))}
              </div>
              <div className="snd-wires">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  {cables.map(([s, t]) => (
                    <path
                      key={s + "-" + t}
                      d={`M0 ${s * 20 + 10}C40 ${s * 20 + 24} 60 ${t * 25 + 26.5} 100 ${t * 25 + 12.5}`}
                      style={{ stroke: hue(s) }}
                    />
                  ))}
                  {cable && (
                    <path
                      className="snd-loose"
                      d={
                        cable.out
                          ? `M0 ${cable.at * 20 + 10}c18 4 30 12 38 24`
                          : `M100 ${cable.at * 25 + 12.5}c-18 4 -30 12 -38 24`
                      }
                    />
                  )}
                </svg>
              </div>
              <div className="snd-jacks" role="group" aria-label="Inputs">
                {targets.map((target, t) => (
                  <button
                    key={target}
                    type="button"
                    aria-pressed={!!cable && !cable.out && cable.at === t}
                    aria-label={jack(tight ? brief[1][t] : target, target) + " input"}
                    onClick={() => plug(false, t)}
                  >
                    <i />
                    {tight ? brief[1][t] : target}
                  </button>
                ))}
              </div>
            </div>
            <ul className="snd-cables" aria-label="Cables">
              {cables.map(([s, t]) => (
                <li key={s + "-" + t}>
                  <button
                    type="button"
                    aria-label={"Unplug " + sources[s] + " → " + targets[t]}
                    onClick={() => flip(s, t)}
                  >
                    <i style={{ background: hue(s) }} />
                    {sources[s]} → {targets[t]}
                    <X size={13} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="snd-scope">
          <Scope
            engine={sound.engine}
            graph={graph}
            colors={colors}
            animate={animate && powered}
            outline={outline}
          />
        </div>
        <Keys
          from={48}
          whites={width > 560 ? 15 : 8}
          press={play}
          lit={(midi) => powered && midi === note}
          instant
        />
      </div>
      <div className="fx-panel lab-console">
        <Field label="Patch">
          <Choices label="Patch" labels={Object.keys(patches)} active={patch} select={load} />
        </Field>
        {mode !== "rack" && (
          <div className="lab-sliders">
            {knob("waveA", "Wave A")}
            {knob("waveB", "Wave B")}
            {knob("octave", "Octave")}
            {knob("interval", "B interval")}
            {knob("cutoff", "Cutoff")}
            {knob("resonance", "Resonance")}
            {knob("attack", "Attack")}
            {knob("decay", "Decay")}
            {knob("rate", "LFO rate")}
            {knob("depth", "LFO depth")}
          </div>
        )}
        <div className="fx-actions">
          <Run
            running={powered}
            label="Switch on"
            toggle={() => {
              wire({ powered: !powered });
              setPowered(!powered);
            }}
          />
          <button
            aria-pressed={drone}
            onClick={() => {
              wire({ powered: true, drone: !drone });
              setDrone(!drone);
              setPowered(true);
            }}
          >
            Drone
          </button>
        </div>
        <p className="lab-note" role="status">
          {told ||
            (cable
              ? "Cable in hand from " +
                (cable.out ? sources : targets)[cable.at] +
                ". Choose " +
                (cable.out ? "an input." : "an output.")
              : cables.length + " connections. Play the keys to hear the patch.")}
        </p>
        <Volume sound={sound} />
        <p className="lab-note">
          {mode === "rack" &&
            "Each module sets its own controls and chooses what it feeds. The envelope fires with every key, and Drone holds the level open."}
          {mode === "matrix" &&
            "A pin joins the source on its row to the target above it. Arrow keys move between pins. Crossed holes cannot be connected."}
          {mode === "cables" &&
            "Choose an output and then an input to run a cable between them. Choosing the same pair again unplugs it."}
        </p>
      </div>
    </div>
  );
}

/* Arpeggiator */

const orders = ["up", "down", "up and down", "random", "as played"];
const rates: Record<string, number> = { eighths: 2, triplets: 3, "16ths": 4 };
const families = ["major", "minor", "dorian", "mixolydian", "harmonic"];
// Pulses spread as evenly as the steps allow: a Euclidean rhythm.
const spread = (steps: number, pulses: number, turn: number) =>
  Array.from(
    { length: steps },
    (_, i) => (((((i - turn) % steps) + steps) % steps) * pulses) % steps < pulses,
  );
// The notes in the order they will sound, across the chosen octaves.
function sequence(notes: number[], order: string, octaves: number) {
  const base = order === "as played" ? notes : [...notes].sort((a, b) => a - b);
  const pool = Array.from({ length: octaves }, (_, octave) => base.map((midi) => midi + octave * 12)).flat();
  if (order === "down") return pool.reverse();
  if (order === "up and down") return [...pool, ...pool.slice(1, -1).reverse()];
  return pool;
}
export function Arpeggiator(props: View) {
  const { mode } = props;
  const sound = useSound();
  const [frame, width] = useWidth<HTMLDivElement>();
  const [held, setHeld] = useState([48, 52, 55, 59]);
  const [key, setKey] = useState("C");
  const [family, setFamily] = useState("major");
  const [chord, setChord] = useState(0);
  const [sevenths, setSevenths] = useState(true);
  const [order, setOrder] = useState("up");
  const [octaves, setOctaves] = useState(2);
  const [rate, setRate] = useState("16ths");
  const [tempo, setTempo] = useState(104);
  const [gate, setGate] = useState(60);
  const [swing, setSwing] = useState(0);
  const [voice, setVoice] = useState("synth");
  const [steps, setSteps] = useState(8);
  const [pulses, setPulses] = useState(5);
  const [turn, setTurn] = useState(0);
  const [running, setRunning] = useState(false);
  const [at, setAt] = useState({ note: -1, step: -1 });
  const tonic = NOTES.indexOf(key);
  const scale = SCALES[family];
  const names = mode === "keys" ? NOTES : spell(tonic, scale);
  const chords = scale.map((_, degree) => diatonic(tonic, scale, degree, sevenths));
  const built = chords[chord];
  const title = (which: typeof built) => names[which.root] + which.suffix;
  const notes = mode === "keys" ? held : built.steps.map((step) => 48 + built.root + step);
  const line = sequence(notes, order, octaves);
  const count = Math.min(pulses, steps);
  const ring = spread(steps, count, turn % steps);
  const playing = running && line.length > 0;
  const unit = 60 / tempo / rates[rate];
  function sing(midi: number, when: number, accent: boolean) {
    const length = unit * (gate / 100);
    const gain = accent ? 1 : 0.72;
    const pan = midi % 2 ? 0.22 : -0.22;
    if (voice === "pluck")
      sound.engine.pluck(midi, { when, pan, gain: 0.5 * gain, bright: 0.7, long: 0.9 })(0.08, when + length);
    else if (voice === "keys")
      sound.engine.keys(midi, { when, pan, gain: 0.28 * gain, length: length + 0.04 });
    else
      sound.engine.tone(midi, {
        when,
        pan,
        type: "sawtooth",
        length,
        gain: 0.16 * gain,
        attack: 0.004,
        release: 0.09,
        cut: 2400,
      });
  }
  useClock(
    sound.engine,
    playing,
    (index) => unit * (rate === "triplets" ? 1 : index % 2 ? 1 - swing / 100 : 1 + swing / 100),
    (index, when, show) => {
      const step = index % (mode === "ring" ? steps : 16);
      // On the ring only a pulse moves the pattern on, so rests keep its place.
      const turns =
        mode === "ring"
          ? Math.floor(index / steps) * count + ring.slice(0, step).filter(Boolean).length
          : index;
      if (mode === "ring" && !ring[step]) return show(() => setAt((old) => ({ ...old, step })));
      const note = order === "random" ? Math.floor(roll(line.length)) : turns % line.length;
      sing(line[note], when, mode === "ring" ? step === ring.indexOf(true) : note === 0);
      show(() => setAt({ note, step }));
    },
  );
  function toggle() {
    sound.engine.wake();
    setAt({ note: -1, step: -1 });
    setRunning(!playing);
  }
  function press(midi: number) {
    if (held.includes(midi)) return setHeld(held.filter((other) => other !== midi));
    if (!playing) sound.engine.keys(midi, { gain: 0.28, long: 1 });
    setHeld([...held, midi].slice(-8));
  }
  const floor = Math.min(...line);
  const reach = Math.max(1, Math.max(...line) - floor);
  const strip = (
    <ol className="snd-run" data-dense={line.length > 12} aria-label="Pattern, in the order it plays">
      {line.map((midi, i) => (
        <li
          key={i}
          data-on={playing && at.note === i}
          style={{ "--rise": (midi - floor) / reach } as CSSProperties}
        >
          <i />
          <span>{pitch(midi, names)}</span>
        </li>
      ))}
      {!line.length && <li data-empty="true">Hold some keys to make a pattern</li>}
    </ol>
  );
  const spot = (step: number, radius: number) => {
    const angle = (step / steps) * TAU - TAU / 4;
    return [100 + Math.cos(angle) * radius, 100 + Math.sin(angle) * radius];
  };
  const beats = ring.map((pulse) => (pulse ? "x" : "·")).join(" ");
  return (
    <div className="lab" ref={frame}>
      <div className="lab-stage snd-face snd-tall snd-arp">
        {mode === "ring" && (
          <>
            <svg
              className="snd-euclid"
              viewBox="0 0 200 200"
              role="img"
              aria-label={count + " pulses spread over " + steps + " steps: " + beats}
            >
              <circle cx="100" cy="100" r="78" />
              <polygon
                points={ring.flatMap((pulse, step) => (pulse ? [spot(step, 78).join()] : [])).join(" ")}
              />
              {ring.map((pulse, step) => {
                const [x, y] = spot(step, 78);
                return (
                  <circle
                    key={step}
                    data-pulse={pulse}
                    data-on={playing && at.step === step}
                    cx={x}
                    cy={y}
                    r={pulse ? 9 : 4.5}
                  />
                );
              })}
              <text x="100" y="98" textAnchor="middle">
                {count} in {steps}
              </text>
              <text x="100" y="118" textAnchor="middle">
                {title(built)}
              </text>
            </svg>
            <p className="lab-code">{beats}</p>
          </>
        )}
        {strip}
        {mode === "keys" && (
          <Keys
            from={48}
            whites={width > 560 ? 15 : 8}
            press={press}
            held={(midi) => held.includes(midi)}
            sounding={(midi) => playing && line[at.note] === midi}
          />
        )}
        {mode === "chords" && (
          <div className="snd-cards" role="group" aria-label="Chord to arpeggiate">
            {chords.map((option, degree) => (
              <button
                key={degree}
                type="button"
                aria-pressed={degree === chord}
                onClick={() => {
                  sound.engine.wake();
                  setChord(degree);
                  setRunning(true);
                }}
              >
                <b>{option.numeral}</b>
                <strong>{title(option)}</strong>
                <small>{option.steps.map((step) => names[(option.root + step) % 12]).join(" ")}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Pick label="Order" value={order} set={setOrder} options={orders} />
          <Pick label="Rate" value={rate} set={setRate} options={Object.keys(rates)} />
        </div>
        {mode !== "keys" && (
          <div className="lab-sliders">
            <Pick label="Key" value={key} set={setKey} options={NOTES} />
            <Pick label="Scale" value={family} set={setFamily} options={families} />
            {mode === "ring" && (
              <Pick
                label="Chord"
                value={built.numeral}
                set={(numeral) => setChord(chords.findIndex((option) => option.numeral === numeral))}
                options={chords.map((option) => option.numeral)}
              />
            )}
          </div>
        )}
        {mode === "ring" && (
          <div className="lab-sliders">
            <Slider label="Steps" value={steps} set={setSteps} min={3} max={16} />
            <Slider label="Pulses" value={count} set={setPulses} min={1} max={steps} />
            <Slider label="Rotation" value={turn % steps} set={setTurn} max={steps - 1} />
          </div>
        )}
        <div className="lab-sliders">
          <Slider label="Tempo" value={tempo} set={setTempo} min={60} max={160} text={tempo + " bpm"} />
          <Slider label="Octaves" value={octaves} set={setOctaves} min={1} max={3} />
          <Slider label="Gate" value={gate} set={setGate} min={10} max={100} step={5} text={gate + "%"} />
          <Slider label="Swing" value={swing} set={setSwing} max={40} step={2} text={swing + "%"} />
        </div>
        <Field label="Sound">
          <Choices label="Sound" labels={["synth", "pluck", "keys"]} active={voice} select={setVoice} />
        </Field>
        <div className="fx-actions">
          <Run running={playing} disabled={!line.length} toggle={toggle} />
          {mode === "keys" && (
            <button disabled={!held.length} onClick={() => setHeld([])}>
              Release all
            </button>
          )}
          {mode !== "keys" && (
            <button aria-pressed={sevenths} onClick={() => setSevenths(!sevenths)}>
              Sevenths
            </button>
          )}
        </div>
        <p className="lab-note" role={playing ? undefined : "status"}>
          {mode === "keys"
            ? held.length
              ? "Holding " +
                [...held]
                  .sort((a, b) => a - b)
                  .map((midi) => named(midi))
                  .join(" ") +
                "."
              : "No keys are held."
            : title(built) +
              ": " +
              built.steps.map((step) => names[(built.root + step) % 12]).join(" ") +
              "."}
        </p>
        <Volume sound={sound} />
        <p className="lab-note">
          {mode === "keys" &&
            "Keys latch when pressed. The pattern plays whatever is held, and changes as you add or release notes."}
          {mode === "chords" &&
            "Press a chord of the key to start it running. Change chords at any time and the pattern carries on."}
          {mode === "ring" &&
            "The pattern only moves on a pulse. Steps, pulses and rotation reshape the rhythm while the chord keeps its order."}
        </p>
      </div>
    </div>
  );
}
