import { FluidError, type Item, type Part } from "./design.ts";

// Each v1 row can hold a single observation or a delimited group. Accept older
// designs that put the data in the body or the title. Never invent a zero.
const observation = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const bound = 1e12;
export const maxSamples = 512;
export const maxBins = 20;
export function observations(input: string) {
  const tokens = input
    .trim()
    .replaceAll("−", "-")
    .split(/[\s,;|]+/)
    .filter(Boolean);
  if (!tokens.length || tokens.length > maxSamples) return;
  const values: number[] = [];
  for (const token of tokens) {
    const n = Number(token);
    if (!observation.test(token) || !Number.isFinite(n) || Math.abs(n) > bound) return;
    values.push(n === 0 ? 0 : n);
  }
  return values;
}

export function fromRows(rows: Item[]) {
  const values: number[] = [];
  let missing = 0;
  for (const { meta, title, text, tag } of rows) {
    const measure = meta?.replace(
      /\s*(?:%|°[CF]|(?:μ|n|m|c|k)?(?:s|g|m|l|hz|w|pa|b)|mins?|minutes?|hrs?|hours?|days?|sec(?:onds?)?|years?|km|mi(?:les?)?|lb[s]?|ft|in|yd|ms|mph|km\/h)$/i,
      "",
    );
    const data =
      observations(measure ?? "") ??
      observations(text ?? "") ??
      observations(tag ?? "") ??
      observations(title);
    if (!data) missing++;
    else values.push(...data);
  }
  return { values, missing };
}

function rowsFor(values: number[]): Item[] {
  const groups: string[] = [];
  for (const n of values) {
    const prior = groups.at(-1);
    if (!prior || values.length <= 32 || prior.length + String(n).length >= 65) groups.push(String(n));
    else groups[groups.length - 1] += "," + n;
  }
  if (groups.length > 32)
    throw new FluidError(
      "That list is too long to save. Add a histogram, then paste your numbers in Edit values.",
    );
  return groups.map((meta, i) => ({
    title: (groups.length === values.length ? "Value " : "Group ") + (i + 1),
    meta,
  }));
}

// This grammar is deliberately small. Complex requests continue to the
// planner as a whole, with explicit measurements restored after planning.
export function distributionRequest(raw: string) {
  const quoted = /\b(?:titled|named|called|with (?:the )?title)\s+["“]([^"”]+)["”]/i.exec(raw);
  let text = (quoted ? raw.replace(quoted[0], " ") : raw).replace(/[.?!]+$/, "");
  const binMatch =
    /\b(?:(\d+)[ -]bins?\b|(?:bins?|bin count|number of bins)\s*(?:of|to|=|:)?\s*(\d+)\b)/i.exec(text);
  const count = binMatch ? Number(binMatch[1] ?? binMatch[2]) : undefined;
  if (binMatch) text = text.replace(binMatch[0], " ");
  const list =
    /(?:^|[\s:[(])([+\-−.\d][+\-−.\deE]*(?:(?:\s*[,;|]\s*|\s+)[+\-−.\d][+\-−.\deE]*)+)(?=$|[\s)\],;.!?])/u.exec(
      text,
    )?.[1];
  const data = list && observations(list);
  if (list) text = text.replace(list, " ");
  const unit =
    /\b(?:in )?(km|cm|mm|kg|lb|km\/h|mph|miles?|minutes?|seconds?|hours?|meters?|metres?|days?|years?|ms|g|m|s)\b/i.exec(
      text,
    )?.[1];
  const rest = text
    .replace(
      /\b(?:histogram|frequency chart|distribution plot|add|plot|create|make|draw|insert|show|change|set|update|replace|use|using|from|into|with|these|this|that|a|an|please|the|and|to|my|it|its|for|in|of|raw|sample|data|values?|series|observations?|measurements?|points?|numbers?|distances?|list|following|as|me|here|is|are|interactive)\b/gi,
      " ",
    )
    .replace(unit ?? "", " ")
    .replace(/[\s.?!;:,[\]()=]/g, "");
  return { data, count, title: quoted?.[1].trim(), unit, simple: !rest && (!list || !!data) };
}

export function setDistribution(part: Part, req: ReturnType<typeof distributionRequest>) {
  if (req.count !== undefined) {
    if (req.count < 1 || req.count > maxBins)
      throw new FluidError("Choose between 1 and " + maxBins + " bins.");
    part.settings.bins = req.count;
  }
  if (req.data) {
    part.items = rowsFor(req.data);
    if (part.title === "Waiting times in minutes") part.title = "Distribution";
  }
  if (req.title) part.title = req.title;
  if (req.unit && req.data) part.settings.unit = req.unit;
}
