import { useState } from "react";
import { ArrowDownUp, ChevronLeft, ChevronRight } from "lucide-react";
import { type Props, usePick, Stepper, limit, numeric, Bar } from "./common";

function Score({ part: { items } }: Props) {
  const initial = () => items.slice(0, 2).map((r) => limit(numeric(r.meta), 0, 999));
  const [score, set] = useState(initial);
  return (
    <div className="fx-score fx-panel">
      {items.slice(0, 2).map((r, i) => (
        <div key={i}>
          <h3>{r.title}</h3>
          <Stepper
            value={score[i]}
            name={r.title + " score"}
            onValue={(v) => set((old) => old.map((n, k) => (k === i ? v : n)))}
            max={999}
          />
        </div>
      ))}
      <button className="fd-secondary" onClick={() => set(initial())}>
        Reset score
      </button>
    </div>
  );
}
function Calendar({ part: { items } }: Props) {
  const start = items.find((r) => /^\d{4}-\d\d-\d\d$/.test(r.meta ?? ""))?.meta;
  const now = new Date();
  const [month, move] = useState(() =>
    start
      ? new Date(+start.slice(0, 4), +start.slice(5, 7) - 1, 1)
      : new Date(now.getFullYear(), now.getMonth(), 1),
  );
  const [selected, pick] = useState(+(start?.slice(-2) ?? now.getDate()));
  const year = month.getFullYear(),
    m = month.getMonth();
  const days = new Date(year, m + 1, 0).getDate();
  const format = (day: number) =>
    [year, String(m + 1).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
  const events = (day: number) => items.filter((r) => r.meta === format(day));
  const entries = events(selected);
  function step(n: number) {
    move(new Date(year, m + n, 1));
    pick(1);
  }
  return (
    <div className="fx-date">
      <div className="fx-stack">
        <div className="fx-row">
          <h3 aria-live="polite">{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h3>
          <div className="fx-actions">
            <button aria-label="Previous month" onClick={() => step(-1)}>
              <ChevronLeft size={16} />
            </button>
            <button aria-label="Next month" onClick={() => step(1)}>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
        <div className="fx-calendar">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
            <small key={d}>{d}</small>
          ))}
          {Array.from({ length: days }, (_, i) => (
            <button
              type="button"
              key={i}
              style={i === 0 ? { gridColumnStart: month.getDay() + 1 } : undefined}
              data-event={events(i + 1).length > 0}
              aria-pressed={i + 1 === selected}
              onClick={() => pick(i + 1)}
              aria-label={format(i + 1) + (events(i + 1).length ? " with events" : "")}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>
      <div className="fx-panel fx-stack" aria-live="polite">
        <strong>{format(selected)}</strong>
        {entries.length ? (
          entries.map((r, i) => (
            <div key={i}>
              <h3>{r.title}</h3>
              <small>{r.tag}</small>
              <p>{r.text}</p>
            </div>
          ))
        ) : (
          <p>No events scheduled</p>
        )}
      </div>
    </div>
  );
}
function Ring({ part: { kind, items, title } }: Props) {
  const pick = usePick(items.length);
  const i = pick.active;
  const values = items.map((r) => Math.max(0, numeric(r.meta, 1)));
  const sum = values.reduce((s, n) => s + n, 0) || 1;
  const t = kind === "gauge" ? limit(values[i]) : (values[i] / sum) * 100;
  const count = kind === "gauge" ? 1 : items.length;
  const paint = (k: number) =>
    "color-mix(in srgb,var(--accent) " + (100 - (65 * k) / count) + "%,var(--ink))";
  return (
    <div className="fx-graph fx-panel">
      <div className="fx-ring">
        <svg
          role="img"
          aria-label={title + " · " + items[i].title + " " + Math.round(t) + "%"}
          viewBox="0 0 120 120"
        >
          <circle r="46" cx="60" cy="60" stroke="var(--rule)" fill="none" strokeWidth="16" />
          {kind === "gauge" ? (
            <circle
              cx="60"
              cy="60"
              r="46"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="16"
              pathLength="100"
              strokeDasharray={t + " 100"}
            />
          ) : (
            values.map((n, k) => (
              <circle
                key={k}
                cx="60"
                cy="60"
                r="46"
                fill="none"
                stroke={paint(k)}
                strokeWidth={k === i ? 22 : 15}
                pathLength="100"
                strokeDasharray={Math.max(0, (100 * n) / sum - 0.35) + " 100"}
                strokeDashoffset={(-100 * values.slice(0, k).reduce((sum, v) => sum + v, 0)) / sum}
              />
            ))
          )}
        </svg>
        <strong>{Math.round(t)}%</strong>
      </div>
      <div className="fx-legend">
        {items.map((r, k) => (
          <button key={k} onClick={() => pick.select(k)} aria-pressed={i === k}>
            <i style={{ backgroundColor: paint(k) }} />
            <span>{r.title}</span>
            <b>{r.meta ?? values[k]}</b>
          </button>
        ))}
      </div>
    </div>
  );
}
function Plot({ part: { items, kind, title } }: Props) {
  const { active, select } = usePick(items.length);
  const ys = items.map((r) => numeric(r.meta, 0));
  const xs = items.map((r, i) => (kind === "scatter" ? numeric(r.tag, i) : i));
  const minY = Math.min(0, ...ys),
    maxY = Math.max(1, ...ys),
    minX = Math.min(...xs),
    maxX = Math.max(...xs);
  const points = ys.map((n, i) => [
    20 + (460 * (xs[i] - minX)) / (maxX - minX || 1),
    218 - (194 * (n - minY)) / (maxY - minY),
  ]);
  const radar = kind === "radar";
  const radial = (i: number, fraction: number) => {
    const angle = (Math.PI * 2 * i) / items.length;
    return [150 + Math.sin(angle) * fraction, 125 - Math.cos(angle) * fraction];
  };
  const coords = radar ? ys.map((n, i) => radial(i, limit(n))) : points;
  const polygon = (pairs: number[][]) => pairs.map((p) => p.join(",")).join(" ");
  const selected = items[active];
  return (
    <div className={"fx-panel fx-plot " + (radar ? "fx-graph" : "fx-stack")}>
      <div>
        <svg
          viewBox={radar ? "0 0 300 250" : "0 0 500 245"}
          role="img"
          aria-label={title + " · " + selected.title + " " + selected.meta}
        >
          {radar ? (
            <>
              {[25, 50, 75, 100].map((n) => (
                <polygon
                  fill="none"
                  stroke="var(--rule)"
                  key={n}
                  points={polygon(items.map((_, i) => radial(i, n)))}
                />
              ))}
              {coords.map((_, i) => (
                <path d={"M150 125L" + radial(i, 100).join(" ")} stroke="var(--rule)" key={i} />
              ))}
              <polygon
                stroke="var(--accent)"
                strokeWidth="2"
                fill="var(--accent)"
                fillOpacity=".22"
                points={polygon(coords)}
              />
            </>
          ) : (
            <>
              {[24, 72, 120, 168, 218].map((y) => (
                <path key={y} stroke="var(--rule)" d={"M10 " + y + "H490"} />
              ))}
              {kind === "trend" && (
                <>
                  <polygon
                    fill="var(--accent)"
                    fillOpacity=".09"
                    points={"20,218 " + polygon(points) + " 480,218"}
                  />
                  <polyline
                    points={polygon(points)}
                    stroke="var(--accent)"
                    strokeWidth="3"
                    fill="none"
                    strokeLinejoin="round"
                  />
                </>
              )}
              <path d={"M" + points[active][0] + " 12V230"} stroke="var(--muted)" strokeDasharray="4 5" />
            </>
          )}
          {coords.map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={i === active ? 8 : 4.5}
              fill={i === active ? "var(--ink)" : "var(--accent)"}
              stroke="var(--paper)"
              strokeWidth="1.8"
            >
              <title>{items[i].title + " " + ys[i]}</title>
            </circle>
          ))}
        </svg>
      </div>
      <div className={radar ? "fx-legend" : "fx-actions"}>
        {items.map((r, i) => (
          <button key={i} aria-pressed={i === active} onClick={() => select(i)}>
            {r.title}{" "}
            <b>
              {kind === "scatter" ? xs[i] + ", " : ""}
              {r.meta ?? ys[i]}
            </b>
          </button>
        ))}
      </div>
    </div>
  );
}
function Waterfall({ part: { items } }: Props) {
  const values = items.map((r) => numeric(r.meta));
  const sums = values.reduce<number[]>((all, n) => [...all, n + (all.at(-1) ?? 0)], [0]);
  const lo = Math.min(...sums),
    hi = Math.max(...sums),
    span = hi - lo || 1;
  return (
    <div className="fx-panel fx-stack">
      <div className="fx-actions">
        Net change<strong className="fx-number">{sums.at(-1)?.toLocaleString()}</strong>
      </div>
      <div className="fx-columns">
        {items.map((r, i) => (
          <div key={i}>
            <b>
              {values[i] > 0 ? "+" : ""}
              {values[i]}
            </b>
            <div>
              <i
                style={{
                  height: (Math.abs(values[i]) / span) * 100 + "%",
                  bottom: ((Math.min(sums[i], sums[i + 1]) - lo) / span) * 100 + "%",
                  background: values[i] < 0 ? "var(--ink)" : "var(--accent)",
                }}
              />
            </div>
            <small>{r.title}</small>
          </div>
        ))}
      </div>
    </div>
  );
}
function Heatmap({ part: { items } }: Props) {
  const { active, select } = usePick(items.length);
  const values = items.map((r) => Math.max(numeric(r.meta), 0));
  const top = Math.max(1, ...values);
  return (
    <div className="fx-panel fx-stack">
      <div className="fx-row">
        <strong>{items[active].title}</strong>
        <output>{values[active].toLocaleString()}</output>
      </div>
      <div className="fx-heat">
        {items.map((r, i) => (
          <button
            key={i}
            aria-label={r.title + " " + values[i]}
            aria-pressed={i === active}
            onClick={() => select(i)}
            style={{
              backgroundColor: `color-mix(in srgb,var(--accent) ${8 + (92 * values[i]) / top}%,var(--paper))`,
            }}
          />
        ))}
      </div>
      <div className="fx-row">
        <small>Low · 0</small>
        <small>Total · {values.reduce((a, b) => a + b, 0).toLocaleString()}</small>
        <small>High · {top}</small>
      </div>
    </div>
  );
}

export default function Charts(props: Props) {
  const { items, kind } = props.part;
  const [reverse, sort] = useState(false);
  switch (kind) {
    case "calendar":
      return <Calendar {...props} />;
    case "scoreboard":
      return <Score {...props} />;
    case "gauge":
    case "donut":
      return <Ring {...props} />;
    case "heatmap":
      return <Heatmap {...props} />;
    case "radar":
    case "trend":
    case "scatter":
      return <Plot {...props} />;
    case "waterfall":
      return <Waterfall {...props} />;
  }
  const list = items.map((r) => ({ ...r, value: numeric(r.meta) }));
  if (kind === "ranking") list.sort((a, b) => (a.value - b.value) * (reverse ? 1 : -1));
  const max = kind === "progress" ? 100 : Math.max(1, ...list.map((r) => r.value));
  return (
    <div className="fx-stack">
      {kind === "ranking" && (
        <div className="fx-actions">
          <button onClick={() => sort((r) => !r)}>
            <ArrowDownUp size={16} />
            {reverse ? "Lowest first" : "Highest first"}
          </button>
        </div>
      )}
      {list.map((r, i) => (
        <div className="fx-stack" key={i}>
          <div className="fx-row">
            <b>
              {kind === "ranking" ? i + 1 + ". " : ""}
              {r.title}
            </b>
            <span>
              {r.meta ?? r.value}
              {kind === "progress" && !r.meta?.includes("%") && "%"}
            </span>
          </div>
          {kind === "funnel" ? (
            <div className="fx-funnel" style={{ width: limit((r.value / max) * 100) + "%" }} />
          ) : (
            <Bar percent={(r.value / max) * 100} />
          )}
        </div>
      ))}
    </div>
  );
}
