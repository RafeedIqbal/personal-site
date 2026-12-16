// Some offers contain a checkout instruction instead of just the code.
// Leave ambiguous prose available to copy, without turning it into a discount.
export function couponCode(text = "") {
  const explicit = /\bcode(?: is)?[:\s]+["“']?([a-z0-9_-]{2,32})(?![\w-])/i.exec(text)?.[1];
  const instruction =
    /\b(?:enter|apply|use)\s+["“']?([a-z0-9_-]{2,32})["”']?\s+(?:at|during|for|to|in)\b/i.exec(text)?.[1];
  const code = explicit ?? instruction;
  return code &&
    !/^(?:is|this|the|here|your|our|code|for|at|it|above|below|coupon|promo|discount|to|in|and|or|with|shown|from|will|on|block|field|box|sample|snippet|button|when)$/i.test(
      code,
    )
    ? code
    : text.trim();
}

// Keep currencies attached to their values. This demo never converts rates
// or fabricates a price for a missing field.
type Price = { amount: number; prefix: string; suffix: string; decimals: number };
const format = /^(\p{Sc}\s*|[a-zA-Z]{2,3}\s*)?(\d[\d,.]*)(\s*(?:\p{Sc}|[a-zA-Z]{2,3}))?$/u;
export function parsePrice(meta?: string): Price | undefined {
  if (!meta?.trim()) return;
  const raw = meta
    .trim()
    .replace(/\s*(?:\/\s*(?:mo|month|mth)|per month|monthly)\.?$/i, "")
    .trim();
  const match = raw.match(format);
  if (!match) return;
  // "$118 USD" is unambiguous, while "$118 EUR" is contradictory.
  if (match[1] && match[3]) {
    const currency: Record<string, readonly string[]> = {
      $: ["USD", "CAD", "AUD", "NZD", "SGD", "HKD", "MXN"],
      "£": ["GBP"],
      "€": ["EUR"],
      "¥": ["JPY", "CNY"],
      "৳": ["BDT"],
      "₹": ["INR"],
      "₩": ["KRW"],
    };
    if (!currency[match[1].trim()]?.includes(match[3].trim().toUpperCase())) return;
  }
  const [, prefix, number, suffix] = match;
  const text = /^\d+,\d{1,2}$/.test(number) ? number.replace(",", ".") : number;
  if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,3})?$/.test(text)) return;
  const amount = Number(text.replaceAll(",", ""));
  if (!Number.isFinite(amount) || amount > Number.MAX_SAFE_INTEGER) return;
  return {
    amount,
    prefix: prefix ?? (suffix ? "" : "$"),
    suffix: suffix ?? "",
    decimals: text.split(".")[1]?.length ?? 0,
  };
}
// Interpret a rate only in the control that knows its unit. A per-day
// amount must never become a price per night or per kilogram by accident.
const rateUnits = {
  kg: /\s*(?:\/|per\s+)\s*(?:kgs?|kilograms?|kilos?)\.?$/i,
  day: /\s*(?:(?:\/|per\s+)\s*days?|daily)\.?$/i,
  night: /\s*(?:(?:\/|per\s+)\s*nights?|nightly)\.?$/i,
};
export function ratePrice(meta: string | undefined, unit: keyof typeof rateUnits) {
  const value = meta?.trim().replace(rateUnits[unit], "").trim();
  if (!value || /\/|\bper\b|\bmonthly\b/i.test(value)) return;
  return parsePrice(value);
}

export function formatPrice(price: Price | undefined, quantity = 1, cart = false) {
  if (!price) return "—";
  const digits =
    cart && !/¥|₩|JPY|KRW/i.test(price.prefix + price.suffix) ? Math.max(2, price.decimals) : price.decimals;
  return (
    price.prefix +
    (quantity * price.amount).toLocaleString("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }) +
    price.suffix
  );
}
// Keep the supplied term exact. Round only the alternate display, so
// toggling monthly and yearly never turns $100 per year into $99.96.
export function planPrice(raw: string | undefined, annual: boolean) {
  const yearly = /\s*(?:(?:\/|per\s*)\s*(?:yr|year)|annually|yearly)\.?$/i;
  const fromAnnual = yearly.test(raw ?? "");
  const price = parsePrice(raw?.replace(yearly, ""));
  if (!price) return raw || "—";
  const convert = fromAnnual !== annual;
  if (fromAnnual && convert && price.amount % 12) price.decimals = Math.max(price.decimals, 2);
  const factor = convert ? (annual ? 12 : 1 / 12) : 1;
  return formatPrice(price, factor) + (annual ? " / year" : " / month");
}

export function cartTotals(prices: (Price | undefined)[], quantities: Record<number, number>, discount = 0) {
  const totals = new Map<string, Price>();
  for (let i = 0; i < prices.length; i++) {
    const quantity = quantities[i] ?? 0;
    if (!quantity) continue;
    const price = prices[i];
    if (!price) return "—";
    const key = price.prefix + "|" + price.suffix;
    const total = totals.get(key) ?? { ...price, amount: 0 };
    total.decimals = Math.max(total.decimals, price.decimals);
    total.amount += price.amount * quantity;
    totals.set(key, total);
  }
  if (!totals.size)
    return formatPrice(
      prices.find((p) => p),
      0,
      true,
    );
  return [...totals.values()].map((t) => formatPrice(t, (100 - discount) / 100, true)).join(" + ");
}
