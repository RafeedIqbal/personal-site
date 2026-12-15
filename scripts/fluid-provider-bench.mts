// One request at a time, no automatic fallbacks, no user content. The default
// mode exercises the test matrix without keys, model usage or network access.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { cases as primary, builds, judge, sample } from "./fluid-cases.mts";
import { type Design, kinds, FluidError } from "../lib/fluid/design.ts";
import {
  lanes,
  tasks,
  ranked,
  metrics,
  type Study,
  type Lane,
  type Measurement,
} from "../lib/fluid/report/metrics.ts";
import { prepare } from "../lib/fluid/server/compose.ts";
import {
  canChooseStyle,
  modelIds,
  price,
  requestModel,
  taskFor,
  Refusal,
  InvalidPagePlan,
  TemporaryFailure,
  type Keys,
  type Provider,
  type Usage,
} from "../lib/fluid/server/providers.ts";

const tiebreak = process.argv.includes("--builds");
const cases = tiebreak ? builds : primary;
const artifact = "public/fluid/benchmarks/" + (tiebreak ? "builds" : "providers") + ".json";
const live = process.argv.includes("--live");
const replay = process.argv.includes("--replay");
const publish = process.argv.includes("--export");
assert(!live || !replay, "Use either --live or --replay");
assert(!publish || replay, "Export only after a separate --replay");
const out = process.env.OUT || (tiebreak ? "output/fluid/build-study" : "output/fluid/provider-study");
const keys: Keys = {
  JEV_API_KEY: process.env.JEV_API_KEY,
  CHATGPT_API_KEY: process.env.CHATGPT_API_KEY,
  CLAUDE_API_KEY: process.env.CLAUDE_API_KEY,
};
if (live) {
  assert(
    keys.CHATGPT_API_KEY && (tiebreak || (keys.JEV_API_KEY && keys.CLAUDE_API_KEY)),
    "Supply the relevant API keys in the local environment.",
  );
  await mkdir(out, { recursive: true, mode: 0o700 });
}
const study: Study = {
  version: 1,
  started: "",
  ended: "",
  rounds: 3,
  cases: cases.map(({ id, task, prompt, checks }) => ({
    id,
    task,
    prompt,
    checks: checks.map((c) => c.label),
  })),
  runs: [],
};
// Raw designs stay local. Freeze a complete study against its inputs,
// judgments and responses on first replay. Later replays can verify the
// original run after planner changes, but --live can never mix revisions.
const lockFile = out + "/fingerprint.sha256";
const lock = replay && existsSync(lockFile) ? (await readFile(lockFile, "utf8")).trim() : null;
const archive = createHash("sha256").update(JSON.stringify(study.cases));
const seen = new Set<string>();
type Saved = { request: string; at: string; run: Measurement; design?: Design };
const laneProvider = (lane: Lane): Provider =>
  lane === "jev" ? "jev" : lane === "haiku" ? "claude" : "openai";
function failure(e: unknown) {
  if (e instanceof Refusal) return "refused";
  if (e instanceof InvalidPagePlan) return "invalid plan";
  if (e instanceof FluidError) return "invalid edit";
  if (e instanceof Error && /^(TimeoutError|AbortError)$/.test(e.name)) return "timeout";
  if (
    e instanceof TemporaryFailure &&
    /^(Provider returned \d{3}|Incomplete response|Unreadable response)$/.test(e.message)
  )
    return e.message;
  return "provider error";
}
for (let round = 1; round <= study.rounds; round++) {
  // Alternate task types, rotate the starting provider for each brief, and
  // reverse every second round to reduce temporal and cache ordering bias.
  for (let j = 0; j < cases.length; j++) {
    const brief = cases[((round % 2 ? j : cases.length - 1 - j) * (tiebreak ? 5 : 9)) % cases.length];
    const input = sample(brief, round);
    assert.equal(taskFor(input.prompt, input.design), brief.task);
    const eligible: Lane[] = tiebreak
      ? ["luna-none", "luna-low"]
      : lanes.filter((lane) => lane !== "jev" || canChooseStyle(input.prompt, input.design));
    assert.equal(eligible.includes("jev"), brief.task === "restyle");
    for (let k = 0; k < eligible.length; k++) {
      const lane = eligible[(round + j + k) % eligible.length];
      const provider = laneProvider(lane);
      const model = modelIds[provider];
      const id = brief.id;
      const file = out + "/" + round + "-" + id + "-" + lane + ".json";
      assert(!seen.has(file));
      seen.add(file);
      const t = performance.now();
      const prepared = prepare(input.prompt, input.design, input.focus, input.variation);
      const elapsed = performance.now() - t;
      const request = createHash("sha256")
        .update(JSON.stringify({ model, lane, input, prepared }))
        .digest("hex");
      let saved: Saved;
      if (!live && !replay) continue;
      if (replay || existsSync(file)) {
        saved = JSON.parse(await readFile(file, "utf8"));
        if (!lock) assert.equal(saved.request, request, "Request changed. Use a new OUT directory.");
        const verdict = judge(brief, saved.design);
        assert.deepEqual(
          { ok: verdict.valid, checks: verdict.checks, model, lane, id, round, provider },
          (({ ok, checks, model, lane, id, round, provider }) => ({
            ok,
            checks,
            model,
            lane,
            id,
            round,
            provider,
          }))(saved.run),
        );
        assert.equal(saved.run.nanoUSD, saved.run.tokens ? price(provider, saved.run.tokens) : null);
      } else {
        const at = new Date().toISOString();
        let tokens: Usage | null = null;
        let design: Design | undefined;
        let error: string | null = null;
        const start = performance.now();
        try {
          const answer = await requestModel(
            provider,
            keys,
            input,
            prepared,
            AbortSignal.timeout(22000),
            (usage) => {
              tokens = usage;
            },
            async (url, init) => {
              if (provider === "openai" && init && typeof init.body === "string") {
                const body = JSON.parse(init.body);
                body.reasoning = { effort: lane.slice(5) };
                return fetch(url, { ...init, body: JSON.stringify(body) });
              }
              return fetch(url, init);
            },
          );
          design = answer.edit.design;
        } catch (e) {
          error = failure(e);
        }
        const ms = Math.round(performance.now() - start + elapsed);
        const { valid: ok, checks } = judge(brief, design);
        const run = {
          model,
          id,
          lane,
          provider,
          round,
          ok,
          ms,
          checks,
          error,
          tokens,
          nanoUSD: tokens ? price(provider, tokens) : null,
        };
        saved = { request, at, run, design };
        await writeFile(file, JSON.stringify(saved, null, 2) + "\n", { mode: 0o600, flag: "wx" });
        console.log(
          seen.size,
          round,
          id,
          lane,
          ms,
          checks.filter(Boolean).length + "/" + checks.length,
          error ?? "",
        );
      }
      archive.update(JSON.stringify({ input, saved }));
      if (!study.started || saved.at < study.started) study.started = saved.at;
      const end = new Date(Date.parse(saved.at) + saved.run.ms).toISOString();
      if (end > study.ended) study.ended = end;
      // Public structure lets readers distinguish a useful alternative from
      // a missed check. Never copy text or settings into the export.
      const parts =
        saved.design?.parts.map((part) => {
          assert(kinds.includes(part.kind));
          return { kind: part.kind, rows: part.items.length };
        }) ?? [];
      study.runs.push({ ...saved.run, parts });
    }
  }
}
console.log(cases.length, "briefs", study.rounds, "rounds", seen.size, "planned calls");
if (!live && !replay && existsSync(artifact)) {
  const published: Study = JSON.parse(await readFile(artifact, "utf8"));
  assert.deepEqual(published.cases, study.cases);
  assert.equal(published.runs.length, seen.size);
  for (const run of published.runs) {
    assert(seen.delete(out + "/" + run.round + "-" + run.id + "-" + run.lane + ".json"));
    assert.equal(run.provider, laneProvider(run.lane));
    assert.equal(run.model, modelIds[run.provider]);
    assert.equal(run.nanoUSD, run.tokens ? price(run.provider, run.tokens) : null);
  }
  console.log("Reproducing the published summary without API calls.");
  Object.assign(study, published);
}
if (study.runs.length) {
  if (replay) {
    const fingerprint = archive.digest("hex");
    if (lock) assert.equal(fingerprint, lock, "Archived study or test inputs changed.");
    else await writeFile(lockFile, fingerprint + "\n", { mode: 0o600, flag: "wx" });
  }
  console.log(metrics(study.runs));
  for (const task of tasks)
    console.table(
      ranked(study, task).map(({ lane, count, valid, passed, p50, p90, perSuccess }) => ({
        task,
        lane,
        count,
        valid,
        passed,
        p50,
        p90,
        perSuccess,
      })),
    );
  if (publish) {
    // Construct the public artifact explicitly. Never serialize the SDK
    // response, local page design, HTTP headers or configuration.
    const safe = {
      ...study,
      runs: study.runs.map(
        ({ model, id, lane, provider, round, ok, ms, checks, error, tokens, nanoUSD, parts }) => ({
          model,
          id,
          lane,
          provider,
          round,
          ok,
          ms,
          checks,
          parts,
          error,
          nanoUSD,
          tokens: tokens && {
            input: tokens.input,
            output: tokens.output,
            cached: tokens.cached,
            write: tokens.write,
            longWrite: tokens.longWrite,
            reasoning: tokens.reasoning,
          },
        }),
      ),
    };
    await mkdir("public/fluid/benchmarks", { recursive: true });
    await writeFile(artifact, JSON.stringify(safe) + "\n");
  }
}
