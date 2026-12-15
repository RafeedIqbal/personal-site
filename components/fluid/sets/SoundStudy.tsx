import { useState, type CSSProperties } from "react";
import { Check, Delete, Dices, Ear, Eye, Lock, LockOpen, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { Choices } from "../Collections";
import { Field, Slider, random, useScheme, type View } from "./LabKit";
import {
  CHORDS,
  Keys,
  NOTES,
  Pick,
  Run,
  SCALES,
  Volume,
  degree,
  named,
  spell,
  useClock,
  useRun,
  useSound,
} from "./SoundKit";
import { diatonic, strike, voiced, type Chord } from "./SoundTheory";

/* Harmony generator */

type Mood = { minor: boolean; sevenths: boolean; start: number[]; next: Record<number, number[]> };
// For each scale degree, the degrees that tend to follow it. A degree listed
// more than once is a likelier move.
const moods: Record<string, Mood> = {
  bright: {
    minor: false,
    sevenths: false,
    start: [0, 0, 3],
    next: {
      0: [3, 3, 4, 4, 5, 5, 1, 2],
      1: [4, 4, 4, 3, 0],
      2: [5, 5, 3, 3, 1],
      3: [4, 4, 0, 0, 1, 5],
      4: [0, 0, 0, 5, 5, 3],
      5: [3, 3, 1, 1, 4, 2],
      6: [0, 0, 5],
    },
  },
  wistful: {
    minor: true,
    sevenths: false,
    start: [0, 0, 5],
    next: {
      0: [5, 5, 3, 3, 6, 2],
      1: [4, 0],
      2: [5, 5, 6, 3],
      3: [0, 6, 6, 4, 5],
      4: [0, 0, 5],
      5: [6, 6, 2, 3, 0],
      6: [0, 0, 2, 2, 5],
    },
  },
  tense: {
    minor: true,
    sevenths: false,
    start: [0],
    next: {
      0: [3, 3, 4, 4, 5, 1],
      1: [4, 4, 4, 0],
      2: [5, 3],
      3: [4, 4, 4, 0, 1],
      4: [0, 0, 0, 5],
      5: [1, 1, 3, 4],
      6: [0, 2],
    },
  },
  dreamy: {
    minor: false,
    sevenths: true,
    start: [0, 3],
    next: {
      0: [3, 3, 2, 5, 1],
      1: [3, 2, 0, 4],
      2: [5, 5, 3, 3],
      3: [0, 2, 1, 5],
      4: [5, 3, 2],
      5: [3, 3, 1, 2],
      6: [2, 5],
    },
  },
};
// The pitch of a tone that lies closest to another pitch.
const close = (tone: number, to: number) => {
  const below = to - ((((to - tone) % 12) + 12) % 12);
  return to - below > 6 ? below + 12 : below;
};
const orders = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
// Four voices from the bass up. The upper three each move to the nearest
// chord tone, in whichever arrangement moves least without crossing.
function lead(chords: Chord[]) {
  let upper = [55, 62, 67];
  return chords.map(({ root, steps }) => {
    const bass = root < 4 ? 48 + root : 36 + root;
    const tones = (steps.length > 3 ? [steps[1], steps[3], steps[2]] : [steps[1], steps[2], 0]).map(
      (step) => (root + step) % 12,
    );
    let best = upper;
    let least = Infinity;
    for (const order of orders) {
      const placed = order.map((tone, voice) => close(tones[tone], upper[voice]));
      const crossed = placed[0] >= placed[1] || placed[1] >= placed[2] || placed[0] <= bass;
      const far = placed[2] > 81 || placed[0] < 48;
      const cost = placed.reduce(
        (sum, midi, voice) => sum + Math.abs(midi - upper[voice]),
        crossed ? 30 : far ? 12 : 0,
      );
      if (cost < least) [least, best] = [cost, placed];
    }
    upper = best;
    return [bass, ...best];
  });
}
// A chord for every melody note. Each choice is scored by how well the chord
// holds the note and how naturally it follows the chord before, and the best
// path through all of them wins. Later takes shake the scores to find others.
function harmonize(notes: number[], chords: Chord[], next: Record<number, number[]>, take: number) {
  if (!notes.length) return [];
  const noise = random(take * 7919 + 3);
  const shake = () => (take ? noise() * 1.8 : 0);
  const fit = (note: number, chord: Chord) => {
    const place = chord.steps.indexOf((((note - chord.root) % 12) + 12) % 12);
    return (place < 0 ? -4 : [2, 3, 2.2, 1.4][place]) - (chord.steps[2] === 6 ? 1.2 : 0);
  };
  let scores = chords.map((chord, at) => fit(notes[0], chord) + (at ? 0 : 0.8) + shake());
  const back: number[][] = [];
  for (let k = 1; k < notes.length; k++) {
    const from: number[] = [];
    scores = chords.map((chord, at) => {
      let best = -Infinity;
      scores.forEach((score, before) => {
        const flow = next[before].filter((to) => to === at).length;
        const total = score + (before === at ? -0.6 : flow ? 0.5 + flow * 0.45 : -0.5);
        if (total > best) [best, from[at]] = [total, before];
      });
      return best + fit(notes[k], chord) + shake() + (k === notes.length - 1 && !at ? 1.4 : 0);
    });
    back.push(from);
  }
  const path = [scores.indexOf(Math.max(...scores))];
  for (let k = back.length - 1; k >= 0; k--) path.unshift(back[k][path[0]]);
  return path;
}
const voices = ["Bass", "Tenor", "Alto", "Soprano"];
const tune = [2, 4, 5, 4, 3, 2, 1, 0];
export function Harmony(props: View) {
  const { mode } = props;
  const sound = useSound();
  const colors = useScheme(props);
  const [key, setKey] = useState("C");
  const [mood, setMood] = useState("bright");
  const [slots, setSlots] = useState([0, 5, 3, 4]);
  const [locked, setLocked] = useState([false, false, false, false]);
  const [muted, setMuted] = useState([false, false, false, false]);
  const [melody, setMelody] = useState(tune);
  const [cursor, setCursor] = useState(tune.length);
  const [take, setTake] = useState(0);
  const [tempo, setTempo] = useState(92);
  const [running, setRunning] = useState(false);
  const [at, setAt] = useState(-1);
  const [pressed, setPressed] = useState(-1);
  const tonic = NOTES.indexOf(key);
  const feel = moods[mood];
  const scale = feel.minor ? SCALES.minor : SCALES.major;
  const names = spell(tonic, scale);
  const harmonizing = mode === "harmonizer";
  // A tense minor key borrows the major chord on its fifth degree.
  const all = [0, 1, 2, 3, 4, 5, 6].map((step) =>
    diatonic(tonic, scale, step, feel.sevenths, mood === "tense" && step === 4),
  );
  const sung = melody.map((step) => degree(60 + tonic, scale, step));
  const path = harmonize(sung, all, feel.next, take);
  const order = harmonizing ? path : slots;
  const chords = order.map((step) => all[step]);
  const parts = lead(slots.map((step) => all[step]));
  const playing = running && order.length > 0;
  const title = (chord: Chord) => names[chord.root] + chord.suffix;
  const tones = (chord: Chord) => chord.steps.map((step) => names[(chord.root + step) % 12]).join(" ");
  useClock(
    sound.engine,
    playing,
    () => (harmonizing ? 60 : 120) / tempo,
    (index, when, show) => {
      const step = index % order.length;
      const chord = chords[step];
      if (harmonizing) {
        strike(
          sound.engine,
          voiced(chord.root, chord.steps),
          when,
          step && order[step - 1] === order[step] ? 0.08 : 0.15,
        );
        sound.engine.bell(sung[step] + 12, { when, gain: 0.3, long: 1.3 });
      } else if (mode === "voices") {
        parts[step].forEach((midi, voice) => {
          if (muted[voice]) return;
          sound.engine.tone(midi, {
            when,
            type: voice ? "triangle" : "sine",
            length: (120 / tempo) * 0.9,
            gain: voice ? 0.17 : 0.3,
            attack: 0.03,
            release: 0.2,
          });
        });
      } else strike(sound.engine, voiced(chord.root, chord.steps), when);
      show(() => setAt(step));
    },
  );
  const sounding = playing ? at : pressed;
  function generate() {
    const pick = (from: number[]) => from[Math.floor(Math.random() * from.length)];
    const next: number[] = [];
    slots.forEach((kept, i) => {
      const from = i ? feel.next[next[i - 1]] : feel.start;
      let choice = locked[i] ? kept : pick(from);
      if (!locked[i] && i && choice === next[i - 1]) choice = pick(from);
      next.push(choice);
    });
    setSlots(next);
    setPressed(-1);
  }
  const resize = (length: number) => {
    setSlots([...slots, ...slots].slice(0, length));
    setLocked([...locked, ...locked].slice(0, length));
  };
  const flip = (list: boolean[], at: number) => list.map((value, i) => (i === at ? !value : value));
  // The note a pitch button writes: one of the melody, or a new one at its end.
  const room = melody.length < 8;
  const target = Math.min(cursor, room ? melody.length : melody.length - 1);
  function write(step: number) {
    sound.engine.bell(degree(72 + tonic, scale, step), { gain: 0.3, long: 1.3 });
    if (target < melody.length) return setMelody(melody.map((old, i) => (i === target ? step : old)));
    setMelody([...melody, step]);
    setCursor(melody.length + 1);
  }
  function remove() {
    const gone = Math.min(target, melody.length - 1);
    setMelody(melody.filter((_, i) => i !== gone));
    setCursor(gone);
  }
  // The chart maps two and a half octaves onto its height.
  const y = (midi: number) => 150 - (midi - 38) * 3.1;
  const wide = 46 + slots.length * 70;
  // Each voice is named beside its first note. Names that would collide move down.
  const tags: number[] = [];
  for (let voice = 3; voice >= 0; voice--)
    tags[voice] = Math.max(y(parts[0][voice]) + 4, (tags[voice + 1] ?? -99) + 13);
  const stage = harmonizing ? (
    <div className="lab-stage snd-face snd-tall">
      <ol className="snd-tune" aria-label="Melody, with the chord chosen for each note">
        {melody.map((step, i) => (
          <li key={i}>
            <button
              type="button"
              data-on={playing && at === i}
              aria-pressed={target === i}
              aria-label={
                "Note " +
                (i + 1) +
                ", " +
                named(sung[i], names) +
                ", " +
                all[path[i]].numeral +
                " " +
                title(all[path[i]]) +
                " harmony"
              }
              style={{ "--rise": step / 9 } as CSSProperties}
              onClick={() => {
                sound.engine.bell(sung[i] + 12, { gain: 0.3, long: 1.3 });
                strike(sound.engine, voiced(all[path[i]].root, all[path[i]].steps), undefined, 0.12);
                setCursor(i);
              }}
            >
              <span>
                <i />
              </span>
              {named(sung[i], names)} <b>{all[path[i]].numeral}</b> <strong>{title(all[path[i]])}</strong>
            </button>
          </li>
        ))}
        {room && (
          <li data-empty={!melody.length}>
            <button
              type="button"
              aria-pressed={target === melody.length}
              aria-label="A new note at the end"
              onClick={() => setCursor(melody.length)}
            >
              <Plus size={18} />
              {!melody.length && "Choose pitches below to write a melody"}
            </button>
          </li>
        )}
      </ol>
      <div
        className="snd-set"
        role="group"
        aria-label={target < melody.length ? "Pitch of note " + (target + 1) : "Pitch of the new note"}
      >
        {Array.from({ length: 10 }, (_, step) => (
          <button key={step} type="button" aria-pressed={melody[target] === step} onClick={() => write(step)}>
            {named(degree(60 + tonic, scale, step), names)}
          </button>
        ))}
      </div>
    </div>
  ) : mode === "voices" ? (
    <div className="lab-stage snd-face snd-tall">
      <svg
        className="snd-voices"
        viewBox={`0 0 ${wide} 164`}
        role="img"
        aria-label="Four voices drawn as lines. The table below lists every note."
      >
        {playing && at >= 0 && (
          <rect className="snd-now" x={38 + at * 70} y="4" width="70" height="156" rx="6" />
        )}
        {slots.map((step, i) => (
          <text key={i} x={73 + i * 70} y="16" textAnchor="middle">
            {all[step].numeral}
          </text>
        ))}
        {voices.map((name, voice) => (
          <g key={name} data-muted={muted[voice]} style={{ color: colors.hues[voice] }}>
            <path
              d={parts
                .map(
                  (part, i) =>
                    `${i ? "V" : "M" + 42 + " "}${y(part[voice])}H${i === parts.length - 1 ? wide - 6 : 42 + (i + 1) * 70}`,
                )
                .join("")}
            />
            {parts.map((part, i) => (
              <circle key={i} cx={46 + i * 70} cy={y(part[voice])} r="4" />
            ))}
            <text x="22" y={tags[voice]} textAnchor="middle">
              {name[0]}
            </text>
          </g>
        ))}
      </svg>
      <table className="snd-table">
        <thead>
          <tr>
            <th scope="col">Chord</th>
            {voices.map((name, voice) => (
              <th key={name} scope="col">
                <button
                  type="button"
                  aria-pressed={!muted[voice]}
                  aria-label={name + " voice sounding"}
                  style={{ "--hue": colors.hues[voice] } as CSSProperties}
                  onClick={() => setMuted(flip(muted, voice))}
                >
                  {name[0]}
                  <span>{name.slice(1)}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {parts.map((part, i) => (
            <tr key={i} data-on={sounding === i}>
              <th scope="row">{title(chords[i])}</th>
              {part.map((midi, voice) => (
                <td key={voice}>{named(midi, names)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="lab-stage snd-face snd-tall">
      <ol className="snd-cards snd-slots" aria-label="Chord progression">
        {chords.map((chord, i) => (
          <li key={i}>
            <button
              type="button"
              data-on={sounding === i}
              aria-label={
                "Chord " + (i + 1) + ", " + chord.numeral + ", " + title(chord) + ": " + tones(chord)
              }
              onClick={() => {
                strike(sound.engine, voiced(chord.root, chord.steps));
                setPressed(i);
              }}
            >
              <b>{chord.numeral}</b> <strong>{title(chord)}</strong> <small>{tones(chord)}</small>
            </button>
            <button
              type="button"
              className="snd-lock"
              aria-pressed={locked[i]}
              aria-label={"Keep chord " + (i + 1) + " when generating"}
              onClick={() => setLocked(flip(locked, i))}
            >
              {locked[i] ? <Lock size={15} /> : <LockOpen size={15} />}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
  return (
    <div className="lab">
      {stage}
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Pick label="Key" value={key} set={setKey} options={NOTES} />
          <Pick label="Mood" value={mood} set={setMood} options={Object.keys(moods)} />
        </div>
        <div className="lab-sliders">
          <Slider label="Tempo" value={tempo} set={setTempo} min={56} max={144} text={tempo + " bpm"} />
        </div>
        {!harmonizing && (
          <Field label="Length">
            <Choices
              label="Length"
              labels={["4 chords", "8 chords"]}
              active={slots.length + " chords"}
              select={(name) => resize(parseInt(name))}
            />
          </Field>
        )}
        <div className="fx-actions">
          <Run
            running={playing}
            disabled={!order.length}
            toggle={() => {
              sound.engine.wake();
              setAt(-1);
              setRunning(!playing);
            }}
          />
          {harmonizing ? (
            <>
              <button disabled={!melody.length} onClick={() => setTake(take + 1)}>
                <RefreshCw size={16} />
                Another harmony
              </button>
              <button disabled={!melody.length} onClick={remove}>
                <Delete size={16} />
                Remove note
              </button>
              <button
                disabled={!melody.length}
                onClick={() => {
                  setMelody([]);
                  setCursor(0);
                }}
              >
                <Trash2 size={16} />
                Clear
              </button>
              <button
                onClick={() => {
                  setMelody(tune);
                  setCursor(tune.length);
                }}
              >
                Restore melody
              </button>
            </>
          ) : (
            <button onClick={generate}>
              <Dices size={16} />
              Generate
            </button>
          )}
        </div>
        <p className="lab-note" role={playing ? undefined : "status"}>
          {chords.length
            ? names[tonic] + (feel.minor ? " minor: " : " major: ") + chords.map(title).join(" – ")
            : "No melody yet. Add notes to hear them harmonized."}
        </p>
        <Volume sound={sound} />
        <p className="lab-note">
          {harmonizing
            ? "Every melody note gets a chord from the key that contains it, chosen so each chord leads on from the last. Choose a note to change its pitch, or the plus to add one."
            : mode === "voices"
              ? "The same progression sung by four voices. Each voice moves as little as it can from chord to chord. Switch voices off to hear one line alone."
              : "Generate writes a new progression in the chosen mood. Lock any chord you want to keep before generating again."}
        </p>
      </div>
    </div>
  );
}

/* Ear trainer */

const spans = [
  "minor 2nd",
  "major 2nd",
  "minor 3rd",
  "major 3rd",
  "perfect 4th",
  "tritone",
  "perfect 5th",
  "minor 6th",
  "major 6th",
  "minor 7th",
  "major 7th",
  "octave",
];
const kinds = Object.keys(CHORDS);
// What a beginner meets first: the plainest intervals, triads and a five-note scale.
const basics = { intervals: [1, 3, 4, 6, 11], chords: [0, 1, 2, 3], melody: [60, 62, 64, 67, 69, 72] };
const ladder = [60, 62, 64, 65, 67, 69, 71, 72];
type Question = { mode: string; notes: number[]; answer: number };
export function EarTrainer(props: View) {
  const { mode } = props;
  const sound = useSound();
  const run = useRun(sound.engine);
  const [level, setLevel] = useState("basic");
  const [direction, setDirection] = useState("rising");
  const [length, setLength] = useState(4);
  const [asked, setAsked] = useState<Question | null>(null);
  const [answer, setAnswer] = useState(-1);
  const [found, setFound] = useState(0);
  const [missed, setMissed] = useState(0);
  const [shown, setShown] = useState(false);
  const [score, setScore] = useState({ right: 0, total: 0, streak: 0 });
  const question = asked?.mode === mode ? asked : null;
  const echo = mode === "melody";
  const done = !!question && (echo ? found >= question.notes.length : answer >= 0);
  const options = mode === "chords" ? kinds : spans;
  const pool =
    level === "basic" ? basics[mode === "chords" ? "chords" : "intervals"] : options.map((_, i) => i);
  const sing = (midi: number, when?: number, long = 1.5) =>
    sound.engine.keys(midi, { when, gain: 0.26, long });
  function hear(next: Question, broken = false) {
    const apart = next.mode === "melody" || broken || (next.mode === "intervals" && direction !== "together");
    if (apart)
      run(next.notes.length, next.mode === "melody" ? 0.42 : 0.52, (i, when) => sing(next.notes[i], when));
    else next.notes.forEach((midi) => sing(midi, undefined, 2));
  }
  function ask() {
    const roll = (count: number) => Math.floor(Math.random() * count);
    let next: Question;
    if (echo) {
      const steps = level === "basic" ? basics.melody : ladder;
      let at = roll(steps.length);
      const notes = Array.from({ length }, (_, i) => {
        if (i) at = Math.min(steps.length - 1, Math.max(0, at + [-2, -1, 1, 2][roll(4)]));
        return steps[at];
      });
      next = { mode, notes, answer: 0 };
    } else {
      const pick = pool[roll(pool.length)];
      const low = 53 + roll(11);
      const notes = mode === "chords" ? CHORDS[kinds[pick]].map((step) => low + step) : [low, low + pick + 1];
      next = {
        mode,
        notes: mode === "intervals" && direction === "falling" ? notes.reverse() : notes,
        answer: pick,
      };
    }
    setAsked(next);
    setAnswer(-1);
    setFound(0);
    setMissed(0);
    setShown(false);
    hear(next);
  }
  const mark = (right: boolean) =>
    setScore({
      right: score.right + (right ? 1 : 0),
      total: score.total + 1,
      streak: right ? score.streak + 1 : 0,
    });
  function choose(pick: number) {
    if (!question || done) return;
    setAnswer(pick);
    if (!shown) mark(pick === question.answer);
  }
  function press(midi: number) {
    sing(midi, undefined, 1);
    if (!question || done) return;
    if (midi !== question.notes[found]) return setMissed(missed + 1);
    setFound(found + 1);
    if (found + 1 === question.notes.length && !shown) mark(!missed);
  }
  const spelled = question
    ? question.notes.map((midi) => named(midi)).join(mode === "intervals" ? " to " : " ")
    : "";
  const name = question && !echo ? options[question.answer] + (mode === "chords" ? " chord" : "") : "";
  const what = (/^[aeiou]/.test(name) ? "an " : "a ") + name;
  const right = !!question && (echo ? !missed : answer === question.answer);
  const told = !question
    ? "Press New question to begin. Nothing plays until you do."
    : done
      ? (right ? "Yes. " : "Not this time. ") +
        (echo ? "The melody was " : "It was " + what + ": ") +
        spelled +
        "."
      : shown
        ? "The notes are " + spelled + (echo ? "." : ", " + what + ".")
        : echo
          ? "Play it back on the keys. It starts on " +
            named(question.notes[0]) +
            ". " +
            (found + " of " + question.notes.length + " found" + (missed ? ", " + missed + " missed." : "."))
          : mode === "chords"
            ? "Which kind of chord did you hear?"
            : "Which interval did you hear?";
  return (
    <div className="lab">
      <div className="lab-stage snd-face snd-tall snd-quiz">
        <button
          type="button"
          className="snd-hear"
          disabled={!question}
          onClick={() => question && hear(question)}
        >
          <Ear size={30} />
          Hear it again
        </button>
        <p role="status">{told}</p>
        {echo ? (
          <Keys
            from={60}
            whites={8}
            press={press}
            lit={(midi) =>
              !!question && (midi === question.notes[0] || (done && question.notes.includes(midi)))
            }
            mark={(midi) =>
              question && (done || shown) && question.notes.includes(midi) ? NOTES[midi % 12] : ""
            }
          />
        ) : (
          <div className="snd-answers" role="group" aria-label="Answers">
            {options.map(
              (label, i) =>
                pool.includes(i) && (
                  <button
                    key={label}
                    type="button"
                    disabled={!question}
                    data-state={
                      done && i === question?.answer ? "right" : done && i === answer ? "wrong" : undefined
                    }
                    aria-pressed={i === answer}
                    onClick={() => choose(i)}
                  >
                    {done && i === question?.answer && <Check size={15} />}
                    {done && i === answer && i !== question?.answer && <X size={15} />}
                    {label}
                  </button>
                ),
            )}
          </div>
        )}
      </div>
      <div className="fx-panel lab-console">
        <p className="snd-reading">
          <strong>
            {score.right} of {score.total}
          </strong>
          right · streak of {score.streak}
        </p>
        <Field label="Level">
          <Choices label="Level" labels={["basic", "everything"]} active={level} select={setLevel} />
        </Field>
        {mode === "intervals" && (
          <Field label="Notes are played">
            <Choices
              label="Notes are played"
              labels={["rising", "falling", "together"]}
              active={direction}
              select={setDirection}
            />
          </Field>
        )}
        {echo && (
          <div className="lab-sliders">
            <Slider label="Notes in the melody" value={length} set={setLength} min={3} max={6} />
          </div>
        )}
        <div className="fx-actions">
          <button onClick={ask}>{question ? (done ? "Next question" : "Skip") : "New question"}</button>
          {mode === "chords" && (
            <button disabled={!question} onClick={() => question && hear(question, true)}>
              Break the chord
            </button>
          )}
          <button disabled={!question || done || shown} onClick={() => setShown(true)}>
            <Eye size={16} />
            Show the notes
          </button>
        </div>
        <Volume sound={sound} />
        <p className="lab-note">
          Showing the notes gives the answer in writing, so a question that has been shown does not count
          toward the score.
        </p>
      </div>
    </div>
  );
}
