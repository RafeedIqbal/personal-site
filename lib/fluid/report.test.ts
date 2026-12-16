import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { changes, frames, distribution, type Observation } from "./report/adaptive.ts";
import { comparisonPath, initialComparison, readComparison, readReport } from "./report/links.ts";
import { breakdown, metrics, midpointMedian, percentile, ranked, tasks, type Study } from "./report/metrics.ts";
import {
  prompts,
  services,
  trials,
  clubExample,
  fluidSession,
  fluidUse,
  captureType,
  time,
  type Service,
} from "./report/builders.ts";
import { policy } from "./server/policy.ts";
import { modelIds, price, requestModel, taskFor } from "./server/providers.ts";
import { patchRules, prepare } from "./server/compose.ts";
import { kinds } from "./design.ts";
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
      "parts",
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
    assert(m.parts && m.parts.length <= 32);
    for (const part of m.parts) {
      assert.deepEqual(Object.keys(part).sort(), ["kind", "rows"]);
      assert(kinds.includes(part.kind));
      assert(Number.isInteger(part.rows) && part.rows >= 0 && part.rows <= 32);
    }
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
  assert.equal(summary.passed, study.runs.filter((r) => r.ok && !r.checks.includes(false)).length);
  assert.equal(summary.valid, study.runs.filter((r) => r.ok).length);
  const known = study.runs.filter((r) => r.tokens);
  assert.equal(summary.known, known.length);
  assert.equal(summary.nanoUSD, known.reduce((sum, r) => sum + price(r.provider, r.tokens!), 0));
  if (known.length !== study.runs.length) assert.equal(summary.perSuccess, null);
  for (const task of tasks) {
    const rows = breakdown(study, task);
    assert.equal(rows.length, task === "restyle" ? 5 : 4);
    assert(rows.every((row) => row.count === 12));
  }
});

test("task priors track the winning effort within each provider, with specialist eligibility", async () => {
  const design = start("Ride", "studio");
  insert(design, "hero");
  const more: Study = JSON.parse(readFileSync("public/fluid/benchmarks/builds.json", "utf8"));
  assert.deepEqual(breakdown(more).map((r) => [r.lane, r.count]), [["luna-none", 18], ["luna-low", 18]]);
  for (const trial of more.runs) {
    assert.equal(trial.nanoUSD, trial.tokens ? price(trial.provider, trial.tokens) : null);
    assert.equal(trial.provider, "openai");
    assert.equal(trial.model, modelIds.openai);
  }
  for (const task of tasks) {
    const ranks = ranked(study, task);
    const luna = ranks.filter((r) => r.lane.startsWith("luna-"));
    const best = luna.filter((r) => r.passed === luna[0].passed).map((r) => r.lane);
    const tie = task === "build" && best.includes("luna-none") && best.includes("luna-low");
    assert.equal("luna-" + policy[task].effort, tie ? ranked(more, "build")[0].lane : best[0]);
    for (const provider of ["claude", "openai"] as const) {
      const best = ranks.find((r) =>
        provider === "claude" ? r.lane === "haiku" : r.lane === "luna-" + policy[task].effort,
      )!;
      assert.equal(best.count, 12);
      assert.deepEqual([best.p50, Math.round(best.nanoUSD / best.passed), best.passed], policy[task][provider]);
    }
    const prompt = study.cases.find((c) => c.task === task)!.prompt;
    const input = { prompt, focus: "page", design: task === "edit" || task === "restyle" ? design : null };
    assert.equal(taskFor(prompt, input.design), task);
    let effort;
    const compiled = prepare(prompt, input.design, input.focus);
    await assert.rejects(
      requestModel(
        "openai",
        {},
        input,
        compiled,
        new AbortController().signal,
        () => {},
        async (_, init) => {
          const body = JSON.parse(String(init?.body));
          effort = body.reasoning.effort;
          if (input.design) {
            assert.equal(body.instructions, compiled.instructions);
            assert.equal(body.input, compiled.input);
            assert.equal(body.prompt_cache_options, undefined);
          } else {
            assert.equal(body.store, false);
            assert.deepEqual(body.prompt_cache_options, { mode: "explicit" });
            const [rules, specific] = body.input[0].content;
            assert.equal(body.input[0].role, "developer");
            assert.equal(rules.text, patchRules);
            assert.deepEqual(rules.prompt_cache_breakpoint, { mode: "explicit" });
            assert(!rules.text.includes(prompt));
            assert.equal(specific.prompt_cache_breakpoint, undefined);
            assert.equal(rules.text + specific.text, compiled.instructions);
            assert.deepEqual(body.input[1], { role: "user", content: compiled.input });
          }
          return new Response("", { status: 503 });
        },
      ),
      /503/,
    );
    assert.equal(effort, policy[task].effort);
  }
});

test("timing summaries retain the convention used for each study", () => {
  const even = Object.freeze([300, 100, 200, 201]);
  assert.equal(percentile([...even], 0.5), 200);
  assert.equal(midpointMedian(even), 200.5);
  assert.equal(midpointMedian([300, 100, 200]), 200);
  assert.equal(midpointMedian([]), null);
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
  assert.equal(time({ outcome: "observed", ms: 42123, bound: "upper", note: "" }), "≤ 42.2 s");
  assert.equal(time(trials.lovable.steps[0]), "111.0–149.7 s");
  assert.equal(time(trials.bolt.steps[0]), "66.4–105.9 s");
  assert.equal(time(trials.bolt.steps[1]), "48.6–65.3 s");
  assert.equal(time(trials.v0.steps[1]), "13.5–66.5 s");
  assert.equal(time(trials.claude.steps[0]), "≤ 546.3 s");
  assert.equal(captureType(trials.fluid?.steps[0]), "Full page");
  assert.equal(captureType(trials.gemini.steps[1]), "Partial view");
});

test("public comparisons include only completed trials and separate plan labels from model settings", () => {
  const folder = "public/fluid/benchmarks/";
  const text = readFileSync(folder + "builders.json", "utf8");
  assert(!/@|__lovable_|x-vercel|bypass|bearer |access_token|\.vercel\.app|127\.0\.0\.1/i.test(text));
  const report = JSON.parse(text);
  assert.deepEqual(report.prompts, prompts);
  assert.equal(report.standalone.length, Object.keys(services).length);
  assert.deepEqual(
    report.standalone.map((r: { id: string }) => r.id),
    Object.keys(services),
  );
  assert.equal(report.version, 2);
  assert.deepEqual(
    report.standalone.map((row: { plan: string }) => row.plan),
    ["Production API", "Free", "Free", "Free", "Free", "Ultra", "Work Pro"],
  );
  assert.equal(trials.claude.planChecked, "16 Dec 2026");
  assert.equal(trials.gemini.planChecked, "16 Dec 2026");
  assert.equal(trials.v0.mode, "v0 Max");
  const captures = new Set<string>();
  for (const item of report.standalone) {
    const trial = trials[item.id as Service];
    assert.equal(item.plan, trial.plan);
    assert.equal(item.mode, trial.mode);
    assert.equal(item.usage, trial.usage);
    assert.equal(item.planChecked, trial.planChecked);
    assert.equal(item.steps.length, prompts.length);
    assert.equal(item.note, trial.note);
    for (const [i, raw] of item.steps.entries()) {
      const { submitted, step, ...info } = raw;
      assert.equal(step, i + 1);
      assert.deepEqual(info, trial.steps[i]);
      assert.equal(info.outcome, "observed");
      assert(info.ms && info.ms > 0 && info.image && info.cost && Date.parse(submitted) > 0);
      assert(info.alt?.length);
      assert.equal(info.image, item.id + "-" + step + ".jpg");
      assert(!captures.has(info.image));
      captures.add(info.image);
      const jpeg = readFileSync(folder + info.image);
      assert.equal(jpeg.readUInt16BE(), 0xffd8);
      assert.equal(jpeg.readUInt16BE(jpeg.length - 2), 0xffd9);
    }
  }
  assert.equal(captures.size, 21);
  const later = report.laterExample;
  assert.equal(later.browserTimings, null);
  assert.deepEqual(later.steps, clubExample.steps);
  assert.deepEqual(later.prompts, prompts);
  assert.equal(
    later.estimatedNanoUSD,
    price("openai", { input: later.inputTokens, output: later.outputTokens, write: 3665 }),
  );
  for (const item of clubExample.steps) {
    assert(item.alt && item.image && !item.ms && !captures.has(item.image));
    const image = readFileSync(folder + item.image);
    assert.equal(image.readUInt16BE(), 0xffd8);
    assert.equal(image.readUInt16BE(image.length - 2), 0xffd9);
  }
  assert.equal(captureType(trials.v0?.steps[2]), "Full page");
  assert.equal(report.fluid.commit, fluidSession.commit);
  assert.equal(report.fluid.host, fluidSession.host);
  assert.equal(report.fluid.modelMs, fluidSession.steps[0].receipt.calls.reduce((sum, call) => sum + call.ms, 0));
  assert.deepEqual(report.fluid.calls.slice(1), [0, 0]);
  assert.equal(fluidUse.direct, 2);
  assert(fluidUse.calls > 0);
  assert.deepEqual(report.fluid.receipts, fluidSession.steps.map((step) => step.receipt));
  assert.deepEqual(report.fluid.estimatedNanoUSD, [fluidUse.nanoUSD, 0, 0]);
  assert.deepEqual(report.fluid.inputTokens, [fluidUse.input, 0, 0]);
  assert.deepEqual(report.fluid.outputTokens, [fluidUse.output, 0, 0]);
});

test("the hosted wording study separates tuned requests and independent follow-ups", async () => {
  const { wordingSummary } = await import("./report/wording.ts");
  const study: import("./report/wording.ts").WordingStudy = JSON.parse(
    readFileSync("public/fluid/benchmarks/wording.json", "utf8"),
  );
  assert.deepEqual(
    study.baseline.rows.map((r) => r.prompt),
    study.retest.rows.map((r) => r.prompt),
  );
  assert.equal(study.baseline.fixtureHash, study.retest.fixtureHash);
  assert.notEqual(study.retest.fixtureHash, study.holdout.fixtureHash);
  assert.notEqual(study.baseline.revision, study.retest.revision);
  assert.equal(study.retest.revision, study.holdout.revision);
  for (const [current, original] of [[study.releaseA, study.retest], [study.releaseB, study.holdout]]) {
    assert.equal(current.revision, fluidSession.commit);
    assert.deepEqual(current.rows.map((r) => r.prompt), original.rows.map((r) => r.prompt));
    assert.notEqual(current.fixtureHash, original.fixtureHash);
    assert.equal(current.rows.length, 20);
    const charts = current.rows.filter((row) => row.kind === "histogram");
    assert.equal(charts.length, 10);
    for (const chart of charts) {
      assert(chart.pass && chart.checks.unit && chart.checks.rendered && chart.checks.continuity);
      assert.equal(chart.path, "local");
      assert.deepEqual(chart.calls, []);
    }
    for (const row of current.rows) {
      assert.equal(row.pass, Object.values(row.checks).every(Boolean));
      assert.equal(row.posted, row.path === "local" ? 0 : 1);
      for (const call of row.calls) {
        assert.equal(call.nanoUSD, call.tokens ? price(call.provider, call.tokens) : null);
      }
    }
  }
  for (const [source, local, elapsed, cost] of [
    [study.baseline, 2, 4460, 9512755],
    [study.retest, 16, 52, 2318950],
    [study.holdout, 8, 3491, 6184225],
  ] as const) {
    const summary = wordingSummary(source.rows);
    assert.equal(summary.samples, 20);
    assert.equal(summary.passed, 20);
    assert.equal(summary.kept, 20);
    assert.equal(summary.direct, local);
    assert.equal(summary.elapsed, elapsed);
    assert.equal(summary.nanoUSD, cost);
    assert(!summary.missing);
    for (const r of source.rows) {
      assert.equal(r.pass, Object.values(r.checks).every(Boolean));
      assert.equal(r.posted, r.path === "local" ? 0 : 1);
      assert.equal(r.posted, r.calls.length);
      for (const c of r.calls) {
        assert(c.tokens && c.ok && c.ms <= r.elapsedMs);
        assert.equal(price(c.provider, c.tokens), c.nanoUSD);
      }
    }
  }
});

test("all report downloads reconcile with the editor, model choices and pricing without paid work", async () => {
  const { execFileSync } = await import("node:child_process");
  for (const [name, ...args] of [
    ["policy"],
    ["cache"],
    ["wording", "--verify"],
    ["compare"],
    ["stock"],
    ["costs"],
  ]) {
    execFileSync(process.execPath, [
      "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
      "scripts/fluid-" + name + ".mts",
      ...args,
    ]);
  }
  const { groups, summary } = JSON.parse(readFileSync("public/fluid/benchmarks/costs.json", "utf8"));
  assert.equal(groups.length, 8);
  const costs = JSON.parse(readFileSync("public/fluid/benchmarks/costs.json", "utf8"));
  assert.equal(costs.production.revision, fluidSession.commit);
  assert.equal(costs.production.prompts, 43);
  const live = groups.filter((row: { label: string }) => row.label.startsWith("Live ·"));
  assert.equal(live.length, 2);
  for (const key of ["attempts", "reported", "input", "output", "unknownOutputs", "nanoUSD"]) {
    const sum = groups.reduce((n: number, group: Record<string, number>) => n + group[key], 0);
    assert.equal(summary[key], sum);
    assert.equal(costs.production[key], live.reduce((s: number, g: Record<string, number>) => s + g[key], 0));
  }
  assert.deepEqual(groups.slice(0, 3).map((g: { attempts: number }) => g.attempts), [252, 36, 52]);
  assert(summary.reported > 0 && summary.reported <= summary.attempts);
});

test("Learn More accepts only named destinations inside the report", () => {
  assert.equal(readReport("#learn"), "overview");
  for (const section of [
    "crm", "stock", "wording", "models", "comparison", "costs", "architecture", "screenshots",
  ])
    assert.equal(readReport("#learn/" + section), section);
  for (const invalid of ["", "#tour", "#learn/", "#learn/other", "#learn/crm/more", "#learn/crm?x=1", "#learn/#fr-crm"])
    assert.equal(readReport(invalid), null);
});

test("comparison links address only known report outputs on the club example", () => {
  const url = (path: string) => new URL(path, "https://example.org");
  for (const step of [0, 1, 2] as const) {
    for (const other of Object.keys(services) as Service[]) {
      if (other === "fluid") continue;
      const view = { step, other, all: false } as const;
      assert.deepEqual(readComparison(url(comparisonPath(view))), view);
    }
    const gallery = { ...initialComparison, step, all: true };
    assert.deepEqual(readComparison(url(comparisonPath(gallery))), gallery);
  }
  for (const path of [
    "/fluid#compare/all/build",
    "/fluid/s/00000000000000000000000000000000#compare/all/build",
    "/fluid/demo/club#compare/fluid/build",
    "/fluid/demo/club#compare/toString/headline",
    "/fluid/demo/club#compare/all/other",
    "/fluid/demo/club#compare/all/histogram/private",
  ])
    assert.equal(readComparison(url(path)), null);
});

test("The adaptive benchmark has every typed command and both timing boundaries for every session", () => {
  const data = JSON.parse(readFileSync("public/fluid/benchmarks/adaptive.json", "utf8"));
  assert.equal(data.build, "production");
  assert.equal(data.environment.host, "www.rafeed.dev");
  // Only the report and its evidence change after the measured release.
  assert.equal(data.environment.revision, fluidSession.commit);
  const earlier = JSON.parse(readFileSync("public/fluid/benchmarks/adaptive-4519fad.json", "utf8"));
  assert.equal(earlier.environment.revision, "4519fadebde329f2d3a8d6144b869e3e4c9aaab2");
  assert(Date.parse(data.ranAt) > Date.parse(earlier.ranAt));
  assert.deepEqual(data.environment.viewports, earlier.environment.viewports);
  assert.deepEqual(data.commands, earlier.commands);
  assert.deepEqual(data.method, earlier.method);
  assert.equal(data.completed, earlier.completed);
  assert.deepEqual(distribution(earlier.observations), {
    count: 264, median: 202.6, p95: 327.2, max: 546.8,
  });
  assert.equal(fluidSession.host, data.environment.host);
  assert.match(fluidSession.commit, /^[a-f0-9]{40}$/);
  const everyday = JSON.parse(readFileSync("public/fluid/benchmarks/requests.json", "utf8"));
  assert.equal(everyday.host, data.environment.host);
  assert.equal(everyday.revision, data.environment.revision);
  assert.equal(everyday.results.length, 43);
  assert.equal(everyday.passed, everyday.results.length);
  assert.equal(everyday.calls, 0);
  assert.equal(everyday.safeguards, everyday.results.filter((r: { target: string }) => r.target === "guard").length);
  for (const r of everyday.results) {
    assert.equal(r.passed, true);
    assert.equal(r.attemptedCalls, 0);
  }
  assert.deepEqual(data.environment.viewports, frames);
  assert.ok(data.rounds >= 10);
  assert.equal(data.completed, data.rounds * frames.length);
  assert.equal(data.apiRequests, 0);
  assert.equal(data.modelTokens, 0);
  assert.equal(data.modelCostUSD, 0);
  assert.deepEqual(
    data.commands,
    changes.map(([id, text]) => ({ id, text })),
  );
  const rows: Observation[] = data.observations;
  assert.equal(rows.length, changes.length * data.completed);
  for (let i = 1; i <= data.rounds; i++)
    for (const viewport of frames) {
      const group = rows.filter((r) => r.round === i && r.width === viewport.width);
      assert.deepEqual(
        group.map((r) => r.step),
        changes.map(([key]) => key),
      );
      for (const r of group) {
        assert.deepEqual(Object.keys(r).sort(), ["inputMs", "round", "step", "submitMs", "width"]);
        assert(Number.isFinite(r.inputMs) && r.submitMs > 0 && r.inputMs >= r.submitMs);
      }
    }
  const summary = distribution(rows);
  assert.equal(
    summary.median,
    percentile(
      rows.map((r) => r.submitMs),
      0.5,
    ),
  );
  assert.equal(
    summary.p95,
    percentile(
      rows.map((r) => r.submitMs),
      0.95,
    ),
  );
  assert.equal(distribution(rows, "inputMs").max, Math.max(...rows.map((r) => r.inputMs)));
});
