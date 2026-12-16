import { type Deal, live } from "./data.ts";
import { discountedValue } from "./pricing.ts";
import { weighted } from "./metrics.ts";

// A scenario is local to a working view, like an owner filter. No edits
// to the book, no fabricated contracts or percentages written to records.
export type Scenario = { target?: string; chance?: number; discount: number };
export type ScenarioRequest = { type: "simulate"; company?: string; chance?: number; discount: number };
export const starterScenario = "What if we win 70% of our pipeline?";

export function simulationRequest(input: string): ScenarioRequest | undefined {
  const command = input
    .trim()
    .replace(/[?!.\s]+$/, "")
    .replace(/^(?:show(?: me)?|try|open|run|add) (?:an? |the )?/i, "");
  if (
    /^(?:what[- ]if(?: analysis| scenario| forecast)?|(?:forecast|sales|revenue|pipeline) (?:simulator|scenario|simulation)|scenario (?:planning|builder))$/i.test(
      command,
    )
  )
    return { type: "simulate", chance: 70, discount: 0 };
  const phrase = command.replace(/^(?:what (?:happens )?if|simulate|suppose|model|imagine) /i, "");
  if (phrase === command) return;
  const pct =
    /^(?:(?:we|i) (?:close|win|convert)|(?:our |the )?(?:close rate|win rate|win probability|odds|probability) (?:goes to|were|was|is|rises to|hits)) (\d{1,4}(?:\.\d{1,2})?)%(?: of (?:the |our |all )?(?:open )?(?:pipeline|deals|opportunities|sales pipeline))?$/i;
  const rate = pct.exec(phrase);
  if (rate) return { type: "simulate", chance: Number(rate[1]), discount: 0 };
  const discount =
    /^(?:(?:we|i) (?:offer|give|apply) (?:a )?(\d{1,4}(?:\.\d{1,2})?)% (?:discount|off)(?: (?:on|to|for) (.+?))?|(?:we|i) discount (.+?) (?:by )?(\d{1,4}(?:\.\d{1,2})?)%)$/i.exec(
      phrase,
    );
  const result =
    /^(?:(?:we|i) (close|win|lose|lost|won|land) (.+?)|(.+?) (closes|wins|signs|is won|is lost|falls through|doesn['’]t close))(?: (?:at|with) (?:a )?(\d{1,4}(?:\.\d{1,2})?)% (?:discount|off))?$/i.exec(
      phrase,
    );
  if (!discount && !result) return;
  const name = (discount?.[2] ?? discount?.[3] ?? result?.[2] ?? result?.[3] ?? "")
    .replace(/^(?:the |deal for )+/i, "")
    .replace(/ deal$/i, "")
    .trim();
  const company =
    !name ||
    /^(?:(?:all |all of )?(?:open |the |our )*(?:all|deals|opportunities|pipeline|everything)|them all)$/i.test(
      name,
    )
      ? undefined
      : name;
  return {
    type: "simulate",
    company,
    chance: result
      ? /^(?:lost|lose|is lost|falls through|doesn.+)$/i.test(result[1] ?? result[4])
        ? 0
        : 100
      : undefined,
    discount: Number(discount?.[1] ?? discount?.[4] ?? result?.[5] ?? 0),
  };
}

// Compute with integer cents at the same rounding points as an actual deal.
// An absent override preserves each deal's own probability.
export function projectOpen(records: Deal[], scenario: Scenario) {
  let current = 0,
    projected = 0,
    scope = 0,
    total = 0,
    applied = 0,
    count = 0;
  for (const d of records) {
    if (!live(d)) continue;
    count++;
    total += d.amount;
    const before = weighted(d);
    current += before;
    if (scenario.target && scenario.target !== d.id) {
      projected += before;
      continue;
    }
    applied++;
    scope += d.amount;
    const net = discountedValue(d.amount, scenario.discount);
    projected += Math.round((net * (scenario.chance ?? d.probability)) / 100);
  }
  return { current, projected, delta: projected - current, total, scope, count, applied };
}
