import type { Item } from "./design.ts";

const samples = [
  [42, 63, 51, 84, 59, 72, 93],
  [
    35, 52, 93, 30, 57, 67, 45, 86, 79, 53, 61, 76, 58, 94, 50, 33, 75, 56, 63, 54, 72, 45, 90, 68, 33, 76,
    60, 83, 82, 96,
  ],
  [33, 55, 62, 47, 80, 58, 86, 72, 53, 76, 88, 92],
];

const amount = /(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/;
function formatted(value: number, places: number) {
  return value.toLocaleString("en-US", { minimumFractionDigits: places, maximumFractionDigits: places });
}

export function metricLabel(text: string) {
  if (/\d,(\d{1,2})(?:\D|$)|\d[/:–-]\d/.test(text)) return text;
  return text.replace(amount, (digits) => {
    const n = Number(digits.replaceAll(",", ""));
    return n < 1000 || n > Number.MAX_SAFE_INTEGER || /^0/.test(digits)
      ? digits
      : formatted(n, digits.split(".")[1]?.length ?? 0);
  });
}

// Only one observation is supplied. Changing resolution never fabricates
// growth in the headline. Stocks end at that observation, rates average
// to it and flows sum to it, including currency rounding.
export function metricSeries(item: Item, index: number, range: number) {
  const { title, meta: source = "" } = item;
  const value = metricLabel(source) || "—";
  const percent = source.includes("%");
  const average = percent || /\b(?:averages?|avg|rate|mean|median|duration|per)\b/i.test(title);
  const snapshot =
    /\b(?:overdue|unpaid|open|outstanding|balance|score|snapshot|pending|stock|active|available|subscribers|inventory|total due|cash|remaining|backlog|followers)\b/i.test(
      title,
    );
  const mode = average || snapshot ? "history" : "distribution";
  const digits = source.match(amount)?.[0];
  const n = Number(digits?.replaceAll(",", ""));
  const places = Math.min(digits?.split(".")[1]?.length ?? 0, 6);
  const precision =
    10 **
    Math.max(
      places,
      average || /[kmb]($|\s)/i.test(source) ? 1 : 0,
      /\p{Sc}|USD|EUR|GBP/iu.test(source) ? 2 : 0,
    );
  const total = Math.round(n * precision);
  if (
    !digits ||
    !Number.isSafeInteger(total) ||
    /\d[/:–-]\d|\d,\d{1,2}(?:\D|$)/.test(source) ||
    /\d/.test(source.replace(amount, ""))
  )
    return { title, value, mode, points: [] };
  const weights = (samples[range] ?? samples[0]).map((weight, i) =>
    Math.round(weight * (1 - ((i * index) % 5) * 0.09)),
  );
  const sum = weights.reduce((a, b) => a + b, 0);
  let accumulated = 0;
  const units = weights.map((weight, i) => {
    if (average) {
      const spread = (percent && n <= 100 ? Math.min(total, 100 * precision - total) : total) * 0.2;
      if (i === weights.length - 1 && i % 2 === 0) return total;
      return total + Math.round((weights[i - (i % 2)] / 100) * spread) * (i % 2 === 0 ? -1 : 1);
    }
    if (snapshot) return i === weights.length - 1 ? total : Math.round(total * (0.4 + weight / 130));
    const previous = Math.round((total * accumulated) / sum);
    accumulated += weight;
    return Math.round((total * accumulated) / sum) - previous;
  });
  const max = percent && n <= 100 ? 100 * precision : Math.max(1, ...units) / 0.92;
  return {
    title,
    value,
    mode,
    points: units.map((u) => ({
      height: (u / max) * 100,
      text: source.replace(
        amount,
        formatted(u / precision, u % precision === 0 ? places : Math.log10(precision)),
      ),
    })),
  };
}
