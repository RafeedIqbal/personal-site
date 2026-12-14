import { FluidError, type Edit } from "../design.ts";
import type { MeasuredCall } from "../usage.ts";
import { directEdit } from "../edits.ts";
import { closestStarter } from "./alternative.ts";
import { prepare } from "./compose.ts";
import {
  canChooseStyle,
  InvalidPagePlan,
  modelIds,
  costBound,
  price,
  Refusal,
  requestModel,
  taskFor,
  type Input,
  type Keys,
  type Provider,
  type Task,
  type Usage,
} from "./providers.ts";
import { Store, type Metrics } from "./storage.ts";

// Initial milliseconds and costs (millionths of a dollar) measured with scripts/fluid-eval.mts.
// Live results for this task and grant progressively outweigh the initial pair of samples.
const baseline: Record<Task, Record<"claude" | "openai", [number, number]>> = {
  build: { claude: [8768, 1055], openai: [7169, 496] },
  photo: { claude: [7191, 884], openai: [6687, 518] },
  data: { claude: [5443, 733], openai: [6491, 386] },
  edit: { claude: [3293, 501], openai: [4041, 314] },
  restyle: { claude: [1710, 338], openai: [1168, 194] },
};
function score(provider: "openai" | "claude", task: Task, m: Metrics & { limit: number }) {
  const [ms, cost] = baseline[task][provider];
  const accepted = m.successes + 2;
  const reliability = accepted / (m.count + 2);
  const latency = (m.time + 2 * ms) / accepted;
  const expense = (m.cost / 1000 + 2 * cost) / accepted;
  return (latency + expense * 1.7) / reliability + (500 * m.used) / Math.max(1, m.limit - m.used);
}
export async function generate(
  input: Input,
  store: Store,
  keys: Keys,
  signal: AbortSignal,
  request = requestModel,
) {
  const { prompt, design, focus } = input;
  const calls: MeasuredCall[] = input.attempts ?? [];
  const direct = input.planned ? null : directEdit(prompt, design, focus);
  if (direct) return { edit: direct, provider: "direct", calls } as const;
  const task = taskFor(prompt, design);
  const prepared = prepare(prompt, design, focus, input.variation);
  const providers = (["openai", "claude"] as const).filter((p) =>
    p === "openai" ? keys.CHATGPT_API_KEY : keys.CLAUDE_API_KEY,
  );
  const ranked = await Promise.all(
    providers.map(async (provider) => {
      const stats = await store.metrics(provider, task);
      return {
        provider,
        score: score(provider, task, stats),
        eligible: stats.limit - stats.used >= costBound(provider, prepared),
      };
    }),
  );
  const order: Provider[] = ranked
    .filter((r) => r.eligible)
    .sort((a, b) => a.score - b.score)
    .map((r) => r.provider);
  if (keys.JEV_API_KEY && canChooseStyle(prompt, design)) order.unshift("jev");
  let attempts = 0;
  for (const provider of order) {
    signal.throwIfAborted();
    if (attempts >= 2) break;
    const id = await store.hold(provider, task, costBound(provider, prepared));
    if (!id) continue;
    attempts++;
    const started = Date.now();
    let charge: number | null = null;
    let tokens: Usage | null = null;
    let ok = false;
    try {
      const timed = AbortSignal.any([signal, AbortSignal.timeout(22000)]);
      const result = await request(provider, keys, input, prepared, timed, (usage: Usage | null) => {
        tokens = usage;
        charge = usage ? price(provider, usage) : 0;
      });
      timed.throwIfAborted();
      ok = true;
      return { ...result, calls };
    } catch (error) {
      signal.throwIfAborted();
      // The failed attempt still settles in finally. An alternative is local
      // and cannot introduce fields or copy from the rejected response.
      if (!design && error instanceof InvalidPagePlan)
        return { edit: closestStarter(prompt, input.variation), provider: "example", calls } as const;
      // A refusal, impossible request or invalid edit never triggers another inference.
      if (error instanceof Refusal || error instanceof FluidError) throw error;
    } finally {
      const call: MeasuredCall = {
        provider,
        model: modelIds[provider],
        ok,
        ms: Date.now() - started,
        tokens,
        nanoUSD: tokens ? charge : null,
      };
      calls.push(call);
      await store.settle(id, charge, call.ms, ok, call);
    }
  }
  if (attempts)
    throw new FluidError("The design service didn’t respond. Your work is unchanged. Please try again.", 503);
  throw new FluidError(
    "Creative generation is unavailable until the next credit renewal. You can still make direct edits, reopen designs and share.",
    429,
  );
}
export type Generator = (
  input: Input,
  store: Store,
  keys: Keys,
  signal: AbortSignal,
) => Promise<{ edit: Edit; provider: Provider | "direct" | "example"; calls?: MeasuredCall[] }>;
