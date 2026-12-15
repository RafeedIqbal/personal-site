import { useState, type ReactNode } from "react";
import { Table2, ChartNoAxesColumn } from "lucide-react";
import type { plots } from "@/lib/fluid/sets/plots";
import { bins, extent, flowBands, quartiles, sum, tileAreas, units100 } from "@/lib/fluid/series";
import { limit, numeric, usePick } from "../extra/common";
import { collection, Slider, type ViewProps } from "./common";
import { point, polar, spread, sweep } from "./geometry";
import "./Plots.css";

const wash = (i: number) =>
  "color-mix(in srgb,var(--strong) " +
  [75, 25, 48, 92, 55, 32, 70][i % 7] +
  "%," +
  ["var(--ink)", "var(--paper)", "var(--ink)", "var(--paper)"][i % 4] +
  ")";
const round = (x: number) => Number(x.toFixed(2));
const positive = (v: number) => Math.max(0, v);
const numbers = (text = "") =>
  text
    .split(/[\s,]+/)
    .filter((s) => s && Number.isFinite(Number(s)))
    .slice(0, 120)
    .map((s) => numeric(s));
const read = ({ part }: ViewProps) =>
  part.items.map((p) => ({
    name: p.title,
    a: numeric(p.tag),
    b: numeric(p.meta),
    c: numeric(p.text),
    series: numbers(p.text),
  }));
type Datum = { name: string; value: string };
function Chart({
  part,
  mode,
  index,
  rows,
  children,
  control,
  square = false,
  wide = false,
}: ViewProps & {
  rows: Datum[];
  control?: ReactNode;
  square?: boolean;
  wide?: boolean;
  children: (selected: number, choose: (n: number) => void) => ReactNode;
}) {
  const [table, set] = useState(false);
  const { active, select } = usePick(rows.length);
  const entry = rows[active];
  return (
    <div className={"fg-chart fg-" + mode + " fa-stack"} data-layout={index}>
      <div className="fa-spread">
        <div className="fg-current fa-grow" role="status">
          <span>{entry?.name}</span>
          <strong>{entry?.value}</strong>
        </div>
        <button className="fa-key" onClick={() => set(!table)}>
          {table ? (
            <>
              <ChartNoAxesColumn size={16} />
              Chart
            </>
          ) : (
            <>
              <Table2 size={16} />
              Data
            </>
          )}
        </button>
      </div>
      {control}
      {table ? (
        <div className="fg-data-rows">
          {rows.map((p, i) => (
            <button key={i} aria-pressed={active === i} onClick={() => select(i)}>
              <span>{p.name}</span>
              <b>{p.value}</b>
            </button>
          ))}
        </div>
      ) : (
        <div className={"fg-stage " + (wide ? "fg-wide" : square ? "fg-square" : "")}>
          <div
            className="fg-visual"
            role="img"
            aria-label={part.title + " · " + mode + ". Choose a category to inspect its value."}
          >
            {children(active, select)}
          </div>
          <div className="fg-key" role="group" aria-label="Inspect values">
            {rows.map((p, i) => (
              <button key={i} aria-pressed={i === active} onClick={() => select(i)}>
                <i style={{ background: wash(i) }} />
                <span>{p.name}</span>
                {index === 2 && <b>{p.value}</b>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
const qty = (p: ViewProps) => read(p).map((row) => positive(row.b));
const simple = (p: ViewProps, data = qty(p)) =>
  data.map((v, i) => ({ name: p.part.items[i].title, value: String(v) }));
function Treemap(props: ViewProps) {
  const data = qty(props);
  const boxes = tileAreas(data, 500, 310, props.index);
  return (
    <Chart
      {...props}
      rows={simple(props).map((r, i) => ({
        ...r,
        value: r.value + " · " + (sum(data) ? round((data[i] * 100) / sum(data)) : 0) + "%",
      }))}
    >
      {(active, choose) =>
        !boxes.length ? (
          <p>No positive values</p>
        ) : (
          <svg viewBox="0 0 500 310">
            {boxes.map(({ x, y, w, h, id }) => (
              <g key={id} onPointerUp={() => choose(id)}>
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill={wash(id)}
                  stroke="var(--paper)"
                  strokeWidth="2"
                  opacity={active === id ? 1 : 0.7}
                />
                {active === id && (
                  <rect
                    x={x + 3}
                    y={y + 3}
                    width={positive(w - 6)}
                    height={positive(h - 6)}
                    fill="none"
                    stroke="var(--paper)"
                    strokeWidth="2"
                  />
                )}
                {w > 51 && h > 32 && (
                  <g>
                    <rect x={x + 7} y={y + 7} width="36" height="21" fill="var(--paper)" rx="3" />
                    <text x={x + 25} y={y + 22}>
                      {id + 1}
                    </text>
                  </g>
                )}
              </g>
            ))}
          </svg>
        )
      }
    </Chart>
  );
}
function Waffle(props: ViewProps) {
  const values = qty(props);
  const dots = units100(values);
  const index = props.index;
  return (
    <Chart
      {...props}
      square
      rows={simple(props).map((r, i) => ({
        ...r,
        value: r.value + " · " + round((100 * values[i]) / (sum(values) || 1)) + "%",
      }))}
    >
      {(active, choose) =>
        dots.length ? (
          <svg viewBox="0 0 300 300">
            {dots.map((n, i) => (
              <g
                key={i}
                onPointerUp={() => choose(n)}
                fill={wash(n)}
                opacity={n === active ? 1 : 0.48}
                transform={"translate(" + (i % 10) * 30 + " " + Math.floor(i / 10) * 30 + ")"}
              >
                {index === 2 ? (
                  <>
                    <circle cx="15" cy="6" r="4.4" />
                    <path d="M13 12h4q6 0 6 6v4h-4v6h-8v-6H7v-4q0-6 6-6" />
                  </>
                ) : index === 1 ? (
                  <circle cx="15" cy="15" r="12" />
                ) : (
                  <rect x="1.5" y="1.5" width="27" height="27" rx="3" />
                )}
              </g>
            ))}
          </svg>
        ) : (
          <p>No positive values</p>
        )
      }
    </Chart>
  );
}
function Slope(props: ViewProps) {
  const data = read(props),
    scale = extent(data.flatMap((p) => [p.a, p.b]));
  const y = (v: number) => 270 - 240 * scale.position(v);
  return (
    <Chart
      {...props}
      rows={data.map(({ name, a, b }) => ({
        name,
        value: a + " → " + b + " (" + (b >= a ? "+" : "") + round(b - a) + ")",
      }))}
    >
      {(active, choose) => (
        <svg viewBox="0 0 500 300">
          <path d="M70 15V285M430 15V285" stroke="var(--field)" />
          {data
            .map(({ a, b }, i) => ({ a, b, i }))
            .sort((a, b) => Number(a.i === active) - Number(b.i === active))
            .map(({ a, b, i }) => (
              <g key={i} onPointerUp={() => choose(i)} opacity={i === active ? 1 : 0.45}>
                <path
                  d={
                    "M70 " +
                    y(a) +
                    (props.index === 1 ? "C250 " + y(a) + " 250 " + y(b) + " 430 " + y(b) : "L430 " + y(b))
                  }
                  stroke={wash(i)}
                  strokeWidth={props.index === 2 ? 18 : i === active ? 6 : 3}
                  fill="none"
                />
                <circle cx="70" cy={y(a)} r="7" fill={wash(i)} />
                <circle cx="430" cy={y(b)} r="7" fill={wash(i)} />
                {active === i && (
                  <>
                    <text x="31" y={y(a) + 4}>
                      {a}
                    </text>
                    <text x="468" y={y(b) + 4}>
                      {b}
                    </text>
                  </>
                )}
              </g>
            ))}
        </svg>
      )}
    </Chart>
  );
}
function Stacks(props: ViewProps) {
  const data = read(props).map(({ a, b, c, name }) => ({ name, v: [a, b, c].map(positive) }));
  const max = Math.max(...data.map((d) => sum(d.v)), 1);
  const column = props.index === 1;
  return (
    <Chart
      {...props}
      rows={data.map(({ name, v }) => ({ name, value: v.join(" + ") + " = " + round(sum(v)) }))}
    >
      {(active, choose) => (
        <svg viewBox="0 0 500 300">
          {data.map(({ v }, i) => {
            const full = props.index === 2 ? sum(v) || 1 : max;
            const span = (column ? 480 : 280) / data.length;
            return (
              <g key={i} opacity={i === active ? 1 : 0.6} onPointerUp={() => choose(i)}>
                {v.map((n, j) => {
                  const start = sum(v.slice(0, j)) / full,
                    end = start + n / full;
                  return (
                    <rect
                      key={j}
                      x={column ? 10 + (i + 0.11) * span : 10 + start * 480}
                      y={column ? 290 - end * 280 : 10 + (i + 0.11) * span}
                      width={column ? span * 0.78 : (n / full) * 480}
                      height={column ? (n / full) * 280 : span * 0.78}
                      rx="1"
                      stroke="var(--paper)"
                      fill={["var(--strong)", "var(--field)", "var(--ink)"][j]}
                    />
                  );
                })}
              </g>
            );
          })}
        </svg>
      )}
    </Chart>
  );
}
function Histogram(props: ViewProps) {
  const [count, set] = useState(6);
  const data = bins(
    read(props).map((row) => row.b),
    count,
  );
  const max = Math.max(1, ...data.map((row) => row.count));
  const step = 470 / data.length;
  return (
    <Chart
      {...props}
      rows={data.map(({ from, to, count }, i) => ({
        name: round(from) + (from !== to ? (i === data.length - 1 ? " – " : " to <") + round(to) : ""),
        value: count + " observations",
      }))}
      control={<Slider name="Bins" min={2} max={12} value={count} set={set} />}
    >
      {(active, choose) => (
        <svg viewBox="0 0 500 300">
          {data.map((r, i) => {
            const x = 15 + i * step,
              h = (248 * r.count) / max;
            return (
              <g key={i} onPointerUp={() => choose(i)} fill={active === i ? "var(--strong)" : "var(--field)"}>
                {props.index === 2 ? (
                  Array.from({ length: r.count }, (_, j) => (
                    <circle
                      cx={x + step / 2}
                      cy={280 - ((j + 0.5) * 248) / max}
                      r={Math.min(step * 0.4, 100 / max, 18)}
                      key={j}
                    />
                  ))
                ) : props.index === 1 ? (
                  <path
                    d={"M" + x + " 280v-" + h + "h" + step + "v" + h}
                    fill="var(--wash)"
                    stroke={wash(i)}
                    strokeWidth="3"
                  />
                ) : (
                  <rect x={x + 1} y={280 - h} width={step - 2} height={h} />
                )}
                <text x={x + step / 2} y={270 - h}>
                  {r.count}
                </text>
              </g>
            );
          })}
          <path d="M12 281H488" stroke="var(--field)" />
        </svg>
      )}
    </Chart>
  );
}
function Bubbles(props: ViewProps) {
  const data = read(props),
    scale = extent(data.map((r) => r.a)),
    max = Math.max(1, ...qty(props));
  return (
    <Chart
      {...props}
      rows={data.map(({ name, a, b }) => ({ name, value: "Position " + a + " · Size " + positive(b) }))}
    >
      {(active, choose) => (
        <svg viewBox="0 0 500 310">
          {data.map(({ a, b }, i) => {
            const r =
              Math.sqrt(positive(b) / max) * (props.index === 0 ? 46 : Math.min(35, 172 / data.length));
            const x = 54 + 392 * scale.position(a);
            const y =
              props.index === 0
                ? 53 + spread(i, data.length, 202)
                : props.index === 1
                  ? 30 + spread(i, data.length, 250)
                  : 155;
            return (
              <g key={i} onPointerUp={() => choose(i)}>
                {props.index === 1 && <path d={"M15 " + y + "H" + x} stroke={wash(i)} strokeWidth="3" />}
                {props.index === 2 && <path d={"M" + x + " 80V230"} stroke="var(--rule)" />}
                <circle cx={x} cy={y} r={r} opacity={i === active ? 1 : 0.65} fill={wash(i)} />
                {active === i && (
                  <circle cx={x} cy={y} r={r + 4} stroke="var(--ink)" strokeWidth="2" fill="none" />
                )}
              </g>
            );
          })}
        </svg>
      )}
    </Chart>
  );
}
function Sparks(props: ViewProps) {
  const data = read(props);
  return (
    <Chart
      {...props}
      wide
      rows={data.map(({ name, series }) => ({ name, value: series.join(" → ") || "No data" }))}
    >
      {(active, choose) => (
        <div className={"fg-mini fg-mini-" + props.index}>
          {data.map(({ name, series }, i) => {
            const scale = extent(series);
            const pts = series.map(
              (v, j) => 4 + spread(j, series.length, 192) + "," + (55 - 50 * scale.position(v)),
            );
            return (
              <div key={i} data-selected={active === i} onPointerUp={() => choose(i)}>
                <span>{name}</span>
                {pts.length ? (
                  <svg viewBox="0 0 200 60" preserveAspectRatio={props.index === 2 ? "none" : undefined}>
                    {props.index === 2 && (
                      <polygon points={"4,60 " + pts.join(" ") + " 196,60"} fill="var(--wash)" />
                    )}
                    <polyline points={pts.join(" ")} fill="none" stroke={wash(i)} strokeWidth="3" />
                    <circle
                      cx={4 + spread(pts.length - 1, pts.length, 192)}
                      cy={55 - 50 * scale.position(series.at(-1)!)}
                      r="4"
                      fill="var(--strong)"
                    />
                  </svg>
                ) : (
                  "—"
                )}
                <b>{series.at(-1)}</b>
              </div>
            );
          })}
        </div>
      )}
    </Chart>
  );
}
function BoxPlot(props: ViewProps) {
  const data = read(props);
  const x = (scale: ReturnType<typeof extent>, v: number) => 17 + scale.position(v) * 466;
  const scale = extent(data.flatMap((d) => d.series));
  const sets = data.map((row) => quartiles(row.series));
  const h = Math.min(28, 200 / data.length);
  return (
    <Chart
      {...props}
      rows={data.map(({ name }, i) => ({
        name,
        value: sets[i].length
          ? "Min · Q1 · Median · Q3 · Max — " + sets[i].map(round).join(" / ")
          : "No data",
      }))}
    >
      {(active, choose) => (
        <svg viewBox="0 0 500 300">
          {sets.map((set, i) => {
            if (!set.length) return null;
            const [low, a, mid, b, high] = set.map((v) => x(scale, v));
            const y = 24 + spread(i, data.length, 252);
            return (
              <g
                key={i}
                transform={"translate(0 " + y + ")"}
                onPointerUp={() => choose(i)}
                opacity={active === i ? 1 : 0.58}
              >
                <path
                  d={"M" + low + " 0H" + high}
                  stroke={wash(i)}
                  strokeWidth={props.index === 1 ? Math.min(h, 10) : 2}
                />
                {props.index === 0 && (
                  <path
                    d={
                      "M" +
                      low +
                      " -" +
                      h / 3 +
                      "v" +
                      (h * 2) / 3 +
                      "M" +
                      high +
                      " -" +
                      h / 3 +
                      "v" +
                      (h * 2) / 3
                    }
                    stroke={wash(i)}
                    strokeWidth="3"
                  />
                )}
                {props.index === 2 ? (
                  set.map((v, n) => (
                    <circle
                      key={n}
                      cx={x(scale, v)}
                      r={Math.min(h / 2, n === 2 ? 12 : 7)}
                      fill={n === 2 ? "var(--ink)" : wash(i)}
                    />
                  ))
                ) : (
                  <>
                    <rect
                      x={a}
                      y={-h / 2}
                      width={b - a}
                      height={h}
                      fill="var(--wash)"
                      stroke={wash(i)}
                      rx={props.index === 1 ? h / 2 : 0}
                    />
                    <path d={"M" + mid + " -" + h / 2 + "v" + h} stroke="var(--ink)" strokeWidth="3" />
                  </>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </Chart>
  );
}

function Flow(props: ViewProps) {
  const rows = props.part.items.map((p) => ({
    from: p.title,
    to: p.tag || "Other",
    weight: positive(numeric(p.meta)),
  }));
  const bands = flowBands(rows, 268);
  return (
    <Chart
      {...props}
      rows={rows.map(({ from, to, weight }) => ({ name: from + " → " + to, value: String(weight) }))}
    >
      {(active, choose) => (
        <svg viewBox="0 0 500 300">
          {bands.map(({ left, right, width }, i) => {
            if (width <= 0) return null;
            const l = left + 16,
              r = right + 16;
            const path = [
              "C225 " + l + " 275 " + r + " 470 " + r,
              "L250 " + l + " V" + r + "H470",
              "L470 " + r,
            ][props.index];
            return (
              <g key={i} onPointerUp={() => choose(i)} opacity={active === i ? 1 : 0.54}>
                <rect x="17" y={l - width / 2} width="13" height={width} fill="var(--ink)" />
                <path
                  d={"M30 " + l + path}
                  stroke={wash(i)}
                  strokeWidth={width}
                  strokeLinejoin="round"
                  fill="none"
                />
                <rect x="470" y={r - width / 2} width="13" height={width} fill="var(--ink)" />
              </g>
            );
          })}
        </svg>
      )}
    </Chart>
  );
}
function Rose(props: ViewProps) {
  const data = qty(props),
    step = 360 / data.length,
    top = Math.max(1, ...data);
  return (
    <Chart {...props} square rows={simple(props)}>
      {(active, choose) => (
        <svg viewBox="0 0 300 300">
          {[30, 60, 90, 120].map((r) => (
            <circle cx="150" cy="150" r={r} key={r} stroke="var(--rule)" fill="none" />
          ))}
          {data.map((n, i) => {
            const a = step * i,
              gap = Math.min(178, step * 0.46),
              radius = 126 * Math.sqrt(n / top);
            return (
              <g key={i} onPointerUp={() => choose(i)} opacity={active === i ? 1 : 0.7}>
                {props.index === 2 ? (
                  <path
                    d={"M150 150 L" + point(a, radius)}
                    stroke={wash(i)}
                    strokeWidth={Math.min(16, 176 / data.length)}
                    strokeLinecap="round"
                  />
                ) : (
                  <path
                    d={
                      props.index === 1
                        ? "M150 150L" +
                          point(a - gap, Math.max(0, radius * 0.7)) +
                          "L" +
                          point(a, radius) +
                          "Z"
                        : sweep(a - gap, a + gap, radius) + "L150 150Z"
                    }
                    fill={wash(i)}
                  />
                )}
                {data.length <= 18 && (
                  <text {...polar(a, 138)} dy="5">
                    {i + 1}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </Chart>
  );
}
function Bullet(props: ViewProps) {
  const data = read(props).map(({ name, a, b }) => ({ name, target: positive(a), actual: positive(b) }));
  const max = Math.max(1, ...data.flatMap((d) => [d.target, d.actual]));
  const h = 270 / data.length;
  return (
    <Chart
      {...props}
      rows={data.map((d) => ({ name: d.name, value: d.actual + " of " + d.target + " target" }))}
    >
      {(active, choose) => (
        <svg viewBox="0 0 500 300">
          {data.map(({ target, actual }, i) => {
            const x = (target / max) * 458,
              y = (actual / max) * 458;
            return (
              <g
                key={i}
                transform={"translate(20 " + (15 + (i + 0.5) * h) + ")"}
                onPointerUp={() => choose(i)}
                opacity={i === active ? 1 : 0.64}
              >
                <path d="M0 0H458" stroke="var(--wash)" strokeWidth={Math.min(h * 0.74, 34)} />
                <path
                  d={"M0 0H" + y}
                  stroke={wash(i)}
                  strokeWidth={Math.min(h * (props.index ? 0.13 : 0.36), 17)}
                />
                <path
                  d={"M" + x + " -" + Math.min(18, h * 0.44) + "V" + Math.min(18, h * 0.44)}
                  stroke="var(--ink)"
                  strokeWidth="3"
                />
                {props.index === 1 && (
                  <circle
                    cx={y}
                    r={Math.min(11, h * 0.39)}
                    fill={wash(i)}
                    stroke="var(--paper)"
                    strokeWidth="2"
                  />
                )}
                {props.index === 2 && (
                  <path d={"M" + y + " 5v-18l15 4-15 6"} fill={wash(i)} stroke={wash(i)} strokeWidth="2" />
                )}
              </g>
            );
          })}
        </svg>
      )}
    </Chart>
  );
}
function Pyramid(props: ViewProps) {
  const data = read(props),
    max = Math.max(1, ...data.flatMap((r) => [r.a, r.b]));
  const h = 266 / data.length;
  return (
    <Chart
      {...props}
      rows={data.map(({ name, a, b }) => ({ name, value: positive(a) + " vs " + positive(b) }))}
    >
      {(active, choose) => (
        <svg viewBox="0 0 500 300">
          <path d="M250 6V294" stroke="var(--rule)" />
          {data.map(({ a, b }, i) => {
            const mid = 17 + (i + 0.5) * h;
            const x = (positive(a) * 217) / max,
              y = (positive(b) * 217) / max;
            return (
              <g key={i} opacity={active === i ? 1 : 0.55} onPointerUp={() => choose(i)}>
                {props.index === 2 ? (
                  <>
                    <path
                      d={"M" + (245 - x) + " " + mid + "H" + (255 + y)}
                      stroke="var(--ink)"
                      strokeWidth="3"
                    />
                    <circle cx={245 - x} cy={mid} r={Math.min(9, h / 2)} fill="var(--ink)" />
                    <circle cx={255 + y} cy={mid} r={Math.min(9, h / 2)} fill="var(--strong)" />
                  </>
                ) : (
                  <>
                    <rect
                      x={245 - x}
                      y={mid - h * 0.4}
                      height={h * 0.8}
                      width={x}
                      rx={props.index === 1 ? h / 2 : 1}
                      fill="var(--ink)"
                    />
                    <rect
                      x="255"
                      y={mid - h * 0.4}
                      width={y}
                      height={h * 0.8}
                      rx={props.index === 1 ? h / 2 : 1}
                      fill="var(--strong)"
                    />
                  </>
                )}
                {props.index === 1 && (
                  <circle
                    cx="250"
                    cy={mid}
                    r={Math.min(h * 0.32, 13)}
                    fill="var(--paper)"
                    stroke="var(--field)"
                  />
                )}
              </g>
            );
          })}
        </svg>
      )}
    </Chart>
  );
}
function Lollipops(props: ViewProps) {
  const data = read(props).map((p) => p.b);
  const scale = extent([0, ...data]);
  const h = props.index === 1;
  const down = props.index === 2;
  const start = h
    ? 25 + 450 * scale.position(0)
    : down
      ? 25 + 250 * scale.position(0)
      : 275 - 250 * scale.position(0);
  return (
    <Chart {...props} rows={simple(props, data)}>
      {(active, choose) => (
        <svg viewBox="0 0 500 300">
          {data.map((value, i) => {
            const n = scale.position(value);
            const x = 25 + (h ? 450 * n : spread(i, data.length, 450)),
              y = 25 + (h ? spread(i, data.length, 250) : 250 * (down ? n : 1 - n));
            const size = Math.min(active === i ? 18 : 12, (h ? 104 : 180) / data.length);
            return (
              <g key={i} onPointerUp={() => choose(i)}>
                <path
                  d={"M" + (h ? start : x) + " " + (h ? y : start) + "L" + x + " " + y}
                  stroke={wash(i)}
                  strokeWidth={active === i ? 5 : 2}
                />
                <circle
                  cx={x}
                  cy={y}
                  r={size}
                  fill={active === i ? wash(i) : "var(--paper)"}
                  stroke={wash(i)}
                  strokeWidth="4"
                />
              </g>
            );
          })}
        </svg>
      )}
    </Chart>
  );
}
function Rings(props: ViewProps) {
  const data = qty(props).map((n) => limit(n));
  const span = props.index === 2 ? 268 : props.index === 1 ? 180 : 359.999;
  const start = props.index === 0 ? 0 : -span / 2 + 180;
  const step = 110 / data.length;
  return (
    <Chart {...props} square rows={simple(props, data).map((r) => ({ ...r, value: r.value + "%" }))}>
      {(active, choose) => (
        <svg viewBox="0 0 300 300">
          {data.map((v, i) => {
            const radius = 131 - (i + 0.5) * step;
            return (
              <g
                key={i}
                transform={
                  props.index === 0
                    ? "rotate(0 150 150)"
                    : props.index === 1
                      ? "rotate(90 150 150)"
                      : "rotate(180 150 150)"
                }
                strokeLinecap={props.index === 2 ? "round" : "butt"}
                fill="none"
                strokeWidth={step * 0.78}
                onPointerUp={() => choose(i)}
              >
                <path d={sweep(start, start + span, radius)} stroke="var(--wash)" />
                {v > 0 && (
                  <path
                    d={sweep(start, start + (v * span) / 100, radius)}
                    stroke={wash(i)}
                    opacity={i === active ? 1 : 0.72}
                  />
                )}
              </g>
            );
          })}
          <text x={props.index === 1 ? 213 : 150} y={props.index === 2 ? 197 : 154}>
            {data[active]}%
          </text>
        </svg>
      )}
    </Chart>
  );
}
function Gantt({ index, ...rest }: ViewProps) {
  const data = read({ ...rest, index }).map(({ a, b, name }) => ({
    name,
    at: Math.max(1, Math.floor(a)),
    length: Math.max(1, Math.floor(b)),
  }));
  const max = Math.max(...data.map(({ at, length }) => at + length - 1));
  const [day, set] = useState(3);
  const now = limit(day, 1, max);
  const current = data.filter((p) => now >= p.at && now < p.at + p.length).map((p) => p.name);
  const h = 260 / data.length;
  return (
    <Chart
      {...rest}
      index={index}
      rows={data.map((p) => ({ name: p.name, value: "Day " + p.at + " – " + (p.at + p.length - 1) }))}
      control={
        <div className="fa-flex">
          <Slider name="Day" value={now} set={set} min={1} max={max} />
          <span className="fa-grow">{current.join(" · ") || "No active jobs"}</span>
        </div>
      }
    >
      {(active, choose) => (
        <svg viewBox="0 0 500 300">
          {max <= 50 &&
            Array.from({ length: max + 1 }, (_, i) => (
              <path d={"M" + (10 + (i * 480) / max) + " 10V290"} key={i} stroke="var(--rule)" />
            ))}
          {data.map(({ at, length }, i) => {
            const x = 10 + (480 * (at - 1)) / max,
              w = (480 * length) / max,
              y = 20 + h * (i + 0.5);
            return (
              <g key={i} onPointerUp={() => choose(i)} opacity={i === active ? 1 : 0.6}>
                {index === 1 && (
                  <>
                    <path
                      d={"M10 " + y + "H" + x}
                      stroke="var(--field)"
                      strokeDasharray="3 2"
                      strokeWidth="3"
                    />
                    {i > 0 && (
                      <path
                        d={
                          "M" +
                          (10 + (480 * (data[i - 1].at + data[i - 1].length - 1)) / max) +
                          " " +
                          (y - h) +
                          " V" +
                          (y - h / 2) +
                          " H" +
                          x +
                          " V" +
                          y
                        }
                        stroke="var(--ink)"
                        strokeWidth="2"
                        fill="none"
                      />
                    )}
                  </>
                )}
                <rect
                  x={x}
                  y={y - (index === 2 ? 2 : index === 1 ? h * 0.15 : h * 0.31)}
                  width={w}
                  height={index === 2 ? 4 : index === 1 ? h * 0.3 : h * 0.62}
                  rx={index === 1 ? 0 : 7}
                  fill={wash(i)}
                />
                {index === 2 && <path d={"M" + (x + w) + " " + (y - 9) + "l9 9-9 9-9-9z"} fill={wash(i)} />}
              </g>
            );
          })}
          <path d={"M" + (10 + (480 * (now - 0.5)) / max) + " 6V294"} stroke="var(--ink)" strokeWidth="2" />
        </svg>
      )}
    </Chart>
  );
}
function Matrix(props: ViewProps) {
  const [threshold, set] = useState(50);
  const data = read(props).map(({ a, b, name }) => ({ name, x: limit(a), y: limit(b) }));
  const split = threshold * 2.52;
  return (
    <Chart
      {...props}
      square
      rows={data.map(({ name, x, y }) => ({
        name,
        value:
          "Effort " +
          x +
          " · Impact " +
          y +
          " · " +
          (y >= threshold
            ? x < threshold
              ? "Quick win"
              : "Major project"
            : x < threshold
              ? "Small task"
              : "Defer"),
      }))}
      control={<Slider name="High threshold" value={threshold} set={set} min={10} max={90} />}
    >
      {(active, choose) => (
        <svg viewBox="0 0 300 300">
          {props.index === 0 && (
            <>
              <rect x="24" y="24" width={split} height={252 - split} fill="var(--wash)" />
              <rect x={24 + split} y={276 - split} width={252 - split} height={split} fill="var(--soft)" />
            </>
          )}
          {props.index === 2 &&
            Array.from({ length: 11 }, (_, i) => (
              <path
                key={i}
                d={"M24 " + (24 + i * 25.2) + "H276 M" + (24 + i * 25.2) + " 24V276"}
                stroke="var(--rule)"
                fill="none"
              />
            ))}
          <path
            d={"M" + (24 + split) + " 24V276 M24 " + (276 - split) + "H276"}
            stroke="var(--field)"
            strokeDasharray="5 4"
          />
          <text x="150" y="296">
            Effort →
          </text>
          <text transform="translate(12 150) rotate(-90)">Impact →</text>
          {data.map(({ x, y }, i) => (
            <g
              key={i}
              onPointerUp={() => choose(i)}
              transform={"translate(" + (24 + x * 2.52) + " " + (276 - y * 2.52) + ")"}
            >
              {props.index === 2 ? (
                <rect x="-8" y="-8" width="16" height="16" fill={wash(i)} />
              ) : (
                <circle r={props.index === 0 ? 7 : 6 + y * 0.105} fill={wash(i)} />
              )}
              {active === i && (
                <circle r={props.index === 1 ? 18 : 12} fill="none" stroke="var(--ink)" strokeWidth="2" />
              )}
            </g>
          ))}
        </svg>
      )}
    </Chart>
  );
}

export default collection<keyof typeof plots>({
  treemap: Treemap,
  waffle: Waffle,
  slopechart: Slope,
  stackbars: Stacks,
  histogram: Histogram,
  bubbleplot: Bubbles,
  sparks: Sparks,
  boxplot: BoxPlot,
  flowchart: Flow,
  roseplot: Rose,
  bulletgraph: Bullet,
  pyramid: Pyramid,
  lollipop: Lollipops,
  ringseries: Rings,
  timetable: Gantt,
  matrixplot: Matrix,
});
