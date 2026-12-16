// Reconcile the published experiments without contacting a provider. Each
// receipt belongs to one experiment even when two prompts are identical.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import stock from "../public/fluid/benchmarks/stock.json" with { type: "json" };
import providers from "../public/fluid/benchmarks/providers.json" with { type: "json" };
import builds from "../public/fluid/benchmarks/builds.json" with { type: "json" };
import cache from "../public/fluid/benchmarks/cache.json" with { type: "json" };
import wording from "../public/fluid/benchmarks/wording.json" with { type: "json" };
import builders from "../public/fluid/benchmarks/builders.json" with { type: "json" };
import type { MeasuredCall } from "../lib/fluid/usage.ts";

type Entry = Pick<MeasuredCall, "tokens" | "nanoUSD">;
function summarize(label: string, file: string, calls: Entry[]) {
  const reported = calls.filter(
    (c): c is { nanoUSD: number; tokens: NonNullable<Entry["tokens"]> } =>
      c.nanoUSD != null && c.tokens != null,
  );
  return {
    label,
    file,
    attempts: calls.length,
    reported: reported.length,
    input: reported.reduce((n, c) => n + c.tokens.input, 0),
    output: reported.reduce((n, c) => n + (c.tokens.output ?? 0), 0),
    unknownOutputs: reported.filter((c) => c.tokens.output === null).length,
    nanoUSD: reported.reduce((n, c) => n + c.nanoUSD, 0),
  };
}
const { fluid, laterExample } = builders;
assert.deepEqual(fluid.calls, fluid.receipts.map((r) => r.calls.length));
assert.deepEqual(fluid.calls.slice(1), [0, 0]);
assert.deepEqual(fluid.estimatedNanoUSD.slice(1), [0, 0]);
const groups = [
  summarize("Model comparison", "providers.json", providers.runs),
  summarize("Extra build trials", "builds.json", builds.runs),
  summarize(
    "Cache comparison",
    "cache.json",
    cache.runs.map(({ estimated, tokens }) => ({ nanoUSD: estimated, tokens })),
  ),
  summarize("Jev · stock requests", "stock.json", stock.trials.flatMap((trial) => trial.calls)),
  summarize("Live · cycling site", "builders.json", fluid.receipts.flatMap((receipt) => receipt.calls)),
  summarize(
    "Live · wording tests",
    "wording.json",
    [...wording.releaseA.rows, ...wording.releaseB.rows].flatMap((row) => row.calls),
  ),
  summarize(
    "Preview · wording tests",
    "wording.json",
    [...wording.baseline.rows, ...wording.retest.rows, ...wording.holdout.rows].flatMap((row) => row.calls),
  ),
  summarize("Saved demo", "builders.json", [
    {
      tokens: { input: laterExample.inputTokens, output: laterExample.outputTokens },
      nanoUSD: laterExample.estimatedNanoUSD,
    },
  ]),
];
function sum(rows: typeof groups) {
  const total = (key: Exclude<keyof (typeof groups)[number], "label" | "file">) =>
    rows.reduce((n, row) => n + row[key], 0);
  return {
    attempts: total("attempts"),
    reported: total("reported"),
    input: total("input"),
    output: total("output"),
    unknownOutputs: total("unknownOutputs"),
    nanoUSD: total("nanoUSD"),
  };
}
const summary = sum(groups);
assert.equal(fluid.host, "www.rafeed.dev");
assert.equal(wording.releaseA.revision, fluid.commit);
assert.equal(wording.releaseB.revision, fluid.commit);
const production = {
  revision: fluid.commit,
  prompts: builders.prompts.length + wording.releaseA.rows.length + wording.releaseB.rows.length,
  ...sum(groups.filter((row) => row.label.startsWith("Live ·"))),
};
for (const row of [...groups, summary]) {
  assert(row.reported <= row.attempts && row.unknownOutputs <= row.reported);
  for (const value of [row.input, row.output, row.nanoUSD]) assert(Number.isSafeInteger(value) && value >= 0);
}
const evidence = {
  version: 2,
  method:
    "Estimated Fluid model usage in these published experiments only. One USD is one billion nanoUSD. Production covers only the timed three-prompt run and the two wording replays. The overall total also includes the separate provider and stock experiments and older preview evidence. Missing receipts are excluded from costs. Input includes cached tokens. Unreported free output counts are omitted. No hosting, development, competitor or subscription costs are included.",
  groups,
  production,
  summary,
};
const file = "public/fluid/benchmarks/costs.json";
if (process.argv.includes("--export")) writeFileSync(file, JSON.stringify(evidence, null, 2) + "\n");
else assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), evidence);
console.table(groups);
console.log(summary);
