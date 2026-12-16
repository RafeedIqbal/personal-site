import type { MeasuredCall } from "../usage.ts";
import { totals } from "../usage.ts";

export const wordingStages = ["releaseA", "releaseB", "baseline", "retest", "holdout"] as const;
export type WordingStage = (typeof wordingStages)[number];
export type WordingSample = {
  kind: "headline" | "histogram";
  index: number;
  prompt: string;
  submitted: string;
  elapsedMs: number;
  responseMs: number | null;
  observed: string;
  posted: number;
  path: "local" | "model" | "server" | "unknown";
  pass: boolean;
  checks: Record<string, boolean>;
  calls: MeasuredCall[];
};

export type WordingRun = { revision: string; fixtureHash: string; rows: WordingSample[] };
export type WordingStudy = Record<WordingStage, WordingRun>;

function median(times: number[]) {
  if (!times.length) return null;
  const sorted = [...times].sort((a, b) => a - b);
  const k = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[k] : (sorted[k - 1] + sorted[k]) / 2;
}

export function wordingSummary(rows: WordingSample[]) {
  const direct = rows.filter((r) => r.path === "local");
  const model = rows.filter((r) => r.path === "model");
  const usage = totals(
    rows.map((row) => {
      const route = row.path === "local" ? "direct" : row.calls[0]?.provider;
      return route ? { route, calls: row.calls } : null;
    }),
  );
  return {
    ...usage,
    samples: rows.length,
    passed: rows.filter((r) => r.pass).length,
    kept: rows.filter((r) => r.checks.continuity).length,
    model: model.length,
    elapsed: median(rows.map((r) => r.elapsedMs)),
    localElapsed: median(direct.map((r) => r.elapsedMs)),
    modelElapsed: median(model.map((r) => r.elapsedMs)),
    modelProcessing: median(model.map((r) => r.calls.reduce((sum, call) => sum + call.ms, 0))),
  };
}
