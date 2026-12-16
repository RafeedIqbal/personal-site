// Rebuild the small Worker table from the public matched trials. This never
// starts a provider request or reads an API key.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { ranked, tasks, type Study } from "../lib/fluid/report/metrics.ts";

const load = (name: string): Study =>
  JSON.parse(readFileSync("public/fluid/benchmarks/" + name + ".json", "utf8"));
const main = load("providers");
const extra = load("builds");
assert.equal(main.runs.length, 252);
assert.equal(extra.runs.length, 36);

const rows = tasks.map((task) => {
  const scores = ranked(main, task);
  const claude = scores.find((r) => r.lane === "haiku");
  const candidates = scores.filter((r) => r.lane.startsWith("luna-"));
  let openai = candidates[0];
  // The extension compares exactly these two efforts. Only use it to
  // separate equal primary pass counts when both are in contention.
  if (task === "build") {
    const tied = candidates.filter((r) => r.passed === openai.passed);
    const first = ranked(extra, task)[0];
    if (first && tied.some((r) => r.lane === "luna-none") && tied.some((r) => r.lane === "luna-low"))
      openai = tied.find((r) => r.lane === first.lane)!;
  }
  assert(claude && openai);
  const coordinates = (row: typeof openai) => {
    assert.equal(row.count, 12);
    assert(row.p50 && row.passed && row.known);
    const cost = row.perSuccess ?? Math.round(row.nanoUSD / row.passed);
    return "[" + [row.p50, cost, row.passed].join(", ") + "]";
  };
  return `  ${task}: { effort: "${openai.lane.slice(5)}", claude: ${coordinates(claude)}, openai: ${coordinates(openai)} },`;
});
const code = `// From the ${main.started.slice(0, 10)} UTC study. Regenerate with npm run eval:fluid:policy -- --export.
// Per provider, store median passing milliseconds, known nanodollars per
// pass (including metered failures), and passes in twelve matched trials.
// The Worker updates these starting estimates with live observations.
export type Task = "build" | "edit" | "restyle" | "data" | "photo";
type Results = [median: number, nanoUSD: number, passes: number];
type Policy = { effort: "none" | "low" | "medium"; claude: Results; openai: Results };
export const policy: Record<Task, Policy> = {
${rows.join("\n")}
};
`;
const file = "lib/fluid/server/policy.ts";
if (process.argv.includes("--export")) writeFileSync(file, code);
assert.equal(readFileSync(file, "utf8"), code);
console.log("Verified", rows.length, "initial routing choices against the published runs.");
