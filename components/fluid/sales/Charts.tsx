import { useId, useState, type CSSProperties } from "react";
import {
  Maximize2,
  Minimize2,
  ArrowUpRight,
  ChartNoAxesCombined,
  Coins,
  Crosshair,
  Target,
  Wallet,
} from "lucide-react";
import { canGroup } from "@/lib/fluid/taskSchema";
import { stageLabel, stageId } from "@/lib/fluid/sales/pipeline";
import { stageTone } from "./Parts";
import { starterScenario } from "@/lib/fluid/sales/simulation";
import { live } from "@/lib/fluid/sales/data";
import { formulaFor } from "@/lib/fluid/sales/formulas";
import { describe } from "@/lib/fluid/sales/options";
import { inPeriod, periods } from "@/lib/fluid/sales/period";
import {
  weighted,
  histogram,
  format,
  money,
  series,
  summarize,
  totalFor,
  type SeriesItem,
  type SliceSource,
} from "@/lib/fluid/sales/metrics";
import {
  aggregateOnly,
  chartFor,
  timeGroups,
  timeGroup,
  salesGroups,
  salesMeasures,
  type Dimension,
  type Metric,
  type SalesChart,
} from "@/lib/fluid/sales/schema";
import { Choice, Empty, DealName } from "./Parts";
import { useCrm } from "./controller";

const palette = [
  "var(--rs-violet)",
  "var(--rs-mint)",
  "var(--rs-gold)",
  "var(--rs-sky)",
  "var(--rs-rose)",
  "var(--rs-dark)",
  "var(--rs-brown)",
  "var(--rs-plum)",
  "var(--rs-fade)",
];
export function Kpis() {
  const { records, deals, filters, config, patch, dialog } = useCrm();
  const totals = summarize(records);
  const filtered = records.length !== deals.length;
  const slice = filters.slice;
  const single =
    !!filters.status ||
    slice?.key === "stage" ||
    slice?.won ||
    (slice?.key === "range" && slice.metric === "won") ||
    ["won", "lost", "retained"].includes(config.scope ?? "");
  const items = [
    {
      name: "Open pipeline",
      display: money(totals.pipeline),
      detail: totals.open + " open " + (totals.open === 1 ? "deal" : "deals"),
      type: "open",
      Icon: Wallet,
    },
    {
      name: "Weighted pipeline",
      display: money(totals.forecast),
      detail: "Value × probability",
      type: "forecast",
      Icon: ChartNoAxesCombined,
    },
    {
      name: "Revenue won",
      display: money(totals.revenue),
      detail: totals.won + " won " + (totals.won === 1 ? "deal" : "deals"),
      type: "won",
      Icon: Coins,
    },
    {
      name: "Win rate",
      display: single || totals.rate == null ? "—" : totals.rate + "%",
      detail: single ? "Outcome filter active" : totals.won + " of " + (totals.won + totals.lost) + " closed",
      type: "rate",
      Icon: Crosshair,
    },
  ] as const;
  return (
    <div className="rs-kpis" role="group" aria-label="Sales metrics">
      {filtered && (
        <span className="rs-filter-caption">
          Filtered metrics · {records.length} of {deals.length} deals
        </span>
      )}
      {items.map(({ name, display, detail, Icon, type }) => (
        <button
          key={name}
          className="rs-kpi"
          data-stat={type}
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            patch({ metric: type });
            dialog("metric");
          }}
        >
          <span>
            <Icon size={16} />
            {name}
            <ArrowUpRight className="rs-out" size={15} />
          </span>
          <b data-long={display.length > 10}>{display}</b>
          <span>{detail}</span>
        </button>
      ))}
    </div>
  );
}
export const metricNames = {
  open: "Open pipeline",
  forecast: "Weighted pipeline",
  won: "Revenue won",
  rate: "Win rate",
};
export function MetricDetail() {
  const { records, state, filters, config, deals, exportRows } = useCrm();
  const metric = state.metric ?? "open";
  const summary = summarize(records);
  const rows = records.filter((d) =>
    metric === "rate" ? !live(d) : metric === "won" ? d.stage === "Won" : live(d),
  );
  const count = rows.length + " " + (rows.length === 1 ? "deal" : "deals");
  const slice = filters.slice;
  const partial =
    !!filters.status ||
    slice?.key === "stage" ||
    slice?.won ||
    (slice?.key === "range" && slice.metric === "won") ||
    ["won", "lost", "retained"].includes(config.scope ?? "");
  const detail = {
    open: ["Value of all open deals", money(summary.pipeline)],
    forecast: ["Each open deal’s value multiplied by its probability", money(summary.forecast)],
    won: ["Total value of deals marked won", money(summary.revenue)],
    rate: [
      partial
        ? "Clear outcome filters to include both won and lost deals"
        : summary.won + " won divided by " + rows.length + " closed deals",
      summary.rate == null || partial ? "—" : summary.rate + "%",
    ],
  }[metric];
  return (
    <>
      <div className="rs-detail-total">
        <b>{detail[1]}</b>
        <p>{detail[0]}</p>
      </div>
      <section className="rs-detail-list">
        <div className="rs-panel-head">
          <h3>
            {count}
            {deals.length !== records.length ? " · Filtered" : ""}
          </h3>
          {!!rows.length && (
            <button className="rs-link" type="button" onClick={() => exportRows(rows)}>
              Export these deals
            </button>
          )}
        </div>
        {rows.map((row) => (
          <div className="rs-detail-row" key={row.id}>
            <DealName deal={row} />
            <span>
              {metric === "forecast"
                ? money(row.amount) + " × " + row.probability + "%"
                : stageLabel(stageId(row, config), config)}
              <b>{money(metric === "forecast" ? weighted(row) : row.amount)}</b>
            </span>
          </div>
        ))}
        {!rows.length && <p>No deals contribute to this metric in the current view.</p>}
      </section>
    </>
  );
}

function useDrill(origin?: SliceSource) {
  const { slice, selectSlice, mode } = useCrm();
  const source = origin ?? (mode === "overview" ? "home" : "chart");
  return {
    slice: slice?.source === source ? slice : undefined,
    selectSlice: (point: SeriesItem["slice"]) => selectSlice(point, source),
  };
}
function roundLimit(n: number) {
  if (n <= 0) return 0;
  const step = 10 ** Math.floor(Math.log10(n / 4));
  return Math.ceil(n / (4 * step)) * 4 * step;
}
function curve(points: number[][]) {
  return points
    .map(([x, y], i) => {
      if (!i) return "M " + x + " " + y;
      const [lx, ly] = points[i - 1];
      const offset = (x - lx) * 0.38;
      return "C " + (lx + offset) + " " + ly + " " + (x - offset) + " " + y + " " + x + " " + y;
    })
    .join(" ");
}

function Trend({
  items,
  keyName,
  metric,
  type,
  origin,
}: {
  origin?: SliceSource;
  items: SeriesItem[];
  keyName: Dimension | "range";
  metric: Metric;
  type: "line" | "bars";
}) {
  const uid = useId();
  const { subject } = useCrm();
  const { slice, selectSlice } = useDrill(origin);
  const [hover, highlight] = useState<string | null>(null);
  const max = Math.max(0, ...items.map((i) => i.total));
  const min = Math.min(0, ...items.map((i) => i.total));
  const bottom = -roundLimit(-min);
  const top =
    metric === "winRate"
      ? 100
      : metric === "count"
        ? Math.max(4, Math.ceil(max / 4) * 4)
        : roundLimit(max) || (!bottom ? 1 : 0);
  const ticks = Array.from({ length: 5 }, (_, i) => top - ((top - bottom) * i) / 4);
  const y = (n: number) => (100 * (top - n)) / (top - bottom);
  const x = (i: number) => (100 * (i + 0.5)) / items.length;
  const points = items.map((d, i) => [x(i), y(d.total)]);
  const path = curve(points);
  const mode = items.length === 1 ? "bars" : type;
  const active = items.findIndex((d) => d.id === hover);
  const marker =
    active !== -1 ? active : items.findIndex((i) => slice?.key === keyName && slice.name === i.id);
  const label = (i: SeriesItem) =>
    i.name +
    ", " +
    (metric === "count" ? "" : format(metric, i.total) + ", ") +
    i.count +
    (i.count === 1 ? " deal" : " deals");
  const tooMany = items.length > 18;
  const step = Math.ceil(items.length / 6);
  // A short axis can show first names if they identify owners uniquely.
  // Keep the full label on the targets and in the tooltip.
  const firstNames = keyName === "owner" ? items.map((item) => item.label.split(" ")[0]) : [];
  const shortNames = new Set(firstNames).size === items.length;
  return (
    <div
      className="rs-chart"
      data-histogram={keyName === "range"}
      data-size={items.length > 8 ? "many" : "few"}
      data-vertical={!timeGroup(keyName)}
      data-wide={tooMany}
      data-long={items.length > 14 && !tooMany}
      style={{ "--tick": step * 100 + "%" } as CSSProperties}
    >
      <div className="rs-axis" aria-hidden>
        {ticks.map((t, i) => (
          <span key={i}>{format(metric, t, true)}</span>
        ))}
      </div>
      <div className="rs-graph" onMouseLeave={() => highlight(null)}>
        <div className="rs-guides" aria-hidden>
          {ticks.map((_, i) => (
            <i key={i} />
          ))}
        </div>
        <svg className="rs-plot" preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden>
          <defs>
            <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--rs-violet)" stopOpacity=".27" />
              <stop offset="100%" stopColor="var(--rs-violet)" stopOpacity=".01" />
            </linearGradient>
          </defs>
          {mode === "line" ? (
            <>
              <path
                fill={"url(#" + uid + ")"}
                d={path + " L " + x(points.length - 1) + " " + y(0) + " L " + x(0) + " " + y(0) + " Z"}
              />
              <path
                stroke="var(--rs-violet)"
                strokeWidth="2.7"
                strokeLinejoin="round"
                fill="none"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                d={path}
              />
            </>
          ) : null}
          {min < 0 && (
            <path
              d={"M0 " + y(0) + " h100"}
              stroke="var(--rs-fade)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {points.map(([pos, cy], i) => (
          <div
            key={items[i].id}
            className="rs-point"
            data-tour-owner={keyName === "owner" && subject?.owner === items[i].name ? "" : undefined}
            data-bars={mode === "bars"}
            data-end={i === items.length - 1}
            data-active={marker === i}
            style={{ width: 100 / items.length + "%", left: pos + "%" }}
            aria-hidden
          >
            {mode === "bars" ? (
              <i
                style={{
                  top: Math.min(cy, y(0)) + "%",
                  height: Math.abs(cy - y(0)) + "%",
                  background: items[i].total < 0 ? "var(--rs-rose)" : "var(--rs-violet)",
                }}
              />
            ) : (
              <i style={{ top: cy + "%" }} />
            )}
            <span data-minor={i % step !== Math.floor(step / 2)} data-i={i % 2} title={items[i].name}>
              {shortNames ? (
                <>
                  {firstNames[i]}
                  <span className="rs-surname">{items[i].label.slice(firstNames[i].length)}</span>
                </>
              ) : (
                items[i].label
              )}
            </span>
          </div>
        ))}
        <div className="rs-hits" data-total={items.length} data-large-targets={items.length <= 6}>
          {items.map((d) => (
            <button
              key={d.id}
              aria-label={label(d)}
              aria-pressed={slice?.key === keyName && slice.name === d.id}
              type="button"
              // A guided view can move the plot under a stationary pointer.
              onMouseMove={(event) => {
                if (!subject || event.movementX || event.movementY) highlight(d.id);
              }}
              onFocus={() => highlight(d.id)}
              onBlur={() => highlight(null)}
              onClick={() => selectSlice(d.slice)}
            />
          ))}
        </div>
        {active >= 0 && (
          <div
            className="rs-tip"
            aria-hidden
            style={{ left: "clamp(min(72px, 50%), " + x(active) + "%, max(50%, 100% - 72px))" }}
          >
            {items[active].name}
            <b>{format(metric, items[active].total)}</b>
          </div>
        )}
      </div>
      <div className="rs-plot-menu">
        <Choice
          name="Inspect chart group"
          options={[["", "Select a group"], ...items.map((i) => [i.id, label(i)] as [string, string])]}
          value={items.find((d) => d.slice.key === slice?.key && d.id === slice.name)?.id ?? ""}
          onChange={(id) => {
            const item = items.find((d) => d.id === id);
            if (item) selectSlice(item.slice);
            else if (slice) selectSlice(slice);
          }}
        />
      </div>
    </div>
  );
}

function Ring({
  items,
  keyName,
  metric,
  center,
  origin,
}: {
  origin?: SliceSource;
  items: SeriesItem[];
  keyName: Dimension;
  metric: Metric;
  center?: string;
}) {
  const { selectSlice, slice } = useDrill(origin);
  const { config } = useCrm();
  const color = (index: number, key: Dimension, id: string) =>
    key === "stage" ? stageTone(id, config) : palette[index % palette.length];
  const [hover, setHover] = useState("");
  const total = items.reduce((v, d) => v + d.total, 0);
  if (!items.length) return <Empty />;
  if (!total || items.some((d) => d.total < 0))
    return (
      <>
        <p className="rs-hint">Bars show zero and negative values.</p>
        <Trend items={items} origin={origin} keyName={keyName} metric={metric} type="bars" />
      </>
    );
  const focus = items.find((d) => d.id === hover);
  const visible = focus?.total ?? total;
  return (
    <div className="rs-ring-box" data-many={items.length > 5}>
      <div className="rs-ring" aria-hidden>
        <svg viewBox="0 0 150 150">
          {items.map((d, i) => {
            const start = (items.slice(0, i).reduce((t, it) => t + it.total, 0) * 100) / total;
            const portion = (100 * d.total) / total;
            const gap = items.length === 1 ? 0 : Math.min(portion / 4, 0.7);
            return (
              <circle
                key={d.id}
                fill="none"
                cx="75"
                cy="75"
                r="62"
                pathLength="100"
                transform="rotate(-90 75 75)"
                stroke={color(i, keyName, d.id)}
                strokeWidth={focus === d ? 20 : 15}
                strokeDasharray={Math.max(0, portion - gap) + " 100"}
                strokeDashoffset={-start - gap / 2}
                opacity={focus && focus !== d ? 0.42 : 1}
              />
            );
          })}
        </svg>
        <span>
          <b>{format(metric, visible, true)}</b>
          {focus?.name ?? center ?? "Total"}
        </span>
      </div>
      <div className="rs-ring-list">
        {items.map((d, i) => (
          <button
            key={d.id}
            aria-pressed={d.slice.key === slice?.key && d.id === slice.name}
            onClick={() => selectSlice(d.slice)}
            onMouseEnter={() => setHover(d.id)}
            onMouseLeave={() => setHover("")}
            onFocus={() => setHover(d.id)}
            onBlur={() => setHover("")}
          >
            <i style={{ background: color(i, keyName, d.id) }} />
            <span>{d.name}</span>
            <b>{format(metric, d.total, true)}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Reports({ full = false }: { full?: boolean }) {
  const { config, today, data: all, update, records, slice } = useCrm();
  const data = slice?.source === (full ? "chart" : "home") ? all : records;
  const s = { ...config, ...chartFor(config, !full) };
  const metric: Metric = s.metric ?? (full ? "weighted" : "won");
  const dimension = s.dimension ?? "month";
  const type = s.plot ?? (timeGroup(dimension) && metric === "won" ? "line" : "bars");
  const ranged = type === "histogram";
  const units = formulaFor(s, metric) ? "amount" : metric;
  const items = ranged ? histogram(data, s, metric) : series(data, s, metric, dimension, today);
  const timespan = !ranged && timeGroup(dimension) && items.length > 1;
  const fields = s.fields ?? [];
  const metricOptions: Metric[] = [
    ...salesMeasures.filter(
      (k) => !(((k === "profit" || k === "margin") && !s.costs) || (k === "commission" && s.rate == null)),
    ),
    ...fields.filter((f) => f.type === "number").map((f) => f.key),
  ];
  const dimensions: Dimension[] = [
    ...timeGroups,
    ...salesGroups,
    ...fields.filter(canGroup).map((f) => f.key),
  ];
  // Only write the control that changed. Selects can fire back-to-back
  // before an asynchronous history write has finished on a slower device.
  const change = (values: SalesChart) => update(full ? values : { homeChart: values });
  const style = (
    <Choice
      name="Chart style"
      value={type}
      options={
        aggregateOnly(metric)
          ? [
              ["line", "Line"],
              ["bars", "Bars"],
            ]
          : [
              ["line", "Line"],
              ["bars", "Bars"],
              ["donut", "Donut"],
              ["histogram", "Histogram"],
            ]
      }
      onChange={(v) =>
        change({
          ...(v === "histogram" && (metric === "count" || !s.metric) ? { metric: "amount" as const } : {}),
          plot: v as SalesChart["plot"],
        })
      }
    />
  );
  const stageRows = slice?.source === "stage" ? all : records;
  const active = stageRows.filter(live);
  const byStage = series(active.length ? active : stageRows, s, "count", "stage", today);
  const total = ranged ? items.reduce((sum, d) => sum + d.total, 0) : totalFor(data, metric, s);
  const context =
    metric === "weighted"
      ? " · Won + weighted open"
      : metric === "margin"
        ? " · Profit ÷ value, excluding zero-value deals"
        : metric === "commission"
          ? " · Lost deals excluded from payout"
          : "";
  return (
    <div className="rs-reports" data-full={full} data-expanded={!!config.largeChart}>
      <section className="rs-panel">
        <div className="rs-panel-head">
          <div>
            <h3>
              {describe(s, metric)}{" "}
              {ranged
                ? "histogram"
                : "by " + (timeGroup(dimension) ? dimension : describe(s, dimension).toLowerCase())}
            </h3>
            <p>
              {ranged
                ? total + " " + (total === 1 ? "deal" : "deals") + " · Select a value range"
                : total == null
                  ? "—"
                  : format(units, total)}
              {!ranged && context}
              {timespan ? " · " + items[0].name + " – " + items.at(-1)?.name : ""}
            </p>
          </div>
          <div className="rs-inline">
            {!full && !config.largeChart && style}
            <button
              className="rs-icon"
              type="button"
              aria-label={config.largeChart ? "Restore chart size" : "Expand chart"}
              title={config.largeChart ? "Restore chart size" : "Expand chart"}
              onClick={() => update({ largeChart: !config.largeChart })}
            >
              {config.largeChart ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
        </div>
        {(full || config.largeChart) && (
          <div className="rs-report-controls">
            <Choice
              name="Chart measure"
              value={metric}
              options={metricOptions
                .filter((m) => !ranged || (m !== "count" && !aggregateOnly(m)))
                .map((m) => [m, describe(s, m)])}
              onChange={(key) =>
                change({
                  metric: key as Metric,
                  ...(type === "donut" && aggregateOnly(key as Metric) ? { plot: "bars" as const } : {}),
                })
              }
            />
            {ranged ? (
              <Choice
                name="Histogram bins"
                value={String(s.bins ?? 6)}
                options={Array.from({ length: 11 }, (_, i) => [String(i + 2), i + 2 + " bins"])}
                onChange={(n) => change({ bins: Number(n) })}
              />
            ) : (
              <Choice
                name="Chart grouping"
                value={dimension}
                options={dimensions.map((k) => [k, describe(s, k)])}
                onChange={(key) => change({ dimension: key as Dimension })}
              />
            )}
            {style}
          </div>
        )}
        {!items.length ? (
          <Empty />
        ) : type === "donut" ? (
          <Ring items={items} keyName={dimension} metric={units} />
        ) : (
          <Trend
            items={items}
            keyName={ranged ? "range" : dimension}
            metric={ranged ? "count" : units}
            type={type === "line" ? "line" : "bars"}
          />
        )}
      </section>
      <section className="rs-panel">
        {full ? (
          <Goal />
        ) : (
          <>
            <div className="rs-panel-head">
              <div>
                <h3>{active.length ? "Open deals" : "Deals"} by stage</h3>
                <p>
                  {active.length
                    ? money(summarize(active).pipeline) + " in pipeline"
                    : "Select a stage to see the deals"}
                </p>
              </div>
            </div>
            <Ring
              items={byStage}
              origin="stage"
              keyName="stage"
              metric="count"
              center={active.length ? "Open" : "Deals"}
            />
          </>
        )}
      </section>
    </div>
  );
}

function Goal() {
  const { config, update, deals, today, filters, ask } = useCrm();
  const range = filters.range;
  const summary = summarize(range ? deals.filter((d) => inPeriod(d.close, range, today)) : deals);
  const goal = (config.goal ?? 1200000) * 100;
  const sum = summary.revenue + summary.forecast;
  const progress = Math.min(100, (summary.revenue / goal) * 100);
  const projected = Math.min(100 - progress, (summary.forecast / goal) * 100);
  const [custom, set] = useState(false);
  return (
    <div className="rs-goal">
      <div className="rs-panel-head">
        <div>
          <h3>
            <Target size={18} /> Sales goal
          </h3>
          <p>Entire team · {range ? periods[range] : "All dates"}</p>
        </div>
        <div className="rs-inline">
          <button className="rs-link" type="button" onClick={() => ask(starterScenario)}>
            What if…
          </button>
          <button className="rs-link" onClick={() => set(!custom)}>
            {custom ? "Cancel" : "Edit goal"}
          </button>
        </div>
      </div>
      {custom ? (
        <form
          className="rs-inline"
          onSubmit={(e) => {
            e.preventDefault();
            const goal = Number(new FormData(e.currentTarget).get("goal"));
            if (Number.isInteger(goal) && goal > 0 && goal <= 1e9) {
              update({ goal });
              set(false);
            }
          }}
        >
          <label>
            Goal in USD
            <input type="number" required name="goal" min={1} max={1e9} step={1} defaultValue={goal / 100} />
          </label>
          <button className="rs-primary">Set goal</button>
        </form>
      ) : (
        <>
          <strong>{money(sum)}</strong>
          <span>Projected against {money(goal)}</span>
          <div className="rs-progress" aria-hidden>
            <i style={{ width: progress + "%" }} />
            <i style={{ width: projected + "%" }} />
          </div>
        </>
      )}
      <dl>
        <div>
          <dt>Won</dt>
          <dd>{money(summary.revenue)}</dd>
        </div>
        <div>
          <dt>Open × probability</dt>
          <dd>{money(summary.forecast)}</dd>
        </div>
        <div>
          <dt>{sum > goal ? "Above goal" : "Remaining"}</dt>
          <dd>{money(Math.abs(goal - sum))}</dd>
        </div>
      </dl>
    </div>
  );
}
