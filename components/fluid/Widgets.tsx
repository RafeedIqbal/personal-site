import { useEffect, useRef, type ChangeEvent, useState, type CSSProperties, type FormEvent } from "react";
import { ArrowUpRight, Check, Megaphone, Pause, Play, Plus, X } from "lucide-react";
import type { Part } from "@/lib/fluid/design";
import { parsePrice, formatPrice } from "@/lib/fluid/price";
import { Choices, Picture } from "./Collections";
import { useScratch, useInteractions } from "./Interactions";
import { rowKeys } from "@/lib/fluid/rowKeys";

type Props = { part: Part };

export function LocalForm({ part }: Props) {
  const wall = part.kind === "guestbook";
  const booking = part.settings.variant === "booking";
  const compact = part.settings.variant === "subscribe";
  const [fields, setFields] = useScratch<Record<string, string>>(part, "fields", {});
  const [entries, setEntries] = useScratch<{ name: string; message: string }[]>(part, "entries", []);
  function field(name: string) {
    return {
      name,
      value: fields[name] ?? "",
      onChange(e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
        const value = e.currentTarget.value;
        setFields((before) => ({ ...before, [name]: value }));
      },
    };
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") || "Anonymous").trim() || "Anonymous";
    const message = String(data.get("message") ?? data.get("date") ?? "").trim();
    if (wall && !message) return;
    setEntries((previous) => [{ name, message }, ...previous].slice(0, 30));
    // Keep drafts for other modes. Signing up never includes or clears
    // a message that the visitor composed in the contact view.
    setFields(Object.fromEntries(Object.entries(fields).filter(([key]) => !data.has(key))));
  }
  return (
    <div className="fd-local">
      <form onSubmit={submit} autoComplete="off">
        <p className="fd-muted">
          {wall ? "Notes stay in this tab until you leave." : "Local demo only. Nothing is sent or saved."}
        </p>
        {!compact && (
          <label>
            Your name
            <input {...field("name")} placeholder="Name" maxLength={60} required={!wall} />
          </label>
        )}
        {!wall && (
          <label>
            Email
            <input {...field("email")} type="email" placeholder="you@example.com" required maxLength={150} />
          </label>
        )}
        {booking && (
          <label>
            Preferred date
            <input {...field("date")} type="date" required />
          </label>
        )}
        {!compact && !booking && (
          <label>
            Message
            <textarea
              {...field("message")}
              aria-label="Message"
              maxLength={600}
              rows={3}
              placeholder={wall ? "Leave a note…" : "Write your message…"}
              required
            />
          </label>
        )}
        <button className="fd-button" type="submit">
          {wall
            ? "Sign guestbook"
            : booking
              ? "Preview booking"
              : compact
                ? "Preview signup"
                : "Preview message"}
          <ArrowUpRight size={17} />
        </button>
      </form>
      <div className="fd-entries" aria-live="polite">
        {wall && !entries.length && part.settings.variant === "postcards" && (
          <div className="fd-first">
            <strong>Be the first to sign</strong>
            <p>New notes appear here.</p>
          </div>
        )}
        {wall
          ? entries.map((entry, i) => (
              <div key={i}>
                <strong>{entry.name}</strong>
                <p>{entry.message}</p>
              </div>
            ))
          : entries.length > 0 && (
              <div>
                <strong>Preview only</strong>
                <p>{entries[0].message || "Your example signup looks good."}</p>
                <small>Nothing was sent.</small>
              </div>
            )}
      </div>
    </div>
  );
}

export function Tasks({ part }: Props) {
  const [added, setAdded] = useScratch<{ title: string; key: string }[]>(part, "added", []);
  const [done, setDone] = useScratch<string[]>(part, "done", []);
  const [input, setInput] = useScratch(part, "task", "");
  const keys = useInteractions().keysFor?.(part) ?? rowKeys(part.items);
  const tasks = [...part.items.map(({ title }, i) => ({ title, key: keys[i] })), ...added];
  const count = tasks.filter(({ key }) => done.includes(key)).length;
  return (
    <div className="fd-task-list">
      <p className="fd-muted" aria-live="polite">
        {count} of {tasks.length} complete in this tab
      </p>
      {part.settings.variant === "meter" && (
        <progress aria-label="Tasks complete" value={count} max={tasks.length || 1} />
      )}
      {tasks.map(({ title, key }, i) => (
        <div key={key}>
          <label>
            <input
              type="checkbox"
              checked={done.includes(key)}
              onChange={() => setDone(done.includes(key) ? done.filter((n) => n !== key) : [...done, key])}
            />
            <span>{title}</span>
          </label>
          {i >= part.items.length && (
            <button
              aria-label={"Remove " + title}
              onClick={() => {
                setAdded(added.filter((item) => item.key !== key));
                setDone(done.filter((n) => n !== key));
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim()) {
            setAdded([...added, { title: input.trim(), key: crypto.randomUUID() }]);
            setInput("");
          }
        }}
      >
        <input
          value={input}
          aria-label="New task"
          onChange={(e) => setInput(e.target.value)}
          maxLength={140}
          required
          placeholder="What’s next?"
        />
        <button className="fd-button" type="submit">
          <Plus size={16} /> Add
        </button>
      </form>
    </div>
  );
}

export function Poll({ part }: Props) {
  const [voted, setVoted] = useState<number | null>(null);
  return (
    <div className="fd-poll">
      <p className="fd-muted">One vote, in this tab only.</p>
      {part.items.map((item, i) => (
        <button key={i} aria-pressed={voted === i} onClick={() => setVoted(i)}>
          {part.settings.variant === "ballot" && (
            <span aria-hidden="true">{String.fromCharCode(65 + (i % 26))}</span>
          )}
          {item.title}
          {voted === i && <Check size={20} />}
        </button>
      ))}
      <p role="status">
        {voted != null && part.items[voted] ? "Your vote went to " + part.items[voted].title + "." : ""}
      </p>
    </div>
  );
}

export function Plans({ part }: Props) {
  const term = part.settings.variant;
  const [billing, change] = useState<{ source?: string; annual: boolean }>();
  const annual = billing && billing.source === term ? billing.annual : term === "annual";
  const [selected, setSelected] = useState(-1);
  return (
    <>
      <Choices
        label="Billing period"
        labels={["Monthly", "Annually"]}
        active={annual ? "Annually" : "Monthly"}
        select={(value) => change({ source: term, annual: value === "Annually" })}
      />
      <div className="fd-plans" data-annual={annual}>
        {part.items.map((row, i) => {
          const price = parsePrice(row.meta);
          return (
            <div key={i}>
              <h3>{row.title}</h3>
              <strong>
                {price
                  ? formatPrice(price, annual ? 12 : 1) + (annual ? " / year" : " / month")
                  : row.meta || "—"}
              </strong>
              <p>{row.text}</p>
              <button
                className="fd-button"
                aria-pressed={selected === i}
                onClick={() => setSelected(i === selected ? -1 : i)}
              >
                {selected === i ? "Selected" : "Choose " + row.title}
              </button>
            </div>
          );
        })}
      </div>
      <p className="fd-muted" role="status">
        {part.items[selected]?.title} Preview only. No purchase is made.
      </p>
    </>
  );
}

const ranges = ["7 days", "30 days", "12 months"];
const samples = [
  [42, 63, 51, 84, 59, 72, 93],
  [
    35, 52, 93, 30, 57, 67, 45, 86, 79, 53, 61, 76, 58, 94, 50, 33, 75, 56, 63, 54, 72, 45, 90, 68, 33, 76,
    60, 83, 82, 96,
  ],
  [33, 55, 62, 47, 80, 58, 86, 72, 53, 76, 88, 92],
];
// Round cumulative counts, so individual points still add up to the displayed total.
function series(item: Part["items"][number], metric: number, range: number) {
  const source = item.meta || String((metric + 2) * 238);
  const percent = source.includes("%");
  const number = source.replaceAll(",", "").match(/\d+(\.\d+)?/)?.[0];
  const value = number ? Number(number) : (metric + 2) * 238;
  const precision = percent || number?.includes(".") ? 10 : 1;
  const scale = percent ? [1, 0.95, 1.05] : [1, 4.13, 51.7];
  const total = Math.round(
    Math.min(percent ? 100 : Number.MAX_SAFE_INTEGER, value * scale[range]) * precision,
  );
  const weights = samples[range].map((n, i) => Math.round(n * (1 - ((i * metric) % 5) * 0.09)));
  const sum = weights.reduce((a, b) => a + b, 0);
  let accumulated = 0;
  const units = weights.map((weight, i) => {
    if (percent) {
      // Pair points around the period average. The last odd point uses the average.
      const spread = Math.min(total, 1000 - total) * 0.2;
      const offset =
        i === weights.length - 1 && i % 2 === 0
          ? 0
          : Math.round((weights[i - (i % 2)] / 100) * spread) * (i % 2 === 0 ? -1 : 1);
      return total + offset;
    }
    const previous = Math.round((total * accumulated) / sum);
    accumulated += weight;
    return Math.round((total * accumulated) / sum) - previous;
  });
  const max = percent ? 1000 : Math.max(1, ...units) / 0.92;
  const display = (n: number) => {
    const formatted = (n / precision).toLocaleString("en-US", { maximumFractionDigits: 1 });
    return number ? source.replace(/\d[\d,.]*/, formatted) : formatted;
  };
  return {
    title: item.title,
    value: display(total),
    points: units.map((n) => ({ height: (n / max) * 100, text: display(n) })),
  };
}
export function Dashboard({ part }: Props) {
  const [range, setRange] = useState(0);
  const [metric, setMetric] = useState(0);
  const metrics = part.items.map((item, i) => series(item, i, range));
  const current = metrics[metric] ?? metrics[0];
  const { points } = current;
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const label = (i: number) =>
    range === 0
      ? labels[i]
      : range === 1
        ? "Day " + (i + 1)
        : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i];
  return (
    <div className="fd-dashboard">
      <div className="fd-tools">
        <span className="fd-sample">Sample data · Last {ranges[range]}</span>
        <Choices
          labels={ranges}
          label="Time range"
          active={ranges[range]}
          select={(r) => setRange(ranges.indexOf(r))}
        />
      </div>
      <div className="fd-metrics" aria-live="polite">
        {part.items.map((item, i) => (
          <button type="button" key={i} aria-pressed={i === metric} onClick={() => setMetric(i)}>
            <span>{item.title}</span>
            <strong>{metrics[i].value}</strong>
            {item.text && !/day|week|month|year|last|hour|today/i.test(item.text) && (
              <small>{item.text}</small>
            )}
          </button>
        ))}
      </div>
      <div className="fd-chart">
        <h3>{current.title}</h3>
        <figure aria-label={current.title + " for " + ranges[range]}>
          <div className="fd-bars" data-line={part.settings.variant === "line"}>
            {part.settings.variant === "line" && (
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <polyline
                  stroke="var(--accent)"
                  vectorEffect="non-scaling-stroke"
                  strokeWidth="3"
                  fill="none"
                  points={points
                    .map((y, i) => ((i + 0.5) * 100) / points.length + "," + (100 - y.height))
                    .join(" ")}
                />
              </svg>
            )}
            {points.map((n, i) => {
              const display = n.text;
              return (
                <div key={i} title={label(i) + " · " + display}>
                  <span style={{ height: n.height + "%" }} />
                  <small>{points.length > 12 ? (i % 5 === 0 ? i + 1 : "") : label(i)}</small>
                  <span className="sr-only">
                    {label(i)} {display}
                  </span>
                </div>
              );
            })}
          </div>
        </figure>
      </div>
    </div>
  );
}

export function Playlist({ part }: Props) {
  const [active, setActive] = useState(-1);
  const [error, setError] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  useEffect(() => {
    const ctx = audio.current;
    if (!ctx || active < 0) return;
    let step = 0;
    const notes = [0, 3, 7, 10, 12, 7, 5, 3];
    const tick = () => {
      const wave = ctx.createOscillator(),
        gain = ctx.createGain(),
        now = ctx.currentTime;
      wave.type = active % 2 === 0 ? "sine" : "triangle";
      wave.frequency.value = 164.81 * Math.pow(2, (notes[step++ % 8] + active * 2) / 12);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      wave.connect(gain).connect(ctx.destination);
      wave.start();
      wave.stop(now + 0.46);
    };
    tick();
    const id = window.setInterval(tick, 340 - (active % 4) * 35);
    return () => clearInterval(id);
  }, [active]);
  return (
    <div className="fd-playlist">
      <p className="fd-muted">
        {error ? "Audio is unavailable in this browser." : "Original synth loops. Select a track to listen."}
      </p>
      {part.items.map((item, i) => (
        <button
          key={i}
          aria-pressed={active === i}
          aria-label={(active === i ? "Pause " : "Play ") + item.title}
          onClick={() => {
            try {
              audio.current ??= new AudioContext();
              void audio.current.resume().catch(() => setError(true));
              setActive(i === active ? -1 : i);
            } catch {
              setError(true);
            }
          }}
        >
          {item.image && <Picture image={item.image} />}
          <strong>{item.title}</strong>
          <small>{item.tag}</small>
          {active === i ? <Pause size={20} /> : <Play size={20} />}
        </button>
      ))}
    </div>
  );
}

export function Calculator() {
  const [value, setValue] = useState("0");
  const [left, setLeft] = useState<number | null>(null);
  const [operation, setOperation] = useState("");
  const [replace, setReplace] = useState(true);
  function press(key: string) {
    if (key === "C") {
      setValue("0");
      setLeft(null);
      setOperation("");
      setReplace(true);
      return;
    }
    if (/^[\d.]$/.test(key)) {
      if (replace || value === "0") setValue(key === "." ? "0." : key);
      else if (!(key === "." && value.includes(".")) && value.length < 13) setValue(value + key);
      setReplace(false);
      return;
    }
    const right = Number(value);
    let next = right;
    if (left !== null && !replace) {
      if (operation === "÷") next = left / right;
      if (operation === "×") next = left * right;
      if (operation === "+") next = left + right;
      if (operation === "−") next = left - right;
    }
    const valid = Number.isFinite(next);
    setValue(valid ? String(+next.toPrecision(12)) : "Error");
    setLeft(key === "=" || !valid ? null : next);
    setOperation(key === "=" || !valid ? "" : key);
    setReplace(true);
  }
  return (
    <div className="fd-calculator">
      <output aria-live="polite">
        {value} {operation}
      </output>
      {["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "C", "0", ".", "+", "="].map((key) => (
        <button key={key} onClick={() => press(key)}>
          {key}
        </button>
      ))}
    </div>
  );
}

export function Countdown({ part }: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);
  const seconds = Math.max(0, Math.ceil((Date.parse(part.settings.date + "T00:00:00Z") - now) / 1000));
  return (
    <div className="fd-countdown">
      {seconds > 0 ? (
        part.settings.variant === "blocks" || part.settings.variant === "rings" ? (
          <time className="fd-units" dateTime={part.settings.date}>
            {[
              Math.floor(seconds / 86400),
              Math.floor(seconds / 3600) % 24,
              Math.floor(seconds / 60) % 60,
              seconds % 60,
            ].map((value, i) => (
              <span
                key={i}
                style={
                  {
                    "--progress": (value / [Math.max(31, value), 24, 60, 60][i]) * 100 + "%",
                  } as CSSProperties
                }
              >
                {String(value).padStart(2, "0")} <small>{["days", "hours", "minutes", "seconds"][i]}</small>
              </span>
            ))}
          </time>
        ) : (
          <time dateTime={part.settings.date}>
            {Math.floor(seconds / 86400)}d {Math.floor(seconds / 3600) % 24}h {Math.floor(seconds / 60) % 60}m{" "}
            {seconds % 60}s
          </time>
        )
      ) : (
        <p>It’s time!</p>
      )}
      <small>{part.settings.date} · UTC</small>
    </div>
  );
}

export function Ticker({ part }: Props) {
  const [paused, setPaused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const { design } = useInteractions();
  if (design?.edition && part.settings.variant === "ribbon") {
    return (
      <div className="fd-ribbon" data-dismissed={dismissed}>
        {!dismissed && (
          <>
            <Megaphone size={22} aria-hidden />
            <p>{part.text || part.title}</p>
          </>
        )}
        <button
          type="button"
          aria-label={dismissed ? "Show announcement" : "Dismiss announcement"}
          aria-expanded={!dismissed}
          onClick={() => setDismissed(!dismissed)}
        >
          {dismissed ? (
            <>
              <Megaphone size={17} aria-hidden /> Show announcement
            </>
          ) : (
            <X size={18} aria-hidden />
          )}
        </button>
      </div>
    );
  }
  return (
    <div className="fd-ticker">
      {part.settings.variant === "bulletin" && <strong>{part.title}</strong>}
      <div>
        <p style={{ animationPlayState: paused ? "paused" : "running" }}>{part.text || part.title}</p>
      </div>
      <button
        aria-label={paused ? "Play announcement" : "Pause announcement"}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play size={18} /> : <Pause size={18} />}
      </button>
    </div>
  );
}
