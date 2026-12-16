import { useRowFields, useRowIndex, useRowSet } from "../RowState";
import { useEffect, useState } from "react";
import { Cloud, CloudRain, Sun, Wind, Star, Heart, Flame, PartyPopper, ThumbsUp } from "lucide-react";
import { rowKeys } from "@/lib/fluid/rowKeys";
import { Choices } from "../Collections";
import { type Props, Stepper, Switcher, usePick, useSet, limit, numeric, Bar } from "./common";

function Quiz({ part }: Props) {
  const { items } = part;
  const [n, next] = useRowIndex(0);
  const [answers, save] = useRowFields<string>(part, "answers");
  const question = items[n];
  const restart = () => {
    save({});
    next(0);
  };
  const score = items.filter((r, i) => answers[i] && r.text === answers[i]).length;
  if (!question)
    return (
      <div className="fx-panel fx-stack">
        <h3>
          {score} / {items.length} correct
        </h3>
        <div>
          <button className="fd-button" onClick={restart}>
            Try again
          </button>
        </div>
      </div>
    );
  const options = [...new Set([question.tag, question.meta, question.text].filter((s): s is string => !!s))];
  const selected = options.includes(answers[n]) ? answers[n] : undefined;
  const pending = items.findIndex((_, i) => i !== n && !answers[i]);
  return (
    <div className="fx-panel fx-stack">
      <span>
        Question {n + 1} of {items.length}
      </span>
      <Bar percent={((n + 1) / items.length) * 100} />
      <h3>{question.title}</h3>
      <div className="fx-actions">
        {options.map((_, i) => {
          const value = options[(n + i + 1) % options.length];
          return (
            <button
              key={value}
              aria-pressed={selected === value}
              onClick={() => {
                if (!selected) save({ ...answers, [n]: value });
              }}
            >
              {value}
            </button>
          );
        })}
      </div>
      {selected && (
        <div className="fx-row">
          <span role="status">
            {selected === question.text ? "Correct!" : "The answer is " + question.text + "."}
          </span>
          <button className="fd-button" onClick={() => next(pending < 0 ? items.length : pending)}>
            {pending < 0 ? "Show score" : "Next question"}
          </button>
        </div>
      )}
    </div>
  );
}
function Survey({ part }: Props) {
  const {
    items,
    settings: { variant },
  } = part;
  const [n, next] = useRowIndex(0);
  const [values, save] = useRowFields<string>(part, "responses");
  return (
    <div className="fx-panel fx-stack">
      <small>Local preview only. Your answers stay in this tab.</small>
      {n >= items.length ? (
        <>
          <h3>Review your answers</h3>
          {items.map((r, i) => (
            <div key={i}>
              <strong>{r.title}</strong>
              <p>{values[i] || "Skipped"}</p>
            </div>
          ))}
        </>
      ) : (
        <>
          {variant === "numbered" && (
            <strong className="fv-progress">
              Question {n + 1} of {items.length}
            </strong>
          )}
          <Bar percent={(n / items.length) * 100} />
          <label>
            {items[n].title}
            <textarea
              rows={3}
              maxLength={360}
              value={values[n] ?? ""}
              onChange={(e) => {
                const s = e.target.value;
                save((v) => ({ ...v, [n]: s }));
              }}
            />
          </label>
        </>
      )}
      <div className="fx-actions">
        <button disabled={!n} onClick={() => next(n - 1)}>
          Back
        </button>
        {n < items.length ? (
          <button onClick={() => next(n + 1)}>
            {n === items.length - 1 ? "Review answers" : "Next question"}
          </button>
        ) : (
          <button
            onClick={() => {
              next(0);
              save({});
            }}
          >
            Clear answers
          </button>
        )}
      </div>
    </div>
  );
}
function Memory() {
  const [deck, set] = useState(["✿", "◆", "★", "●", "✦", "▲", "◆", "✿", "✦", "●", "▲", "★"]);
  const [open, flip] = useState<number[]>([]),
    [pairs, keep] = useState<number[]>([]),
    [turns, step] = useState(0);
  function choose(i: number) {
    if (pairs.includes(i) || (open.includes(i) && open.length === 1)) return;
    if (open.length !== 1) {
      flip([i]);
      return;
    }
    step((t) => t + 1);
    if (deck[open[0]] === deck[i]) {
      keep((p) => [...p, open[0], i]);
      flip([]);
    } else flip([open[0], i]);
  }
  function restart() {
    const order = [...deck];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    set(order);
    flip([]);
    keep([]);
    step(0);
  }
  return (
    <div className="fx-stack">
      <div className="fx-row">
        <output>
          {pairs.length === deck.length ? "All pairs found!" : pairs.length / 2 + " of 6 pairs"} · {turns}{" "}
          turns
        </output>
        <button className="fd-secondary" onClick={restart}>
          Shuffle cards
        </button>
      </div>
      <div className="fx-memory">
        {deck.map((face, i) => {
          const revealed = open.includes(i) || pairs.includes(i);
          return (
            <button
              key={i}
              aria-pressed={revealed}
              disabled={pairs.includes(i)}
              aria-label={"Card " + (i + 1) + (revealed ? " " + face : " face down")}
              onClick={() => choose(i)}
            >
              {revealed ? face : "?"}
            </button>
          );
        })}
      </div>
    </div>
  );
}
function Wheel({ part: { items }, motion }: Props) {
  const [pending, wait] = useState<number | null>(null);
  const [winner, pick] = useState(-1);
  const [angle, rotate] = useState(0);
  const list = items.slice(0, 8),
    size = 360 / list.length;
  const wedges = list.map(
    (r, i) =>
      `color-mix(in srgb, var(--accent) ${20 + 80 * (i % 2)}%,var(--paper)) ${size * i}deg ${size * (i + 1)}deg`,
  );
  function spin() {
    const next = Math.floor(Math.random() * list.length);
    if (motion && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pick(-1);
      wait(next);
    } else pick(next);
    rotate(360 * (Math.ceil(angle / 360) + 4) - (next + 0.5) * size);
  }
  function finish() {
    if (pending !== null) {
      pick(pending);
      wait(null);
    }
  }
  // A browser can skip transitionend when the tab is hidden mid-spin.
  useEffect(() => {
    if (pending === null) return;
    const timer = setTimeout(() => {
      pick(pending);
      wait(null);
    }, 1900);
    return () => clearTimeout(timer);
  }, [pending]);
  return (
    <div className="fx-graph">
      <div className="fx-wheel">
        <div
          aria-hidden
          onTransitionEnd={finish}
          onTransitionCancel={finish}
          style={{
            background: "conic-gradient(" + wedges.join(",") + ")",
            transform: "rotate(" + angle + "deg)",
          }}
        >
          {list.map((r, i) => (
            <span key={i} style={{ transform: `rotate(${(i + 0.5) * size}deg) translate(0,-350%)` }}>
              {i + 1}
            </span>
          ))}
        </div>
      </div>
      <div className="fx-stack">
        <ol>
          {list.map((r, i) => (
            <li key={i}>
              {i + 1}. {r.title}
            </li>
          ))}
        </ol>
        <div className="fx-actions">
          <button disabled={pending !== null} onClick={spin}>
            Spin the wheel
          </button>
          <output>{list[winner]?.title}</output>
        </div>
      </div>
    </div>
  );
}
function Breath({ motion }: Props) {
  const [running, play] = useState(false),
    [second, set] = useState(0);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => set((s) => (s + 1) % 8), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return (
    <div className="fx-breath fx-stack">
      <div data-expand={running && second < 4 && motion}>
        <strong>{!running ? "Ready" : second < 4 ? "Breathe in" : "Breathe out"}</strong>
        {running && <span>{4 - (second % 4)}</span>}
      </div>
      <button
        className="fd-secondary"
        onClick={() => {
          set(0);
          play(!running);
        }}
      >
        {running ? "Stop" : "Begin"}
      </button>
    </div>
  );
}

function Cards({ part: { items } }: Props) {
  const sel = usePick(items.length);
  const item = items[sel.active];
  const [back, flip] = useState(false);
  return (
    <div className="fx-stack">
      <button className="fx-card" aria-pressed={back} onClick={() => flip(!back)}>
        <small>
          {back ? "Answer" : "Question"} {sel.active + 1}
        </small>
        <strong>{back ? item.text : item.title}</strong>
        <span>Flip card</span>
      </button>
      <Switcher
        {...sel}
        step={(d) => {
          flip(false);
          sel.step(d);
        }}
        size={items.length}
        name="card"
      />
    </div>
  );
}
function Rating({
  part: {
    kind,
    settings: { variant },
  },
}: Props) {
  const [stars, rate] = useState(0);
  const { values, toggle } = useRowSet();
  if (kind === "reactions")
    return (
      <div className="fx-actions">
        {[Heart, ThumbsUp, Flame, PartyPopper].map((Icon, i) => (
          <button
            key={i}
            aria-label={["Love", "Like", "Fire", "Celebrate"][i] + " " + (values.includes(i) ? 1 : 0)}
            aria-pressed={values.includes(i)}
            onClick={() => toggle(i)}
          >
            <Icon size={variant === "ribbon" ? 32 : 21} />
            {variant === "tally" && <span>{["Love", "Like", "Fire", "Celebrate"][i]}</span>}{" "}
            {values.includes(i) ? 1 : 0}
          </button>
        ))}
      </div>
    );
  return (
    <div className="fx-actions">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          aria-label={
            (variant === "words" ? ["Poor", "Fair", "Good", "Great", "Excellent"][n - 1] + ", " : "") +
            n +
            (n === 1 ? " star" : " stars")
          }
          aria-pressed={stars === n}
          onClick={() => rate(stars === n ? 0 : n)}
        >
          {variant === "scale" ? (
            n
          ) : variant === "words" ? (
            ["Poor", "Fair", "Good", "Great", "Excellent"][n - 1]
          ) : (
            <Star size={21} fill={n <= stars ? "currentColor" : "none"} />
          )}
        </button>
      ))}
      <output>{stars ? stars + " / 5" : "Rate this"}</output>
    </div>
  );
}
function Recipe({
  part: {
    items,
    image,
    settings: { variant },
  },
}: Props) {
  const checked = useSet<string>();
  const keys = rowKeys(items);
  const ready = keys.filter((key) => checked.values.includes(key)).length;
  const [n, set] = useState(2);
  return (
    <div className="fx-panel fx-stack">
      <div className="fx-row">
        <strong>Servings</strong>
        <Stepper min={1} max={40} name="Servings" value={n} onValue={set} />
      </div>
      {variant === "checklist" ? (
        <div className="fx-prep">
          <output>
            {ready} of {items.length} ready
          </output>
          <button type="button" disabled={!ready} onClick={checked.reset}>
            Clear checks
          </button>
          <progress aria-label="Ingredient preparation" value={ready} max={Math.max(1, items.length)} />
        </div>
      ) : image ? (
        <small>Ingredients</small>
      ) : null}
      <dl>
        {items.map((r, i) => (
          <div className="fx-row fx-ruled" key={i}>
            <dt>
              {variant === "checklist" ? (
                <label>
                  <input
                    type="checkbox"
                    checked={checked.values.includes(keys[i])}
                    onChange={() => checked.toggle(keys[i])}
                  />
                  <span>{r.title}</span>
                </label>
              ) : (
                r.title
              )}
            </dt>
            <dd>
              {((numeric(r.meta, 1) * n) / 2).toLocaleString("en-US", { maximumFractionDigits: 3 })}{" "}
              {r.tag || r.text}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Trip({
  part: {
    kind,
    items,
    settings: { variant },
  },
}: Props) {
  const [day, change] = useState(items[0].tag ?? "");
  const tags = Array.from(new Set(items.map((r) => r.tag ?? "")));
  const selected = tags.includes(day) ? day : tags[0];
  const stops = kind === "map" ? items.slice(0, 8) : items.filter((r) => (r.tag ?? "") === selected);
  const { active, select } = usePick(stops.length, stops);
  const stop = stops[active];
  const points = [
    [12, 74],
    [32, 46],
    [60, 72],
    [84, 43],
    [69, 19],
    [43, 25],
    [18, 23],
    [39, 82],
  ].slice(0, stops.length);
  return (
    <div className="fx-stack">
      {kind === "itinerary" && tags.length > 1 && (
        <Choices
          labels={tags.map((s) => s || "Other")}
          active={selected || "Other"}
          select={(s) => {
            change(s === "Other" && !tags.includes(s) ? "" : s);
            select(0);
          }}
          label="Day"
        />
      )}
      <div className="fx-graph">
        {kind === "map" && variant !== "route" ? (
          <div className="fx-map">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
              <polyline
                points={points.map((p) => p.join(",")).join(" ")}
                stroke="var(--strong)"
                strokeWidth=".9"
                strokeDasharray="2 1"
                fill="none"
              />
            </svg>
            {stops.map((r, i) => (
              <button
                key={i}
                style={{ left: points[i][0] + "%", top: points[i][1] + "%" }}
                aria-pressed={i === active}
                aria-label={i + 1 + " · " + r.title}
                onClick={() => select(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
        ) : (
          <div className="fx-legend">
            {stops.map((r, i) => (
              <button key={i} aria-pressed={i === active} onClick={() => select(i)}>
                <small>{kind === "map" ? String(i + 1).padStart(2, "0") : r.meta}</small>
                {r.title}
              </button>
            ))}
          </div>
        )}
        <div className="fx-panel">
          {variant === "atlas" && (
            <div className="fv-map-legend">
              {stops.map((point, i) => (
                <button key={i} onClick={() => select(i)} aria-pressed={i === active}>
                  {i + 1} · {point.title}
                </button>
              ))}
            </div>
          )}
          <small>{stop.meta}</small>
          <h3>{stop.title}</h3>
          <p>{stop.text}</p>
        </div>
      </div>
    </div>
  );
}
function Forecast({ part: { items } }: Props) {
  const [fahrenheit, set] = useState(false);
  return (
    <div className="fx-stack">
      <div className="fx-row">
        <small>Sample data</small>
        <Choices
          label="Temperature"
          labels={["°C", "°F"]}
          active={fahrenheit ? "°F" : "°C"}
          select={(s) => set(s === "°F")}
        />
      </div>
      <div className="fx-grid">
        {items.map((r, i) => {
          const temp = limit(numeric(r.meta), -100, 100);
          const Icon = /rain|storm/i.test(r.text ?? "")
            ? CloudRain
            : /cloud|grey|fog/i.test(r.text ?? "")
              ? Cloud
              : /wind/i.test(r.text ?? "")
                ? Wind
                : Sun;
          return (
            <div key={i} className="fx-panel fx-stack">
              <div className="fx-row">
                <b>{r.title}</b>
                <Icon size={27} />
              </div>
              <strong className="fx-number">{fahrenheit ? Math.round(temp * 1.8 + 32) : temp}°</strong>
              {r.text}
            </div>
          );
        })}
      </div>
    </div>
  );
}
export default function Play(props: Props) {
  switch (props.part.kind) {
    case "quiz":
      return <Quiz {...props} />;
    case "flashcards":
      return <Cards {...props} />;
    case "survey":
      return <Survey {...props} />;
    case "memory":
      return <Memory />;
    case "wheel":
      return <Wheel {...props} />;
    case "breathing":
      return <Breath {...props} />;
    case "rating":
    case "reactions":
      return <Rating {...props} />;
    case "recipe":
      return <Recipe {...props} />;
    case "itinerary":
    case "map":
      return <Trip {...props} />;
    case "weather":
      return <Forecast {...props} />;
  }
}
