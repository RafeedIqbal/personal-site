import type { Kind } from "../design.ts";
import type { MeasuredCall } from "../usage.ts";
import { totals } from "../usage.ts";

export const lanes = ["luna-none", "luna-low", "luna-medium", "haiku", "jev"] as const;
export type Lane = (typeof lanes)[number];
export type Measurement = MeasuredCall & {
  lane: Lane;
  id: string;
  round: number;
  checks: boolean[];
  parts?: { kind: Kind; rows: number }[];
  error: string | null;
};
export const tasks = ["build", "photo", "data", "edit", "restyle"] as const;
export type Test = { id: string; task: (typeof tasks)[number]; prompt: string; checks: string[] };
export type Study = {
  version: 1;
  started: string;
  ended: string;
  rounds: number;
  cases: Test[];
  runs: Measurement[];
};

export function passed(sample: Measurement) {
  return sample.ok && sample.checks.length > 0 && sample.checks.every(Boolean);
}

// The wording, stock and cache studies average the two middle values.
// CRM and model timings keep their original nearest-rank convention.
export function midpointMedian(times: readonly number[]) {
  if (!times.length) return null;
  const sorted = [...times].sort((a, b) => a - b);
  const k = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[k] : (sorted[k - 1] + sorted[k]) / 2;
}

// Report nearest ranks. Durations are defined only for accepted designs.
// Every attempt counts toward cost, coverage and the task pass rate.
export function percentile(values: number[], fraction: number) {
  if (!values.length) return null;
  return [...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(values.length * fraction) - 1)];
}

export function metrics(runs: Measurement[]) {
  const good = runs.filter(passed);
  const times = good.map((m) => m.ms);
  const receipts = totals(runs.map((m) => ({ route: m.provider, calls: [m] })));
  const tests = runs.flatMap((s) => s.checks);
  return {
    ...receipts,
    count: runs.length,
    valid: runs.filter((m) => m.ok).length,
    passed: good.length,
    checks: tests.length,
    met: tests.filter(Boolean).length,
    p50: percentile(times, 0.5),
    p90: percentile(times, 0.9),
    slowest: percentile(times, 1),
    allMedian: percentile(
      runs.map((m) => m.ms),
      0.5,
    ),
    written: runs.reduce((sum, m) => sum + (m.tokens?.write ?? 0) + (m.tokens?.longWrite ?? 0), 0),
    perSuccess: good.length && !receipts.missing ? Math.round(receipts.nanoUSD / good.length) : null,
    reasoning: runs.reduce((n, m) => n + (m.tokens?.reasoning ?? 0), 0),
    known: runs.filter((m) => m.tokens && m.nanoUSD !== null).length,
  };
}

export function breakdown(study: Study, task?: Test["task"]) {
  const ids = new Set(study.cases.filter((c) => !task || c.task === task).map((c) => c.id));
  return lanes
    .map((lane) => ({ lane, ...metrics(study.runs.filter((m) => m.lane === lane && ids.has(m.id))) }))
    .filter((m) => m.count);
}

// Compare like workloads only. First require task completion, then prefer
// lower median time, then lower metered cost per completed task.
export function ranked(study: Study, task: Test["task"]) {
  return breakdown(study, task)
    .filter((m) => m.passed > 0)
    .sort(
      (a, b) =>
        b.passed / b.count - a.passed / a.count ||
        a.p50! - b.p50! ||
        (a.perSuccess ?? Infinity) - (b.perSuccess ?? Infinity),
    );
}
