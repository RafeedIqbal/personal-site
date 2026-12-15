import { useScratch } from "../Interactions";
import { useState, type KeyboardEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Trash2, Undo2 } from "lucide-react";
import { Field, Slider, TAU, neighbor, useWidth, type View } from "./LabKit";
import {
  Keys,
  NOTES,
  Pick,
  Run,
  SCALES,
  Volume,
  degree,
  spell,
  useClock,
  useRun,
  useSound,
  type Engine,
  type Sound,
} from "./SoundKit";

/* Chords shared by the theory tools */

const SUFFIX: Record<string, string> = {
  "4,7": "",
  "3,7": "m",
  "3,6": "°",
  "4,8": "+",
  "4,7,11": "maj7",
  "4,7,10": "7",
  "3,7,10": "m7",
  "3,6,10": "ø7",
  "3,6,9": "°7",
  "3,7,11": "m(maj7)",
  "4,8,10": "+7",
  "4,8,11": "+maj7",
};
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
export type Chord = { root: number; steps: number[]; suffix: string; numeral: string };
// The chord built in thirds on one degree of a scale. `major` turns its third
// major, as a minor key does to its fifth chord.
export function diatonic(tonic: number, scale: number[], at: number, seventh = false, major = false): Chord {
  const tones = (seventh ? [0, 2, 4, 6] : [0, 2, 4]).map((skip) => degree(tonic, scale, at + skip));
  const steps = tones.map((tone) => tone - tones[0]);
  if (major) steps[1] = 4;
  const suffix = SUFFIX[steps.slice(1).join()] ?? "";
  const numeral =
    steps[1] === 3 ? ROMAN[at].toLowerCase() + suffix.replace(/^m(?!aj)/, "") : ROMAN[at] + suffix;
  return { root: tones[0] % 12, steps, suffix, numeral };
}
// A chord in close position around middle C, over its root in the bass.
export const voiced = (root: number, steps: number[]) => [
  36 + root,
  ...steps.map((step) => 48 + root + step),
];
export function strike(engine: Engine, notes: number[], when?: number, gain = 0.2) {
  engine.wake();
  const start = when ?? engine.time();
  notes.forEach((midi, i) =>
    engine.keys(midi, { when: start + i * 0.016, gain: i ? gain : gain * 1.3, long: 1.8 }),
  );
}
const spelled = (chord: Chord, names: string[]) =>
  chord.steps.map((step) => names[(chord.root + step) % 12]).join(" ");

/* Chord wheel */

export function ChordWheel(props: View) {
  const sound = useSound();
  const [key, setKey] = useScratch(props.part, "tonic", "C");
  const shared = { sound, tonic: NOTES.indexOf(key), setKey, part: props.part };
  if (props.mode === "degrees") return <Degrees {...shared} />;
  if (props.mode === "lattice") return <Lattice part={props.part} sound={sound} />;
  return <Fifths {...shared} />;
}
type Keyed = { part: View["part"]; sound: Sound; tonic: number; setKey: (name: string) => void };
// Twelve major chords a fifth apart, each over its relative minor. The seven
// chords of the chosen key always sit together in one arc.
function Fifths({ sound, tonic, setKey }: Keyed) {
  const [last, setLast] = useState({ at: -1, text: "" });
  const [spot, setSpot] = useState(0);
  const names = spell(tonic, SCALES.major);
  // Seven fifths make one semitone, so the same sum finds a key's place on the wheel.
  const home = (tonic * 7) % 12;
  const around = (place: number, reach: number) => {
    const angle = (place / 12) * TAU - Math.PI / 2;
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach };
  };
  const from = around(home - 1.5, 1);
  const to = around(home + 1.5, 1);
  const zone =
    `M${from.x * 97} ${from.y * 97}A97 97 0 0 1 ${to.x * 97} ${to.y * 97}` +
    `L${to.x * 33} ${to.y * 33}A33 33 0 0 0 ${from.x * 33} ${from.y * 33}Z`;
  const roles = ["IV", "I", "V", "ii", "vi", "iii"];
  function play(at: number, root: number, steps: number[]) {
    const own = at < 24 ? spell(root, steps[1] === 3 ? SCALES.minor : SCALES.major) : names;
    strike(sound.engine, voiced(root, steps));
    if (at < 24) setSpot(at);
    setLast({
      at,
      text:
        own[root] +
        SUFFIX[steps.slice(1).join()] +
        ": " +
        steps.map((step) => own[(root + step) % 12]).join(" "),
    });
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const ring = Math.floor(spot / 12);
    const turn = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? 11 : 0;
    const next = turn ? ring * 12 + ((spot + turn) % 12) : (spot % 12) + (event.key === "ArrowDown" ? 12 : 0);
    setSpot(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-chord="${next}"]`)?.focus();
  }
  return (
    <div className="lab">
      <div className="lab-stage snd-face snd-wheel">
        <svg viewBox="-100 -100 200 200" aria-hidden="true">
          <circle r="97" />
          <path className="snd-zone" d={zone} />
          <circle r="63" />
          <circle r="33" />
        </svg>
        <div
          role="group"
          aria-label={"Circle of fifths. The key is " + names[tonic] + " major."}
          onKeyDown={keys}
        >
          {Array.from({ length: 24 }, (_, at) => {
            const place = at % 12;
            const minor = at > 11;
            const root = (place * 7 + (minor ? 9 : 0)) % 12;
            const offset = (place - home + 13) % 12;
            const role = offset < 3 ? roles[offset + (minor ? 3 : 0)] : "";
            const spotted = around(place, minor ? 24 : 40);
            // Each chord takes the spelling of its own key: sharps to the right of the wheel, flats to the left.
            const name = spell(root, minor ? SCALES.minor : SCALES.major)[root];
            return (
              <button
                key={at}
                type="button"
                data-chord={at}
                data-ring={minor ? "inner" : "outer"}
                data-in={!!role}
                data-last={last.at === at}
                tabIndex={at === spot ? 0 : -1}
                aria-label={
                  (role ? "Chord " + role + ", " : "") + name + (minor ? "m (" + name + " minor)" : " major")
                }
                style={{ left: 50 + spotted.x + "%", top: 50 + spotted.y + "%" }}
                onClick={() => play(at, root, minor ? [0, 3, 7] : [0, 4, 7])}
              >
                {role && <small>{role}</small>} {name + (minor ? "m" : "")}
              </button>
            );
          })}
          <button
            type="button"
            className="snd-hub"
            data-last={last.at === 24}
            aria-label={names[(tonic + 11) % 12] + " diminished, chord vii of the key"}
            onClick={() => play(24, (tonic + 11) % 12, [0, 3, 6])}
          >
            {names[(tonic + 11) % 12]}°
          </button>
        </div>
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Pick label="Key" value={NOTES[tonic]} set={setKey} options={NOTES} />
        </div>
        <div className="fx-actions">
          <button onClick={() => setKey(NOTES[(tonic + 5) % 12])}>
            <ArrowLeft size={16} />
            Fifth down
          </button>
          <button onClick={() => setKey(NOTES[(tonic + 7) % 12])}>
            Fifth up
            <ArrowRight size={16} />
          </button>
        </div>
        <p className="lab-note" role="status">
          {last.text || "Press any chord to hear it."}
        </p>
        <Volume sound={sound} />
        <p className="lab-note">
          The shaded arc holds the six main chords of {names[tonic]} major, and the center holds the seventh.
          Turning the key by a fifth changes just one note of the scale.
        </p>
      </div>
    </div>
  );
}
// The seven chords of a key by scale degree, and a short progression built from them.
// Keep the composition in the section, but let playback and pressed keys
// stop when this particular instrument is closed.
function Degrees({ sound, tonic, setKey, part }: Keyed) {
  const [family, setFamily] = useScratch(part, "family", "major");
  const [sevenths, setSevenths] = useScratch(part, "sevenths", false);
  const [list, setList] = useScratch(part, "list", [0, 3, 5, 4]);
  const [running, setRunning] = useState(false);
  const [at, setAt] = useState(-1);
  const [pressed, setPressed] = useState(-1);
  const [tempo, setTempo] = useScratch(part, "tempo", 88);
  const scale = SCALES[family];
  const names = spell(tonic, scale);
  const chords = ROMAN.map((_, i) => diatonic(tonic, scale, i, sevenths));
  const playing = running && list.length > 0;
  useClock(
    sound.engine,
    playing,
    () => 120 / tempo,
    (index, when, show) => {
      const chord = chords[list[index % list.length]];
      strike(sound.engine, voiced(chord.root, chord.steps), when);
      show(() => setAt(index % list.length));
    },
  );
  const sounding = playing && at >= 0 ? list[at] : pressed;
  return (
    <div className="lab">
      <div className="lab-stage snd-face snd-tall">
        <div className="snd-cards" role="group" aria-label={"Chords of " + names[tonic] + " " + family}>
          {chords.map((chord, i) => (
            <button
              key={i}
              type="button"
              data-on={sounding === i}
              aria-label={
                "Chord " +
                chord.numeral +
                ", " +
                names[chord.root] +
                chord.suffix +
                ": " +
                spelled(chord, names)
              }
              onClick={() => {
                strike(sound.engine, voiced(chord.root, chord.steps));
                setPressed(i);
                if (list.length < 8) setList([...list, i]);
              }}
            >
              <b>{chord.numeral}</b> <strong>{names[chord.root] + chord.suffix}</strong>{" "}
              <small>{spelled(chord, names)}</small>
            </button>
          ))}
        </div>
        <ol className="snd-line" aria-label="Progression">
          {list.map((item, n) => (
            <li key={n} data-on={playing && n === at}>
              <b>{chords[item].numeral}</b>
              {names[chords[item].root] + chords[item].suffix}
            </li>
          ))}
          {!list.length && <li data-empty="true">Press chords to build a progression</li>}
        </ol>
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Pick label="Key" value={NOTES[tonic]} set={setKey} options={NOTES} />
          <Pick
            label="Scale"
            value={family}
            set={setFamily}
            options={["major", "minor", "dorian", "mixolydian"]}
          />
        </div>
        <div className="lab-sliders">
          <Slider label="Tempo" value={tempo} set={setTempo} min={50} max={150} text={tempo + " bpm"} />
        </div>
        <div className="fx-actions">
          <Run
            running={playing}
            disabled={!list.length}
            label="Play progression"
            toggle={() => {
              sound.engine.wake();
              setAt(-1);
              setRunning(!playing);
            }}
          />
          <button aria-pressed={sevenths} onClick={() => setSevenths(!sevenths)}>
            Sevenths
          </button>
          <button disabled={!list.length} onClick={() => setList(list.slice(0, -1))}>
            <Undo2 size={16} />
            Undo
          </button>
          <button disabled={!list.length} onClick={() => setList([])}>
            <Trash2 size={16} />
            Clear
          </button>
        </div>
        <Volume sound={sound} />
        <p className="lab-note">
          Pressing a chord plays it and adds it to the progression, up to eight. Capital numerals are major
          chords and small ones are minor.
        </p>
      </div>
    </div>
  );
}
// Every major and minor triad once, on a grid where chords that share two
// notes are neighbors. Major thirds run across and minor thirds run up.
const moves: Record<string, { name: string; to: (root: number, minor: boolean) => number }> = {
  P: { name: "Parallel", to: (root) => root },
  R: { name: "Relative", to: (root, minor) => (root + (minor ? 3 : 9)) % 12 },
  L: { name: "Leading tone", to: (root, minor) => (root + (minor ? 8 : 4)) % 12 },
};
function Lattice({ sound, part }: { sound: Sound; part: View["part"] }) {
  const [triad, setTriad] = useScratch(part, "triad", { root: 0, minor: false });
  const [trail, setTrail] = useScratch(part, "trail", ["C"]);
  const [told, setTold] = useState("");
  const [spot, setSpot] = useState(-1);
  const label = (root: number, minor: boolean) => NOTES[root] + (minor ? "m" : "");
  const tones = (root: number, minor: boolean) => [0, minor ? 3 : 4, 7].map((step) => (root + step) % 12);
  // The column and row from the top of the square that holds a root.
  const cell = (root: number) => {
    for (let at = 0; at < 12; at++)
      if ((4 * (at % 3) + 3 * (3 - Math.floor(at / 3))) % 12 === root) return at;
    return 0;
  };
  const index = (root: number, minor: boolean) => cell(root) * 2 + (minor ? 0 : 1);
  const cursor = spot < 0 ? index(triad.root, triad.minor) : spot;
  function visit(root: number, minor: boolean) {
    const kept = tones(root, minor).filter((tone) => tones(triad.root, triad.minor).includes(tone));
    strike(sound.engine, voiced(root, [0, minor ? 3 : 4, 7]));
    setTold(
      kept.length === 3
        ? label(root, minor) + " again."
        : kept.length
          ? label(root, minor) +
            " keeps " +
            kept.map((tone) => NOTES[tone]).join(" and ") +
            " from " +
            label(triad.root, triad.minor) +
            "."
          : label(root, minor) + " shares no note with " + label(triad.root, triad.minor) + ".",
    );
    setTriad({ root, minor });
    setTrail([...trail, label(root, minor)].slice(-6));
    setSpot(index(root, minor));
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const next = neighbor(event.key, cursor, 6, 24);
    if (next === null) return;
    setSpot(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-chord="${next}"]`)?.focus();
  }
  const here = cell(triad.root);
  const [column, row] = [here % 3, Math.floor(here / 3)];
  return (
    <div className="lab">
      <div className="lab-stage snd-face snd-tall">
        <div className="snd-lattice" role="group" aria-label="Triad lattice" onKeyDown={keys}>
          <svg viewBox="-28 -28 356 456" aria-hidden="true">
            <path
              className="snd-zone"
              d={
                `M${column * 100} ${row * 100 + 100}L${column * 100 + 100} ${row * 100}` +
                (triad.minor ? `H${column * 100}Z` : `V${row * 100 + 100}Z`)
              }
            />
            <path
              d={"M0 0H300M0 100H300M0 200H300M0 300H300M0 400H300M0 0V400M100 0V400M200 0V400M300 0V400"}
            />
            <path d="M0 100L100 0M0 200L200 0M0 300L300 0M0 400L300 100M100 400L300 200M200 400L300 300" />
            {Array.from({ length: 20 }, (_, at) => {
              const tone = (4 * (at % 4) + 3 * (4 - Math.floor(at / 4))) % 12;
              return (
                <g key={at} data-on={tones(triad.root, triad.minor).includes(tone)}>
                  <circle cx={(at % 4) * 100} cy={Math.floor(at / 4) * 100} r="17" />
                  <text x={(at % 4) * 100} y={Math.floor(at / 4) * 100 + 5} textAnchor="middle">
                    {NOTES[tone]}
                  </text>
                </g>
              );
            })}
          </svg>
          {Array.from({ length: 24 }, (_, at) => {
            const square = Math.floor(at / 2);
            const minor = at % 2 === 0;
            const root = (4 * (square % 3) + 3 * (3 - Math.floor(square / 3))) % 12;
            const shift = minor ? 100 / 3 : 200 / 3;
            return (
              <button
                key={at}
                type="button"
                data-chord={at}
                data-on={triad.root === root && triad.minor === minor}
                tabIndex={at === cursor ? 0 : -1}
                aria-label={NOTES[root] + (minor ? "m (" + NOTES[root] + " minor)" : " major")}
                style={{
                  left: ((28 + (square % 3) * 100 + shift) / 356) * 100 + "%",
                  top: ((28 + Math.floor(square / 3) * 100 + shift) / 456) * 100 + "%",
                }}
                onClick={() => visit(root, minor)}
              >
                {label(root, minor)}
              </button>
            );
          })}
        </div>
      </div>
      <div className="fx-panel lab-console">
        <Field label="Move by changing one note">
          <div className="fx-actions">
            {Object.entries(moves).map(([letter, move]) => (
              <button key={letter} onClick={() => visit(move.to(triad.root, triad.minor), !triad.minor)}>
                {move.name}
                <small>{label(move.to(triad.root, triad.minor), !triad.minor)}</small>
              </button>
            ))}
          </div>
        </Field>
        <p className="lab-code" aria-label="Chords visited">
          {trail.join(" → ")}
        </p>
        <p className="lab-note" role="status">
          {told || "Press a triangle, or step from chord to chord with the three moves."}
        </p>
        <Volume sound={sound} />
        <p className="lab-note">
          Each triangle is a chord made of the notes at its corners. Triangles that share a side differ by a
          single note, so walking across the grid changes the harmony as smoothly as it can change.
        </p>
      </div>
    </div>
  );
}

/* Scale explorer */

const LETTERS = [0, 2, 4, 5, 7, 9, 11];
type Written = { letter: number; sign: number; midi: number; octave: number };
// Notes written for a staff. A seven-note scale takes each letter once, even
// when that means an E sharp, and other scales borrow their key's spelling.
function write(midis: number[], names: string[]) {
  let first = 0;
  let least = 99;
  // Try each letter the root could take and keep the plainest spelling.
  for (let letter = 0; letter < 7 && midis.length === 8; letter++) {
    const cost = midis.slice(0, 7).reduce((sum, midi, at) => {
      const sign = (((midi % 12) - LETTERS[(letter + at) % 7] + 18) % 12) - 6;
      return sum + (Math.abs(sign) > 1 ? 99 : Math.abs(sign));
    }, 0);
    if (cost < least) [least, first] = [cost, letter];
  }
  const seven = least < 99;
  return midis.map((midi, at): Written => {
    const letter = seven ? (first + at) % 7 : "CDEFGAB".indexOf(names[midi % 12][0]);
    const sign = (((midi % 12) - LETTERS[letter] + 18) % 12) - 6;
    return { letter, sign, midi, octave: Math.floor((midi - sign) / 12) - 1 };
  });
}
const sign = (value: number) => (value > 0 ? "♯" : value < 0 ? "♭" : "");
const lettered = (note: Written) => "CDEFGAB"[note.letter] + sign(note.sign);
const sizes: Record<number, string> = { 1: "H", 2: "W", 3: "W+H", 4: "2W" };
export function Scales(props: View) {
  const { mode } = props;
  const sound = useSound();
  const run = useRun(sound.engine);
  const [frame, width] = useWidth<HTMLDivElement>();
  const [root, setRoot] = useState("C");
  const [scale, setScale] = useState("major");
  const [custom, setCustom] = useState<boolean[] | null>(null);
  const [lit, setLit] = useState(-1);
  const tonic = NOTES.indexOf(root);
  const steps = SCALES[scale];
  const names = spell(tonic, steps);
  // On the clock the notes are free to change. Elsewhere they follow the chosen scale.
  const made = mode === "clock" ? custom : null;
  const tones = made
    ? made.flatMap((on, tone) => (on ? [tone] : []))
    : steps.map((step) => (tonic + step) % 12);
  const start = 60 + (tones.includes(tonic) || !tones.length ? tonic : tones[0]);
  const rising = tones.map((tone) => start + ((tone - start + 120) % 12)).sort((a, b) => a - b);
  const notes = [...rising, start + 12];
  const written = write(notes, names);
  const gaps = notes.slice(1).map((midi, at) => sizes[midi - notes[at]] ?? midi - notes[at] + "H");
  // Every scale this tool knows that has exactly these notes.
  const known = tones.length
    ? NOTES.flatMap((name, from) =>
        Object.keys(SCALES)
          .filter(
            (kind) =>
              SCALES[kind].length === tones.length &&
              SCALES[kind].every((step) => tones.includes((from + step) % 12)),
          )
          .map((kind) => name + " " + kind),
      )
    : [];
  const sing = (midi: number, when?: number) => sound.engine.keys(midi, { when, gain: 0.3, long: 1.3 });
  const press = (midi: number) => {
    sing(midi);
    setLit(midi);
  };
  const play = (down: boolean) => {
    const order = down ? [...notes].reverse() : notes;
    run(
      order.length,
      0.3,
      (at, when) => sing(order[at], when),
      (at) => setLit(at < 0 ? -1 : order[at]),
    );
  };
  const toggle = (tone: number) => {
    const next = Array.from({ length: 12 }, (_, at) => tones.includes(at) !== (at === tone));
    setCustom(next);
    if (next[tone]) press(60 + tone);
  };
  const choose = (set: (name: string) => void) => (name: string) => {
    set(name);
    setCustom(null);
  };
  const black = [1, 3, 6, 8, 10].includes(tonic);
  const wide = width > 520;
  // The staff: steps count lines and spaces up from middle C.
  const height = (note: Written) => 96 - (note.letter + (note.octave - 4) * 7) * 5;
  const span = 44 + notes.length * 34;
  const stage =
    mode === "staff" ? (
      <div className="lab-stage snd-face snd-tall" ref={frame}>
        <svg
          className="snd-staff"
          viewBox={`0 0 ${span} 124`}
          role="img"
          aria-label={"Treble staff with the notes " + written.map(lettered).join(", ")}
        >
          {[46, 56, 66, 76, 86].map((y) => (
            <path key={y} d={`M4 ${y}H${span - 4}`} />
          ))}
          <path
            className="snd-clef"
            d="M25 107c-5 5-13-1-7-6M22 104L19 31c-1-12 9-16 9-5 0 12-17 19-17 36 0 13 20 17 22 3 1-11-13-14-16-5-2 7 5 11 9 7"
          />
          {written.map((note, at) => {
            const x = 62 + at * 34;
            const y = height(note);
            const place = note.letter + (note.octave - 4) * 7;
            return (
              <g key={at} data-on={lit === note.midi}>
                {place <= 0 && <path d={`M${x - 11} 96H${x + 11}`} />}
                {place >= 12 && <path d={`M${x - 11} 36H${x + 11}`} />}
                <ellipse cx={x} cy={y} rx="6.6" ry="4.7" transform={`rotate(-18 ${x} ${y})`} />
                {note.sign !== 0 && (
                  <text x={x - 15} y={y + 4.5} textAnchor="middle">
                    {sign(note.sign)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <div className="snd-set" role="group" aria-label="Notes of the scale">
          {written.map((note, at) => (
            <button key={at} type="button" aria-pressed={lit === note.midi} onClick={() => press(note.midi)}>
              {lettered(note)}
            </button>
          ))}
        </div>
      </div>
    ) : mode === "clock" ? (
      <div className="lab-stage snd-face snd-wheel" ref={frame}>
        <svg viewBox="-100 -100 200 200" aria-hidden="true">
          <circle r="97" />
          <polygon
            className="snd-zone"
            points={tones
              .map((tone) => `${Math.sin((tone / 12) * TAU) * 76},${-Math.cos((tone / 12) * TAU) * 76}`)
              .join(" ")}
          />
        </svg>
        <div role="group" aria-label="The twelve notes. Press one to add it to the scale or take it out.">
          {NOTES.map((_, tone) => (
            <button
              key={tone}
              type="button"
              data-ring="outer"
              data-root={tone === start % 12}
              data-last={lit >= 0 && lit % 12 === tone}
              aria-pressed={tones.includes(tone)}
              style={{
                left: 50 + Math.sin((tone / 12) * TAU) * 38 + "%",
                top: 50 - Math.cos((tone / 12) * TAU) * 38 + "%",
              }}
              onClick={() => toggle(tone)}
            >
              {names[tone]}
            </button>
          ))}
        </div>
      </div>
    ) : (
      <div className="lab-stage snd-face snd-tall" ref={frame}>
        <ol className="snd-line" aria-label="Notes of the scale">
          {written.map((note, at) => (
            <li key={at} data-on={lit === note.midi}>
              <b>{at === notes.length - 1 ? 8 : at + 1}</b>
              {lettered(note)}
            </li>
          ))}
        </ol>
        <Keys
          from={wide ? 60 : start - (black ? 1 : 0)}
          whites={wide ? 15 : black ? 9 : 8}
          press={press}
          lit={(midi) => tones.includes(midi % 12)}
          sounding={(midi) => midi === lit}
          mark={(midi) => (midi % 12 === start % 12 ? names[midi % 12] : "")}
          instant
        />
      </div>
    );
  return (
    <div className="lab">
      {stage}
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Pick label="Root" value={root} set={choose(setRoot)} options={NOTES} />
          <Pick label="Scale" value={scale} set={choose(setScale)} options={Object.keys(SCALES)} />
        </div>
        <div className="fx-actions">
          <button disabled={!tones.length} onClick={() => play(false)}>
            <ArrowUp size={16} />
            Play up
          </button>
          <button disabled={!tones.length} onClick={() => play(true)}>
            <ArrowDown size={16} />
            Play down
          </button>
          {made && <button onClick={() => setCustom(null)}>Back to {root + " " + scale}</button>}
        </div>
        <Field label="Steps between notes">
          <p className="lab-code">{gaps.join(" · ") || "No notes"}</p>
        </Field>
        <p className="lab-note" role="status">
          {made
            ? known.length
              ? "These " + tones.length + " notes are " + known.slice(0, 3).join(", also ") + "."
              : tones.length + " notes that match no scale in this tool."
            : names[tonic] + " " + scale + ": " + written.slice(0, -1).map(lettered).join(" ") + "."}
        </p>
        <Volume sound={sound} />
        <p className="lab-note">
          {mode === "clock"
            ? "W is a whole step and H is a half step. Add or remove notes on the clock and the tool names the scale they make."
            : "W is a whole step and H is a half step. The pattern of steps is what makes a scale sound the way it does."}
        </p>
      </div>
    </div>
  );
}
