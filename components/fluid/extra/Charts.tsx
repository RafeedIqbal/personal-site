import { metricLabel } from "@/lib/fluid/metrics";
import { useRowFields, useRowIndex } from "../RowState";
import { useState } from "react";
import { ArrowDownUp, ChevronLeft, ChevronRight } from "lucide-react";
import { type Props, usePick, Stepper, limit, numeric, Bar } from "./common";

function Score({ part }: Props) {
  const { items } = part;
  const [changed, set] = useRowFields<{ source?: string; points: number }>(part, "score");
  const score = items
    .slice(0, 2)
    .map((r, i) =>
      changed[i] && changed[i].source === r.meta ? changed[i].points : limit(numeric(r.meta), 0, 999),
    );
  return (
    <div className="fx-score fx-panel">
      {items.slice(0, 2).map((r, i) => (
        <div key={i}>
          <h3>{r.title}</h3>
          <Stepper
            value={score[i]}
            name={r.title + " score"}
            onValue={(v) => set({ ...changed, [i]: { source: r.meta, points: v } })}
            max={999}
          />
        </div>
      ))}
      <button className="fd-secondary" onClick={() => set({})}>
        Reset score
      </button>
    </div>
  );
}
function Calendar({
  part: {
    items,
    settings: { variant },
  },
}: Props) {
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
  const inMonth = Array.from({ length: days }, (_, i) => i + 1).filter((day) => events(day).length);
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
        {variant === "agenda" ? (
          <div className="fv-agenda">
            <label>
              Day{" "}
              <select value={selected} onChange={(event) => pick(Number(event.target.value))}>
                {Array.from({ length: days }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {format(i + 1)}
                  </option>
                ))}
              </select>
            </label>
            {Array.from({ length: days }, (_, i) =>
              events(i + 1).length > 0 ? (
                <button type="button" key={i} onClick={() => pick(i + 1)} aria-pressed={selected === i + 1}>
                  <strong>{String(i + 1).padStart(2, "0")}</strong>{" "}
                  {events(i + 1)
                    .map((r) => r.title)
                    .join(" · ")}
                </button>
              ) : null,
            )}
          </div>
        ) : (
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
                aria-label={
                  new Date(year, m, i + 1).toLocaleDateString("en-GB", { dateStyle: "long" }) +
                  (events(i + 1).length ? " with events" : "")
                }
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="fx-panel fx-stack" aria-live="polite">
        <strong>
          <time dateTime={format(selected)}>
            {new Date(year, m, selected).toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </time>
        </strong>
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
        {variant !== "agenda" && inMonth.length > 0 && (
          <div className="fd-month-events">
            <small>Events this month</small>
            {inMonth.map((day) => (
              <button type="button" key={day} aria-pressed={day === selected} onClick={() => pick(day)}>
                <span>{String(day).padStart(2, "0")}</span>
                {events(day)
                  .map((r) => r.title)
                  .join(" · ")}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
function Ring({
  part: {
    kind,
    items,
    title,
    settings: { variant },
  },
}: Props) {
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
        {variant === "share" ? (
          <div className="fv-share">
            {values.map((v, k) => (
              <i
                key={k}
                style={{
                  width: (100 * v) / sum + "%",
                  background: paint(k),
                  height: k === i ? "100%" : "76%",
                }}
              />
            ))}
          </div>
        ) : variant === "battery" ? (
          <div className="fv-battery" aria-hidden>
            {Array.from({ length: 10 }, (_, j) => (
              <span key={j}>
                <i style={{ height: limit(t * 10 - j * 100) + "%" }} />
              </span>
            ))}
          </div>
        ) : variant === "needle" ? (
          <svg
            viewBox="0 0 120 76"
            className="fv-gauge"
            aria-label={items[i].title + " " + Math.round(t) + "%"}
            role="img"
          >
            <path d="M10 60 A50 50 0 0 1 110 60" fill="none" stroke="var(--rule)" strokeWidth="12" />
            <path
              d="M10 60 A50 50 0 0 1 110 60"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="12"
              pathLength="100"
              strokeDasharray={t + " 100"}
            />
            <path d="M6 60L60 56V64Z" fill="var(--ink)" transform={"rotate(" + t * 1.8 + " 60 60)"} />
            <circle cx="60" cy="60" r="7" fill="var(--ink)" />
          </svg>
        ) : (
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
                  r={variant === "slices" ? 27 : 46}
                  fill="none"
                  stroke={paint(k)}
                  strokeWidth={variant === "slices" ? (k === i ? 54 : 48) : k === i ? 22 : 15}
                  pathLength="100"
                  strokeDasharray={Math.max(0, (100 * n) / sum - 0.35) + " 100"}
                  strokeDashoffset={(-100 * values.slice(0, k).reduce((sum, v) => sum + v, 0)) / sum}
                />
              ))
            )}
          </svg>
        )}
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
function Plot({
  part: {
    items,
    kind,
    title,
    settings: { variant },
  },
}: Props) {
  const [pinned, select] = useRowIndex(-1);
  const [hovered, point] = useState<number>();
  const active = hovered !== undefined && hovered < items.length ? hovered : pinned;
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
  // Reserve the active point first. Leave crowded neighbors as dots so
  // any of them can still be reached using the labeled controls below.
  const labels = new Set<number>();
  if (variant === "labels") {
    if (active >= 0) labels.add(active);
    coords.forEach(([x, y], i) => {
      if (![...labels].some((j) => Math.abs(x - coords[j][0]) < 38 && Math.abs(y - coords[j][1]) < 36))
        labels.add(i);
    });
  }
  const polygon = (pairs: number[][]) => pairs.map((p) => p.join(",")).join(" ");
  const selected = items[active];
  function nearest(svg: SVGSVGElement, x: number, y: number) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return -1;
    const local = new DOMPoint(x, y).matrixTransform(matrix.inverse());
    // The horizontal position identifies a sample on a trend line.
    // Scatter and radar can have more than one point on the same vertical.
    let best = -1;
    let distance = Infinity;
    for (const [i, [cx, cy]] of coords.entries()) {
      const d = Math.hypot(cx - local.x, kind === "trend" ? 0 : cy - local.y);
      if (d < distance) {
        best = i;
        distance = d;
      }
    }
    return best;
  }
  const baseline = 218 - (194 * (0 - minY)) / (maxY - minY);
  return (
    <div className={"fx-panel fx-plot " + (radar ? "fx-graph" : "fx-stack")}>
      <div>
        <svg
          viewBox={radar ? "0 0 300 250" : "0 0 500 245"}
          role="img"
          aria-label={
            selected
              ? title + " · " + selected.title + " " + (selected.meta ?? ys[active])
              : title + " · " + items.length + " points"
          }
          onPointerLeave={() => point(undefined)}
          onPointerMove={(event) => {
            if (event.pointerType === "mouse")
              point(nearest(event.currentTarget, event.clientX, event.clientY));
          }}
          onClick={(event) => {
            point(undefined);
            select(nearest(event.currentTarget, event.clientX, event.clientY));
          }}
        >
          {radar && variant === "petal" ? (
            <>
              {[25, 50, 75, 100].map((r) => (
                <circle key={r} fill="none" stroke="var(--rule)" r={r} cx="150" cy="125" />
              ))}
              {ys.map((y, i) => {
                const radius = limit(y);
                return (
                  <ellipse
                    key={i}
                    cx="150"
                    cy={125 - radius / 2}
                    rx={Math.min(38, 240 / items.length, radius / 2)}
                    ry={radius / 2}
                    transform={"rotate(" + (i * 360) / items.length + " 150 125)"}
                    fill={i === active ? "var(--strong)" : "var(--accent)"}
                    opacity={i === active ? 0.9 : 0.42}
                  />
                );
              })}
            </>
          ) : radar ? (
            <>
              {[25, 50, 75, 100].map((n) =>
                variant === "compass" ? (
                  <circle
                    key={n}
                    cx="150"
                    cy="125"
                    r={n}
                    fill="none"
                    stroke="var(--field)"
                    strokeDasharray="3 4"
                  />
                ) : (
                  <polygon
                    fill="none"
                    stroke="var(--rule)"
                    key={n}
                    points={polygon(items.map((_, i) => radial(i, n)))}
                  />
                ),
              )}
              {coords.map((_, i) => (
                <path d={"M150 125L" + radial(i, 100).join(" ")} stroke="var(--rule)" key={i} />
              ))}
              {variant === "compass" ? (
                coords.map(([x, y], i) => (
                  <path
                    key={i}
                    stroke={active === i ? "var(--strong)" : "var(--accent)"}
                    strokeWidth={Math.min(11, 104 / items.length)}
                    d={"M150 125 L" + x + " " + y}
                  />
                ))
              ) : (
                <polygon
                  stroke="var(--accent)"
                  strokeWidth="2"
                  fill="var(--accent)"
                  fillOpacity=".22"
                  points={polygon(coords)}
                />
              )}
            </>
          ) : (
            <>
              {[24, 72, 120, 168, 218].map((y) => (
                <path key={y} stroke="var(--rule)" d={"M10 " + y + "H490"} />
              ))}
              {variant === "steps" && (
                <polyline
                  points={polygon(
                    points.flatMap(([x, y], i) =>
                      i
                        ? [
                            [x, points[i - 1][1]],
                            [x, y],
                          ]
                        : [[x, y]],
                    ),
                  )}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="5"
                />
              )}
              {(variant === "columns" || variant === "stems") &&
                points.map(([x, y], i) => (
                  <line
                    key={i}
                    x1={x}
                    x2={x}
                    y1={y}
                    y2={baseline}
                    stroke={i === active ? "var(--strong)" : "var(--accent)"}
                    strokeWidth={variant === "columns" ? Math.min(36, 344 / items.length) : 3}
                  />
                ))}
              {kind === "trend" && !["steps", "columns"].includes(variant || "") && (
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
              {active >= 0 && (
                <path d={"M" + points[active][0] + " 12V230"} stroke="var(--muted)" strokeDasharray="4 5" />
              )}
            </>
          )}
          {coords
            .map((xy, i) => ({ xy, i }))
            .sort(
              (a, b) =>
                Number(labels.has(a.i)) - Number(labels.has(b.i)) ||
                Number(a.i === active) - Number(b.i === active),
            )
            .map(({ xy: [x, y], i }) =>
              labels.has(i) ? (
                <g key={i}>
                  <rect
                    x={x - 17}
                    y={y - 16}
                    width="34"
                    height="32"
                    rx="7"
                    fill={i === active ? "var(--ink)" : "var(--wash)"}
                    stroke="var(--field)"
                  />
                  <text
                    textAnchor="middle"
                    x={x}
                    y={y + 5}
                    fontSize={15}
                    fill={i === active ? "var(--paper)" : "var(--ink)"}
                  >
                    {i + 1}
                  </text>
                </g>
              ) : (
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
              ),
            )}
        </svg>
      </div>
      <div className={radar ? "fx-legend" : "fx-actions"}>
        {items.map((r, i) => (
          <button
            key={i}
            aria-pressed={i === active}
            onFocus={() => {
              point(undefined);
              select(i);
            }}
            onClick={() => select(i)}
          >
            {variant === "labels" ? i + 1 + ". " : ""}
            {r.title}{" "}
            <b>
              {kind === "scatter" ? xs[i] + ", " : ""}
              {r.meta ? metricLabel(r.meta) : ys[i]}
            </b>
          </button>
        ))}
      </div>
    </div>
  );
}
function Waterfall({
  part: {
    items,
    settings: { variant },
  },
}: Props) {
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
      {variant === "ledger" ? (
        <ol className="fv-ledger">
          {items.map((r, i) => (
            <li key={i}>
              <span>{r.title}</span>
              <b>
                {values[i] > 0 ? "+" : ""}
                {values[i]}
              </b>
              <span>Total {sums[i + 1].toLocaleString()}</span>
            </li>
          ))}
        </ol>
      ) : variant === "stream" ? (
        <div className="fv-stream">
          {items.map((r, i) => (
            <div key={i}>
              <span>{r.title}</span>
              <div>
                <i
                  style={{
                    width: (100 * Math.abs(values[i])) / span + "%",
                    left: (100 * (Math.min(sums[i], sums[i + 1]) - lo)) / span + "%",
                    background: values[i] < 0 ? "var(--ink)" : "var(--accent)",
                  }}
                />
              </div>
              <strong>
                {values[i] > 0 ? "+" : ""}
                {values[i]}
              </strong>
            </div>
          ))}
        </div>
      ) : (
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
      )}
    </div>
  );
}
function Heatmap({
  part: {
    items,
    settings: { variant },
  },
}: Props) {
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
              backgroundImage:
                variant === "bars"
                  ? "linear-gradient(to top,var(--strong) " + (100 * values[i]) / top + "%,var(--paper) 0)"
                  : undefined,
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
  const {
    items,
    kind,
    settings: { variant },
  } = props.part;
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
          {variant === "rings" ? (
            <div
              className="fv-orb"
              style={{
                background: "conic-gradient(var(--strong) " + limit(r.value) + "%,var(--rule) 0)",
              }}
            >
              <b>{limit(r.value)}%</b>
            </div>
          ) : variant === "podium" || variant === "stacks" ? (
            <div className="fv-column">
              <i style={{ height: limit((100 * r.value) / max) + "%" }} />
            </div>
          ) : kind === "funnel" ? (
            <div className="fx-funnel" style={{ width: limit((r.value / max) * 100) + "%" }} />
          ) : (
            <Bar percent={(r.value / max) * 100} />
          )}
        </div>
      ))}
    </div>
  );
}
