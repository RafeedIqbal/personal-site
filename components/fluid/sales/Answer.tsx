import { ArrowLeftRight, ChartNoAxesColumn, X } from "lucide-react";
import { periods, type Period } from "@/lib/fluid/sales/period";
import {
  filterDeals,
  type SeriesItem,
  format,
  money,
  rateLabel,
  series,
  summarize,
  totalFor,
} from "@/lib/fluid/sales/metrics";
import { describe } from "@/lib/fluid/sales/options";
import type { Question } from "@/lib/fluid/sales/questions";
import { salesGroups } from "@/lib/fluid/sales/schema";
import { Choice } from "./Parts";
import { useCrm } from "./controller";
import "./answer.css";

export function Answer({ question }: { question: Question }) {
  const { filters, updateFilters, data, records, config, selectSlice, today, update, deals, selected } =
    useCrm();
  const { metric, by } = question;
  const active = filters.slice?.source === "question" ? filters.slice.name : undefined;
  function change(next?: Question) {
    updateFilters({ question: next, slice: active ? undefined : filters.slice });
  }
  const dismiss = (
    <button
      type="button"
      className="rs-icon"
      aria-label="Dismiss live answer"
      title="Dismiss live answer"
      onClick={() => change()}
    >
      <X size={16} />
    </button>
  );
  if (metric === "commission" && config.rate == null)
    return (
      <section className="rs-notice" aria-label="Choose a commission rate">
        <span>
          Choose a commission rate to see earnings on won deals and potential earnings on open deals.
        </span>
        <form
          className="rs-inline"
          onSubmit={(event) => {
            event.preventDefault();
            const rate = Number(new FormData(event.currentTarget).get("rate"));
            if (rate >= 0 && rate <= 100) update({ rate: Math.round(rate * 100) });
          }}
        >
          <label className="rs-inline">
            Rate (%)
            <input required name="rate" type="number" step={0.01} min={0} max={100} placeholder="8" />
          </label>
          <button className="rs-primary">Calculate</button>
        </form>
        {dismiss}
      </section>
    );
  // Keep the whole comparison visible when a person drills into one bar.
  const base = active ? data : records;
  const summary = summarize(base);
  const total = totalFor(base, metric, config);
  const range = filters.range;
  const prior = range && question.compare !== range ? question.compare : undefined;
  const comparisonRows = prior
    ? filterDeals(
        deals,
        config,
        { ...filters, range: prior, slice: active ? undefined : filters.slice },
        selected,
        today,
      ).records
    : undefined;
  const earlier = comparisonRows ? totalFor(comparisonRows, metric, config) : null;
  const secondary = comparisonRows ? series(comparisonRows, config, metric, by, today) : [];
  const previous = new Map(secondary.map((d) => [d.id, d]));
  const current = series(base, config, metric, by, today);
  // A group can disappear from one period. Leave its comparison row visible.
  const points = [
    ...current,
    ...secondary
      .filter((d) => !current.some((now) => now.id === d.id))
      .map((d) => ({ ...d, count: 0, total: 0 })),
  ].sort((a, b) => b.total - a.total);
  const max =
    metric === "winRate" ? 100 : Math.max(1, ...points.map((d) => d.total), ...secondary.map((d) => d.total));
  const noValue = (count: number) => count === 0 && (metric === "average" || metric === "winRate");
  const delta = total != null && earlier != null ? total - earlier : null;
  const swap = (next: Period, other: Period) =>
    updateFilters({ range: next, question: { ...question, compare: other }, slice: undefined });
  const options = Object.entries(periods) as [Period, string][];
  const formatDelta =
    delta == null
      ? "No comparison"
      : (delta > 0 ? "+" : delta < 0 ? "−" : "") +
        (metric === "winRate" ? Math.abs(delta) + " pp" : format(metric, Math.abs(delta)));

  const n = base.length;
  function comparisonBars(d: SeriesItem, other: SeriesItem | undefined, range: Period, prior: Period) {
    return (
      <div key={d.id} className="rs-answer-pair">
        <b>{d.name}</b>
        {[range, prior].map((period, i) => {
          const point = i ? other : d;
          const value = noValue(point?.count ?? 0) ? "—" : format(metric, point?.total ?? 0);
          const pressed = !i && active === d.id;
          return (
            <button
              key={period}
              type="button"
              aria-label={d.name + " · " + periods[period] + " · " + value}
              aria-pressed={pressed}
              disabled={!point?.count && !pressed}
              onClick={() => {
                if (i && other)
                  updateFilters({
                    range: prior,
                    question: { ...question, compare: range },
                    slice: { ...other.slice, source: "question" },
                  });
                else selectSlice(d.slice, "question");
              }}
            >
              <span aria-hidden>
                <i style={{ width: (100 * (point?.total ?? 0)) / max + "%" }} />
              </span>
              <b>{value}</b>
            </button>
          );
        })}
      </div>
    );
  }

  const unit = n === 1 ? "deal" : "deals";
  const earned =
    metric === "commission"
      ? (totalFor(
          base.filter((d) => d.stage === "Won"),
          metric,
          config,
        ) ?? 0)
      : 0;
  const detail = {
    won: summary.won + (summary.won === 1 ? " deal won" : " deals won"),
    count: money(summary.amount) + " in deal value",
    pipeline: summary.open + " open · " + money(summary.forecast) + " weighted",
    expected: money(summary.pipeline) + " open × win probability per deal",
    average: money(summary.amount) + " ÷ " + n + " " + unit,
    winRate: summary.won + " won out of " + (summary.won + summary.lost) + " closed",
    commission:
      money(earned) + " earned + " + money((total ?? 0) - earned) + " potential at " + rateLabel(config),
    amount: n + " " + unit,
  }[metric];
  return (
    <section className="rs-answer rs-panel" aria-label="Live answer">
      {prior && range && (
        <div className="rs-range-pair">
          <h3>Compare by close date</h3>
          <div className="rs-inline">
            <Choice
              name="Period shown"
              options={options.filter(([id]) => id !== prior)}
              value={range}
              onChange={(id) => swap(id as Period, prior)}
            />
            <button
              className="rs-icon"
              type="button"
              title="Swap periods"
              aria-label="Swap periods"
              onClick={() => swap(prior, range)}
            >
              <ArrowLeftRight size={16} />
            </button>
            <Choice
              name="Compare against"
              options={options.filter(([id]) => id !== range)}
              value={prior}
              onChange={(id) => swap(range, id as Period)}
            />
          </div>
        </div>
      )}
      <div className="rs-result">
        <div className="rs-inline">
          <ChartNoAxesColumn size={16} aria-hidden />
          Live answer
        </div>
        <h3>{metric === "commission" ? "Total possible commission" : describe(config, metric)}</h3>
        {prior && range && <p>{periods[range]}</p>}
        <strong aria-live="polite">{total == null ? "—" : format(metric, total)}</strong>
        <p>
          {n && total != null ? detail : "No matching " + (metric === "winRate" ? "closed " : "") + "deals"}
        </p>
        {prior && (
          <div className="rs-result-delta">
            <b>{formatDelta}</b>
            <p>
              {periods[prior]} · {earlier == null ? "—" : format(metric, earlier)}
            </p>
            <p>Swap periods to see the other deals. Current periods may be incomplete.</p>
          </div>
        )}
      </div>
      <div className="rs-breakdown">
        <div className="rs-panel-head">
          <Choice
            name="Break down by"
            value={by}
            options={salesGroups.map((k) => [k, describe(config, k)])}
            onChange={(k) => change({ ...question, by: k as Question["by"] })}
          >
            <span>By</span>
          </Choice>
          {dismiss}
        </div>
        <div className="rs-answer-bars">
          {points.map((d) => {
            if (prior && range) return comparisonBars(d, previous.get(d.id), range, prior);
            return (
              <button
                key={d.id}
                type="button"
                aria-pressed={active === d.id}
                onClick={() => selectSlice(d.slice, "question")}
              >
                <span>{d.name}</span>
                <span aria-hidden>
                  <i style={{ width: (100 * d.total) / max + "%" }} />
                </span>
                <b>{format(metric, d.total)}</b>
              </button>
            );
          })}
        </div>
        {prior && range && (
          <p className="rs-answer-key">
            <span>{periods[range]}</span> <span>{periods[prior]}</span>
          </p>
        )}
        {points.length > 0 && (
          <p>{active ? "Choose the same bar to clear the selection." : "Choose a bar to see its deals."}</p>
        )}
      </div>
    </section>
  );
}
