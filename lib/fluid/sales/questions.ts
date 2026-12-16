import type { Filters } from "./metrics.ts";
import { periodFor, type Period } from "./period.ts";
import type { SalesQuery } from "./query.ts";
import { me } from "./data.ts";

// An answer describes a calculation. Never keep the prompt, an evaluated
// number or a copy of the deals. Every render uses the current matching rows.
export type Question = {
  compare?: Period;
  metric: "won" | "count" | "winRate" | "pipeline" | "expected" | "commission" | "average" | "amount";
  by: "owner" | "stage" | "region" | "source";
};

function comparison(phrase: string): SalesQuery | undefined {
  const pair =
    /^(?:compare |show )?(?:(?:our |my |the )?(revenue won|won revenue|revenue|sales|(?:weighted |open )?pipeline|win rate|deal count|deals|average deal (?:size|value)|commission) (?:for |in )?)?((?:this|last|next) (?:week|month|quarter|year)|q[1-4]) (?:vs\.?|versus|against|to|and|compared (?:with|to)|with) ((?:this|last|next) (?:week|month|quarter|year)|q[1-4])(?: by (owner|region|source|stage))?$/.exec(
      phrase,
    );
  if (!pair) return;
  const range = periodFor(pair[2]),
    compare = periodFor(pair[3]);
  if (!range || !compare || range === compare) return;
  const label = pair[1] ?? "revenue";
  const metric = label.includes("weighted")
    ? "expected"
    : label.includes("pipeline")
      ? "pipeline"
      : label.includes("average")
        ? "average"
        : label === "win rate"
          ? "winRate"
          : label === "commission"
            ? "commission"
            : label.startsWith("deal")
              ? "count"
              : "won";
  const scope = metric === "won" ? "won" : metric === "expected" || metric === "pipeline" ? "open" : "all";
  const question = { metric, compare, by: (pair[4] ?? "owner") as Question["by"] } satisfies Question;
  return {
    type: "query",
    scope,
    mode: "table",
    filters: { query: "", range, question, ...(/\bmy /.test(phrase) ? { owner: me } : {}) },
  };
}

export function questionFor(
  input: string,
  resolveOwner: (name: string) => string | undefined,
): SalesQuery | undefined {
  let phrase = input
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/^(?:tell me |show me )/, "");
  const pair = comparison(phrase);
  if (pair) return pair;
  const period =
    / (?:in |during |for |over )?((?:this|last|next) (?:week|month|year|quarter)|q[1-4]|today)$/.exec(phrase);
  const range = period && periodFor(period[1]);
  if (period && range) phrase = phrase.slice(0, period.index);
  const filters: Filters = { query: "", ...(range ? { range } : {}) };
  const result = (
    metric: Question["metric"],
    scope: SalesQuery["scope"] = "all",
    by: Question["by"] = filters.owner ? "stage" : "owner",
  ): SalesQuery => ({
    type: "query",
    mode: "table",
    scope,
    filters: { ...filters, question: { metric, by } },
  });
  if (/^(?:what is|what's|show) (?:our |the |my )?(?:sales |revenue )?(?:quota|goal|target)$/.test(phrase))
    return { type: "query", mode: "forecast", measure: "won", scope: "all", filters };
  if (
    /^(?:how (?:are we|am i) (?:doing|tracking|performing) (?:against|toward|towards|on|vs\.?) (?:the |my |our )?(?:sales |revenue )?(?:goal|target|quota)|are we (?:on track|going to hit (?:our |the )?(?:target|goal|quota))|(?:show|what's|what is) (?:our |the )?(?:sales )?(?:goal|quota|target) progress)$/.test(
      phrase,
    )
  )
    return { type: "query", mode: "forecast", measure: "won", scope: "all", filters };
  if (
    /^(?:(?:who is|who's) (?:the |our )?(?:top|best|leading)(?: performing)? (?:sales )?(?:rep|owner|performer|salesperson)|who (?:closed|sold|won|has closed|has won) (?:the )?most(?: revenue| sales)?)$/.test(
      phrase,
    )
  )
    return result("won", "won");
  if (
    /^(?:which|what) (?:region|territory) (?:is (?:performing|doing) (?:the )?best|(?:had|has|won) (?:the )?most (?:revenue|sales))$/.test(
      phrase,
    )
  )
    return result("won", "won", "region");
  if (/^(?:who|which (?:sales )?rep) has (?:the )?(?:most|largest|biggest) (?:open )?pipeline$/.test(phrase))
    return result("pipeline", "open");
  if (/^where (?:do|did|are) (?:the |my |our )?(?:deals|sales|leads) (?:come|coming) from$/.test(phrase)) {
    if (phrase.includes(" my ")) filters.owner = me;
    return result("count", "all", "source");
  }
  // "Have we won" and "did I win" are the same measure. Keep the
  // resolved rep in this session and let the usual period filters apply.
  const booked =
    /^how (many (?:deals|opportunities|leads)|much(?: revenue| money| in sales)?) (?:have|did|has) (.+?) (win|won|lose|lost|close|closed|sell|sold|make|made|earn|earned|book|booked|bring in|brought in)$/.exec(
      phrase,
    );
  if (booked) {
    const lost = /^los/.test(booked[3]);
    const rows = booked[1].startsWith("many");
    if (!rows && lost) return;
    if (booked[2] !== "we") {
      const owner = resolveOwner(booked[2] === "i" ? "my" : booked[2]);
      if (!owner) return;
      filters.owner = owner;
    }
    return result(rows ? "count" : "won", lost ? "lost" : "won", filters.owner ? "source" : "owner");
  }
  const count =
    /^how many (?:(open|won|lost|active|closed won|closed lost) )?(?:deals|opportunities|leads)(?: do (i|we|you) have| does (.+?) have| are there| (?:are|have) (?:there )?(open|won|lost|active))?$/.exec(
      phrase,
    );
  if (count) {
    if (count[2] === "i") filters.owner = me;
    if (count[3]) {
      const owner = resolveOwner(count[3]);
      if (!owner) return;
      filters.owner = owner;
    }
    const scope = count[1] ?? count[4] ?? "";
    return result(
      "count",
      /open|active/.test(scope)
        ? "open"
        : /won|win|close$/.test(scope)
          ? "won"
          : /lost|lose/.test(scope)
            ? "lost"
            : "all",
    );
  }
  if (
    /^how much (?:in )?commission (?:will|did|have|can) (?:i|we) (?:earn|make|get|earned|made)$/.test(phrase)
  ) {
    if (phrase.includes(" i ")) filters.owner = me;
    return result("commission", "retained");
  }
  const label =
    /^(?:what is|what's|whats|what are|how much is|how much was|how big is) (?:(my|the|our|.+?'s) )?(?:total )?(weighted pipeline|expected revenue|revenue|sales|(?:open |sales )?pipeline|average (?:deal|order) (?:value|size)|win rate|close rate|commission|deal value)(?: worth| at)?$/.exec(
      phrase,
    );
  if (!label) return;
  const who = label[1];
  if (who && who !== "the" && who !== "our") {
    const name = resolveOwner(who.replace(/'s$/, ""));
    if (!name) return;
    filters.owner = name;
  }
  switch (label[2]) {
    case "close rate":
    case "win rate":
      return result("winRate", "all", filters.owner ? "region" : "owner");
    case "expected revenue":
    case "weighted pipeline":
      return result("expected", "open");
    case "commission":
      return result("commission", "retained");
    case "sales":
    case "revenue":
      return result("won", "won", filters.owner ? "source" : "owner");
    case "deal value":
      return result("amount");
    default:
      return label[2].startsWith("average") ? result("average") : result("pipeline", "open");
  }
}
