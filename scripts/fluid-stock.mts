// Publishing is separate from measurement. The default run reconstructs every
// screen from the recorded choices without credentials or a network request.
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  defineCatalog,
  experimental_composeSpec,
  type Experimental_CompositionCandidate,
  type Experimental_CompositionEvaluator,
  type Spec,
} from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { TypeSafeClient, choice } from "@typesafe-ai/sdk";
import { z } from "zod";
import { checkStock, handSpec, labels, type Command } from "../lib/fluid/report/stock.ts";
import { modelIds, price } from "../lib/fluid/server/providers.ts";
import type { Usage } from "../lib/fluid/usage.ts";

const rounds = 2;
const prompts = [
  "Create a stock request that reads inventory, saves only one draft if Save is retried, and refuses approval of a stale revision.",
  "Check notebooks on hand. Let me save a requisition, retry a lost save safely and approve only the version I reviewed.",
  "For a fictional warehouse, show availability, draft a request without duplicates and block sign-off after another clerk makes an edit.",
  "Give me stock lookup, a retry-safe draft button and approval with a version check.",
  "I need to see how many are in the storeroom, keep my request as a draft if the connection drops, then authorize the current copy.",
  "Build a notebook request form. Look up stock, keep just one draft on repeated saves, and refuse an outdated approval.",
  "Before approving a supply request, I need to check inventory and save it. Double clicks must not duplicate it. Catch changes before approval.",
  "Let me see available units, park the request safely even if I try twice, then approve it unless somebody has changed it.",
  "Show quantities in stock and let me save a draft with retry protection. Approve only if my view is up to date.",
  "Requisition desk for notebooks. Read inventory. Deduplicate draft saves. Guard against stale approvals.",
];
const descriptions: Record<Command, string> = {
  inventory: "Read on-hand inventory for this item and refresh the local copy of the request.",
  incoming: "Look up future deliveries from suppliers.",
  save: "Save the request as a draft. Retrying a save uses the same request key.",
  price: "Look up the unit price.",
  approve: "Approve the reviewed draft. Reject sign-off when another edit has changed its revision.",
};
const catalog = defineCatalog(schema, {
  components: {
    Request: { props: z.strictObject({}), slots: ["default"], description: "Stock request form" },
    Command: {
      props: z.strictObject({ label: z.string() }),
      events: ["press"],
      description: "A labeled action button",
    },
  },
  actions: Object.fromEntries(
    Object.entries(descriptions).map(([id, description]) => [
      id,
      { description, params: z.strictObject({}) },
    ]),
  ),
});
const candidates: Experimental_CompositionCandidate[] = [
  {
    id: "request",
    description: "A form for a warehouse supply request.",
    element: { type: "Request", props: {} },
  },
  ...Object.entries(descriptions).map(([action, description]) => ({
    id: action,
    description,
    root: false,
    element: { type: "Command", props: { label: labels[action as Command] }, on: { press: { action } } },
  })),
];

type Input = Parameters<Experimental_CompositionEvaluator>[0];
type Call = {
  request: string;
  model: string;
  choices: Record<string, string> | null;
  tokens: Usage | null;
  nanoUSD: number | null;
  ms: number;
};
type Row = { round: number; prompt: number; calls: Call[]; ms: number; spec: number | null; outcome: string };
type Study = { at: string; specs: Spec[]; trials: Row[] };

const stamp = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");

async function generate(prompt: string, evaluate: Experimental_CompositionEvaluator) {
  for await (const e of experimental_composeSpec({
    catalog,
    candidates,
    prompt,
    evaluate,
    strategy: "batch",
    maxSteps: 2,
    signal: AbortSignal.timeout(30000),
  })) {
    if (e.type === "complete" && e.stopReason === "finish") return e.spec;
  }
  return null;
}

const args = process.argv.slice(2);
const live = args.includes("--live");
const exported = args.includes("--export");
const smoke = args.includes("--control");
assert(args.every((a) => ["--live", "--control", "--export"].includes(a)) && args.length <= 1);
const file = "public/fluid/benchmarks/stock.json";
const path = join(process.env.OUT ?? "output/fluid/stock", "trial.json");

assert(catalog.validate(handSpec).success, "The hand-written form must satisfy the catalog");
assert.equal(checkStock(handSpec), "pass");
console.log("Hand-written stock request passed");

if (smoke) {
  // Exercise the composer with fixed choices only. This is never a model trial.
  const spec = await generate(prompts[0], async ({ questions }) => {
    const answers = Object.fromEntries(
      Object.entries(questions).map(([key, q]) => {
        const pick = Object.keys(q.criteria).find((k) =>
          ["request", "use:save", "use:inventory", "use:approve"].includes(k),
        );
        return [key, { choice: pick ?? Object.keys(q.criteria)[0] }];
      }),
    );
    return { answers };
  });
  assert.equal(checkStock(spec), "pass");
  console.log("Offline composer control passed");
} else {
  const run: Study = live
    ? { at: new Date().toISOString(), specs: [], trials: [] }
    : JSON.parse(readFileSync(exported || process.env.OUT ? path : file, "utf8"));
  if (live) assert(process.env.JEV_API_KEY, "Missing JEV_API_KEY");
  const client = live
    ? new TypeSafeClient({
        apiKey: process.env.JEV_API_KEY,
        defaultModel: modelIds.jev,
        baseURL: "https://api.typesafe.ai",
        compression: false,
        timeout: 14000,
        retry: { maxRetries: 0 },
        logLevel: "off",
      })
    : null;
  if (client) {
    mkdirSync(process.env.OUT ?? "output/fluid/stock", { recursive: true });
    writeFileSync(path, JSON.stringify(run), { flag: "wx", mode: 0o600 });
  }

  function answer(call: Call, { questions }: Input) {
    if (!call.choices) throw new Error("No receipt");
    const choices = call.choices;
    assert.deepEqual(Object.keys(choices).sort(), Object.keys(questions).sort());
    return {
      answers: Object.fromEntries(
        Object.entries(questions).map(([id, q]) => {
          const value = choices[id];
          assert(Object.hasOwn(q.criteria, value));
          return [id, { choice: value }];
        }),
      ),
    };
  }

  for (let round = 1; round <= rounds; round++)
    for (const [prompt, text] of prompts.entries()) {
      const index = (round - 1) * prompts.length + prompt;
      const row: Row = live
        ? { round, prompt, calls: [], ms: 0, spec: null, outcome: "" }
        : run.trials[index];
      assert.equal(row.round, round);
      assert.equal(row.prompt, prompt);
      let count = 0;
      const start = performance.now();
      const evaluate: Experimental_CompositionEvaluator = async (input) => {
        const { state, questions, signal } = input;
        const request = stamp({ state, questions });
        if (!client) {
          const call = row.calls[count++];
          assert.equal(call.request, request);
          assert.equal(call.nanoUSD, call.tokens ? price("jev", call.tokens) : null);
          return answer(call, input);
        }
        const call: Call = {
          request,
          model: modelIds.jev,
          ms: 0,
          choices: null,
          tokens: null,
          nanoUSD: null,
        };
        row.calls.push(call);
        count++;
        const then = performance.now();
        try {
          const response = await client.systemOne(
            {
              state: JSON.parse(JSON.stringify(state)),
              questions: Object.fromEntries(
                Object.entries(questions).map(([id, q]) => [id, choice(q.instructions, q.criteria)]),
              ),
            },
            { signal },
          );
          call.model = response.model;
          const { input_tokens: inputTokens, output_tokens: output } = response.usage;
          if (inputTokens != null) {
            call.tokens = { input: inputTokens, output };
            call.nanoUSD = price("jev", call.tokens);
          }
          call.choices = Object.fromEntries(Object.entries(response.answers).map(([k, v]) => [k, v.choice]));
          return answer(call, input);
        } finally {
          call.ms = Math.round(performance.now() - then);
        }
      };
      let spec: Spec | null = null;
      let outcome: string;
      try {
        spec = await generate(text, evaluate);
        outcome = checkStock(spec);
      } catch (e) {
        if (!live && (!(e instanceof Error) || e.message !== "No receipt")) throw e;
        if (live) console.error("Evaluation unavailable", e instanceof Error ? e.name : "error");
        outcome = "unavailable";
      }
      assert(count >= 1 && count <= 2 && count === row.calls.length);
      if (live) {
        row.ms = Math.round(performance.now() - start);
        if (spec) {
          const found = run.specs.findIndex((s) => stamp(s) === stamp(spec));
          row.spec = found < 0 ? run.specs.push(spec) - 1 : found;
        }
        row.outcome = outcome;
        run.trials.push(row);
        writeFileSync(path, JSON.stringify(run));
        console.log("Trial", index + 1, outcome, row.ms + "ms", count, "calls");
      }
      assert.deepEqual(row.spec === null ? null : run.specs[row.spec], spec);
      assert.equal(row.outcome, outcome);
      assert(Number.isSafeInteger(row.ms) && row.ms >= 0);
    }
  assert.equal(run.trials.length, rounds * prompts.length);
  const passed = run.trials.filter((r) => r.outcome === "pass").length;
  const evidence = {
    version: 1,
    at: run.at,
    model: modelIds.jev,
    composer: "@json-render/core 0.24.0",
    rounds,
    prompts,
    control: handSpec,
    passed,
    specs: run.specs,
    trials: run.trials,
  };
  if (exported) writeFileSync(file, JSON.stringify(evidence) + "\n");
  if (!live && !exported && !process.env.OUT)
    assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), evidence);
  const calls = run.trials.flatMap((t) => t.calls);
  console.log(
    "Unrepaired stock screens",
    passed,
    "of",
    run.trials.length,
    "passed.",
    calls.length,
    "calls.",
    calls.reduce((n, c) => n + (c.nanoUSD ?? 0), 0),
    "known nanoUSD",
  );
}
