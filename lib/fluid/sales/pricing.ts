import { FluidError } from "../design.ts";

export function numberFromWords(value: string): number {
  const match = /^\$?\s*([\d,]+(?:\.\d+)?)\s*(k|m|thousand|million)?$/i.exec(value.trim());
  if (!match || !/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(match[1])) return NaN;
  return Number(match[1].replaceAll(",", "")) * (match[2] ? (/^m/i.test(match[2]) ? 1e6 : 1000) : 1);
}
export function cents(amount: string) {
  const value = Math.round(numberFromWords(amount) * 100);
  if (!Number.isSafeInteger(value) || value < 0 || value > 1e11)
    throw new FluidError("Use an amount between $0 and $1 billion.");
  return value;
}

// Relative changes always show a review before applying. "By 10%" reprices a
// deal. "To 10%" and explicit win probability commands have separate paths.
export type Reprice = { type: "reprice"; company: string; lower: boolean; amount: string };
export function priceChange(input: string): Reprice | undefined {
  const text = input.replace(/(\d) per ?cent\b/i, "$1%").replace(/(\d)\s+%/g, "$1%");
  const offer = /^(?:apply|give|offer|add) (?:a )?([$0-9.,km%]+) (?:discount|off) (?:to|on|for) (.+)$/i.exec(
    text,
  );
  const recipient = /^(?:give|offer) (.+?) (?:a )?([$0-9.,km%]+) (?:discount|off)$/i.exec(text);
  const off = /^take ([$0-9.,km%]+) off (.+)$/i.exec(text);
  const relative = /^(increase|raise|bump|decrease|reduce|lower|cut|discount) (.+?) by ([$0-9.,km%]+)$/i.exec(
    text,
  );
  if (!offer && !recipient && !off && !relative) return;
  const target = recipient?.[1] ?? offer?.[2] ?? off?.[2] ?? relative![2];
  const company = target
    .replace(/^(?:the )?(?:(?:deal )?(?:value|price|amount) (?:for|of|on) |deal (?:for|with) )?/i, "")
    .replace(/(?:['’]s)? (?:deal )?(?:price|value|amount|deal)$/i, "")
    .trim();
  if (
    !company ||
    /\b(?:odds|chance|probability|rate|quota|goal|target|font|size|contrast|margin|commission|cost|spacing|width|height|zoom|padding|radius)\b/i.test(
      target,
    )
  )
    return;
  return {
    type: "reprice",
    company,
    lower: !relative || !/^(increase|raise|bump)$/i.test(relative[1]),
    amount: recipient?.[2] ?? offer?.[1] ?? off?.[1] ?? relative![3],
  };
}

// Only round once, after applying the rate. This keeps simulations,
// written price changes and the review dialog in agreement to the cent.
export function discountedValue(amount: number, percent: number) {
  return Math.round((amount * (10000 - Math.round(percent * 100))) / 10000);
}

export function adjustedPrice(original: number, { lower, amount }: Reprice): number {
  const sign = lower ? -1 : 1;
  let next;
  if (amount.endsWith("%")) {
    if (!/^\d+(?:\.\d{1,2})?%$/.test(amount))
      throw new FluidError("Use a percentage with at most two decimal places.");
    const percent = Number(amount.slice(0, -1));
    if (lower && percent > 100) throw new FluidError("A discount cannot exceed 100%.");
    next = discountedValue(original, -sign * percent);
  } else {
    if (!/^\$[\d,.]+[km]?$|^[\d,.]+[km]$/i.test(amount))
      throw new FluidError("Use a dollar amount or a percentage, for example $500 or 5%.");
    next = original + sign * cents(amount);
  }
  if (!Number.isSafeInteger(next) || next < 0 || next > 1e11)
    throw new FluidError("The new deal value must be between $0 and $1 billion.");
  if (next === original) throw new FluidError("That would leave the deal value unchanged.");
  return next;
}
