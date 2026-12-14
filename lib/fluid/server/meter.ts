import type { Provider, Usage } from "../usage.ts";

export type ModelUsage = {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation?: { ephemeral_1h_input_tokens?: number };
  input_tokens_details?: {
    cached_tokens?: number;
    cache_write_tokens?: number;
    cache_write_tokens_details?: { ttl_12h_tokens?: number };
  };
  output_tokens_details?: { reasoning_tokens?: number };
};

export function reportedUsage(provider: Exclude<Provider, "jev">, raw?: ModelUsage): Usage | undefined {
  if (raw?.input_tokens == null || raw.output_tokens == null) return;
  const details = raw.input_tokens_details;
  const openai = provider === "openai";
  const cached = (openai ? details?.cached_tokens : raw.cache_read_input_tokens) ?? 0;
  const writes = (openai ? details?.cache_write_tokens : raw.cache_creation_input_tokens) ?? 0;
  const longWrite =
    (openai
      ? details?.cache_write_tokens_details?.ttl_12h_tokens
      : raw.cache_creation?.ephemeral_1h_input_tokens) ?? 0;
  const reasoning = raw.output_tokens_details?.reasoning_tokens ?? 0;
  const output = raw.output_tokens;
  const input = raw.input_tokens + (openai ? 0 : cached + writes);
  if (
    ![raw.input_tokens, input, output, cached, writes, longWrite, reasoning].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    longWrite > writes ||
    cached + writes > input ||
    reasoning > output
  )
    return;
  return { input, output, cached, write: writes - longWrite, longWrite, ...(reasoning ? { reasoning } : {}) };
}

// USD nanodollars per token. Public standard rates and sources are in docs/fluid.md.
// The default cache lifetimes are 30m (OpenAI) and 5m (Claude).
export function price(provider: Provider, usage: Usage) {
  if (provider === "jev") return usage.input * 42;
  const { input, output, cached = 0, write = 0, longWrite = 0 } = usage;
  if (output === null) throw new Error("Missing output count.");
  const base =
    (input - cached - write - longWrite) * 100 +
    cached * 10 +
    write * 125 +
    longWrite * (provider === "claude" ? 200 : 250);
  if (provider === "claude" && input > 100000) return (base + output * 500) * 5;
  if (provider === "openai" && input > 272000) return base * 2 + output * 750;
  return base + output * 500;
}
