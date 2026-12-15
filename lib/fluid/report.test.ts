import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { metrics, percentile, ranked, tasks, type Study } from "./report/metrics.ts";
import { time } from "./report/builders.ts";
import { policy } from "./server/policy.ts";
import { modelIds, price, requestModel, taskFor } from "./server/providers.ts";
import { prepare } from "./server/compose.ts";
import { start, insert } from "./catalog.ts";

const study: Study = JSON.parse(readFileSync("public/fluid/benchmarks/providers.json", "utf8"));

test("published provider evidence has complete matched rounds, reconciled receipts and no raw content", () => {
  const seen = new Set<string>();
  for (const m of study.runs) {
    assert.deepEqual(Object.keys(m).sort(), [
      "checks",
      "error",
      "id",
      "lane",
      "model",
      "ms",
      "nanoUSD",
      "ok",
      "provider",
      "round",
      "tokens",
    ]);
    const c = study.cases.find((c) => c.id === m.id)!;
    assert(c);
    const id = [m.id, m.round, m.lane].join("/");
    assert(!seen.has(id));
    seen.add(id);
    assert(m.round >= 1 && m.round <= study.rounds);
    assert.equal(m.checks.length, c.checks.length);
    if (m.lane === "jev") assert.equal(c.task, "restyle");
    assert.equal(m.model, modelIds[m.provider]);
    assert(m.ms > 0);
    if (m.tokens) {
      assert(
        Object.keys(m.tokens).every((k) =>
          ["input", "cached", "write", "longWrite", "output", "reasoning"].includes(k),
        ),
      );
      assert.equal(m.nanoUSD, price(m.provider, m.tokens));
      assert((m.tokens.reasoning ?? 0) <= (m.tokens.output ?? 0));
    } else assert.equal(m.nanoUSD, null);
  }
  const summary = metrics(study.runs);
  assert.equal(summary.count, 252);
  assert.equal(summary.passed, 203);
  assert.equal(summary.valid, 238);
  assert.equal(summary.known, 247);
  assert.equal(summary.nanoUSD, 161364792);
  assert.equal(summary.perSuccess, null);
});

test("task priors track the winning effort within each provider, with specialist eligibility", async () => {
  const design = start("Ride", "studio");
  insert(design, "hero");
  for (const task of tasks) {
    const ranks = ranked(study, task);
    if (task === "build") {
      const more: Study = JSON.parse(readFileSync("public/fluid/benchmarks/builds.json", "utf8"));
      assert.equal(ranks[0].passed, ranks[1].passed);
      const [first, second] = ranked(more, "build");
      assert.equal(first.lane, "luna-" + policy.build.effort);
      assert.deepEqual([first.valid, second.valid, first.passed, second.passed], [18, 13, 9, 6]);
      const extended = metrics([...study.runs, ...more.runs]);
      assert.deepEqual([extended.count, extended.known, extended.nanoUSD], [288, 280, 183012442]);
    } else assert.equal(ranks[0].lane, task === "restyle" ? "jev" : "luna-" + policy[task].effort);
    for (const provider of ["claude", "openai"] as const) {
      const best = ranks.find((r) =>
        provider === "claude" ? r.lane === "haiku" : r.lane === "luna-" + policy[task].effort,
      )!;
      assert.equal(best.count, 12);
      assert.deepEqual([best.p50, best.perSuccess, best.passed], policy[task][provider]);
    }
    const prompt = study.cases.find((c) => c.task === task)!.prompt;
    const input = { prompt, focus: "page", design: task === "edit" || task === "restyle" ? design : null };
    assert.equal(taskFor(prompt, input.design), task);
    let effort;
    await assert.rejects(
      requestModel(
        "openai",
        {},
        input,
        prepare(prompt, input.design, input.focus),
        new AbortController().signal,
        () => {},
        async (_, init) => {
          effort = JSON.parse(String(init?.body)).reasoning.effort;
          return new Response("", { status: 503 });
        },
      ),
      /503/,
    );
    assert.equal(effort, policy[task].effort);
  }
});
test("passing-only nearest rank timing and observed cost include different denominators", () => {
  const m = study.runs.find((r) => r.tokens && r.ok && r.checks.every(Boolean))!;
  const results = metrics([
    { ...m, ms: 300 },
    { ...m, ms: 1, checks: [false] },
    { ...m, ms: 200 },
  ]);
  assert.equal(results.p50, 200);
  assert.equal(results.p90, 300);
  assert.equal(results.perSuccess, Math.round((3 * m.nanoUSD!) / 2));
  assert.equal(percentile([], 0.9), null);
  assert.equal(time({ outcome: "observed", ms: 198746, bound: "upper", note: "" }), "≤ 198.8 s");
  assert.equal(time({ outcome: "partial", ms: 150065, bound: "lower", note: "" }), "≥ 150.0 s");
  assert.equal(time(), "—");
});
