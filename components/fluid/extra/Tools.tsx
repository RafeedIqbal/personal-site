import { useRowFields, useRowKeys, useRowOrder } from "../RowState";
import { usePulse } from "../usePulse";
import { useScratch } from "../Interactions";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Pause, Play, Plus, X } from "lucide-react";
import { Choices } from "../Collections";
import { type Props, Stepper, CopyText, money, numeric, limit } from "./common";
const pad = (v: number) => String(Math.floor(v)).padStart(2, "0");
const format = (seconds: number) => pad(seconds / 60) + ":" + pad(seconds % 60);
function Timer({ countdown, variant }: { countdown: boolean; variant?: string }) {
  const [length, change] = useState(25);
  const [spent, setSpent] = useState(0);
  const [running, run] = useState(false);
  const [laps, save] = useState<number[]>([]);
  const start = useRef(0);
  const max = countdown ? length * 60 : Infinity;
  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      const time = (performance.now() - start.current) / 1000;
      setSpent(Math.min(max, time));
      if (time >= max) run(false);
    }, 100);
    return () => clearInterval(interval);
  }, [running, max]);
  function reset() {
    run(false);
    setSpent(0);
    save([]);
  }
  function toggle() {
    if (running) {
      setSpent(Math.min(max, (performance.now() - start.current) / 1000));
      run(false);
      return;
    }
    const n = spent >= max ? 0 : spent;
    start.current = performance.now() - n * 1000;
    setSpent(n);
    run(true);
  }
  return (
    <div className="fx-panel fx-stack fx-timer">
      {countdown && (
        <div className="fx-actions">
          <Stepper
            name="Minutes"
            min={1}
            max={90}
            value={length}
            onValue={(n) => {
              reset();
              change(n);
            }}
          />
          minutes
        </div>
      )}
      {(variant === "ring" || variant === "dial") && (
        <svg aria-hidden className="fv-dial" viewBox="0 0 160 160">
          <circle cx="80" cy="80" r="73" fill="none" stroke="var(--rule)" strokeWidth="8" />
          <circle
            cx="80"
            cy="80"
            r="73"
            fill="none"
            stroke="var(--strong)"
            strokeWidth="8"
            strokeLinecap="round"
            pathLength="100"
            transform="rotate(-90 80 80)"
            strokeDasharray={(countdown ? (1 - spent / max) * 100 : ((spent % 60) / 60) * 100) + " 100"}
          />
          {!countdown &&
            Array.from({ length: 60 }, (_, i) => (
              <path
                key={i}
                d={i % 5 ? "M80 11v4" : "M80 11v9"}
                transform={"rotate(" + i * 6 + " 80 80)"}
                stroke="var(--field)"
                strokeWidth={i % 5 ? 1 : 2}
              />
            ))}
        </svg>
      )}
      <div role="timer">
        {countdown ? format(Math.ceil(max - spent)) : format(spent) + "." + Math.floor((spent % 1) * 10)}
      </div>
      <div className="fx-actions">
        <button aria-pressed={running} onClick={toggle}>
          {running ? <Pause size={15} /> : <Play size={15} />}
          {running ? "Pause" : spent > 0 && spent < max ? "Resume" : "Start"}
        </button>
        {!countdown && (
          <button disabled={!running} onClick={() => save((old) => [spent, ...old].slice(0, 24))}>
            Lap
          </button>
        )}
        <button onClick={reset}>Reset</button>
      </div>
      {spent === max && <p role="status">Time’s up</p>}
      {variant === "splits" && !laps.length && <p>Start the watch and select Lap to record a split.</p>}
      {laps.map((n, i) => (
        <p key={i}>
          Lap {laps.length - i} · {format(n)}.{Math.floor((n % 1) * 10)}
        </p>
      ))}
    </div>
  );
}

function Clocks({
  part: {
    items,
    settings: { variant },
  },
}: Props) {
  const [date, update] = useState(() => new Date());
  const [ampm, set] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => update(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="fx-stack">
      <Choices
        labels={["24 hours", "12 hours"]}
        active={ampm ? "12 hours" : "24 hours"}
        select={(s) => set(s === "12 hours")}
        label="Clock format"
      />
      <div className="fx-grid">
        {items.map((item, i) => {
          const format = (zone: string) => date.toLocaleTimeString("en-GB", { timeZone: zone, hour12: ampm });
          let time,
            zone = item.meta || "UTC";
          try {
            time = format(zone);
          } catch {
            zone = "UTC";
            time = format(zone);
          }
          const [hour, minute, second] =
            variant === "analog"
              ? date.toLocaleTimeString("en-GB", { timeZone: zone, hour12: false }).split(":").map(Number)
              : [];
          return (
            <div key={i} className="fx-panel">
              <b>{item.title}</b>
              {variant === "analog" && (
                <svg aria-hidden viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="48" fill="var(--paper)" stroke="var(--field)" />
                  {Array.from({ length: 12 }, (_, i) => (
                    <path
                      key={i}
                      d="M50 5v6"
                      transform={"rotate(" + i * 30 + " 50 50)"}
                      stroke="var(--field)"
                      strokeWidth="1.5"
                    />
                  ))}
                  {[(hour + minute / 60) * 30, minute * 6, second * 6].map((angle, j) => (
                    <path
                      key={j}
                      d={"M50 50V" + [25, 13, 9][j]}
                      stroke={j === 2 ? "var(--strong)" : "var(--ink)"}
                      strokeWidth={[4, 2.5, 1][j]}
                      transform={"rotate(" + angle + " 50 50)"}
                      strokeLinecap="round"
                    />
                  ))}
                </svg>
              )}
              <h3>{time}</h3>
              <small>{zone}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const units = {
  Distance: { km: 1000, mi: 1609.344, m: 1, ft: 0.3048, cm: 0.01, in: 0.0254 },
  Mass: { kg: 1000, lb: 453.59237, g: 1, oz: 28.349523125 },
  Temperature: { "°C": 1, "°F": 1 },
};
function Converter() {
  const [category, setCategory] = useState<keyof typeof units>("Distance");
  const [value, set] = useState("10");
  const [a, first] = useState("km"),
    [b, second] = useState("mi");
  const rates: Record<string, number> = units[category];
  const n = Number(value);
  const result =
    category === "Temperature" && a !== b
      ? a === "°C"
        ? (n * 9) / 5 + 32
        : ((n - 32) * 5) / 9
      : (n * rates[a]) / rates[b];
  const options = Object.keys(rates).map((k) => <option key={k}>{k}</option>);
  return (
    <div className="fx-panel fx-stack">
      <Choices
        labels={Object.keys(units)}
        active={category}
        select={(s) => {
          const key = s as keyof typeof units;
          setCategory(key);
          const list = Object.keys(units[key]);
          first(list[0]);
          second(list[1]);
        }}
        label="Measurement"
      />
      <div className="fx-grid">
        <label>
          Amount
          <input type="number" value={value} onChange={(e) => set(e.target.value)} />
        </label>
        <label>
          From
          <select value={a} onChange={(e) => first(e.target.value)}>
            {options}
          </select>
        </label>
        <label>
          To
          <select value={b} onChange={(e) => second(e.target.value)}>
            {options}
          </select>
        </label>
      </div>
      <div className="fx-row">
        <output className="fx-number">
          {Number.isFinite(result) && value !== ""
            ? result.toLocaleString("en-US", { maximumSignificantDigits: 9 }) + " " + b
            : "—"}
        </output>
        <button
          className="fd-secondary"
          onClick={() => {
            first(b);
            second(a);
          }}
        >
          Swap units
        </button>
      </div>
    </div>
  );
}

function Tip() {
  const [bill, set] = useState("80"),
    [tip, choose] = useState(15),
    [people, split] = useState(2);
  const sum = limit(Number(bill), 0, 1e8);
  return (
    <div className="fx-panel fx-stack">
      <div className="fx-grid">
        <label>
          Bill in USD
          <input type="number" min="0" value={bill} onChange={(e) => set(e.target.value)} />
        </label>
        <label>
          Tip · {tip}%
          <input type="range" min="0" max="40" value={tip} onChange={(e) => choose(+e.target.value)} />
        </label>
        <div>
          People
          <Stepper name="People" value={people} onValue={split} min={1} />
        </div>
      </div>
      <div className="fx-row">
        <span>Tip · {money((sum * tip) / 100)}</span>
        <span>Total · {money(sum * (1 + tip / 100))}</span>
      </div>
      <output>
        <strong className="fx-number">{money((sum * (1 + tip / 100)) / people)}</strong> per person
      </output>
    </div>
  );
}

function Notes({ part }: Props) {
  const { items } = part;
  const [extras, add] = useScratch<string[]>(part, "extras", []);
  const [hidden, remove] = useRowOrder(part, "hidden");
  const [value, write] = useState("");
  const data = [
    ...items.map((r) => ({ title: r.title, body: r.text })),
    ...extras.map((body) => ({ title: "Note", body })),
  ];
  return (
    <div className="fx-stack">
      <form
        className="fx-inline"
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) {
            add((prev) => [...prev, value.trim()]);
            write("");
          }
        }}
      >
        <input
          aria-label="New note"
          placeholder="Write a note"
          maxLength={400}
          value={value}
          onChange={(e) => write(e.target.value)}
        />
        <button className="fd-button" disabled={!value.trim()}>
          <Plus size={16} />
          Pin note
        </button>
      </form>
      <div className="fx-grid">
        {data.map(
          (r, i) =>
            !hidden.includes(i) && (
              <div className="fx-note" key={i}>
                <div className="fx-row">
                  <b>{r.title}</b>
                  <button aria-label={"Remove note " + (i + 1)} onClick={() => remove((v) => [...v, i])}>
                    <X size={16} />
                  </button>
                </div>
                <p>{r.body}</p>
              </div>
            ),
        )}
      </div>
    </div>
  );
}
function Habits({
  part: {
    items,
    settings: { variant },
  },
}: Props) {
  const keys = useRowKeys();
  const [list, set] = useState<Record<string, boolean>>({});
  return (
    <div className="fx-stack">
      {items.map((r, i) => (
        <div key={i} className="fx-row fx-ruled">
          <strong>{r.title}</strong>
          {variant === "streaks" && (
            <progress
              max={7}
              value={Array.from({ length: 7 }, (_, j) => list[keys[i] + "-" + j]).filter(Boolean).length}
              aria-label={r.title + " this week"}
            />
          )}
          <div className="fx-week">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, j) => {
              const key = keys[i] + "-" + j;
              return (
                <button
                  aria-pressed={!!list[key]}
                  key={d}
                  aria-label={d + " " + r.title}
                  onClick={() => set((p) => ({ ...p, [key]: !p[key] }))}
                >
                  {list[key] ? <Check size={16} /> : d}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
function Board({ part }: Props) {
  const { items } = part;
  const [positions, set] = useRowFields<number>(part, "positions");
  const [newTasks, create] = useScratch<string[]>(part, "new cards", []),
    [title, setTitle] = useState("");
  const stages = ["To do", "Doing", "Done"];
  const cards = [...items, ...newTasks.map((title) => ({ title, text: "", tag: "To do" }))].map((r, i) => ({
    ...r,
    id: i,
    stage:
      positions[i] ??
      (/done|complete|finished/i.test(r.tag ?? "") ? 2 : /doing|active|progress/i.test(r.tag ?? "") ? 1 : 0),
  }));
  return (
    <div className="fx-stack">
      <form
        className="fx-inline"
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) {
            create((t) => [...t, title.trim()]);
            setTitle("");
          }
        }}
      >
        <input
          aria-label="New board card"
          placeholder="Card title"
          maxLength={130}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button className="fd-button" disabled={!title.trim()}>
          <Plus size={17} />
          Add card
        </button>
      </form>
      <div className="fx-board">
        {stages.map((s, i) => {
          const column = cards.filter((c) => c.stage === i);
          return (
            <div className="fx-panel fx-stack" key={s}>
              <div className="fx-row">
                <b>{s}</b>
                <span>{column.length}</span>
              </div>
              {column.map((c) => (
                <div key={c.id}>
                  <strong>{c.title}</strong>
                  <p>{c.text}</p>
                  <div className="fx-actions">
                    {[-1, 1].map(
                      (delta) =>
                        stages[i + delta] && (
                          <button
                            key={delta}
                            aria-label={"Move " + c.title + " to " + stages[i + delta]}
                            onClick={() => set((p) => ({ ...p, [c.id]: i + delta }))}
                          >
                            {delta === 1 ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
                          </button>
                        ),
                    )}
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
function Budget({ part }: Props) {
  const {
    items,
    settings: { variant },
  } = part;
  const [edits, set] = useRowFields<string>(part, "amounts");
  const v = items.map((r, i) => edits[i] ?? String(numeric(r.meta)));
  const high = Math.max(1, ...v.map((n) => Math.abs(Number(n))));
  return (
    <div className="fx-stack">
      <div className="fx-grid">
        {items.map((r, i) => (
          <label key={i}>
            {r.title}
            <input
              type="number"
              value={v[i]}
              onChange={(e) => {
                const n = e.target.value;
                set((old) => ({ ...old, [i]: n }));
              }}
            />
            {variant === "bars" && (
              <span className="fv-budget" aria-hidden>
                <i
                  style={{
                    width: (100 * Math.abs(Number(v[i]))) / high + "%",
                    backgroundColor: Number(v[i]) < 0 ? "var(--ink)" : "var(--strong)",
                  }}
                />
              </span>
            )}
          </label>
        ))}
      </div>
      <div className="fx-row">
        <output className="fx-number">{money(v.reduce((n, s) => n + limit(Number(s), -1e9, 1e9), 0))}</output>
        <button className="fd-secondary" onClick={() => set({})}>
          Reset budget
        </button>
      </div>
    </div>
  );
}

// One chromatic octave. Sharps span two white-key columns, so their hit
// areas stay centered on the gaps at any piano width.
const pitches = [
  "C",
  "C sharp",
  "D",
  "D sharp",
  "E",
  "F",
  "F sharp",
  "G",
  "G sharp",
  "A",
  "A sharp",
  "B",
  "C",
];
const columns = [1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7, 8];
const shortcuts = "AWSEDFTGYHUJK";

function tone(ctx: AudioContext, freq: number, duration: number, percussive = false, volume = 0.08) {
  const osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    now = ctx.currentTime;
  osc.type = percussive ? (freq > 600 ? "square" : "triangle") : "sine";
  osc.frequency.setValueAtTime(freq, now);
  if (percussive) osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(percussive && freq > 1000 ? 0.014 : volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}
function Keyboard({ ready, variant }: { ready: () => AudioContext | undefined; variant?: string }) {
  const [held, setHeld] = useState<string[]>([]);
  function play(i: number) {
    const ctx = ready();
    if (!ctx) return;
    const frequency = 440 * 2 ** ((i - 9) / 12);
    // A softer, shorter second harmonic adds a little attack to each note.
    tone(ctx, frequency, 1.24);
    tone(ctx, frequency * 2, 0.43, false, 0.018);
  }
  return (
    <div
      className="fx-piano"
      role="group"
      aria-label="Piano. Focus a note to play with the letter keys."
      onBlur={() => setHeld([])}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
        const key = event.key.toUpperCase();
        if (key.length !== 1 || !shortcuts.includes(key)) return;
        event.preventDefault();
        if (event.repeat) return;
        setHeld((old) => [...old, key]);
        play(shortcuts.indexOf(key));
      }}
      onKeyUp={(event) => setHeld((old) => old.filter((key) => key !== event.key.toUpperCase()))}
    >
      {pitches.map((name, i) => {
        const sharp = name.includes("sharp");
        const letter = shortcuts[i];
        const octave = i === 12 ? "5" : "4";
        const pitch = name[0] + (sharp ? "♯" : "") + octave;
        const label = "Play " + name + (sharp ? " " : "") + octave;
        return (
          <button
            key={i}
            aria-label={"Play " + pitch + " · " + letter + " key"}
            title={label + " · " + letter}
            aria-keyshortcuts={letter}
            data-sharp={sharp}
            data-held={held.includes(letter)}
            style={
              variant === "pads"
                ? undefined
                : variant === "bars"
                  ? { height: 100 - i * 4 + "%" }
                  : { gridColumn: columns[i] + (sharp ? " / span 2" : "") }
            }
            onClick={() => play(i)}
          >
            {(!sharp || variant === "pads" || variant === "bars") && (
              <span className="fx-pitch">{pitch}</span>
            )}{" "}
            <kbd aria-hidden="true">{letter}</kbd>
          </button>
        );
      })}
    </div>
  );
}
function Instrument({
  part: {
    kind,
    settings: { variant },
  },
}: Props) {
  const audio = useRef<AudioContext | null>(null);
  const [error, fail] = useState(false),
    [playing, change] = useState(false);
  const [beat, tick] = useState(-1),
    [bpm, tempo] = useState(96);
  const [notes, set] = useState([0, 4, 10, 14, 16, 17, 19, 21, 23]);
  const tracks = ["Kick", "Clap", "Hat"];
  useEffect(
    () => () => {
      void audio.current?.close().catch(() => {});
    },
    [],
  );
  function ready() {
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume().catch(() => {
        fail(true);
        change(false);
      });
      return audio.current;
    } catch {
      fail(true);
    }
  }
  usePulse(
    playing,
    30000 / bpm,
    (index) => {
      const ctx = audio.current;
      if (!ctx) return;
      const n = index % 8;
      tick(n);
      [136, 440, 1400].forEach((f, i) => {
        if (notes.includes(i * 8 + n)) tone(ctx, f, [0.21, 0.1, 0.06][i], true);
      });
    },
    true,
  );
  if (error) return <p role="status">Audio isn’t available in this browser.</p>;
  if (kind === "piano") return <Keyboard ready={ready} variant={variant} />;
  return (
    <div className="fx-panel fx-stack">
      <div className="fx-actions">
        <button
          aria-pressed={playing}
          onClick={() => {
            if (playing) {
              change(false);
              tick(-1);
            } else if (ready()) change(true);
          }}
        >
          {playing ? (
            <>
              <Pause size={16} />
              Stop beat
            </>
          ) : (
            <>
              <Play size={16} />
              Play beat
            </>
          )}
        </button>
        <button onClick={() => set([])}>Clear pattern</button>
        <label>
          Tempo · {bpm} BPM
          <input type="range" value={bpm} min={60} max={160} onChange={(e) => tempo(+e.target.value)} />
        </label>
      </div>
      {tracks.map((name, i) => (
        <div key={i}>
          {name}
          <div className="fx-seq">
            {Array.from({ length: 8 }, (_, j) => {
              const key = i * 8 + j;
              return (
                <button
                  key={j}
                  aria-label={name + " step " + (j + 1)}
                  data-beat={beat === j}
                  aria-pressed={notes.includes(key)}
                  onClick={() => set((p) => (p.includes(key) ? p.filter((k) => k !== key) : [...p, key]))}
                >
                  {j + 1}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Tools(props: Props) {
  const { kind, text } = props.part;
  switch (kind) {
    case "timer":
    case "stopwatch":
      return <Timer countdown={kind === "timer"} variant={props.part.settings.variant} />;
    case "clocks":
      return <Clocks {...props} />;
    case "converter":
      return <Converter />;
    case "tip":
      return <Tip />;
    case "notes":
      return <Notes {...props} />;
    case "habits":
      return <Habits {...props} />;
    case "board":
      return <Board {...props} />;
    case "budget":
      return <Budget {...props} />;
    case "code":
      return (
        <div className="fx-code fx-panel fx-stack">
          {props.part.settings.variant === "terminal" && (
            <div className="fv-editor" aria-hidden>
              <i />
              <i />
              <i />
            </div>
          )}
          <pre>
            <code>
              {text?.split("\n").map((line, i) => (
                <span key={i}>
                  <i aria-hidden>{i + 1}</i>
                  {line}
                  {"\n"}
                </span>
              ))}
            </code>
          </pre>
          <CopyText key={text} value={text ?? ""} />
        </div>
      );
    case "piano":
    case "sequencer":
      return <Instrument {...props} />;
  }
}
