import { TypeSafeClient, choice } from "@typesafe-ai/sdk";
import { libraryStyles } from "../catalog.ts";
import { byteLength, FluidError, validateEdit, type Design, type Edit } from "../design.ts";
import { applyOperations, prepare, responseSchema } from "./compose.ts";

export type Provider = "openai" | "claude" | "jev";
export type Keys = { CHATGPT_API_KEY?: string; CLAUDE_API_KEY?: string; JEV_API_KEY?: string };
export const modelIds = { openai: "gpt-6-luna", claude: "claude-haiku-5-5", jev: "jev-latest" };
export const tokensOut = 3000;
export type Task = "build" | "edit" | "restyle" | "data" | "photo";
export function taskFor(prompt: string, design: Design | null): Task {
  if (design) return /redesign|theme|aesthetic|style|vibe|mood|feel|look/i.test(prompt) ? "restyle" : "edit";
  if (/data|chart|stats|listening|dashboard/i.test(prompt)) return "data";
  if (/photo|architect|portfolio|gallery/i.test(prompt)) return "photo";
  return "build";
}

export function canChooseStyle(prompt: string, design: Design | null) {
  return (
    !!design &&
    prompt.length <= 160 &&
    /\b(vibe|mood|style|theme|feel|aesthetic|look)\b/i.test(prompt) &&
    !/\b(add|remove|replace|change the text|only|also|and|except|just|navbar|sidebar|hero|gallery|px|copy|text|new|section|color|font|layout|background)\b|#|https?:/i.test(
      prompt,
    )
  );
}
export type Usage = { input: number; output: number };
// Integer billionths of a dollar. Keep ceilings and per-provider settlement exact even for Jev.
export function price(provider: Provider, usage: Usage) {
  return provider === "jev" ? usage.input * 42 : usage.input * 100 + usage.output * 500;
}

export type Prepared = ReturnType<typeof prepare>;
export type Input = { prompt: string; design: Design | null; focus: string };
export function costBound(provider: Provider, request: Prepared) {
  // Budget pessimistically for byte-level tokenization, formatting and hidden overhead.
  return price(provider, {
    input: byteLength(request) + byteLength(responseSchema) + 4096,
    output: tokensOut,
  });
}

export class TemporaryFailure extends Error {}
export class Refusal extends FluidError {
  constructor() {
    super("The model declined that request. Try describing a different change.");
  }
}
export type Answer = { edit: Edit; provider: Provider };
type Settle = (usage: Usage) => void;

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
  const res = await client.systemOne(
    {
      state: prompt,
      questions: { style: choice("Which visual style best suits the requested website?", libraryStyles) },
    },
    { signal },
  );
  if (res.usage.input_tokens != null) settle({ input: res.usage.input_tokens, output: 0 });
  const style = res.answers.style.choice;
  if (!Object.hasOwn(libraryStyles, style) || style === design.theme.style)
    throw new FluidError("That’s close to the current theme. Try naming a color or a different style.");
  return validateEdit({ ...design, theme: { style } }, "page");
}

type ModelOutput = { type?: string; text?: string; content?: ModelOutput[] };
type ModelReply = {
  status?: string;
  stop_reason?: string;
  output?: ModelOutput[];
  content?: ModelOutput[];
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
  };
};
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
        instructions,
        input: message,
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
    if ([400, 401, 402, 403, 404, 429].includes(response.status)) settle({ input: 0, output: 0 });
    if (response.status === 403) throw new Refusal();
    throw new TemporaryFailure("Provider returned " + response.status);
  }
  const data = (await response.json()) as ModelReply;
  if (data.usage?.input_tokens != null && data.usage.output_tokens != null) {
    const u = data.usage;
    settle({
      input: u.input_tokens! + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
      output: u.output_tokens!,
    });
  }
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
  if (Array.isArray(decoded?.ops) && decoded.ops.length === 0) throw new Refusal();
  return { provider, edit: applyOperations(input.design, decoded, choices) };
}
