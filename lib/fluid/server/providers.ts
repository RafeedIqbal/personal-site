import { TypeSafeClient, choice } from "@typesafe-ai/sdk";
import { policy, type Task } from "./policy.ts";
import { libraryStyles } from "../catalog.ts";
import { themeCandidates } from "./brief.ts";
import type { Style } from "../design.ts";
import { byteLength, FluidError, validateEdit, type Design, type Edit } from "../design.ts";
import { applyOperations, patchRules, prepare, responseSchema } from "./compose.ts";

import type { MeasuredCall, Provider, Usage } from "../usage.ts";
import { price, reportedUsage, type ModelUsage } from "./meter.ts";
export type { Provider, Usage } from "../usage.ts";
export { price } from "./meter.ts";
export type Keys = { CHATGPT_API_KEY?: string; CLAUDE_API_KEY?: string; JEV_API_KEY?: string };
export const modelIds = { openai: "gpt-6-luna", claude: "claude-haiku-5-5", jev: "jev-latest" };
export const tokensOut = 3000;
export type { Task } from "./policy.ts";
export function taskFor(prompt: string, design: Design | null): Task {
  if (design) return /redesign|theme|aesthetic|style|vibe|mood|feel|look/i.test(prompt) ? "restyle" : "edit";
  if (/data|chart|stats|listening|dashboard/i.test(prompt)) return "data";
  if (/photo|architect|portfolio|gallery/i.test(prompt)) return "photo";
  return "build";
}

export { canChooseStyle } from "./brief.ts";

export type Prepared = ReturnType<typeof prepare>;
export type Input = {
  prompt: string;
  design: Design | null;
  focus: string;
  variation?: string;
  attempts?: MeasuredCall[];
  planned?: boolean;
};
export function costBound(provider: Provider, request: Prepared) {
  // Budget pessimistically for byte-level tokenization, formatting and hidden overhead.
  const input = byteLength(request) + byteLength(responseSchema) + 4096;
  return price(provider, { input, output: tokensOut, write: input });
}

export class TemporaryFailure extends Error {}
// Distinct from refusals, empty plans and failed changes to existing pages.
export class InvalidPagePlan extends FluidError {}
export class Refusal extends FluidError {
  constructor() {
    super("The model declined that request. Try describing a different change.");
  }
}
export type Answer = { edit: Edit; provider: Provider };
// A rejection releases the hold without inventing a zero-token receipt.
type Settle = (usage: Usage | null) => void;

async function chooseStyle(keys: Keys, { design, prompt }: Input, signal: AbortSignal, settle: Settle) {
  if (!design) throw new TemporaryFailure();
  const client = new TypeSafeClient({
    apiKey: keys.JEV_API_KEY,
    baseURL: "https://api.typesafe.ai",
    defaultModel: modelIds.jev,
    compression: false,
    timeout: 5000,
    retry: { maxRetries: 0 },
    logLevel: "off",
  });
  const styles = themeCandidates(prompt, design);
  const options = Object.fromEntries(styles.map((k) => [k, libraryStyles[k]]));
  const res = await client.systemOne(
    {
      state: prompt,
      questions: { style: choice("Which visual style best suits the requested website?", options) },
    },
    { signal },
  );
  if (res.usage.input_tokens != null)
    settle({ input: res.usage.input_tokens, output: res.usage.output_tokens ?? null });
  const style = res.answers.style.choice as Style;
  if (!Object.hasOwn(options, style) || style === design.theme.style)
    throw new FluidError("That’s close to the current theme. Try naming a color or a different style.");
  return validateEdit(
    {
      ...design,
      theme: {
        style,
        align: design.theme.align ?? "auto",
        mobilealign: design.theme.mobilealign,
        motion: design.theme.motion,
      },
    },
    "page",
  );
}

type ModelOutput = { type?: string; text?: string; content?: ModelOutput[] };
type ModelReply = {
  status?: string;
  stop_reason?: string;
  output?: ModelOutput[];
  content?: ModelOutput[];
  usage?: ModelUsage;
};
// Only mark the static protocol. The schema is unchanged, and the visitor’s
// prompt and private design never enter this shared developer block.
export function buildMessages({ instructions, input }: Prepared) {
  if (!instructions.startsWith(patchRules)) throw new Error("Unexpected instruction prefix");
  return {
    prompt_cache_options: { mode: "explicit" },
    input: [
      {
        role: "developer",
        content: [
          { type: "input_text", text: patchRules, prompt_cache_breakpoint: { mode: "explicit" } },
          { type: "input_text", text: instructions.slice(patchRules.length) },
        ],
      },
      { role: "user", content: input },
    ],
  };
}

export async function requestModel(
  provider: Provider,
  keys: Keys,
  input: Input,
  prepared: Prepared,
  signal: AbortSignal,
  settle: Settle,
  transport = fetch,
): Promise<Answer> {
  if (provider === "jev") return { provider, edit: await chooseStyle(keys, input, signal, settle) };
  const openai = provider === "openai";
  const model = modelIds[provider];
  const headers: Record<string, string> = openai
    ? { Authorization: "Bearer " + keys.CHATGPT_API_KEY }
    : { "x-api-key": keys.CLAUDE_API_KEY!, "anthropic-version": "2023-06-01" };
  const { instructions, input: message, choices } = prepared;
  const payload = openai
    ? {
        model,
        // The variable portion of a new page is unlikely to repeat.
        // Retain the original message format for follow-ups.
        ...(input.design
          ? { instructions, input: message }
          : buildMessages(prepared)),
        reasoning: { effort: policy[taskFor(input.prompt, input.design)].effort },
        max_output_tokens: tokensOut,
        store: false,
        text: {
          format: { type: "json_schema", name: "website_edits", strict: true, schema: responseSchema },
        },
      }
    : {
        model,
        system: instructions,
        max_tokens: tokensOut,
        messages: [{ role: "user", content: message }],
        output_config: { format: { type: "json_schema", schema: responseSchema } },
      };
  const response = await transport(
    openai ? "https://api.openai.com/v1/responses" : "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      signal,
      redirect: "manual",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  if (!response.ok) {
    if ([400, 401, 402, 403, 404, 429].includes(response.status)) settle(null);
    // Access or billing errors may affect just one provider. Only a model
    // refusal in the response body should terminate generation.
    throw new TemporaryFailure("Provider returned " + response.status);
  }
  const data = (await response.json()) as ModelReply;
  const measured = reportedUsage(provider, data.usage);
  if (measured) settle(measured);
  const items = openai ? data.output?.flatMap((o) => o.content ?? []) : data.content;
  if (data.stop_reason === "refusal" || items?.some((item) => item.type === "refusal")) throw new Refusal();
  const text = items?.find((item) => item.type === (openai ? "output_text" : "text"))?.text;
  if (!text || data.stop_reason === "max_tokens" || data.status === "incomplete")
    throw new TemporaryFailure("Incomplete response");
  let decoded;
  try {
    decoded = JSON.parse(text);
  } catch {
    throw new TemporaryFailure("Unreadable response");
  }
  if (Array.isArray(decoded?.ops) && decoded.ops.length === 0) {
    const reason = typeof decoded.note === "string" ? decoded.note.trim().slice(0, 230) : "";
    if (reason) throw new FluidError(reason);
    throw new Refusal();
  }
  try {
    return { provider, edit: applyOperations(input.design, decoded, choices, input.prompt) };
  } catch (error) {
    if (
      error instanceof FluidError &&
      !input.design &&
      Array.isArray(decoded?.ops) &&
      decoded.ops.length > 0 &&
      decoded.ops.some(
        (op: unknown) => op !== null && typeof op === "object" && "op" in op && op.op === "add",
      )
    )
      throw new InvalidPagePlan(error.message);
    throw error;
  }
}
