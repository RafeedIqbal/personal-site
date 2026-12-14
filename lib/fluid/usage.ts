export type Provider = "openai" | "claude" | "jev";

// Cache reads and writes are subsets of input. Reasoning is a subset of output.
// Jev output is free and some responses omit the count.
export type Usage = {
  input: number;
  output: number | null;
  cached?: number;
  write?: number;
  longWrite?: number;
  reasoning?: number;
};

export type MeasuredCall = {
  provider: Provider;
  model: string;
  ok: boolean;
  ms: number;
  tokens: Usage | null;
  nanoUSD: number | null;
};
export type Receipt = {
  route: Provider | "direct" | "example";
  calls: MeasuredCall[];
};
export type EditUsage = { usage?: Receipt };

export function totals(entries: (Receipt | null)[]) {
  const calls = entries.flatMap((entry) => entry?.calls ?? []);
  return {
    input: calls.reduce((n, c) => n + (c.tokens?.input ?? 0), 0),
    output: calls.reduce((n, c) => n + (c.tokens?.output ?? 0), 0),
    cached: calls.reduce((n, c) => n + (c.tokens?.cached ?? 0), 0),
    nanoUSD: calls.reduce((n, c) => n + (c.nanoUSD ?? 0), 0),
    calls: calls.length,
    direct: entries.filter((r) => r?.route === "direct").length,
    missing: entries.includes(null) || calls.some((c) => !c.tokens || c.nanoUSD === null),
    missingOutput: calls.some((c) => c.tokens && c.tokens.output === null),
  };
}

export function dollars(nanoUSD: number) {
  if (nanoUSD === 0) return "$0";
  return "$" + (nanoUSD / 1e9).toFixed(nanoUSD < 1000 ? 9 : 6);
}
