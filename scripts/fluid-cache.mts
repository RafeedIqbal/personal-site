// Compare the same validated patch protocol under two cache policies.
// No live API access without --live. Keep the raw replies on this machine.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { builds, cases, judge, sample } from "./fluid-cases.mts";
import { prepare } from "../lib/fluid/server/compose.ts";
import { buildMessages, modelIds, price, requestModel } from "../lib/fluid/server/providers.ts";
import { policy } from "../lib/fluid/server/policy.ts";
import type { Edit } from "../lib/fluid/design.ts";
import type { Usage } from "../lib/fluid/usage.ts";

const live = process.argv.includes("--live");
const replay = process.argv.includes("--replay");
const publish = process.argv.includes("--export");
assert(!(live && replay) && (!publish || replay));
const out = process.env.OUT || "output/fluid/cache-study";
const file = "public/fluid/benchmarks/cache.json";
if (live) {
  assert(process.env.CHATGPT_API_KEY, "OpenAI key required");
  assert(!existsSync(out), "Use an unused OUT directory for a fresh test");
  process.umask(0o077);
}
type Mode = "legacy" | "shared";
type Capture = {
  id: string;
  index: number;
  at: string;
  request: string;
  kind: Mode;
  status: number | null;
  ms: number;
  tokens: Usage | null;
  estimated: number | null;
  valid: boolean;
  checks: boolean[];
  passed: boolean;
  edit?: Edit;
};

type Result = Omit<Capture, "edit"> & {
  scope: "create" | "modify";
  effort: string;
};
const results: Result[] = [];
const previous = !live && !replay ? JSON.parse(readFileSync(file, "utf8")) : null;
for (const [scope, briefs] of [
  ["create", [...cases.filter((c) => c.task !== "edit" && c.task !== "restyle"), ...builds]],
  ["modify", cases.filter((c) => c.task === "edit" || c.task === "restyle")],
] as const) {
  if (live) mkdirSync(out + "/" + scope, { recursive: true });
  const visited = new Set<string>();
  for (let index = 0; index < briefs.length; index++) {
    const c = briefs[(index * 7) % briefs.length];
    assert(!visited.has(c.id));
    visited.add(c.id);
    const input = sample(c, 4);
    const prepared = prepare(input.prompt, input.design, input.focus, input.variation);
    const effort = policy[c.task].effort;
    const request = createHash("sha256").update(JSON.stringify({ input, prepared, effort })).digest("hex");
    const order: Mode[] = index % 2 ? ["legacy", "shared"] : ["shared", "legacy"];
    for (const kind of order) {
      const location = out + "/" + scope + "/" + index + "-" + kind + ".json";
      if (live) {
        const at = new Date().toISOString();
        const start = performance.now();
        let edit: Edit | undefined;
        let tokens: Usage | null = null;
        let status: number | null = null;
        try {
          ({ edit } = await requestModel(
            "openai",
            { CHATGPT_API_KEY: process.env.CHATGPT_API_KEY },
            input,
            prepared,
            AbortSignal.timeout(50000),
            (t) => (tokens = t),
            async (url, init) => {
              const body = JSON.parse(String(init?.body));
              assert.equal(body.reasoning.effort, policy[c.task].effort);
              delete body.instructions;
              delete body.prompt_cache_options;
              Object.assign(
                body,
                kind === "shared"
                  ? buildMessages(prepared)
                  : { instructions: prepared.instructions, input: prepared.input },
              );
              const response = await fetch(url, { ...init, body: JSON.stringify(body) });
              status = response.status;
              return response;
            },
          ));
        } catch (e) {
          if (e instanceof assert.AssertionError) throw e;
          console.log(scope, c.id, kind, "No validated edit");
        }
        const ms = Math.round(performance.now() - start);
        const score = judge(c, edit?.design);
        const row: Capture = {
          id: c.id,
          index,
          at,
          request,
          kind,
          status,
          ms,
          tokens,
          estimated: tokens ? price("openai", tokens) : null,
          ...score,
          passed: score.valid && score.checks.every(Boolean),
          edit,
        };
        writeFileSync(location, JSON.stringify(row, null, 2) + "\n");
        // Keep failed attempts, even when a connection drops before the HTTP response.
      }
      const run: Capture = previous
        ? previous.runs[results.length]
        : JSON.parse(readFileSync(location, "utf8"));
      assert.equal(run.kind, kind);
      assert.equal(run.id, c.id);
      assert.equal(run.index, index);
      if (!previous) {
        const score = judge(c, run.edit?.design);
        assert.equal(run.valid, score.valid);
        assert.deepEqual(run.checks, score.checks);
      }
      assert.match(run.request, /^[a-f0-9]{64}$/);
      assert.equal(new Date(run.at).toISOString(), run.at);
      assert(Number.isSafeInteger(run.ms) && run.ms > 0);
      assert.equal(run.checks.length, c.checks.length);
      assert(run.checks.every((v) => typeof v === "boolean"));
      assert.equal(typeof run.valid, "boolean");
      assert.equal(run.passed, run.valid && run.checks.every(Boolean));
      assert(run.status === null || (Number.isInteger(run.status) && run.status >= 100 && run.status < 600));
      if (run.status !== 200) assert(!run.valid && !run.passed);
      assert.equal(run.estimated, run.tokens ? price("openai", run.tokens) : null);
      for (const [key, n] of Object.entries(run.tokens ?? {})) {
        assert(["input", "output", "write", "longWrite", "cached", "reasoning"].includes(key));
        assert(n !== null && Number.isSafeInteger(n) && n >= 0);
      }
      assert.equal(run.request, request, "Cache study differs from the current request or reasoning effort");
      if (kind === order[1]) assert.equal(run.request, results.at(-1)!.request);
      const { at, status, ms, tokens, estimated, passed, valid, checks } = run;
      results.push({
        scope,
        id: c.id,
        index,
        kind,
        effort,
        request: run.request,
        at,
        status,
        ms,
        tokens,
        estimated,
        valid,
        passed,
        checks,
      });
    }
  }
}
const archive = {
  version: 1,
  model: modelIds.openai,
  method:
    "One pair per brief, alternating order. Legacy uses top-level instructions and the default prompt cache. Shared marks just the constant patch protocol in a developer message. Time in milliseconds includes API transport and validation. Estimated costs in nanodollars. No fallback. New pages and follow-up edits are separate groups.",
  cases: [...cases, ...builds].map(({ id, prompt, checks, task }) => ({
    id,
    task,
    prompt,
    checks: checks.map((c) => c.label),
  })),
  runs: results,
};
if (publish) writeFileSync(file, JSON.stringify(archive, null, 2) + "\n");
if (previous) assert.deepEqual(previous, archive);
const median = (list: number[]) => {
  list.sort((a, b) => a - b);
  return (list[Math.floor(list.length / 2)] + list[Math.floor((list.length - 1) / 2)]) / 2;
};
const summary = [];
for (const scope of ["create", "modify"]) {
  for (const mode of ["legacy", "shared"]) {
    const runs = results.filter((r) => r.scope === scope && r.kind === mode);
    summary.push({
      scope,
      mode,
      attempts: runs.length,
      passed: runs.filter((r) => r.passed).length,
      reported: runs.filter((r) => r.tokens !== null).length,
      hits: runs.filter((r) => r.tokens?.cached).length,
      median: median(runs.map((r) => r.ms)),
      nanoUSD: runs.reduce((s, r) => s + (r.estimated ?? 0), 0),
      input: runs.reduce((s, r) => s + (r.tokens?.input ?? 0), 0),
      cached: runs.reduce((s, r) => s + (r.tokens?.cached ?? 0), 0),
      output: runs.reduce((s, r) => s + (r.tokens?.output ?? 0), 0),
    });
  }
}
const figures = "lib/fluid/report/cache.json";
if (publish) writeFileSync(figures, JSON.stringify(summary, null, 2) + "\n");
if (previous) assert.deepEqual(JSON.parse(readFileSync(figures, "utf8")), summary);
console.table(summary);
