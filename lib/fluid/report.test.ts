import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { changes, frames, distribution, type Observation } from "./report/adaptive.ts";
import { comparisonPath, initialComparison, readComparison } from "./report/links.ts";
import { metrics, percentile, ranked, tasks, type Study } from "./report/metrics.ts";
import {
  prompts,
  services,
  trials,
  clubExample,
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
      for (const example of ["tasks", "products", "weekly"])
        assert(more.runs.some((m) => m.parts?.some((p) => p.kind === example)));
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
    ["Hosted preview", "Free", "Free", "Free", "Free", "Ultra", "Work Pro"],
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
  assert.deepEqual(report.fluid.calls, [1, 0, 0]);
  assert.equal(
    report.fluid.estimatedNanoUSD[0],
    price("openai", { input: 3413, output: 491, write: 3410, cached: 0, longWrite: 0 }),
  );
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

test("published experiment costs reconcile across all five sources without starting paid work", async () => {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, [
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
    "scripts/fluid-costs.mts",
  ]);
  const { groups, summary } = JSON.parse(readFileSync("public/fluid/benchmarks/costs.json", "utf8"));
  assert.equal(groups.length, 5);
  assert.deepEqual(summary, {
    attempts: 376,
    reported: 368,
    input: 1213603,
    output: 213531,
    unknownOutputs: 0,
    nanoUSD: 229253022,
  });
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
  assert.equal(data.environment.host, "loopback");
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
