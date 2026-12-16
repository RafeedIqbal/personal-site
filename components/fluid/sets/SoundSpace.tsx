import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CloudRain,
  Droplet,
  Ear,
  RotateCcw,
  SkipForward,
  VolumeX,
  Wind,
} from "lucide-react";
import { Choices } from "../Collections";
import { limit } from "../extra/common";
import {
  Field,
  Handle,
  Slider,
  TAU,
  alpha,
  locate,
  neighbor,
  useCanvas,
  useFrame,
  useMotion,
  useScheme,
  type Frame,
  type Scheme,
  type View,
} from "./LabKit";
import {
  NOTES,
  Pick,
  Run,
  SCALES,
  Strike,
  Volume,
  degree,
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

/* Mixer */

type Song = {
  drums: [drum: string, hits: string, gain: number][];
  bass: number[];
  chords: Record<number, number[]>;
  lead: number[];
};
// Two original two-bar grooves in A minor, written in sixteenth notes. They
// share a key and a tempo, so the decks blend wherever the crossfader sits.
const songs: Song[] = [
  {
    drums: [
      ["kick", "x.....x.x.......x.....x.x..x....", 0.9],
      ["snare", "....x.......x.......x.......x..x", 0.6],
      ["hat", "x.x.x.x.x.x.x.x.x.x.x.x.x.x.x...", 0.32],
      ["open", "..............................x.", 0.3],
    ],
    bass: [
      33, 0, 0, 33, 0, 0, 40, 0, 38, 0, 0, 38, 0, 0, 36, 0, 41, 0, 0, 41, 0, 0, 36, 0, 43, 0, 0, 43, 0, 0, 35,
      0,
    ],
    chords: {
      0: [57, 60, 64, 67],
      6: [57, 60, 64, 67],
      8: [57, 60, 62, 65],
      14: [57, 60, 62, 65],
      16: [57, 60, 64, 65],
      22: [57, 60, 64, 65],
      24: [55, 59, 62, 67],
      30: [55, 59, 62, 67],
    },
    lead: [
      76, 0, 79, 0, 81, 0, 0, 79, 0, 0, 76, 0, 74, 0, 72, 0, 69, 0, 72, 0, 76, 0, 0, 74, 0, 0, 71, 0, 74, 0,
      67, 0,
    ],
  },
  {
    drums: [
      ["kick", "x..x......x.....x..x......x..x..", 0.9],
      ["clap", "........x...............x.......", 0.5],
      ["shaker", "x.xxx.xxx.xxx.xxx.xxx.xxx.xxx.xx", 0.2],
      ["rim", "......x.......x.......x......x..", 0.3],
    ],
    bass: [
      33, 0, 0, 0, 0, 0, 0, 0, 33, 0, 0, 0, 0, 0, 36, 0, 29, 0, 0, 0, 0, 0, 0, 0, 31, 0, 0, 0, 0, 0, 35, 0,
    ],
    chords: { 0: [57, 64, 72], 16: [53, 60, 69], 24: [55, 62, 71] },
    lead: [
      69, 0, 72, 76, 0, 72, 81, 0, 76, 0, 72, 69, 0, 72, 76, 0, 65, 0, 69, 72, 0, 69, 77, 0, 67, 0, 71, 74, 0,
      71, 79, 74,
    ],
  },
];
const parts = ["Drums", "Bass", "Chords", "Lead"];
// Plays one sixteenth of a groove, each part into its own bus. The second
// groove is voiced softer: a sub bass, a slow pad and a plucked line.
function perform(
  engine: Engine,
  song: Song,
  soft: boolean,
  step: number,
  when: number,
  unit: number,
  bus: AudioNode[],
) {
  for (const [drum, hits, gain] of song.drums)
    if (hits[step] === "x") engine.drum(drum, { when, gain, to: bus[0] });
  const low = song.bass[step];
  if (low && soft)
    engine.tone(low, {
      when,
      to: bus[1],
      type: "triangle",
      length: unit * 6,
      gain: 0.5,
      attack: 0.02,
      release: 0.3,
      cut: 500,
    });
  else if (low) engine.pluck(low, { when, to: bus[1], bright: 0.26, long: 1, gain: 0.9 });
  (song.chords[step] ?? []).forEach((midi, i) => {
    if (soft)
      engine.tone(midi, {
        when,
        to: bus[2],
        type: "triangle",
        length: unit * 14,
        gain: 0.09,
        attack: 0.3,
        release: 0.8,
      });
    else engine.keys(midi, { when: when + i * 0.012, to: bus[2], gain: 0.16, length: unit * 5 });
  });
  const high = song.lead[step];
  if (high && soft)
    engine.pluck(high, { when, to: bus[3], bright: 0.8, long: 0.6, gain: 0.3, pan: step % 2 ? 0.3 : -0.3 });
  else if (high) engine.bell(high, { when, to: bus[3], gain: 0.22, long: 1.2 });
}
type Bus = {
  input: GainNode;
  tone: BiquadFilterNode;
  fader: GainNode;
  pan: StereoPannerNode;
  probe: AnalyserNode | null;
};
type Desk = { ctx: AudioContext; buses: Bus[]; data: Uint8Array<ArrayBuffer> };
type Mix = {
  levels: { level: number; pan: number }[];
  muted: boolean[];
  solo: boolean[];
  fade: number;
  sweeps: number[];
  cut: boolean[];
};
// Four part buses and two deck buses, each with a filter, a fader and a pan.
function patch(audio: { ctx: AudioContext; out: GainNode }, engine: Engine): Desk {
  const buses = Array.from({ length: 6 }, () => {
    const input = audio.ctx.createGain();
    const tone = audio.ctx.createBiquadFilter();
    tone.frequency.value = 20000;
    const fader = audio.ctx.createGain();
    const pan = audio.ctx.createStereoPanner();
    input.connect(tone).connect(fader).connect(pan).connect(audio.out);
    return { input, tone, fader, pan, probe: engine.scope(fader) };
  });
  return { ctx: audio.ctx, buses, data: new Uint8Array(1024) };
}
function balance(desk: Desk, mix: Mix) {
  const now = desk.ctx.currentTime;
  const set = (param: AudioParam, value: number) => param.setTargetAtTime(value, now, 0.02);
  const alone = mix.solo.some(Boolean);
  mix.levels.forEach(({ level, pan }, i) => {
    const heard = !mix.muted[i] && (!alone || mix.solo[i]);
    set(desk.buses[i].fader.gain, heard ? (level / 100) ** 2 * 1.3 : 0);
    set(desk.buses[i].pan.pan, pan / 100);
  });
  // An equal-power crossfade keeps the loudness steady through the middle.
  const across = ((mix.fade + 100) / 200) * (Math.PI / 2);
  [Math.cos(across), Math.sin(across)].forEach((gain, deck) => {
    const bus = desk.buses[4 + deck];
    const sweep = mix.sweeps[deck];
    set(bus.fader.gain, mix.cut[deck] ? 0 : gain);
    // One control for both filters: left of center closes the top, right opens the bottom.
    bus.tone.type = sweep > 0 ? "highpass" : "lowpass";
    set(bus.tone.frequency, sweep > 0 ? 20 * 250 ** (sweep / 100) : 20000 * 0.012 ** (-sweep / 100));
  });
}
const sided = (pan: number) => (pan ? (pan < 0 ? "left " : "right ") + Math.abs(pan) : "center");
const swept = (sweep: number) =>
  sweep ? (sweep < 0 ? "low-pass " : "high-pass ") + Math.abs(sweep) + "%" : "open";
// Drums and bass start a step apart, so no two players stand on one spot.
const start: Mix["levels"] = [
  { level: 84, pan: 12 },
  { level: 72, pan: -12 },
  { level: 62, pan: -48 },
  { level: 58, pan: 48 },
];
export function Mixer(props: View) {
  const { mode } = props;
  const sound = useSound();
  const animate = useMotion(props.motion);
  const [levels, setLevels] = useState(start);
  const [muted, setMuted] = useState([false, false, false, false]);
  const [solo, setSolo] = useState([false, false, false, false]);
  const [fade, setFade] = useState(-100);
  const [sweeps, setSweeps] = useState([0, 0]);
  const [cut, setCut] = useState([false, false]);
  const [tempo, setTempo] = useState(104);
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(-1);
  const desk = useRef<Desk | null>(null);
  const meters = useRef<(HTMLElement | null)[]>([]);
  const decks = mode === "crossfade";
  const alone = solo.some(Boolean);
  const heard = (i: number) => !muted[i] && (!alone || solo[i]);
  useEffect(() => {
    const made = desk.current;
    if (made && made.ctx.state !== "closed") balance(made, { levels, muted, solo, fade, sweeps, cut });
  }, [levels, muted, solo, fade, sweeps, cut]);
  useClock(
    sound.engine,
    running,
    () => 15 / tempo,
    (index, when, show) => {
      const made = desk.current;
      if (!made) return;
      const step = index % 32;
      const into = (from: number, count: number) =>
        Array.from({ length: 4 }, (_, i) => made.buses[from + (i % count)].input);
      if (decks)
        songs.forEach((song, deck) =>
          perform(sound.engine, song, deck > 0, step, when, 15 / tempo, into(4 + deck, 1)),
        );
      else perform(sound.engine, songs[0], false, step, when, 15 / tempo, into(0, 4));
      if (step % 4 === 0) show(() => setBeat(step / 4));
    },
  );
  // Meters follow the sound itself. With motion off they hold at the level set while it plays.
  const moving = animate && running;
  useFrame(moving, () => {
    const made = desk.current;
    if (!made) return;
    made.buses.forEach((bus, i) => {
      const bar = meters.current[i];
      if (!bar || !bus.probe) return;
      bus.probe.getByteTimeDomainData(made.data);
      let peak = 0;
      for (const value of made.data) peak = Math.max(peak, Math.abs(value - 128));
      bar.style.setProperty("--peak", Math.min(1, (peak / 128) * 1.7).toFixed(3));
    });
  });
  function toggle() {
    const audio = sound.engine.wake();
    if (audio && desk.current?.ctx !== audio.ctx) {
      desk.current = patch(audio, sound.engine);
      balance(desk.current, { levels, muted, solo, fade, sweeps, cut });
    }
    setBeat(-1);
    setRunning(!running);
  }
  const meter = (bus: number, rest: number) => (
    <span className="snd-meter" aria-hidden="true">
      <i
        key={moving ? "live" : "rest"}
        ref={(node) => {
          meters.current[bus] = node;
        }}
        style={{ "--peak": moving ? 0 : rest } as CSSProperties}
      />
    </span>
  );
  const change = (at: number, next: Partial<Mix["levels"][number]>) =>
    setLevels(levels.map((old, i) => (i === at ? { ...old, ...next } : old)));
  const flip = (list: boolean[], at: number) => list.map((value, i) => (i === at ? !value : value));
  const share = Math.round(Math.sin(((fade + 100) / 200) * (Math.PI / 2)) ** 2 * 100);
  return (
    <div className="lab">
      {mode === "console" && (
        <div className="lab-stage snd-face snd-tall snd-desk">
          {parts.map((name, i) => (
            <div key={name} className="snd-channel" role="group" aria-label={name} data-quiet={!heard(i)}>
              <b>{name}</b>
              <div className="snd-fader">
                <input
                  type="range"
                  aria-label={name + " level"}
                  aria-valuetext={levels[i].level + "%"}
                  value={levels[i].level}
                  onChange={(event) => change(i, { level: event.target.valueAsNumber })}
                />
                {meter(i, running && heard(i) ? levels[i].level / 100 : 0)}
              </div>
              <output>{levels[i].level}</output>
              <Slider
                label="Pan"
                value={levels[i].pan}
                set={(pan) => change(i, { pan })}
                min={-100}
                max={100}
                step={4}
                text={levels[i].pan ? (levels[i].pan < 0 ? "L " : "R ") + Math.abs(levels[i].pan) : "C"}
                say={sided(levels[i].pan)}
              />
              <div className="snd-switches">
                <button
                  type="button"
                  aria-pressed={muted[i]}
                  aria-label={"Mute " + name}
                  onClick={() => setMuted(flip(muted, i))}
                >
                  M
                </button>
                <button
                  type="button"
                  aria-pressed={solo[i]}
                  aria-label={"Solo " + name}
                  onClick={() => setSolo(flip(solo, i))}
                >
                  S
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {mode === "stage" && (
        <div className="lab-stage lab-wide snd-floor">
          <svg viewBox="0 0 200 150" aria-hidden="true">
            <path d="M40 150a60 60 0 0 1 120 0M-5 150a105 105 0 0 1 210 0M-50 150a150 150 0 0 1 300 0" />
          </svg>
          <span className="snd-listener">
            <Ear size={17} />
            listener
          </span>
          {parts.map((name, i) => (
            <Handle
              key={name}
              x={(levels[i].pan + 100) / 200}
              y={limit(0.05 + ((levels[i].level - 15) / 85) * 0.69, 0.03, 0.74)}
              label={
                name +
                ": " +
                sided(levels[i].pan) +
                ", " +
                levels[i].level +
                "% loud" +
                (muted[i] ? ", muted" : "") +
                ". Press to mute."
              }
              move={(x, y) =>
                change(i, {
                  pan: Math.round((x - 0.5) * 200),
                  level: Math.round(limit(15 + ((y - 0.05) / 0.69) * 85, 0, 100)),
                })
              }
              press={() => setMuted(flip(muted, i))}
            >
              {muted[i] ? <VolumeX size={14} /> : <span aria-hidden="true" data-initial={name[0]} />}
              <small>{name}</small>
            </Handle>
          ))}
        </div>
      )}
      {decks && (
        <div className="lab-stage snd-face snd-tall snd-decks">
          {["Deck A", "Deck B"].map((name, deck) => (
            <div key={name} className="snd-deck" role="group" aria-label={name} data-quiet={cut[deck]}>
              <svg viewBox="0 0 100 100" data-spin={running} aria-hidden="true">
                <circle cx="50" cy="50" r="47" />
                <circle cx="50" cy="50" r="36" />
                <circle cx="50" cy="50" r="27" />
                <circle cx="50" cy="50" r="15" />
                <path d="M50 4v15" />
              </svg>
              <b>
                {name}
                <small>{deck ? "half-time groove" : "driving groove"}</small>
              </b>
              {meter(4 + deck, !running || cut[deck] ? 0 : deck ? share / 100 : 1 - share / 100)}
              <Slider
                label="Filter"
                value={sweeps[deck]}
                set={(value) => setSweeps(sweeps.map((old, i) => (i === deck ? value : old)))}
                min={-100}
                max={100}
                step={5}
                text={swept(sweeps[deck])}
              />
              <div className="fx-actions">
                <button aria-pressed={cut[deck]} onClick={() => setCut(flip(cut, deck))}>
                  Cut
                </button>
              </div>
            </div>
          ))}
          <div className="snd-cross">
            <Slider
              label="Crossfader"
              value={fade}
              set={setFade}
              min={-100}
              max={100}
              step={2}
              text={share ? (share === 100 ? "all B" : 100 - share + "% A, " + share + "% B") : "all A"}
            />
            <div className="fx-actions">
              <button onClick={() => setFade(-100)}>
                <ArrowLeft size={16} />
                Cut to A
              </button>
              <button onClick={() => setFade(0)}>Even</button>
              <button onClick={() => setFade(100)}>
                Cut to B
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="fx-panel lab-console">
        <p className="snd-reading" role={running ? undefined : "status"}>
          <strong>{running && beat >= 0 ? Math.floor(beat / 4) + 1 + "." + ((beat % 4) + 1) : "–"}</strong>
          {running ? "bar and beat" : "stopped"} · {tempo} bpm
        </p>
        <div className="lab-sliders">
          <Slider label="Tempo" value={tempo} set={setTempo} min={72} max={132} text={tempo + " bpm"} />
        </div>
        <div className="fx-actions">
          <Run running={running} toggle={toggle} label={decks ? "Play both decks" : "Play the groove"} />
          {!decks && (
            <button
              onClick={() => {
                setLevels(start);
                setMuted(muted.map(() => false));
                setSolo(solo.map(() => false));
              }}
            >
              <RotateCcw size={16} />
              Reset
            </button>
          )}
        </div>
        {mode === "stage" && (
          <ul className="snd-places" aria-label="Where each part stands">
            {parts.map((name, i) => (
              <li key={name} data-quiet={!heard(i)}>
                <b>{name}</b>
                {muted[i] ? "muted" : sided(levels[i].pan) + ", " + levels[i].level + "%"}
              </li>
            ))}
          </ul>
        )}
        <Volume sound={sound} />
        <p className="lab-note">
          {mode === "console" &&
            "Four parts of one groove, each on its own channel. M mutes a part, and S plays it alone."}
          {mode === "stage" &&
            "Move a player across the stage to pan them, and toward the listener to bring them forward. Press a player to mute them."}
          {decks &&
            "Two grooves in the same key play in step. The crossfader blends between them, and each deck has a filter to thin it out first."}
        </p>
      </div>
    </div>
  );
}

/* Chime field */

const airs: Record<string, number[]> = {
  pentatonic: SCALES.pentatonic,
  "minor pentatonic": [0, 3, 5, 7, 10],
  hirajoshi: [0, 2, 3, 7, 8],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  "whole tone": SCALES["whole tone"],
};
const metals: Record<string, [metal: string, long: number]> = {
  tube: ["bar", 2.8],
  glass: ["tine", 1.8],
  bowl: ["bowl", 4],
};
// Where the twelve garden bells stand, in percent, and which note each holds.
const plots = [
  [13, 17, 0],
  [39, 21, 5],
  [63, 15, 9],
  [87, 20, 2],
  [16, 52, 7],
  [38, 48, 11],
  [62, 53, 4],
  [85, 49, 1],
  [14, 83, 8],
  [39, 80, 3],
  [63, 85, 10],
  [86, 81, 6],
];
const shore = [
  { x: 0.2, y: 0.24 },
  { x: 0.72, y: 0.16 },
  { x: 0.46, y: 0.44 },
  { x: 0.84, y: 0.56 },
  { x: 0.18, y: 0.7 },
  { x: 0.58, y: 0.84 },
];
// Ripples cross this share of the pond every second.
const SPEED = 0.36;
type Drop = { x: number; y: number; born: number };
type Swing = { angle: number[]; speed: number[]; rest: number[]; time: number };
// Hanging tubes as damped pendulums in a gusting wind. Returns each tube that
// swung far enough to strike, with how hard it hit.
function sway(swing: Swing, dt: number, wind: number) {
  const hits: [tube: number, force: number][] = [];
  swing.time += dt;
  swing.angle.forEach((angle, i) => {
    // Longer tubes are slower, and a gust reaches each tube a moment later.
    const stiff = 10 + i * 1.6;
    const lag = swing.time - i * 0.21;
    const push =
      wind *
      stiff *
      (11 * Math.sin(lag * 1.1) * Math.sin(lag * 0.31 + 1) + 5 * Math.sin(lag * 2.3 + i * 1.7));
    swing.speed[i] += (push - stiff * angle - 0.9 * swing.speed[i]) * dt;
    swing.angle[i] = limit(angle + swing.speed[i] * dt, -16, 16);
    swing.rest[i] -= dt;
    if (
      Math.abs(swing.angle[i]) > 7 &&
      swing.rest[i] <= 0 &&
      Math.sign(swing.angle[i]) === Math.sign(swing.speed[i])
    ) {
      swing.rest[i] = 0.8;
      hits.push([i, Math.min(1, Math.abs(swing.speed[i]) / 30)]);
    }
  });
  return hits;
}
type Bells = {
  notes: number[];
  names: string[];
  rung: number[];
  last: number;
  spot: number;
  strike: (index: number) => void;
};
// Arrow keys walk a roving tab stop through a group of bells.
function walk(
  event: KeyboardEvent<HTMLElement>,
  spot: number,
  columns: number,
  count: number,
  move: (index: number) => void,
) {
  if (!event.key.startsWith("Arrow")) return;
  event.preventDefault();
  const next = neighbor(event.key, spot, columns, count);
  if (next === null) return;
  move(next);
  event.currentTarget.querySelector<HTMLElement>(`[data-bell="${next}"]`)?.focus();
}
function Mobile({
  bells,
  wind,
  animate,
  hit,
  move,
}: {
  bells: Bells;
  wind: number;
  animate: boolean;
  hit: (tube: number, force: number) => void;
  move: (index: number) => void;
}) {
  const tubes = useRef<(HTMLButtonElement | null)[]>([]);
  const swing = useRef<Swing>({
    angle: Array(7).fill(0),
    speed: Array(7).fill(0),
    rest: Array(7).fill(0),
    time: 0,
  });
  const [moving, setMoving] = useState(false);
  // The tubes are redrawn only while the wind blows or a swing is dying away.
  useFrame(animate && (wind > 0 || moving), (dt) => {
    const now = swing.current;
    const hits = sway(now, dt, wind);
    const still =
      !wind && now.angle.every((angle, i) => Math.abs(angle) < 0.05 && Math.abs(now.speed[i]) < 0.05);
    tubes.current.forEach((tube, i) =>
      tube?.style.setProperty("rotate", (still ? 0 : now.angle[i]).toFixed(2) + "deg"),
    );
    hits.forEach(([tube, force]) => hit(tube, force));
    if (moving === still) setMoving(!still);
  });
  return (
    <div
      className="lab-stage snd-mobile"
      role="group"
      aria-label="Hanging chimes"
      onKeyDown={(event) => walk(event, bells.spot, 7, 7, move)}
    >
      <i className="snd-beam" />
      {bells.notes.map((midi, i) => (
        <Strike
          key={i}
          ref={(node) => {
            tubes.current[i] = node;
          }}
          data-bell={i}
          data-last={bells.last === i}
          tabIndex={i === bells.spot ? 0 : -1}
          aria-label={"Chime " + (i + 1) + ", " + named(midi, bells.names)}
          style={{ left: 11 + i * 13 + "%", "--long": 80 - i * 7.5 + "%" } as CSSProperties}
          play={() => {
            // A struck tube swings away from the hand.
            swing.current.speed[i] += 34;
            setMoving(true);
            bells.strike(i);
          }}
        >
          <i key={bells.rung[i]} data-rung={bells.rung[i] > 0} />
          <span>{pitch(midi, bells.names)}</span>
        </Strike>
      ))}
    </div>
  );
}
// Rings spread from every recent drop, and the water is redrawn only while
// some are `live`. With motion off, the latest drop is a still set of rings.
function Water({
  engine,
  drops,
  colors,
  animate,
  live,
}: {
  engine: Engine;
  drops: RefObject<Drop[]>;
  colors: Scheme;
  animate: boolean;
  live: boolean;
}) {
  const paint = ({ ctx, w, h }: Frame) => {
    ctx.clearRect(0, 0, w, h);
    // Calm water has no rings left to show.
    if (animate && !live) return;
    const now = engine.time();
    for (const drop of drops.current.slice(animate ? 0 : -1)) {
      const age = animate ? now - drop.born : 1.1;
      for (let ring = 0; ring < 3; ring++) {
        const radius = (age - ring * 0.32) * SPEED * w;
        const fade = (1 - age / 4.5) * (0.85 - ring * 0.25);
        if (radius <= 0 || fade <= 0) continue;
        ctx.strokeStyle = alpha(colors.strong, fade);
        ctx.lineWidth = 2.4 - ring * 0.6;
        ctx.beginPath();
        ctx.arc(drop.x * w, drop.y * h, radius, 0, TAU);
        ctx.stroke();
      }
    }
  };
  const { ref } = useCanvas(paint, animate && live);
  return <canvas ref={ref} aria-hidden="true" />;
}
export function Chimes(props: View) {
  const { mode } = props;
  const sound = useSound();
  const colors = useScheme(props);
  const animate = useMotion(props.motion);
  const [key, setKey] = useState("C");
  const [air, setAir] = useState("pentatonic");
  const [metal, setMetal] = useState("tube");
  const [strength, setStrength] = useState(45);
  const [blowing, setBlowing] = useState(false);
  const [rung, setRung] = useState(() => Array<number>(12).fill(0));
  const [last, setLast] = useState(-1);
  const [spot, setSpot] = useState(0);
  const [gust, setGust] = useState(2);
  const [stones, setStones] = useState(shore);
  const [, setDripped] = useState(0);
  const [rippling, setRippling] = useState(false);
  const calm = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drops = useRef<Drop[]>([]);
  const front = useRef({ x: 2, power: 0 });
  const [pending] = useState(() => new Set<ReturnType<typeof setTimeout>>());
  useEffect(
    () => () => {
      pending.forEach(clearTimeout);
      if (calm.current) clearTimeout(calm.current);
    },
    [pending],
  );
  const pond = mode === "pond";
  const count = mode === "mobile" ? 7 : pond ? 6 : 12;
  const tonic = NOTES.indexOf(key);
  const names = spell(tonic, airs[air]);
  const base = (mode === "mobile" ? 55 : 60) + tonic - (tonic > 6 ? 12 : 0);
  const notes = Array.from({ length: count }, (_, i) =>
    degree(base, airs[air], mode === "garden" ? plots[i][2] : i),
  );
  const across = (index: number) =>
    mode === "garden" ? plots[index][0] / 100 : pond ? stones[index].x : (index + 0.5) / 7;
  const cursor = Math.min(spot, count - 1);
  function ring(index: number, when?: number, gain = 0.4) {
    const [kind, long] = metals[metal];
    sound.engine.bell(notes[index], { when, gain, long, metal: kind, pan: across(index) * 1.2 - 0.6 });
  }
  const mark = (index: number) => {
    setRung((old) => old.map((times, i) => (i === index ? times + 1 : times)));
    setLast(index);
  };
  function strike(index: number) {
    ring(index);
    mark(index);
    setSpot(index);
  }
  // A ripple spreads from a point and rings each bell as its front arrives.
  function drop(x: number, y: number, when: number, skip = -1) {
    drops.current = [
      ...drops.current.filter((old) => when - old.born < 4.5).slice(-11),
      { x, y, born: when },
    ];
    setDripped((times) => times + 1);
    // The water settles once the last ring has faded.
    setRippling(true);
    if (calm.current) clearTimeout(calm.current);
    calm.current = setTimeout(() => setRippling(false), 4700);
    stones.forEach((stone, i) => {
      if (i === skip) return;
      const far = Math.hypot(stone.x - x, stone.y - y);
      ring(i, when + far / SPEED, 0.42 * Math.max(0.2, 1 - far * 0.75));
      const timer = setTimeout(
        () => {
          pending.delete(timer);
          mark(i);
        },
        (when - sound.engine.time() + far / SPEED) * 1000,
      );
      pending.add(timer);
    });
  }
  function pebble(x: number, y: number, skip = -1) {
    sound.engine.wake();
    sound.engine.tone(84, { length: 0.03, gain: 0.1, release: 0.07 });
    drop(x, y, sound.engine.time(), skip);
  }
  // Wind crosses the bells as a gust front, with a stray chime now and then.
  // With motion off the hanging chimes use it too, in place of their swaying.
  useClock(
    sound.engine,
    blowing && (mode === "garden" || (mode === "mobile" && !animate)),
    () => 0.11,
    (_, when, show) => {
      const wind = front.current;
      const some = roll();
      if (wind.x > 1.15) {
        if (some < 0.012 + strength / 1400) front.current = { x: -0.12, power: 0.35 + roll(0.65) };
        else if (some > 1 - strength / 2600) {
          const stray = Math.floor(roll(count));
          ring(stray, when, 0.16);
          show(() => mark(stray));
        }
        return;
      }
      const from = wind.x;
      wind.x += 0.075;
      const hit = notes
        .map((_, i) => i)
        .filter((i) => across(i) >= from && across(i) < wind.x && roll() < wind.power * 0.8);
      hit.forEach((i) => ring(i, when + roll(0.09), 0.14 + wind.power * 0.3));
      show(() => {
        setGust(wind.x);
        hit.forEach(mark);
      });
    },
  );
  // Rain: a drop somewhere on the pond, more often as it falls harder.
  useClock(
    sound.engine,
    blowing && pond,
    () => (0.5 + roll(1.7)) * (1.7 - strength / 80),
    (_, when, show) => {
      const x = 0.08 + roll(0.84);
      const y = 0.08 + roll(0.84);
      sound.engine.tone(91 + roll(8), { when, length: 0.02, gain: 0.05, release: 0.05 });
      show(() => drop(x, y, when));
    },
  );
  const bells: Bells = { notes, names, rung, last, spot: cursor, strike };
  return (
    <div className="lab">
      {mode === "garden" && (
        <div
          className="lab-stage snd-garden"
          role="group"
          aria-label="Bells"
          onKeyDown={(event) => walk(event, cursor, 4, 12, setSpot)}
        >
          {animate && blowing && gust < 1.1 && <i className="snd-gust" style={{ left: gust * 100 + "%" }} />}
          {notes.map((midi, i) => (
            <Strike
              key={i}
              data-bell={i}
              data-last={last === i}
              tabIndex={i === cursor ? 0 : -1}
              aria-label={"Bell " + (i + 1) + ", " + named(midi, names)}
              style={{
                left: plots[i][0] + "%",
                top: plots[i][1] + "%",
                width: 21.5 - plots[i][2] * 0.75 + "%",
              }}
              play={() => strike(i)}
            >
              <i key={rung[i]} data-rung={rung[i] > 0} />
              <span>{pitch(midi, names)}</span>
            </Strike>
          ))}
        </div>
      )}
      {mode === "mobile" && (
        <Mobile
          bells={bells}
          wind={blowing ? 0.36 + strength / 200 : 0}
          animate={animate}
          move={setSpot}
          hit={(tube, force) => {
            ring(tube, undefined, 0.12 + force * 0.35);
            mark(tube);
          }}
        />
      )}
      {pond && (
        <div
          className="lab-stage snd-pond"
          onPointerDown={(event) => {
            if (event.button || (event.target as Element).closest("button")) return;
            const at = locate(event, event.currentTarget);
            pebble(at.x, at.y);
          }}
        >
          <Water engine={sound.engine} drops={drops} colors={colors} animate={animate} live={rippling} />
          <small>press the water</small>
          {stones.map((stone, i) => (
            <Handle
              key={i}
              x={stone.x}
              y={stone.y}
              label={
                "Bell " +
                (i + 1) +
                ", " +
                named(notes[i], names) +
                ". Arrow keys move it. Press to ring it and send a ripple."
              }
              move={(x, y) => setStones(stones.map((old, n) => (n === i ? { x, y } : old)))}
              press={() => {
                ring(i);
                mark(i);
                pebble(stone.x, stone.y, i);
              }}
            >
              {pitch(notes[i], names)}
              {last === i && <i key={rung[i]} data-rung="true" />}
            </Handle>
          ))}
        </div>
      )}
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Pick label="Key" value={key} set={setKey} options={NOTES} />
          <Pick label="Tuning" value={air} set={setAir} options={Object.keys(airs)} />
        </div>
        <Field label="Bells">
          <Choices label="Bells" labels={Object.keys(metals)} active={metal} select={setMetal} />
        </Field>
        <div className="lab-sliders">
          <Slider label={pond ? "Rain" : "Wind"} value={strength} set={setStrength} text={strength + "%"} />
        </div>
        <div className="fx-actions">
          <button
            aria-pressed={blowing}
            onClick={() => {
              sound.engine.wake();
              // The first gust sets out at once, so the wind is heard to begin.
              front.current = blowing ? { x: 2, power: 0 } : { x: -0.12, power: 0.75 };
              setGust(2);
              setBlowing(!blowing);
            }}
          >
            {pond ? <CloudRain size={16} /> : <Wind size={16} />}
            {pond ? "Let it rain" : "Let the wind blow"}
          </button>
          {pond && (
            <button onClick={() => pebble(0.5, 0.5)}>
              <Droplet size={16} />
              Drop a pebble
            </button>
          )}
        </div>
        <p className="lab-note" role={blowing ? undefined : "status"}>
          {last < 0 || last >= count
            ? "No bell has rung yet."
            : "Last bell: " + named(notes[last], names) + "."}
        </p>
        <Volume sound={sound} />
        <p className="lab-note">
          {mode === "garden" && "Press any bell, or let the wind cross the garden. Larger bells sound lower."}
          {mode === "mobile" &&
            "Seven tubes hang in a row and ring as the wind swings them. Press a tube to strike it yourself."}
          {pond &&
            "Press the water to drop a pebble. Each bell rings as the ripple reaches it, so moving the bells rewrites the tune."}
        </p>
      </div>
    </div>
  );
}

/* Tuner */

const strung: Record<string, number[]> = {
  guitar: [40, 45, 50, 55, 59, 64],
  bass: [28, 33, 38, 43],
  ukulele: [67, 60, 64, 69],
  violin: [55, 62, 69, 76],
  viola: [48, 55, 62, 69],
  cello: [36, 43, 50, 57],
  banjo: [67, 50, 55, 59, 62],
};
const marks: Record<string, number> = { A2: 45, A3: 57, E4: 64, A4: 69 };
export function Tuner(props: View) {
  const { mode } = props;
  const sound = useSound();
  const [concert, setConcert] = useState(440);
  const [instrument, setInstrument] = useState("guitar");
  const [kind, setKind] = useState("sustained");
  const [string, setString] = useState(0);
  const [plucked, setPlucked] = useState(0);
  const [note, setNote] = useState(9);
  const [octave, setOctave] = useState(4);
  const [cents, setCents] = useState(0);
  const [struck, setStruck] = useState(0);
  const [mark, setMark] = useState("A3");
  const [slack, setSlack] = useState(14);
  const [peg, setPeg] = useState(0);
  const [checked, setChecked] = useState(false);
  const [drawn, setDrawn] = useState(true);
  const [live, setLive] = useState("");
  const tones = useRef<Held[]>([]);
  // Tones belong to the mode that started them, so swapping modes ends them.
  const on = live === mode;
  const strings = strung[instrument];
  const at = Math.min(string, strings.length - 1);
  const tuned = (midi: number, off = 0) => hertz(midi + off / 100, concert);
  const fork = 12 * (octave + 1) + note;
  const error = slack + peg;
  const first =
    mode === "beats" ? tuned(marks[mark]) : mode === "fork" ? tuned(fork, cents) : tuned(strings[at]);
  const second = tuned(marks[mark], error);
  const rate = Math.abs(second - tuned(marks[mark]));
  useEffect(
    () => () => {
      tones.current.forEach((tone) => tone.stop());
      tones.current = [];
    },
    [mode],
  );
  useEffect(() => {
    tones.current[0]?.tune(first, 0.02);
    tones.current[1]?.tune(second, 0.02);
  }, [first, second]);
  function hush() {
    tones.current.forEach((tone) => tone.stop(0.2));
    tones.current = [];
    setLive("");
  }
  function sustain(...pitches: number[]) {
    const audio = sound.engine.wake();
    if (audio && !tones.current.length) {
      // A string reference is bright, so low notes carry on small speakers. A fork is pure.
      const soften = audio.ctx.createBiquadFilter();
      soften.frequency.value = 1900;
      soften.connect(audio.out);
      const type = mode === "strings" ? "sawtooth" : "sine";
      const gain = mode === "strings" ? 0.2 : mode === "beats" ? 0.22 : 0.36;
      tones.current = pitches.flatMap(
        (hz) => sound.engine.hold(hz, { type, gain, attack: 0.05, to: soften }) ?? [],
      );
    }
    setLive(mode);
  }
  // The pitch offset that moves a note from standard pitch to the chosen A.
  const shift = 12 * Math.log2(concert / 440);
  function choose(index: number) {
    setString(index);
    if (kind === "plucked") {
      sound.engine.pluck(strings[index] + shift, { long: 1.7, gain: 0.7, bright: 0.45 });
      return setPlucked(plucked + 1);
    }
    if (on && index === at) return hush();
    sustain(tuned(strings[index]));
  }
  function again() {
    const far = 6 + roll(18);
    setSlack(Math.round(roll() < 0.5 ? -far : far));
    setPeg(0);
    setChecked(false);
  }
  const turn = (value: number) => {
    setPeg(limit(value, -30, 30));
    setChecked(false);
  };
  const off =
    Math.abs(error) < 1.5
      ? "in tune"
      : Math.abs(error).toFixed(1) + " cents " + (error > 0 ? "sharp" : "flat");
  // The loudness of two close tones swells and fades at the difference of their pitches.
  const span = 3;
  const swell = (x: number) => Math.abs(Math.cos(Math.PI * rate * (x / 300) * span));
  const xs = Array.from({ length: 151 }, (_, i) => i * 2);
  const outline =
    "M" +
    xs.map((x) => x + " " + (45 - swell(x) * 36).toFixed(1)).join("L") +
    "L" +
    [...xs]
      .reverse()
      .map((x) => x + " " + (45 + swell(x) * 36).toFixed(1))
      .join("L") +
    "Z";
  return (
    <div className="lab">
      {mode === "strings" && (
        <div
          className="lab-stage snd-face snd-tall snd-pegs"
          role="group"
          aria-label={instrument + " strings"}
        >
          {strings.map((midi, i) => (
            <button
              key={i}
              type="button"
              data-on={on && at === i}
              data-last={at === i}
              aria-pressed={kind === "sustained" ? on && at === i : undefined}
              aria-label={named(midi) + ", " + tuned(midi).toFixed(1) + " Hz string"}
              style={
                { "--thick": limit(4.6 - (midi - 28) * 0.075, 1.4, 4.6).toFixed(1) + "px" } as CSSProperties
              }
              onClick={() => choose(i)}
            >
              <strong>{named(midi)}</strong>{" "}
              <i
                key={kind === "plucked" && at === i ? plucked : 0}
                data-rung={kind === "plucked" && at === i && plucked > 0}
              />
              <small>{tuned(midi).toFixed(1)} Hz</small>
            </button>
          ))}
        </div>
      )}
      {mode === "fork" && (
        <div className="lab-stage snd-face snd-tall snd-forked" data-on={on}>
          <svg viewBox="0 0 120 150" aria-hidden="true">
            <path
              className="snd-hum"
              d="M26 22q-9 16 0 32M94 22q9 16 0 32M17 16q-13 22 0 44M103 16q13 22 0 44"
            />
            <g key={struck} data-rung={struck > 0}>
              <path d="M44 14V70a16 16 0 0 0 32 0V14" />
              <path d="M60 86v48" />
            </g>
            <circle cx="60" cy="139" r="6" />
          </svg>
          <p className="snd-reading">
            <strong>{NOTES[note] + octave}</strong>
            {first.toFixed(1)} Hz
          </p>
          <div className="snd-set" role="group" aria-label="Note">
            {NOTES.map((name, i) => (
              <button key={name} type="button" aria-pressed={i === note} onClick={() => setNote(i)}>
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
      {mode === "beats" && (
        <div className="lab-stage snd-face snd-tall snd-beating">
          <svg
            viewBox="0 0 300 90"
            role="img"
            aria-label={
              drawn
                ? "Loudness over three seconds: " +
                  (rate < 0.2 ? "steady, with no beating" : rate.toFixed(1) + " swells each second")
                : "The drawing of the beats is hidden"
            }
          >
            <path d="M0 45H300" />
            {drawn && <path className="snd-swell" d={outline} />}
          </svg>
          <p role="status">
            {checked
              ? "Your string is " +
                off +
                (rate < 0.2
                  ? ". The beating has stopped."
                  : ", beating " + rate.toFixed(1) + " times a second.")
              : on
                ? "Turn the peg until the slow pulsing stops."
                : "Sound both strings, then listen for the pulsing between them."}
          </p>
          <Slider
            label="Tuning peg"
            value={peg}
            set={turn}
            min={-30}
            max={30}
            step={0.5}
            text={(peg > 0 ? "+" : "") + peg.toFixed(1)}
          />
          <div className="fx-actions">
            <button onClick={() => turn(peg - 0.5)}>
              <ArrowLeft size={16} />
              Loosen
            </button>
            <button onClick={() => turn(peg + 0.5)}>
              Tighten
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
      <div className="fx-panel lab-console">
        {mode === "strings" && (
          <>
            <div className="lab-sliders">
              <Pick label="Instrument" value={instrument} set={setInstrument} options={Object.keys(strung)} />
            </div>
            <Field label="Reference">
              <Choices
                label="Reference"
                labels={["sustained", "plucked"]}
                active={kind}
                select={(next) => {
                  hush();
                  setKind(next);
                }}
              />
            </Field>
          </>
        )}
        {mode === "fork" && (
          <div className="lab-sliders">
            <Slider label="Octave" value={octave} set={setOctave} min={2} max={6} />
            <Slider
              label="Fine tune"
              value={cents}
              set={setCents}
              min={-50}
              max={50}
              text={(cents > 0 ? "+" : "") + cents + " cents"}
            />
          </div>
        )}
        {mode === "beats" && (
          <div className="lab-sliders">
            <Pick label="Reference note" value={mark} set={setMark} options={Object.keys(marks)} />
          </div>
        )}
        <div className="lab-sliders">
          <Slider
            label="Concert pitch"
            value={concert}
            set={setConcert}
            min={430}
            max={450}
            text={"A = " + concert + " Hz"}
          />
        </div>
        <div className="fx-actions">
          {mode === "strings" && (
            <button onClick={() => choose((at + 1) % strings.length)}>
              <SkipForward size={16} />
              Next string
            </button>
          )}
          {mode === "fork" && (
            <button
              onClick={() => {
                sound.engine.bell(0, { hz: first, metal: "tine", long: 6, gain: 0.5 });
                setStruck(struck + 1);
              }}
            >
              Strike the fork
            </button>
          )}
          {mode !== "strings" && (
            <Run
              running={on}
              label={mode === "fork" ? "Sustain" : "Sound both strings"}
              toggle={() => (on ? hush() : mode === "fork" ? sustain(first) : sustain(first, second))}
            />
          )}
          {mode === "strings" && on && <button onClick={hush}>Stop</button>}
          {mode === "beats" && (
            <>
              <button onClick={() => setChecked(true)}>Check</button>
              <button onClick={again}>New string</button>
              <button aria-pressed={drawn} onClick={() => setDrawn(!drawn)}>
                Draw the beats
              </button>
            </>
          )}
        </div>
        {mode === "strings" && (
          <p className="lab-note" role="status">
            {on
              ? "Sounding " +
                named(strings[at]) +
                " at " +
                first.toFixed(1) +
                " Hz. Tune your string until the two agree."
              : kind === "plucked" && plucked
                ? "Plucked " + named(strings[at]) + " at " + first.toFixed(1) + " Hz."
                : "Press a string to hear its pitch."}
          </p>
        )}
        <Volume sound={sound} />
        <p className="lab-note">
          {mode === "strings" &&
            "Reference pitches for each open string. Nothing listens to your instrument: you match the pitch by ear."}
          {mode === "fork" &&
            "Any note in any octave as a clear reference tone, at the concert pitch you choose."}
          {mode === "beats" &&
            "Two strings a few cents apart pulse as they drift in and out of step. The closer they are, the slower the pulse, and in tune it stops."}
        </p>
      </div>
    </div>
  );
}
