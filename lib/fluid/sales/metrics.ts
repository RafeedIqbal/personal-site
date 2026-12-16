import { highlighted, stalled } from "./dashboard.ts";
import type { Scenario } from "./simulation.ts";
import type { Question } from "./questions.ts";
import { bins } from "../series.ts";
import { fieldName, isFieldKey } from "../taskSchema.ts";
import { dateInMonth, live, me, offsetDay, overdue, owners, regions, sources, type Deal } from "./data.ts";
import { timeGroup, type Dimension, type Metric, type Sales, type SortKey } from "./schema.ts";
import { inPeriod, type Period } from "./period.ts";
import { weighted, commission, metricValue, value, marginOf } from "./value.ts";
export { weighted, commission, value, marginOf };
import { formulaFor } from "./formulas.ts";
import { stageId, stageLabel, openStages, stageOptions } from "./pipeline.ts";
import { describe } from "./options.ts";

const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const cents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const short = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
  style: "currency",
  currency: "USD",
});
const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const brief = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", timeZone: "UTC" });
const monthName = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
export const money = (c: number, compact = false) =>
  (compact && Math.abs(c) >= 100000 ? short : c % 100 ? cents : whole).format(c / 100);
export const dayLabel = (iso: string) => (iso ? brief.format(new Date(iso + "T12:00:00Z")) : "No date");
export const monthLabel = (key: string) => monthName.format(new Date(key + "-01T12:00:00Z"));
export const rateLabel = (s: Sales) => (s.rate ?? 0) / 100 + "%";
export const format = (metric: Metric, n: number, compact = false) =>
  metric === "winRate" || metric === "margin"
    ? decimal.format(n) + "%"
    : metric === "count" || isFieldKey(metric)
      ? decimal.format(n)
      : money(n, compact);
export function marginLabel(rows: Deal[]) {
  const pct = marginOf(rows);
  return pct == null ? "—" : format("margin", pct);
}
export function currencyResult(d: Deal, s: Sales, key: Metric) {
  const n = metricValue(d, key, s);
  return n == null ? "—" : money(n);
}
export function summarize(deals: Deal[]) {
  let won = 0,
    lost = 0,
    open = 0,
    revenue = 0,
    forecast = 0,
    pipeline = 0,
    amount = 0;
  for (const d of deals) {
    amount += d.amount;
    if (live(d)) {
      open++;
      forecast += weighted(d);
      pipeline += d.amount;
    } else if (d.stage === "Won") {
      won++;
      revenue += d.amount;
    } else lost++;
  }
  return {
    won,
    lost,
    open,
    revenue,
    forecast,
    pipeline,
    amount,
    rate: won + lost ? Math.round((100 * won) / (won + lost)) : null,
  };
}
export function groupValue(d: Deal, key: Dimension, s: Sales) {
  if (key === "stage") return stageId(d, s);
  if (key === "month") return d.close.slice(0, 7);
  if (key === "year") return d.close.slice(0, 4);
  if (key === "quarter") return d.close.slice(0, 4) + "-Q" + Math.ceil(Number(d.close.slice(5, 7)) / 3);
  if (!isFieldKey(key)) return d[key];
  const val = d.values[key];
  return s.fields?.find((f) => f.key === key)?.type === "checkbox"
    ? val === "yes"
      ? "Yes"
      : "No"
    : val || "Unset";
}
export function groups(deals: Deal[], key: Dimension, s: Sales, includeEmpty = false) {
  const options =
    key === "stage"
      ? stageOptions(s).map((v) => v.id)
      : key === "owner"
        ? owners
        : key === "source"
          ? sources
          : key === "region"
            ? regions
            : (s.fields?.find((f) => f.key === key)?.options ?? ["Yes", "No"]);
  const present = new Set(deals.map((d) => groupValue(d, key, s)));
  if (timeGroup(key)) return [...present].sort();
  return [...new Set([...options, ...present])].filter((v) => includeEmpty || present.has(v));
}
export type SliceSource = "funnel" | "home" | "chart" | "stage" | "team" | "question";
export type Slice = { source?: SliceSource } & (
  | { key: "pipelineStep"; name: string; won?: boolean }
  | { key: Dimension; name: string; won?: boolean; measure?: Metric }
  | { key: "range"; name: string; from: number; to: number; metric: Metric; last: boolean; won?: boolean }
);
export type Filters = {
  query: string;
  question?: Question;
  scenario?: Scenario;
  excludeWon?: boolean;
  stalled?: boolean;
  eventPeriod?: Period;
  flagged?: boolean;
  owner?: string;
  region?: string;
  status?: string;
  source?: string;
  range?: Period;
  due?: Period;
  slice?: Slice;
  min?: number;
  max?: number;
  minExclusive?: boolean;
  maxExclusive?: boolean;
  closing?: number;
  noNext?: boolean;
  top?: number;
  selectedOnly?: boolean;
};
export const scopes = {
  all: "All deals",
  open: "Open deals",
  won: "Won deals",
  lost: "Lost deals",
  retained: "Excluding lost deals",
  mine: "My deals",
  "mine-open": "My open deals",
  overdue: "Overdue follow-ups",
};
export function inScope(d: Deal, scope: Sales["scope"], today: string) {
  switch (scope) {
    case "open":
      return live(d);
    case "mine":
      return d.owner === me;
    case "retained":
      return d.stage !== "Lost";
    case "mine-open":
      return d.owner === me && live(d);
    case "won":
      return d.stage === "Won";
    case "lost":
      return d.stage === "Lost";
    case "overdue":
      return overdue(d, today);
    default:
      return true;
  }
}
export function inSlice(d: Deal, s: Sales, slice?: Slice) {
  if (!slice || (isFieldKey(slice.key) && !s.fields?.some((f) => f.key === slice.key))) return true;
  if (slice.key === "pipelineStep") {
    const list = openStages(s);
    const from = list.findIndex((step) => step.id === slice.name);
    return from < 0 || (live(d) && list.findIndex((step) => step.id === stageId(d, s)) >= from);
  }
  if (slice.key === "range") {
    if (slice.metric === "won" && d.stage !== "Won") return false;
    if (metricValue(d, slice.metric, s) === undefined) return false;
    const num = value(d, slice.metric, s);
    return num >= slice.from && (num < slice.to || (slice.last && num === slice.to));
  }
  if (slice.measure && metricValue(d, slice.measure, s) === undefined) return false;
  return (!slice.won || d.stage === "Won") && groupValue(d, slice.key, s) === slice.name;
}
export function matches(d: Deal, s: Sales, filters: Filters, today: string) {
  const { query, owner, region, status, source, range, due, slice, min, max } = filters;
  if (!inScope(d, s.scope, today) || !inSlice(d, s, slice)) return false;
  if (
    (owner && d.owner !== owner) ||
    (region && d.region !== region) ||
    (status && stageId(d, s) !== status) ||
    (min != null && d.amount < min)
  )
    return false;
  if ((source && d.source !== source) || (max != null && d.amount > max)) return false;
  if ((filters.minExclusive && d.amount === min) || (filters.maxExclusive && d.amount === max)) return false;
  if (filters.closing != null && (!live(d) || d.close < today || d.close > offsetDay(today, filters.closing)))
    return false;
  if (filters.noNext && d.next.trim() && !d.completed) return false;
  if (filters.excludeWon && d.stage === "Won") return false;
  if (filters.stalled && !stalled(d, today)) return false;
  if (
    filters.eventPeriod &&
    !inPeriod(d.close, filters.eventPeriod, today) &&
    !(d.next && inPeriod(d.due, filters.eventPeriod, today))
  )
    return false;
  if (range && !inPeriod(d.close, range, today)) return false;
  if (due && (!d.next || !inPeriod(d.due, due, today))) return false;
  const q = fieldName(query);
  if (!q) return true;
  const text = [
    d.company,
    d.title,
    d.contact,
    d.email,
    d.owner,
    d.region,
    stageLabel(stageId(d, s), s),
    d.source,
    d.next,
    d.notes,
    ...(s.fields ?? []).map((f) => d.values[f.key]),
  ]
    .join(" ")
    .toLowerCase();
  return q.split(" ").every((term) => text.includes(term));
}
// Main views, exports and period comparisons all evaluate the same filters.
// Keep the full set for charts, then narrow the list to the active bar.
export function filterDeals(
  deals: Deal[],
  config: Sales,
  filters: Filters,
  selected: string[],
  today: string,
) {
  const candidates = deals.filter(
    (d) =>
      (!filters.selectedOnly || selected.includes(d.id)) &&
      matches(d, config, { ...filters, slice: undefined }, today),
  );
  const matching = sorted(
    filters.top ? candidates.sort((a, b) => b.amount - a.amount).slice(0, filters.top) : candidates,
    config,
  );
  const highlights = matching.filter((d) => highlighted(d, config.highlight, today, config));
  const data = filters.flagged && config.highlight ? highlights : matching;
  const records = data.filter((d) => inSlice(d, config, filters.slice));
  return { data, records, highlights };
}
function sortValue(d: Deal, key: SortKey, s: Sales) {
  if (isFieldKey(key)) {
    if (formulaFor(s, key)) return metricValue(d, key, s);
    const f = s.fields?.find((f) => f.key === key);
    const v = d.values[key];
    if (f?.type === "checkbox") return v === "yes" ? 1 : 0;
    return v && f?.type === "number" ? Number(v) : f?.options && v ? f.options.indexOf(v) : v;
  }
  if (key === "stage") return stageOptions(s).findIndex((step) => step.id === stageId(d, s));
  if (key === "weighted" || key === "commission" || key === "profit" || key === "margin")
    return metricValue(d, key, s);
  return d[key];
}
const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
export function sorted(deals: Deal[], s: Sales) {
  const order = s.order;
  if (!order) return deals;
  return deals.slice().sort((a, b) => {
    const x = sortValue(a, order.by, s),
      y = sortValue(b, order.by, s);
    if (x == null || x === "") return y == null || y === "" ? 0 : 1;
    if (y == null || y === "") return -1;
    return (
      (typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y))) *
      (order.desc ? -1 : 1)
    );
  });
}
export type SeriesItem = {
  id: string;
  label: string;
  name: string;
  count: number;
  total: number;
  slice: Slice;
};
export function totalFor(rows: Deal[], metric: Metric, s: Sales) {
  if (metric === "winRate") return summarize(rows).rate;
  if (metric === "margin") return marginOf(rows);
  if (metric === "average") return rows.length ? Math.round(summarize(rows).amount / rows.length) : null;
  return rows.reduce((total, d) => total + value(d, metric, s), 0);
}
export function series(deals: Deal[], s: Sales, metric: Metric, key: Dimension, today: string): SeriesItem[] {
  const base =
    metric === "won"
      ? deals.filter((d) => d.stage === "Won")
      : deals.filter((d) => metricValue(d, metric, s) !== undefined);
  const keys = groups(base, key, s);
  const window = Array.from({ length: 12 }, (_, i) => dateInMonth(today, i - 11).slice(0, 7));
  const months = key === "month";
  const fill = months && metric === "won" && keys.length && keys.every((k) => window.includes(k));
  const labels = fill ? window : keys;
  return labels.map((id) => {
    const values = base.filter((d) => groupValue(d, key, s) === id);
    const name = months
      ? monthLabel(id) + " " + id.slice(0, 4)
      : key === "quarter"
        ? id.slice(-2) + " " + id.slice(0, 4)
        : key === "stage"
          ? stageLabel(id, s)
          : id;
    return {
      id,
      label: months
        ? monthLabel(id)
        : key === "quarter"
          ? labels.length > 4
            ? id.slice(-2) + " ’" + id.slice(2, 4)
            : id.slice(-2)
          : name,
      name,
      count: values.length,
      total: totalFor(values, metric, s) ?? 0,
      slice: {
        key,
        name: id,
        won: metric === "won",
        ...(isFieldKey(metric) ||
        metric === "winRate" ||
        metric === "margin" ||
        metric === "pipeline" ||
        metric === "expected"
          ? { measure: metric }
          : {}),
      },
    };
  });
}
// Range filters retain numeric edges so a live update is evaluated against
// the original interval even when the chart repartitions an edited data set.
export function histogram(deals: Deal[], s: Sales, metric: Metric): SeriesItem[] {
  const numeric = isFieldKey(metric) && !formulaFor(s, metric);
  const base = deals.filter((d) =>
    metric === "won" ? d.stage === "Won" : metricValue(d, metric, s) !== undefined,
  );
  const values = base.map((d) => value(d, metric, s));
  // Currency has a hard resolution of one cent. A two-cent spread
  // cannot sensibly be drawn as twelve distinct currency ranges.
  const span = values.length ? Math.max(...values) - Math.min(...values) : 0;
  const requested = s.bins ?? 6;
  const ranges = bins(values, numeric || span === 0 ? requested : Math.min(requested, span));
  const label = (n: number, last: boolean) =>
    numeric ? String(n) : money(last ? Math.floor(n) : Math.ceil(n));
  return ranges.map(({ from, to, count }, i) => {
    const last = i === ranges.length - 1;
    const name =
      from === to
        ? label(from, false)
        : label(from, false) + (last ? " to " : " to under ") + label(to, last);
    return {
      id: name,
      name,
      label: format(numeric ? metric : "amount", numeric ? from : Math.ceil(from), true),
      count,
      total: count,
      slice: { key: "range", metric, from, to, last, name },
    };
  });
}
export function sliceLabel(slice: Slice, s: Sales = {}) {
  if (slice.key === "stage") return stageLabel(slice.name, s);
  if (slice.key === "pipelineStep")
    return stageLabel(slice.name, s) + (openStages(s).at(-1)?.id === slice.name ? "" : " or later");
  if (slice.key === "quarter") return slice.name.slice(-2) + " " + slice.name.slice(0, 4);
  return slice.key === "month" ? monthLabel(slice.name) + " " + slice.name.slice(0, 4) : slice.name;
}

// An explicit download in the visitor's browser is the only export of
// private values. Quote cells and neutralise spreadsheet formula prefixes.
export function csv(deals: Deal[], s: Sales) {
  const cols = [
    "Company",
    "Deal",
    "Contact",
    "Email",
    "Stage",
    "Value (USD)",
    "Owner",
    "Region",
    "Source",
    "Close date",
    "Probability (%)",
    "Weighted (USD)",
    "Next step",
    "Due",
    "Completed",
    "Notes",
  ];
  if (s.rate != null) cols.push("Commission at " + rateLabel(s) + " (USD)");
  if (s.costs) cols.push("Cost (USD)", "Profit (USD)");
  const margin =
    s.costs && (s.columns?.includes("margin") || s.metric === "margin" || s.homeChart?.metric === "margin");
  if (margin) cols.push("Profit margin (%)");
  for (const field of s.fields ?? [])
    cols.push(describe(s, field.key) + (formulaFor(s, field.key) ? " (USD)" : ""));
  const rows = deals.map((d) => {
    const values: (string | number)[] = [
      d.company,
      d.title,
      d.contact,
      d.email,
      stageLabel(stageId(d, s), s),
      d.amount / 100,
      d.owner,
      d.region,
      d.source,
      d.close,
      d.probability,
      weighted(d) / 100,
      d.next,
      d.due,
      d.completed ? "Yes" : "No",
      d.notes,
    ];
    if (s.rate != null) values.push(commission(d, s) / 100);
    if (s.costs) values.push(d.cost / 100, (d.amount - d.cost) / 100);
    if (margin) values.push(marginOf([d]) ?? "");
    for (const f of s.fields ?? []) {
      if (f.type === "number") {
        const n = metricValue(d, f.key, s);
        values.push(n == null ? "" : formulaFor(s, f.key) ? n / 100 : n);
      } else
        values.push(
          f.type === "checkbox" ? (d.values[f.key] === "yes" ? "Yes" : "No") : (d.values[f.key] ?? ""),
        );
    }
    return values;
  });
  return [cols, ...rows]
    .map((row) =>
      row
        .map((v) => {
          if (typeof v === "number") return String(v);
          const prefix = /^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/u.test(v) ? "'" : "";
          return '"' + prefix + v.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}
