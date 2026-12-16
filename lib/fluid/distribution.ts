import { quotedCommand } from "./literal.ts";
import { FluidError, type Item, type Part } from "./design.ts";

// Each v1 row can hold a single observation or a delimited group. Accept older
// designs that put the data in the body or the title. Never invent a zero.
const numberSource = /[+\-−]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/.source;
const observation = new RegExp("^" + numberSource + "$", "i");
// Do not mistake the punctuation left by two adjacent directives for
// measurements. Require a number at every position, including the first.
const sequence = new RegExp(
  /(?:^|[\s:[(])/.source +
    "(" +
    numberSource +
    "(?:" +
    /(?:\s*[,;|]\s*|\s+)/.source +
    numberSource +
    ")+)" +
    /(?=$|[\s)\],;.!?%])/.source,
  "iu",
);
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

// Only infer a title from a short measurement phrase. Instructions about
// color, layout or a second component still need the full page planner.
const countNames = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
];
const amount = "(\\d+|" + countNames.join("|") + ")";
const binName = "(?:bins?|buckets?|intervals?|ranges?)";
const binsPattern = new RegExp(
  "\\b" +
    amount +
    "[ -](?:(?:equal(?:-width| width| size|ly sized|[- ]sized)?|even(?:ly sized)?|class|value|age|time|price|distance|score|size) )?" +
    binName +
    "(?: of (?:equal|the same) (?:width|size))?\\b|\\b(?:" +
    binName +
    "|bin count|number of bins)\\s*(?:of|to|=|:)?\\s*" +
    amount +
    "\\b",
  "i",
);
const chartKind =
  /\b(?:histogram|frequency (?:chart|plot|distribution)|distribution (?:chart|plot|graph))\b/i;
const chartVerb = /\b(?:distribution|chart|graph|bar chart|plot|visuali[zs]e|group|divide|bucket)\b/i;
export function mentionsDistribution(prompt: string) {
  return (
    chartKind.test(prompt) ||
    /\b(?:bins?|buckets?)\b/i.test(prompt) ||
    (chartVerb.test(prompt) && (binsPattern.test(prompt) || /\bdistribution of\b/i.test(prompt)))
  );
}

const measureName =
  /(?:\b(?:histogram|distribution|frequency (?:chart|plot))\s+(?:of|for|showing|using|with)|^(?:please )?(?:plot|chart|graph|visuali[zs]e|group|divide))\s+(?:(?:these|those|a|an|the|my|our|this|some|following|sample|raw)\s+)*([\p{L}][\p{L}\p{M}'’ -]{0,54}?)(?=\s*[:;,]|\s+(?:in|by|into|from|with|using|as|for|data|values|measurements|numbers|samples|titled|named|called|of)\b|[\s:.;,[(]*$)/iu;
const generic =
  /^(?:raw |sample )?(?:with|using|from|of|in|for|data|values?|series|observations?|measurements?|points?|numbers?|list|following|samples?|data points?)$/i;
const directive =
  /\b(?:and|but|or|where|then|except|without|from|use|show|plot|create|add|change|set|make|compare|vs|highlight|below|above|next|after|before|bright|dark|light|red|teal|blue|orange|green|black|white|pink|purple|style|color|colou?red|bars|buckets?|bins?|chart|graph|histogram|stacked|cumulative|logarithmic|horizontal|vertical|weighted|relative|log|normalized|normalised|density|labelled|labeled)\b/i;
const unitsPattern =
  /(?:^|(?<!['’])\b)(?:km\/h|m\/s|kilomet(?:er|re)s?|km|cm|mm|kg|lbs?|mph|miles?|minutes?|mins?|seconds?|secs?|hours?|hrs?|meters?|metres?|days?|years?|ms|g|m|s|ft|kwh|bpm|fps|percent|usd|gbp|eur)\b|°[FC]\b|%/i;

function remove(text: string, match: RegExpExecArray) {
  return text.slice(0, match.index) + " " + text.slice(match.index + match[0].length);
}

const requestChart =
  /^(?:the|our|this|my) (?:page|site|dashboard|report) (?:could use|needs) a (?:chart|plot|graph) (?:of|showing) /i;

// A description of the same measurement can precede the instructions.
// Require a matching unit and an explicit reference to the same chart.
// Avoid discarding an arbitrary first sentence, which may be another edit.
function measurementContext(text: string, unit: string) {
  const scale = unitScale(unit);
  if (scale === "Distance")
    text = text.replace(/\bdistances? (?:we|I|they) (?:travel|drive|walk|ride|run|cycle|swim)\b/gi, "distances");
  // A leading list can have a different subject from its display title.
  // At this point the numeric series and the specified unit have been
  // extracted, leaving a colon or an opening bracket.
  text = text.replace(
    /^(?:here are|I(?:['’]ve got| have)) (?:some |a list of )?([\p{L}-]+) (durations?|times?|distances?)\s+(?:in\s*)?(?=[:[(])/iu,
    (prefix, subject: string, kind: string) => {
      if (directive.test(subject)) return prefix;
      const expected = /^distance/i.test(kind) ? "Distance" : "Time";
      return scale === expected ? " " : prefix;
    },
  );
  const question =
    /\bhow (long|far) ((?:(?:the|our|my|these|those) )?[\p{L}-]+)(?: (?:usually|typically))? (lasts?|takes?|go|travel|run|ride|tend to be)\b/iu;
  const match = question.exec(text);
  if (!match || directive.test(match[2])) return text;
  const duration = match[1].toLowerCase() === "long";
  if (scale !== (duration ? "Time" : "Distance")) return text;
  const before = text.slice(0, match.index);
  const after = text.slice(match.index + match[0].length);
  if (!/^\s*[.?!]/.test(after)) return text;
  if (/\b(?:histogram|frequency chart|frequency plot) (?:of|showing) $/i.test(before))
    return before + after;
  if (/^I want (?:to show (?:people|visitors|users)|(?:people|visitors|users) to see) $/i.test(before))
    return after;
  if (
    requestChart.exec(before)?.[0] === before &&
    /^\s*[.?!]\s*(?:please )?make (?:it|that) a histogram\b/i.test(after)
  )
    return after;
  return text;
}

function chartFraming(command: string, title: string, unit?: string) {
  const subject = new Set(title.toLowerCase().split(/\s+/));
  return (
    (unit ? measurementContext(command, unit) : command)
      .replace(/\b(?:the|this|my|our) (?:page|site|dashboard|report) to show (?:it|them|these) as a histogram\b/gi, "histogram")
      .replace(/\b(?:and )?it should have(?=\s*([.,?!;]|$))|\ball in(?=\s*\))/gi, " ")
      .replace(
        /\b(?:would it be possible to|(?:can|would|could|will) (?:you|we)|i(?:['’]d| would) like|i want|let['’]s|thank you|thanks|on here|(?:on|to) (?:the|this) (?:page|site)|for you|here (?:are|is)|got some|turn (?:it|them|these) into|one (?:new )?(?:thing|chart|section))\b/gi,
        " ",
      )
      // Only consume a measurement prefix that repeats the chart subject.
      // Leave additional verbs, constraints or unknown words for the planner.
      .replace(
        /\b([a-z-]{2,18}) (?=(?:distances?|durations?|weights?|heights?|lengths?|speeds?|times?|scores?|temperatures?|measurements?|data|values?)\b)/gi,
        (text, word: string) => (subject.has(word.toLowerCase()) && !directive.test(word) ? " " : text),
      )
      .replace(
        /\b(?:distances?|durations?|weights?|heights?|lengths?|speeds?|times?|scores?|temperatures?|include|get|put|they|them|we|on|some)\b/gi,
        " ",
      )
      .replace(/\b(?:a|the) new (?=histogram\b)/gi, " ")
  );
}

export function distributionRequest(raw: string) {
  let text = raw.trim().replace(/[.?!]+$/, "");
  const markup = quotedCommand(text);
  const quoted =
    markup?.literals.length === 1 && markup.literals[0].length <= 90
      ? /\b(?:titled|named|called|(?:with )?(?:the )?title(?: it)?|(?:call|name) it)(?: (?:should be|is|as|to|of))?\s*[:=]?\s*⟦0⟧/i.exec(
          markup.command,
        )
      : null;
  const plain =
    /\b(?:titled|named|called)\s+([\p{L}][\p{L}\p{M} \-]{0,68}?)(?=\s+(?:with|using|from|for|in)\b|[:;,\n]|$)/iu.exec(
      text,
    );
  const caption = quoted
    ? markup?.literals[0]
    : plain && !/\b(?:and|then|but|above|below|before|after)\b/i.test(plain[1])
      ? plain[1].trim()
      : undefined;
  if (quoted && markup) text = remove(markup.command, quoted);
  else if (caption && plain) text = remove(text, plain);
  const namedChart = chartKind.test(text);
  const distribution = chartVerb.test(text) && mentionsDistribution(text);
  const adding = /\b(?:add|insert|create|draw|include)\b/i.test(text) || requestChart.test(text);
  const binMatch = binsPattern.exec(text);
  const countText = binMatch && (binMatch[1] ?? binMatch[2]).toLowerCase();
  const count = countText
    ? /^\d+$/.test(countText)
      ? Number(countText)
      : countNames.indexOf(countText)
    : undefined;
  if (binMatch) text = remove(text, binMatch);

  const list = sequence.exec(text)?.[1] ?? /(?:^|[:[(])\s*([+\-−.\d][+\-−.\deE]*)\s*[\])]?$/u.exec(text)?.[1];
  // A sentence break can separate two series. Never silently merge them
  // by interpreting the first period as the end of a decimal.
  const data = list && !/\d\.\s+[+\-−.\d]/u.test(list) ? observations(list) : undefined;
  // Preserve a delimiter so “of 1, 2, 3 with four bins” doesn't turn
  // into a chart with the title “With”.
  if (list) text = text.replace(list, ":");
  const units = unitsPattern.exec(text);
  const unit = units && /^kilomet/i.test(units[0]) ? "km" : units?.[0];
  if (units) text = remove(text, units);
  const measurement = measureName.exec(text);
  // A request for counts in equal numeric ranges describes a histogram
  // even if the writer calls it a bar chart.
  const ranges =
    binMatch && /\b(?:ranges?|intervals?)\b/i.test(binMatch[0])
      ? /\bbar chart (?:showing|of) (?:how many|the number of) ([a-z -]{1,30}?) (?:fall|fit|are|land) (?:in|into) each(?: of)?\b/i.exec(
          text,
        )
      : undefined;
  const phrase = measurement ?? ranges;
  const name = phrase?.[1].trim();
  const label = name && data && !directive.test(name) && !generic.test(name) ? name : undefined;
  if (label && phrase) text = remove(text, phrase);
  // If the user supplied all the chart fields explicitly, a short
  // measurement label and conversational framing are redundant. Only
  // remove them from the command, never from the supplied title or data.
  const framing =
    quoted && caption && data && binMatch && namedChart ? chartFraming(text, caption, unit) : text;
  const rest = framing
    .replace(
      /\b(?:histogram|frequency chart|frequency plot|frequency distribution|distribution plot|distribution chart|distribution graph|distribution|add|plot|graph|chart|create|make|draw|insert|show|change|set|update|replace|use|using|from|into|with|these|this|that|a|an|please|the|and|to|my|our|it|its|for|in|of|raw|samples?|data|values?|series|observations?|measurements?|points?|numbers?|list|following|as|me|here|is|are|interactive|visuali[zs]e|group|divide)\b/gi,
      " ",
    )
    .replace(/[\s.?!;:,[\]()=]/g, "");
  return {
    named: namedChart || (distribution && !!data),
    data,
    count,
    unit,
    title: caption || (label && label[0].toUpperCase() + label.slice(1)),
    adding,
    simple:
      !rest &&
      (!list || !!data) &&
      !/\b(?:and|then) (?:add|change|set|make|remove|style|plot|graph|chart|create|show|draw|edit)\b/i.test(
        text.replace(/\band (?:plot|graph|chart|show) (?:these|the|this)\b/gi, ""),
      ),
  };
}

// A unit is only a label. Never convert, round or relabel the source
// observations or infer that they came from other records on the page.
function unitScale(unit: string) {
  const key = unit.toLowerCase();
  return /^(?:km|m|ft|miles?|meters?|metres?|cm|mm)$/.test(key)
    ? "Distance"
    : /^(?:°c|°f)$/.test(key)
      ? "Temperature"
      : /^(?:km\/h|mph|m\/s)$/.test(key)
        ? "Speed"
        : /^(?:kg|g|lbs?)$/.test(key)
          ? "Weight"
          : /^(?:days?|minutes?|mins?|seconds?|secs?|hours?|hrs?|s|ms|years?)$/.test(key)
            ? "Time"
            : "Value";
}

export function axisLabels(title: string, unit: string) {
  const scale = unitScale(unit);
  const subject =
    /^([a-z]{2,16}) (?:lengths?|distances?|weights?|speeds?|durations?|sizes?|prices?|totals?)$/i.exec(
      title,
    )?.[1];
  // Keep non-English, ambiguous, and plural nouns neutral.
  const y =
    subject && !/(?:s|x|y|ch|sh|time|total|average|daily|monthly|weekly|mean)$/i.test(subject)
      ? "Number of " + subject.toLowerCase() + "s"
      : "Count";
  const x = unit
    ? scale + " (" + unit + ")"
    : title === "Waiting times in minutes"
      ? "Waiting time (minutes)"
      : "Value";
  return { x, y };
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
