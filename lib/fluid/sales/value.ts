import { live, type Deal } from "./data.ts";
import { calculate, formulaFor } from "./formulas.ts";
import type { Metric, Sales } from "./schema.ts";

export const weighted = (d: Deal) => Math.round((d.amount * d.probability) / 100);
export const commission = (d: Deal, s: Sales) =>
  d.stage === "Lost" ? 0 : Math.round((d.amount * (s.rate ?? 0)) / 10000);

// Margin is a ratio of totals within a group. Exclude zero-value rows
// consistently in cells, aggregates, drill-down and export.
export function marginOf(rows: Deal[]): number | null {
  let amount = 0,
    profit = 0;
  for (const d of rows)
    if (d.amount > 0) {
      amount += d.amount;
      profit += d.amount - d.cost;
    }
  return amount ? (100 * profit) / amount : null;
}

export function metricValue(d: Deal, key: Metric, s: Sales): number | undefined {
  switch (key) {
    case "pipeline":
      return live(d) ? d.amount : undefined;
    case "expected":
      return live(d) ? weighted(d) : undefined;
    case "average":
      return d.amount;
    case "winRate":
      return live(d) ? undefined : d.stage === "Won" ? 100 : 0;
    case "won":
      return d.stage === "Won" ? d.amount : 0;
    case "weighted":
      return weighted(d);
    case "count":
      return 1;
    case "amount":
      return d.amount;
    case "commission":
      return commission(d, s);
    case "profit":
      return d.amount - d.cost;
    case "margin":
      return marginOf([d]) ?? undefined;
    default: {
      const formula = formulaFor(s, key);
      if (formula) return calculate(d, formula, (base) => (base === "cost" ? d.cost : value(d, base, s)));
      const raw = d.values[key]?.trim();
      return raw && Number.isFinite(Number(raw)) ? Number(raw) : undefined;
    }
  }
}
export function value(d: Deal, key: Metric, s: Sales): number {
  return metricValue(d, key, s) ?? 0;
}
