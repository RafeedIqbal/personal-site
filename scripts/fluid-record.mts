// Import only the observed public workflow. Never publish a browser log or a
// generated draft. Review the pictures and update descriptive captions separately.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { prompts } from "../lib/fluid/report/builders.ts";
import { modelIds, price, taskFor } from "../lib/fluid/server/providers.ts";
import { policy } from "../lib/fluid/server/policy.ts";
import { totals, type Receipt } from "../lib/fluid/usage.ts";

const dir = process.argv[2];
assert(dir && resolve(dir).startsWith(resolve("output/fluid/comparisons") + "/run-"));
const capture = JSON.parse(readFileSync(resolve(dir, "steps.json"), "utf8"));
assert.deepEqual(capture.prompts, prompts);
assert.equal(capture.results.length, prompts.length);
const initial = capture.results[0];
const archived = initial.at === "2026-12-15T16:52:59.072Z";
const commit = archived ? "144f07b25fb2b5de2f2128194e25628b5ca51307" : capture.revision;
assert.match(commit, /^[a-f0-9]{40}$/);
if (!archived) {
  assert.equal(capture.host, "www.rafeed.dev");
  assert.equal(capture.effort, policy[taskFor(prompts[0], null)].effort);
}

const images: { name: string; data: Buffer }[] = [];
const steps = prompts.map((_, i) => {
  const r = capture.results[i];
  assert.equal(r.index, i);
  assert.equal(new Date(r.at).toISOString(), r.at);
  assert(r.seen && r.ms === r.elapsed && Number.isSafeInteger(r.ms) && r.ms > 0);
  assert.deepEqual(r.errors, []);
  assert.equal(typeof r.faqChanged, "boolean");
  if (i === 2) assert.deepEqual(r.counts, ["5", "4", "2", "3", "2"]);
  const usage: Receipt = r.usage;
  assert.deepEqual(r.totals, totals([usage]));
  assert.equal(r.requests, usage.route === "direct" ? 0 : 1);
  assert(["openai", "claude", "direct"].includes(usage.route));
  const calls = usage.calls.map(({ provider, model, ok, ms, tokens, nanoUSD }) => {
    assert.equal(modelIds[provider], model);
    assert.equal(typeof ok, "boolean");
    assert(Number.isSafeInteger(ms) && ms > 0);
    assert.equal(nanoUSD, tokens ? price(provider, tokens) : null);
    if (tokens) {
      for (const [field, value] of Object.entries(tokens)) {
        assert(["input", "output", "cached", "write", "longWrite", "reasoning"].includes(field));
        assert(value === null || (Number.isSafeInteger(value) && value >= 0));
      }
    }
    return { provider, model, ok, ms, tokens, nanoUSD };
  });
  const name = "fluid-" + (i + 1) + ".jpg";
  const data = readFileSync(resolve(dir, name));
  assert(data.length > 1024 && data.readUInt16BE(0) === 0xffd8 && data.readUInt16BE(data.length - 2) === 0xffd9);
  images.push({ name, data });
  return {
    submitted: r.at,
    ms: r.ms,
    faqToggled: r.faqChanged,
    sha256: createHash("sha256").update(data).digest("hex"),
    receipt: { route: usage.route, calls },
  };
});
const record = {
  commit,
  host: archived ? "preview" : "www.rafeed.dev",
  effort: archived ? "low" : capture.effort,
  steps,
};
if (process.argv.includes("--export")) {
  for (const image of images) writeFileSync("public/fluid/benchmarks/" + image.name, image.data);
  writeFileSync("lib/fluid/report/session.json", JSON.stringify(record, null, 2) + "\n");
}
console.log(record.host, commit.slice(0, 7), steps.map((s) => s.ms), totals(steps.map((s) => s.receipt)));
