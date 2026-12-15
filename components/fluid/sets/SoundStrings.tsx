import { useScratch } from "../Interactions";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ArrowDown, ArrowUp, Minus, RefreshCw, X } from "lucide-react";
import { Choices } from "../Collections";
import { limit } from "../extra/common";
import { Field, Handle, Slider, locate, neighbor, random, useWidth, type View } from "./LabKit";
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
  spell,
  useClock,
  useRun,
  useSound,
  type Held,
  type Sound,
} from "./SoundKit";

type Damp = (fade?: number, when?: number) => void;
// Moves a roving tab stop through a group of strings with the arrow keys.
function step(event: KeyboardEvent<HTMLElement>, cursor: number, columns: number, count: number) {
  if (!event.key.startsWith("Arrow")) return null;
  event.preventDefault();
  const next = neighbor(event.key, cursor, columns, count);
  if (next !== null) event.currentTarget.querySelector<HTMLElement>(`[data-string="${next}"]`)?.focus();
  return next;
}

/* Harp */

const tunings: Record<string, Record<string, number[]>> = {
  harp: { major: SCALES.major, minor: SCALES.minor, dorian: SCALES.dorian, pentatonic: SCALES.pentatonic },
  koto: { hirajoshi: [0, 2, 3, 7, 8], kumoi: [0, 1, 5, 7, 8], insen: [0, 1, 5, 7, 10], yo: [0, 2, 5, 7, 9] },
  dulcimer: {
    major: SCALES.major,
    mixolydian: SCALES.mixolydian,
    dorian: SCALES.dorian,
    minor: SCALES.minor,
  },
};
const presses = ["open", "half step", "whole step", "bend up"];
// Seconds after the first strike at which a hammer lands again.
const hammers: Record<string, number[]> = {
  single: [0],
  bounce: [0, 0.13, 0.23, 0.3, 0.35, 0.385],
  roll: Array.from({ length: 10 }, (_, i) => i * 0.072),
};
export function Harp(props: View) {
  const { mode } = props;
  const kind = mode in tunings ? mode : "harp";
  const sound = useSound();
  const run = useRun(sound.engine);
  const [frame, width] = useWidth<HTMLDivElement>();
  const [root, setRoot] = useState("C");
  const [chosen, setChosen] = useState<Record<string, string>>({
    harp: "major",
    koto: "hirajoshi",
    dulcimer: "major",
  });
  const [rung, setRung] = useState(() => Array<number>(24).fill(0));
  const [last, setLast] = useState(-1);
  const [spot, setSpot] = useState(0);
  const [press, setPress] = useState("open");
  const [hammer, setHammer] = useState("single");
  const swept = useRef(-1);
  const ringing = useRef<Damp[]>([]);
  const scale = tunings[kind][chosen[kind]];
  const base = 48 + NOTES.indexOf(root);
  const names = spell(NOTES.indexOf(root), scale);
  // A harp narrows to fewer strings so each stays wide enough to press.
  const count = kind === "koto" ? 13 : kind === "dulcimer" ? 24 : width > 430 ? 15 : width > 300 ? 11 : 8;
  const notes = Array.from({ length: count }, (_, i) => {
    if (kind === "koto") return degree(base + 5, scale, i);
    if (kind === "harp") return degree(base, scale, i);
    // Each course is struck in three places. Neighbors across a bridge sit a fifth apart.
    return degree(base, scale, 7 - Math.floor(i / 3) + (2 - (i % 3)) * 4);
  });
  const cursor = Math.min(spot, count - 1);
  const mark = (index: number) => {
    setRung((old) => old.map((times, at) => (at === index ? times + 1 : times)));
    setLast(index);
  };
  function sing(index: number, when?: number) {
    const engine = sound.engine;
    const pan =
      kind === "koto"
        ? 0
        : ((index % (kind === "harp" ? count : 3)) / (kind === "harp" ? count - 1 : 2)) * 1.1 - 0.55;
    const keep = (damp: Damp) => {
      ringing.current.push(damp);
      if (ringing.current.length > 36) ringing.current.shift();
    };
    if (kind === "koto") {
      const lift = presses.indexOf(press) % 3;
      keep(
        engine.pluck(notes[index] + lift, {
          when,
          bright: 0.8,
          long: 0.8,
          gain: 0.55,
          bend: press === "bend up" ? 2 : 0,
        }),
      );
    } else if (kind === "dulcimer") {
      engine.wake();
      const start = when ?? engine.time();
      hammers[hammer].forEach((delay, n, all) => {
        const gain =
          hammer === "roll" ? 0.2 + 0.2 * Math.sin((n / (all.length - 1)) * Math.PI) : 0.42 * 0.72 ** n;
        // Two strings a few cents apart give each course its shimmer.
        for (const drift of [-0.04, 0.04]) {
          keep(
            engine.pluck(notes[index] + drift, { when: start + delay, bright: 0.85, long: 0.85, gain, pan }),
          );
        }
      });
    } else keep(engine.pluck(notes[index], { when, bright: 0.5, long: 1.4, gain: 0.5, pan }));
  }
  function pluck(index: number) {
    swept.current = index;
    setSpot(index);
    sing(index);
    mark(index);
  }
  // Dragging across the strings plucks each one the pointer crosses.
  function sweep(event: PointerEvent<HTMLDivElement>) {
    if (!(event.buttons & 1) || kind === "dulcimer") return;
    const at = locate(event, event.currentTarget);
    const index = Math.min(count - 1, Math.floor((kind === "koto" ? at.y : at.x) * count));
    if (index !== swept.current) pluck(index);
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    const next = step(event, cursor, kind === "harp" ? count : kind === "koto" ? 1 : 3, count);
    if (next !== null) setSpot(next);
  }
  const glide = (up: boolean) => {
    const order = (n: number) => (up ? n : count - 1 - n);
    run(
      count,
      0.055,
      (n, when) => sing(order(n), when),
      (n) => n >= 0 && mark(order(n)),
    );
  };
  const string = (index: number, style: CSSProperties, label: string) => (
    <Strike
      key={index}
      data-string={index}
      data-last={last === index}
      data-tone={
        (notes[index] - base) % 12 === 0 ? "root" : (notes[index] - base) % 12 === 7 ? "fifth" : undefined
      }
      tabIndex={index === cursor ? 0 : -1}
      aria-label={label}
      style={style}
      play={() => pluck(index)}
    >
      <i key={rung[index]} data-rung={rung[index] > 0} />
      <span>{kind === "dulcimer" ? named(notes[index], names) : pitch(notes[index], names)}</span>
    </Strike>
  );
  // The harp's strings shorten from both ends, as the neck curves down to meet the soundboard.
  const shape = notes.map((_, i) => {
    const t = i / (count - 1);
    const foot = 10 + 42 * t;
    return { x: ((i + 0.5) / count) * 100, top: 100 - foot - 82 * 0.3 ** t, foot };
  });
  const edge = (100 / count) * 0.2;
  return (
    <div className="lab">
      {kind === "harp" && (
        <div className="lab-stage snd-face snd-harp">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d={`M${edge} ${shape[0].top - 2}V${102 - shape[0].foot}`} />
            <path
              d={
                `M${edge} ${102 - shape[0].foot}` +
                shape.map((at) => `L${at.x} ${102 - at.foot}`).join("") +
                `L${100 - edge} ${102 - shape[count - 1].foot}`
              }
            />
            <path
              d={
                `M${edge} ${shape[0].top - 2}` +
                shape.map((at) => `L${at.x} ${at.top - 2}`).join("") +
                `L${100 - edge} ${shape[count - 1].top - 2}`
              }
            />
          </svg>
          <div
            ref={frame}
            className="snd-strings"
            role="group"
            aria-label="Harp strings"
            onPointerMove={sweep}
            onKeyDown={keys}
          >
            {notes.map((midi, i) =>
              string(
                i,
                {
                  "--top": shape[i].top + "%",
                  "--foot": shape[i].foot + "%",
                  "--thick": (4.2 - (i / count) * 2.8).toFixed(1) + "px",
                } as CSSProperties,
                named(midi, names),
              ),
            )}
          </div>
        </div>
      )}
      {kind === "koto" && (
        <div className="lab-stage snd-face snd-tall snd-koto">
          <div
            className="snd-strings"
            role="group"
            aria-label="Koto strings"
            onPointerMove={sweep}
            onKeyDown={keys}
          >
            {notes.map((midi, i) =>
              string(
                i,
                {
                  "--bridge": 24 + (i / 12) * 50 + "%",
                  "--thick": (3.2 - (i / 12) * 1.6).toFixed(1) + "px",
                } as CSSProperties,
                "String " + (i + 1) + ", " + named(midi, names),
              ),
            )}
          </div>
        </div>
      )}
      {kind === "dulcimer" && (
        <div className="lab-stage snd-face snd-tall snd-dulcimer">
          <div className="snd-courses" role="group" aria-label="Dulcimer courses" onKeyDown={keys}>
            {Array.from({ length: 8 }, (_, row) => (
              <div key={row} style={{ "--inset": (1 - row / 7) * 12 + 2 + "%" } as CSSProperties}>
                {[0, 1, 2].map((zone) => string(row * 3 + zone, {}, named(notes[row * 3 + zone], names)))}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Pick label="Key" value={root} set={setRoot} options={NOTES} />
          <Pick
            label={kind === "koto" ? "Tuning" : "Scale"}
            value={chosen[kind]}
            set={(name) => setChosen({ ...chosen, [kind]: name })}
            options={Object.keys(tunings[kind])}
          />
        </div>
        {kind === "koto" && (
          <Field label="Left hand behind the bridge">
            <Choices label="Left hand behind the bridge" labels={presses} active={press} select={setPress} />
          </Field>
        )}
        {kind === "dulcimer" && (
          <Field label="Hammer">
            <Choices label="Hammer" labels={Object.keys(hammers)} active={hammer} select={setHammer} />
          </Field>
        )}
        <div className="fx-actions">
          {kind !== "dulcimer" && (
            <>
              <button onClick={() => glide(true)}>
                <ArrowUp size={16} />
                Sweep up
              </button>
              <button onClick={() => glide(false)}>
                <ArrowDown size={16} />
                Sweep down
              </button>
            </>
          )}
          <button
            onClick={() => {
              ringing.current.forEach((damp) => damp(0.12));
              ringing.current = [];
            }}
          >
            Damp
          </button>
        </div>
        <p className="lab-note" role="status">
          {last < 0 || last >= count
            ? "No string has sounded yet."
            : "Last note: " + named(notes[last], names) + "."}
        </p>
        <Volume sound={sound} />
        <p className="lab-note">
          {kind === "harp" &&
            "Press a string or drag across them. Strings on the key note are marked, as on a real harp."}
          {kind === "koto" &&
            "Thirteen strings over movable bridges. Pressing behind a bridge raises the string's pitch."}
          {kind === "dulcimer" &&
            "Each course of strings is struck in three places. Across a bridge, the same course sounds a fifth higher."}
        </p>
      </div>
    </div>
  );
}

/* Guitar */

// Frets held on each string from the lowest, with -1 for a string left out.
const shapes: Record<string, Record<string, number[]>> = {
  guitar: {
    C: [-1, 3, 2, 0, 1, 0],
    G: [3, 2, 0, 0, 0, 3],
    D: [-1, -1, 0, 2, 3, 2],
    A: [-1, 0, 2, 2, 2, 0],
    E: [0, 2, 2, 1, 0, 0],
    F: [1, 3, 3, 2, 1, 1],
    Am: [-1, 0, 2, 2, 1, 0],
    Em: [0, 2, 2, 0, 0, 0],
    Dm: [-1, -1, 0, 2, 3, 1],
    G7: [3, 2, 0, 0, 0, 1],
    D7: [-1, -1, 0, 2, 1, 2],
    E7: [0, 2, 0, 1, 0, 0],
  },
  ukulele: {
    C: [0, 0, 0, 3],
    F: [2, 0, 1, 0],
    G: [0, 2, 3, 2],
    Am: [2, 0, 0, 0],
    Dm: [2, 2, 1, 0],
    Em: [0, 4, 3, 2],
    A: [2, 1, 0, 0],
    D: [2, 2, 2, 0],
    G7: [0, 2, 1, 2],
    C7: [0, 0, 0, 1],
    A7: [0, 1, 0, 0],
    E7: [1, 2, 0, 2],
  },
};
const open: Record<string, number[]> = { guitar: [40, 45, 50, 55, 59, 64], ukulele: [67, 60, 64, 69] };
// Picking patterns in eighth notes. T is the thumb on the lowest string, A its
// alternate, and 1 to 3 are the fingers on the three highest strings.
const picking: Record<string, string[]> = {
  climb: ["T", "1", "2", "3", "2", "1", "A", "1"],
  travis: ["T3", "", "A", "2", "T", "1", "A", "2"],
  roll: ["T", "2", "1", "3", "A", "2", "1", "3"],
  waltz: ["T", "123", "123", "A", "123", "123"],
};
// Strums in eighth notes: down, up, or a muted chuck.
const strums: Record<string, string[]> = {
  island: ["D", "", "D", "U", "", "U", "D", "U"],
  steady: ["D", "", "D", "", "D", "", "D", ""],
  shuffle: ["D", "U", "D", "U", "D", "U", "D", "U"],
  chuck: ["D", "", "X", "U", "", "U", "X", "U"],
};
export function Guitar(props: View) {
  const { mode } = props;
  const kind = mode === "ukulele" ? "ukulele" : "guitar";
  const sound = useSound();
  const [chord, setChord] = useState("C");
  const [rung, setRung] = useState(() => Array<number>(6).fill(0));
  const [spread, setSpread] = useState(24);
  const [tempo, setTempo] = useState(84);
  const [pattern, setPattern] = useState("climb");
  const [strum, setStrum] = useState("island");
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(-1);
  const [spot, setSpot] = useState(0);
  const swept = useRef(-1);
  const damps = useRef<Damp[]>([]);
  const name = chord in shapes[kind] ? chord : "C";
  const frets = shapes[kind][name];
  const strings = open[kind];
  const count = strings.length;
  const sounding = strings.map((_, i) => i).filter((i) => frets[i] >= 0);
  const steps = kind === "ukulele" ? strums[strum] : picking[pattern];
  const playing = running && mode !== "chords";
  const cursor = Math.min(spot, count - 1);
  const mark = (indexes: number[]) =>
    setRung((old) => old.map((times, i) => (indexes.includes(i) ? times + 1 : times)));
  function pick(index: number, when?: number, gain = 0.5) {
    if (frets[index] < 0) return;
    damps.current[index]?.(0.03, when);
    damps.current[index] = sound.engine.pluck(strings[index] + frets[index], {
      when,
      gain,
      bright: kind === "ukulele" ? 0.66 : 0.5,
      long: kind === "ukulele" ? 0.7 : 1.25,
      pan: (index / (count - 1)) * 0.6 - 0.3,
    });
  }
  // Rake across the strings. An up stroke catches only the highest few.
  function rake(down: boolean, when?: number) {
    sound.engine.wake();
    const start = when ?? sound.engine.time();
    const order = down ? sounding : [...sounding].reverse().slice(0, 3);
    order.forEach((index, n) => pick(index, start + (n * spread) / 1000, down ? 0.5 : 0.38));
    return order;
  }
  const fingers = (code: string) =>
    [...code].map((part) =>
      part === "T" ? sounding[0] : part === "A" ? sounding[1] : sounding[sounding.length - 4 + Number(part)],
    );
  useClock(
    sound.engine,
    playing,
    (index) => (30 / tempo) * (kind === "ukulele" && strum === "shuffle" ? (index % 2 ? 0.68 : 1.32) : 1),
    (index, when, show) => {
      const at = index % steps.length;
      const code = steps[at];
      let struck: number[] = [];
      if (kind === "guitar") {
        struck = fingers(code);
        struck.forEach((string) => pick(string, when, string === sounding[0] ? 0.62 : 0.46));
      } else if (code === "X") {
        damps.current.forEach((damp) => damp(0.02, when));
        sound.engine.drum("shaker", { when, gain: 0.55 });
      } else if (code) struck = rake(code === "D", when);
      show(() => {
        setBeat(at);
        if (struck.length) mark(struck);
      });
    },
  );
  function pluck(index: number) {
    swept.current = index;
    setSpot(index);
    pick(index);
    mark([index]);
  }
  function sweep(event: PointerEvent<HTMLDivElement>) {
    if (!(event.buttons & 1)) return;
    const index = Math.min(count - 1, Math.floor(locate(event, event.currentTarget).x * count));
    if (index !== swept.current) pluck(index);
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    const next = step(event, cursor, count, count);
    if (next !== null) setSpot(next);
  }
  const letters = strings.map((midi) => pitch(midi));
  const names = spell(
    NOTES.indexOf(name[0]),
    SCALES[name.endsWith("7") ? "mixolydian" : name.endsWith("m") ? "minor" : "major"],
  );
  const x = (index: number) => ((index + 0.5) / count) * 100;
  const dot = count === 4 ? 5.4 : 4.6;
  const pickers = (
    <div className="snd-strings" role="group" aria-label="Strings" onPointerMove={sweep} onKeyDown={keys}>
      {strings.map((midi, i) => (
        <Strike
          key={i}
          data-string={i}
          data-mute={frets[i] < 0}
          tabIndex={i === cursor ? 0 : -1}
          aria-label={
            letters[i] +
            " string, " +
            (frets[i] < 0 ? "left out of this chord" : "sounding " + named(midi + frets[i], names))
          }
          style={
            { "--thick": (kind === "ukulele" ? 2.4 : 3.6 - i * 0.44).toFixed(1) + "px" } as CSSProperties
          }
          play={() => pluck(i)}
        >
          <i key={rung[i]} data-rung={rung[i] > 0} />
          <span>{letters[i]}</span>
        </Strike>
      ))}
    </div>
  );
  return (
    <div className="lab">
      <div className="lab-stage snd-face snd-tall snd-guitar">
        <strong className="snd-chord">
          {name}
          <small>{sounding.map((i) => pitch(strings[i] + frets[i], names)).join(" ")}</small>
        </strong>
        {mode === "fingerstyle" ? (
          <>
            <svg
              className="snd-tab"
              viewBox={`0 0 ${44 + steps.length * 30} 104`}
              role="img"
              aria-label={"Tablature for the " + pattern + " pattern over " + name}
            >
              {strings.map((_, i) => (
                <path key={i} d={`M30 ${17 + (5 - i) * 14}H${38 + steps.length * 30}`} />
              ))}
              <path d={`M30 17V87M${38 + steps.length * 30} 17V87`} />
              {beat >= 0 && (
                <rect className="snd-now" x={35 + beat * 30} y="6" width="26" height="92" rx="5" />
              )}
              {strings.map((_, i) => (
                <text key={i} x="14" y={21 + (5 - i) * 14} textAnchor="middle">
                  {i === 5 ? "e" : letters[i]}
                </text>
              ))}
              {steps.flatMap((code, n) =>
                fingers(code).map((string) => (
                  <g key={n + "-" + string}>
                    <rect x={41 + n * 30} y={10 + (5 - string) * 14} width="14" height="14" />
                    <text x={48 + n * 30} y={21.5 + (5 - string) * 14} textAnchor="middle">
                      {frets[string]}
                    </text>
                  </g>
                )),
              )}
            </svg>
            <div className="snd-picks">{pickers}</div>
          </>
        ) : (
          <div className="snd-neck" data-strings={count}>
            <svg viewBox="0 0 100 150" aria-hidden="true">
              <rect className="snd-board" x={x(0) - 7} y="14" width={x(count - 1) - x(0) + 14} height="90" />
              {[1, 2, 3, 4, 5].map((fret) => (
                <path
                  key={fret}
                  className="snd-fret"
                  d={`M${x(0) - 7} ${14 + fret * 18}H${x(count - 1) + 7}`}
                />
              ))}
              <path className="snd-nut" d={`M${x(0) - 7} 14H${x(count - 1) + 7}`} />
              <circle className="snd-hole" cx="50" cy="128" r="17" />
              <path className="snd-saddle" d={`M${x(0) - 5} 148.5H${x(count - 1) + 5}`} />
              {frets.map((fret, i) =>
                fret > 0 ? (
                  <circle key={i} className="snd-finger" cx={x(i)} cy={14 + (fret - 0.5) * 18} r={dot} />
                ) : fret ? (
                  <path key={i} className="snd-open" d={`M${x(i) - 2.6} 4.4l5.2 5.2m0-5.2l-5.2 5.2`} />
                ) : (
                  <circle key={i} className="snd-open" cx={x(i)} cy="7" r="2.8" />
                ),
              )}
            </svg>
            {pickers}
          </div>
        )}
        {kind === "ukulele" && (
          <ol className="snd-strokes" aria-label={"Strum pattern: " + strum}>
            {steps.map((code, n) => (
              <li
                key={n}
                data-on={n === beat}
                aria-label={code === "D" ? "down" : code === "U" ? "up" : code ? "chuck" : "rest"}
              >
                {code === "D" ? (
                  <ArrowDown size={18} />
                ) : code === "U" ? (
                  <ArrowUp size={18} />
                ) : code ? (
                  <X size={16} />
                ) : (
                  <Minus size={14} />
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="fx-panel lab-console">
        <Field label="Chord">
          <div className="snd-set" role="group" aria-label="Chord">
            {Object.keys(shapes[kind]).map((label) => (
              <button
                key={label}
                type="button"
                aria-pressed={label === name}
                onClick={() => {
                  setChord(label);
                  // Hearing the new chord at once is only useful when nothing else is playing it.
                  if (playing) return;
                  sound.engine.wake();
                  const start = sound.engine.time();
                  const next = shapes[kind][label];
                  damps.current.forEach((damp) => damp(0.03));
                  const order = strings.map((_, i) => i).filter((i) => next[i] >= 0);
                  order.forEach((i, n) => {
                    damps.current[i] = sound.engine.pluck(strings[i] + next[i], {
                      when: start + (n * spread) / 1000,
                      gain: 0.5,
                      bright: kind === "ukulele" ? 0.66 : 0.5,
                      long: kind === "ukulele" ? 0.7 : 1.25,
                    });
                  });
                  mark(order);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>
        {mode === "fingerstyle" && (
          <Field label="Picking pattern">
            <Choices
              label="Picking pattern"
              labels={Object.keys(picking)}
              active={pattern}
              select={setPattern}
            />
          </Field>
        )}
        {kind === "ukulele" && (
          <Field label="Strum pattern">
            <Choices label="Strum pattern" labels={Object.keys(strums)} active={strum} select={setStrum} />
          </Field>
        )}
        <div className="lab-sliders">
          {mode !== "chords" && (
            <Slider label="Tempo" value={tempo} set={setTempo} min={50} max={140} text={tempo + " bpm"} />
          )}
          {mode !== "fingerstyle" && (
            <Slider
              label="Strum spread"
              value={spread}
              set={setSpread}
              min={4}
              max={90}
              text={spread + " ms"}
            />
          )}
        </div>
        <div className="fx-actions">
          {mode !== "chords" && (
            <Run
              running={running}
              label={kind === "ukulele" ? "Strum along" : "Play pattern"}
              toggle={() => {
                sound.engine.wake();
                setBeat(-1);
                setRunning(!running);
              }}
            />
          )}
          {mode !== "fingerstyle" && (
            <>
              <button onClick={() => mark(rake(true))}>
                <ArrowDown size={16} />
                Strum down
              </button>
              <button onClick={() => mark(rake(false))}>
                <ArrowUp size={16} />
                Strum up
              </button>
            </>
          )}
        </div>
        <Volume sound={sound} />
        <p className="lab-note">
          {mode === "fingerstyle"
            ? "The pattern keeps picking while you change chords. Numbers on the tablature are frets."
            : "Press a string to pick it, or drag across the strings to strum. A cross marks a string the chord leaves out."}
        </p>
      </div>
    </div>
  );
}

/* Bass */

// Open strings from the top row down, as on a tab: G, D, A and E.
const bass = [43, 38, 33, 28];
const inlays = [3, 5, 7, 9, 12];
const changes: Record<string, [number, string][]> = {
  blues: [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7].map((root) => [root, "7"]),
  "two five one": [
    [2, "m7"],
    [7, "7"],
    [0, "maj7"],
    [0, "maj7"],
  ],
  turnaround: [
    [0, "maj7"],
    [9, "m7"],
    [2, "m7"],
    [7, "7"],
  ],
  "minor blues": [
    [0, "m7"],
    [0, "m7"],
    [0, "m7"],
    [0, "m7"],
    [5, "m7"],
    [5, "m7"],
    [0, "m7"],
    [0, "m7"],
    [8, "7"],
    [7, "7"],
    [0, "m7"],
    [7, "7"],
  ],
};
const qualities: Record<string, number[]> = { "7": [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] };
// Keep a note inside the lowest position of the neck.
const reach = (midi: number) => {
  let note = midi;
  while (note < 28) note += 12;
  while (note > 48) note -= 12;
  return note;
};
// The note of a pitch class closest to another note.
const near = (tone: number, to: number) => {
  let best = reach(tone);
  for (let note = 28; note <= 48; note++) {
    if ((note - tone) % 12 === 0 && Math.abs(note - to) < Math.abs(best - to)) best = note;
  }
  return best;
};
// A walking line: the root on the first beat, chord tones in the middle, and
// a step or half step that leads into the next bar's root.
function walk(root: number, bars: [number, string][], seed: number) {
  const next = random(seed);
  const line: number[] = [];
  let from = 36;
  bars.forEach(([offset, quality], bar) => {
    const chord = qualities[quality];
    const home = near(root + offset, from);
    const goal = near(root + bars[(bar + 1) % bars.length][0], home);
    const up = goal === home ? home < 38 : goal > home;
    const third = next() < 0.7;
    const second = up ? home + chord[third ? 1 : 2] : home + chord[third ? 3 : 2] - 12;
    const middle = up ? home + chord[third ? 2 : 1] : home + chord[third ? 2 : 1] - 12;
    const lead = reach(middle) < goal ? goal - (next() < 0.6 ? 1 : 2) : goal + (next() < 0.6 ? 1 : 2);
    line.push(home, reach(second), reach(middle), reach(lead));
    from = reach(lead);
  });
  return line;
}
// Where a note is fretted in the lowest position.
const place = (midi: number) => {
  const string = bass.findIndex((low) => midi >= low);
  return { string, fret: midi - bass[string] };
};
export function Bass(props: View) {
  const { mode } = props;
  const sound = useSound();
  const [frame, width] = useWidth<HTMLDivElement>();
  const [root, setRoot] = useState("E");
  const [scale, setScale] = useState("pentatonic");
  const [spot, setSpot] = useState(0);
  const [last, setLast] = useState({ midi: -1, count: 0 });
  const [song, setSong] = useState("blues");
  const [seed, setSeed] = useState(7);
  const [tempo, setTempo] = useState(112);
  const [ride, setRide] = useState(true);
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(-1);
  const damps = useRef<Damp[]>([]);
  const tonic = NOTES.indexOf(root);
  const frets = width > 640 ? 12 : width > 420 ? 7 : 5;
  const columns = frets + 1;
  const cursor = Math.min(spot, columns * 4 - 1);
  const bars = changes[song];
  const line = useMemo(() => walk(tonic, changes[song], seed), [tonic, song, seed]);
  const walking = running && mode === "walking";
  const sounded = walking && beat >= 0 ? line[beat] : last.midi;
  const names = spell(
    tonic,
    mode !== "walking" ? SCALES[scale] : song === "minor blues" ? SCALES.minor : SCALES.mixolydian,
  );
  function thump(midi: number, when?: number) {
    const { string } = place(reach(midi));
    damps.current[string]?.(0.04, when);
    damps.current[string] = sound.engine.pluck(midi, { when, bright: 0.26, long: 1.05, gain: 0.9 });
  }
  useClock(
    sound.engine,
    walking,
    () => 60 / tempo,
    (index, when, show) => {
      const at = index % line.length;
      thump(line[at], when);
      if (ride) {
        sound.engine.drum("ride", { when, gain: 0.3 });
        // The skipped note of a swing ride falls two thirds of the way to the next beat.
        if (at % 2) {
          sound.engine.drum("ride", { when: when + 40 / tempo, gain: 0.16 });
          sound.engine.drum("hat", { when, gain: 0.26 });
        }
      }
      show(() => setBeat(at));
    },
  );
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    const next = step(event, cursor, columns, columns * 4);
    if (next !== null) setSpot(next);
  }
  const inScale = (midi: number) => SCALES[scale].includes((((midi - tonic) % 12) + 12) % 12);
  const symbol = ([offset, quality]: [number, string]) => names[(tonic + offset) % 12] + quality;
  if (mode === "fretless") return <Fretless part={props.part} sound={sound} />;
  return (
    <div className="lab">
      <div className="lab-stage snd-face snd-tall snd-bass" ref={frame}>
        <div
          className="snd-frets"
          role="group"
          aria-label="Bass fretboard"
          style={{ "--cells": columns } as CSSProperties}
          onKeyDown={keys}
        >
          {bass.flatMap((low, string) =>
            Array.from({ length: columns }, (_, fret) => {
              const midi = low + fret;
              const cell = string * columns + fret;
              const lit = mode === "walking" ? line.includes(midi) : inScale(midi);
              return (
                <Strike
                  key={cell}
                  data-string={cell}
                  data-open={!fret}
                  data-lit={lit}
                  data-root={(midi - tonic) % 12 === 0}
                  data-now={sounded === midi && place(midi).string === string}
                  tabIndex={cell === cursor ? 0 : -1}
                  aria-label={
                    pitch(low) + " string, " + (fret ? "fret " + fret : "open") + ", " + named(midi, names)
                  }
                  style={{ "--thick": 1.6 + string * 0.8 + "px" } as CSSProperties}
                  play={() => {
                    setSpot(cell);
                    thump(midi);
                    setLast({ midi, count: last.count + 1 });
                  }}
                >
                  {sounded === midi && place(midi).string === string && (
                    <i key={walking ? beat : last.count} />
                  )}
                  <span>{pitch(midi, names)}</span>
                </Strike>
              );
            }),
          )}
          {Array.from({ length: columns }, (_, fret) => (
            <small key={fret} data-inlay={inlays.includes(fret)} aria-hidden="true">
              {fret || "open"}
            </small>
          ))}
        </div>
        {mode === "walking" && (
          <ol className="snd-chart" aria-label="Walking line, bar by bar">
            {bars.map((bar, at) => (
              <li key={at} data-now={walking && Math.floor(beat / 4) === at}>
                <b>{symbol(bar)}</b>
                {line.slice(at * 4, at * 4 + 4).map((midi, n) => (
                  <span key={n} data-on={walking && beat === at * 4 + n}>
                    {pitch(midi, names)}
                  </span>
                ))}
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Pick label="Key" value={root} set={setRoot} options={NOTES} />
          {mode === "walking" ? (
            <Pick label="Changes" value={song} set={setSong} options={Object.keys(changes)} />
          ) : (
            <Pick label="Scale shown" value={scale} set={setScale} options={Object.keys(SCALES)} />
          )}
        </div>
        {mode === "walking" && (
          <>
            <div className="lab-sliders">
              <Slider label="Tempo" value={tempo} set={setTempo} min={70} max={180} text={tempo + " bpm"} />
            </div>
            <div className="fx-actions">
              <Run
                running={running}
                label="Walk"
                toggle={() => {
                  sound.engine.wake();
                  setBeat(-1);
                  setRunning(!running);
                }}
              />
              <button onClick={() => setSeed(seed + 1)}>
                <RefreshCw size={16} />
                New line
              </button>
              <button aria-pressed={ride} onClick={() => setRide(!ride)}>
                Ride cymbal
              </button>
            </div>
          </>
        )}
        <p className="lab-note" role={walking ? undefined : "status"}>
          {sounded < 0
            ? mode === "walking"
              ? "A new line is written over the " + song + " changes each time. The notes it uses are marked."
              : "Notes of " + names[tonic] + " " + scale + " are named on the neck."
            : "Sounding " + named(sounded, names) + "."}
        </p>
        <Volume sound={sound} />
        {mode !== "walking" && (
          <p className="lab-note">Press any fret to play it. Arrow keys move along and across the strings.</p>
        )}
      </div>
    </div>
  );
}
// A neck without frets: one finger slides along a string and the pitch follows it.
function Fretless({ sound, part }: { sound: Sound; part: View["part"] }) {
  const [finger, setFinger] = useScratch(part, "position", { x: 5 / 12, string: 2 });
  const [on, setOn] = useState(false);
  const [vibrato, setVibrato] = useScratch(part, "vibrato", 12);
  const voice = useRef<Held | null>(null);
  useEffect(() => () => voice.current?.stop(), []);
  const midi = bass[finger.string] + finger.x * 12;
  const nearest = Math.round(midi);
  const cents = Math.round((midi - nearest) * 100);
  const told =
    named(nearest) +
    (cents ? ", " + Math.abs(cents) + " cents " + (cents > 0 ? "sharp" : "flat") : ", in tune");
  function move(x: number, y: number) {
    const next = { x, string: limit(Math.floor(y * 4), 0, 3) };
    setFinger(next);
    voice.current?.tune(hertz(bass[next.string] + next.x * 12), 0.035);
  }
  function toggle() {
    if (voice.current) {
      voice.current.stop(0.2);
      voice.current = null;
    } else {
      voice.current = sound.engine.hold(hertz(midi), { type: "triangle", gain: 0.55, attack: 0.02 });
      voice.current?.vibrato(vibrato);
    }
    setOn(!on);
  }
  return (
    <div className="lab">
      <div
        className="lab-stage snd-face snd-fretless"
        onPointerDown={(event) => {
          if (event.target !== event.currentTarget) return;
          const at = locate(event, event.currentTarget);
          move(at.x, at.y);
        }}
      >
        <div className="snd-slide" aria-hidden="true">
          {bass.map((low, string) => (
            <i
              key={low}
              data-on={on && finger.string === string}
              style={{ "--thick": 1.6 + string * 0.9 + "px" } as CSSProperties}
            />
          ))}
          {Array.from({ length: 13 }, (_, n) => (
            <b key={n} data-inlay={inlays.includes(n)} style={{ left: (n / 12) * 100 + "%" }} />
          ))}
        </div>
        <Handle
          x={finger.x}
          y={(finger.string + 0.5) / 4}
          label={
            "Finger on the " +
            pitch(bass[finger.string]) +
            " string: " +
            told +
            ". Press to " +
            (on ? "lift" : "sound") +
            "."
          }
          move={move}
          press={toggle}
        />
      </div>
      <div className="fx-panel lab-console">
        <p className="snd-reading">
          <strong>{named(nearest)}</strong>
          {cents ? Math.abs(cents) + " cents " + (cents > 0 ? "sharp" : "flat") : "in tune"}
        </p>
        <Field label="String">
          <Choices
            label="String"
            labels={bass.map((low) => pitch(low))}
            active={pitch(bass[finger.string])}
            select={(name) => move(finger.x, (bass.findIndex((low) => pitch(low) === name) + 0.5) / 4)}
          />
        </Field>
        <div className="lab-sliders">
          <Slider
            label="Position"
            value={Math.round(finger.x * 240) / 20}
            set={(value) => move(value / 12, (finger.string + 0.5) / 4)}
            max={12}
            step={0.05}
            text={told}
          />
          <Slider
            label="Vibrato"
            value={vibrato}
            set={(value) => {
              setVibrato(value);
              voice.current?.vibrato(value);
            }}
            max={50}
            text={vibrato + " cents"}
          />
        </div>
        <div className="fx-actions">
          <button aria-pressed={on} onClick={toggle}>
            {on ? "Lift the finger" : "Sound the string"}
          </button>
        </div>
        <p className="lab-note">
          Drag the finger, or focus it and use the arrow keys. With no frets, pitch is continuous, so the
          readout shows how far you are from the nearest note.
        </p>
        <Volume sound={sound} />
      </div>
    </div>
  );
}
