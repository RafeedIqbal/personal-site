import { me, owners, regions, sources, stages } from "./data.ts";
import type { Sales, SalesChart, SalesMode } from "./schema.ts";
import type { Filters } from "./metrics.ts";
import { questionFor } from "./questions.ts";
import { periodFor } from "./period.ts";

export type SalesQuery = {
  type: "query";
  filters: Filters;
  mode: SalesMode;
  scope?: Sales["scope"];
  goal?: string;
  measure?: "weighted" | "won" | "amount";
  chart?: SalesChart;
  accountOrder?: Sales["accountOrder"];
  calendar?: Sales["calendar"];
};

export function ownerFor(input: string, team = owners) {
  const name = input.trim().toLowerCase();
  if (/^(?:me|my|myself)$/.test(name)) return me;
  const exact = team.find((o) => o.toLowerCase() === name);
  if (exact) return exact;
  const matches = team.filter((o) => o.split(" ")[0].toLowerCase() === name);
  if (matches.length === 1) return matches[0];
}

export function facet(input: string, s: Sales, team: string[]): Partial<Filters> | undefined {
  const name = input
    .replace(/ (?:stage|region)$/, "")
    .replace(
      /^(?:the )?(?:owner|account owner|sales rep|rep|region|territory|lead source|source|stage|status)(?: is|:| =)? /,
      "",
    )
    .replace(/^closed /, "");
  const owner = ownerFor(name, team);
  if (owner) return { owner };
  const region = regions.find((item) => item.toLowerCase() === name);
  if (region) return { region };
  const source = sources.find((item) => item.toLowerCase() === name.replace(/s$/, ""));
  if (source) return { source };
  const status =
    s.workflow?.find((v) => v.label.toLowerCase() === name)?.id ??
    stages.find((item) => item.toLowerCase() === name);
  if (status) return { status };
}

export function queryFor(text: string, config: Sales = {}, team = owners): SalesQuery | undefined {
  const goal =
    /^(?:set|create|make|update|change) (?:a |our |the )?(?:sales |revenue )?(?:quota|target|goal) (?:of |to |at )?(\$?[\d, .]+(?:k|m|million|thousand)?) (?:in |for )?((?:next|this|last) (?:year|month|week|quarter)|q[1-4])$/i.exec(
      text,
    );
  if (goal && periodFor(goal[2]))
    return {
      type: "query",
      mode: "forecast",
      scope: "all",
      filters: { query: "", range: periodFor(goal[2]) },
      measure: "won",
      goal: goal[1],
    };
  const answer = questionFor(text.replace(/[?!.]+$/, ""), (name) => ownerFor(name, team));
  if (answer) return answer;
  const s = text
    .toLowerCase()
    .replace(/^(?:what(?:['’]s| is) in |which deals (?:are )?in )/, "show deals in ")
    .replace(/^what(?:['’]s| is) on /, "on ")
    .replace(
      /^(?:what|which) (?:deal|opportunity) is (?:the )?(biggest|largest|most valuable)$/,
      "biggest deal",
    )
    .replace(
      /^(?:which |what )?deals (?:are |have gone |are going )?(?:stuck|stale|stalled)$/,
      "stalled deals",
    )
    .replace(/^(?:(?:show|give)(?: me)? )?(?:the )?(?:big|big ticket|high[- ]value) deals$/, "top 5 deals")
    .replace(/\bleads$/, "deals")
    .replace(/^(?:only|just) /, "show ")
    .replace(/ only$/, "")
    .replace(
      /^(?:i (?:want|need) to see|can i see|let me see|give me|list|which|what['’]s|what is|what are|show me|display|only show) /,
      "show ",
    )
    .replace(/^(?:show|search|look up|find|filter)(?: only| all)?(?: for| by| to)? /, "")
    .replace(/^(?:the |our |all )/, "");
  const inTable = (filters: Partial<Filters>, scope?: Sales["scope"]): SalesQuery => ({
    type: "query",
    filters: { query: "", ...filters },
    mode: "table",
    scope,
  });
  const personal = /^my (?:closed )?(won|lost) (?:deals|opportunities)$/.exec(s);
  if (personal) return inTable({ owner: me }, personal[1] === "won" ? "won" : "lost");
  if (/^my (?:tasks?|follow[ -]?ups?|reminders?) (?:in|on|as) (?:my |the |a )?calendar$/.test(s))
    return {
      type: "query",
      filters: { query: "", owner: me },
      mode: "calendar",
      calendar: "due",
      scope: "all",
    };
  const clients =
    /^(?:which )?(?:clients|customers|accounts|companies) (?:have|with) (?:the )?most (?:(open|won|lost) )?(deals|opportunities|revenue|sales|pipeline)$/.exec(
      s,
    );
  if (clients) {
    const byCount = /^(?:deals|opportunities)$/.test(clients[2]);
    const scope =
      (clients[1] as Sales["scope"]) ?? (byCount ? "all" : clients[2] === "pipeline" ? "open" : "won");
    return {
      type: "query",
      filters: { query: "" },
      mode: "accounts",
      scope,
      accountOrder: byCount ? "count" : "amount",
    };
  }
  const graph =
    /^(?:chart|graph|plot|show (?:a )?(?:chart|graph) of) (?:the )?(?:(value|amount|number|count) of )?(my|our|all|.+?['’]s) (?:(won|open|lost) )?(?:deals|opportunities) by (stage|region|source|month|quarter|year|owner)$/.exec(
      text.toLowerCase(),
    );
  if (graph) {
    const [, metric, whose, status, dimension] = graph;
    const owner = /^(?:our|all)$/.test(whose) ? undefined : ownerFor(whose.replace(/['’]s$/, ""), team);
    if (!owner && !/^(?:our|all)$/.test(whose)) return;
    return {
      type: "query",
      filters: { query: "", owner },
      mode: "forecast",
      scope: (status ?? "all") as Sales["scope"],
      chart: {
        metric: metric === "value" || metric === "amount" ? "amount" : "count",
        plot: "bars",
        dimension: dimension as SalesChart["dimension"],
      },
    };
  }
  const dated =
    /^(?:(my|.+?['’]s) )?(?:(open|won|lost) )?(?:deals|opportunities)(?: (?:that |are )?(close|closing|due to close))? (?:for |in |during )?((?:this|last|next) (?:year|quarter|month|week)|q[1-4]|today)(?: (on|in) (?:the |my |a )?calendar)?$/.exec(
      s,
    );
  if (dated) {
    const owner = dated[1] && ownerFor(dated[1].replace(/['’]s$/, ""), team);
    const scope = dated[2] as Sales["scope"];
    if (dated[1] && !owner) return inTable({ query: dated[1].replace(/['’]s$/, "") }, scope ?? "all");
    const request = inTable(
      { range: periodFor(dated[4]), ...(owner ? { owner } : {}) },
      scope ?? (dated[3] ? "open" : "all"),
    );
    if (dated[5]) request.mode = "calendar";
    return request;
  }
  const board =
    /^(?:(my|.+?['’]s) )?(?:(open|won|lost) )?(?:deals|opportunities) (?:on|in|as) (?:the |my |a )?(?:kanban|board|pipeline)(?: view| board)?$/.exec(
      s,
    );
  if (board) {
    const name = board[1]?.replace(/['’]s$/, "");
    const owner = name && ownerFor(name, team);
    return {
      type: "query",
      mode: "pipeline",
      scope: (board[2] ?? "all") as Sales["scope"],
      filters: { query: name && !owner ? name : "", ...(owner ? { owner } : {}) },
    };
  }
  const specific = /^(?:(open|won|lost) )?(?:deals|opportunities) by (.+)$/.exec(s);
  if (specific) {
    const owner = ownerFor(specific[2], team);
    if (owner) return inTable({ owner }, (specific[1] as Sales["scope"]) ?? "all");
  }
  const events =
    /^(?:(?:on|show) )?(?:(my |the |our )?(?:calendar|schedule|agenda) (?:for )?)?((?:this|last|next) (?:week|month)|today)$/.exec(
      s,
    );
  if (events && s !== "today") {
    const eventPeriod = periodFor(events[2]);
    if (eventPeriod)
      return {
        type: "query",
        mode: "calendar",
        scope: "all",
        filters: { query: "", owner: events[1] === "my " ? me : undefined, eventPeriod },
      };
  }
  if (s === "stalled deals" || s === "stale deals") return inTable({ stalled: true }, "open");
  if (/^(?:hide|exclude|filter out|omit) (?:all |the )?won deals$/.test(s))
    return inTable({ excludeWon: true }, "all");
  const working = /^(?:(?:everything|all deals|what) (.+?) is working on|what is (.+?) working on)$/.exec(s);
  if (working) {
    const owner = ownerFor(working[1] ?? working[2], team);
    return inTable(owner ? { owner } : { query: working[1] ?? working[2] }, "open");
  }
  const top =
    /^(?:my )?(?:top|biggest|largest|highest[- ]value)(?: (\d{1,3}|three|five|ten))? (open |won |lost )?(deals?|opportunities)(?: by (?:amount|size|value))?$/.exec(
      s,
    );
  if (top) {
    const limit =
      top[1] === "five"
        ? 5
        : top[1] === "three"
          ? 3
          : top[1] === "ten"
            ? 10
            : Number(top[1] ?? (top[3] === "deal" ? 1 : 5));
    return inTable(
      { top: Math.max(1, Math.min(100, limit)), ...(s.startsWith("my ") ? { owner: me } : {}) },
      (top[2]?.trim() as Sales["scope"]) ?? "all",
    );
  }
  const soon =
    /^(?:open )?(?:(?:deals|opportunities) (?:that |are )?)?(?:close|closing)(?: date)? (?:soon|(?:in |within )?(?:the )?(?:next )?(\d{1,3}) days?)$/.exec(
      s,
    );
  if (soon) return inTable({ closing: Number(soon[1] ?? 30) }, "open");
  if (
    /^(?:(?:open )?deals (?:without (?:a )?|with no |missing (?:a )?)(?:next (?:step|action)|follow[- ]?up)|stale deals)$/.test(
      s,
    )
  )
    return inTable({ noNext: true }, "open");
  if (/^(?:overdue|past due|(?:my )?overdue (?:tasks|follow[- ]?ups))$/.test(s))
    return {
      type: "query",
      filters: { query: "", owner: s.startsWith("my ") ? me : undefined },
      mode: "followups",
      scope: "overdue",
    };
  if (/^(?:what do i need to do )?today$/.test(s))
    return { type: "query", filters: { query: "", owner: me, due: "today" }, mode: "followups" };
  const todo = /^(my )?(?:tasks?|todos?|reminders?|follow[ -]?ups?) (?:due |for )?(.+)$/.exec(s);
  const due = todo && periodFor(todo[2]);
  if (todo && due)
    return { type: "query", filters: { query: "", due, owner: todo[1] ? me : undefined }, mode: "followups" };
  const period =
    /^(?:(?:open |won )?(?:deals|opportunities)(?: are)? )?(?:closing|close|that close|due to close|expected to close|close date|forecast|revenue forecast|weighted pipeline|pipeline|sales forecast|revenue) (?:for |in |during )?((?:next|last|this) (?:week|month|quarter|year)|today|q[1-4])$/.exec(
      s,
    );
  const range = period && periodFor(period[1]);
  if (range) {
    const chart = /^(?:forecast|pipeline|revenue|sales|weighted)/.test(s);
    const measure = chart
      ? s.startsWith("revenue ") && !s.startsWith("revenue forecast")
        ? "won"
        : s.startsWith("pipeline ")
          ? "amount"
          : "weighted"
      : undefined;
    const scope = s.startsWith("won ") ? "won" : measure === "won" ? "all" : "open";
    return {
      type: "query",
      filters: { query: "", range },
      mode: chart ? "forecast" : "table",
      scope,
      measure,
    };
  }
  // A name in a query stays in browser memory. A miss must not fall through
  // to the remote planner, and must never silently resolve to another owner.
  const by =
    /^(?:(open|won|lost) )?(?:deals|opportunities|pipeline) (?:in|from|for|belonging to|owned by|assigned to|with owner|with region|with stage) (.+)$/.exec(
      s,
    );
  const whose = /^(.+?)(?:['’]s|['’]) (?:(open|won|lost) )?(?:deals|pipeline|opportunities)$/.exec(s);
  const prefix = /^(.+?) (?:deals|opportunities)$/.exec(s);
  const name = by?.[2] ?? whose?.[1] ?? prefix?.[1] ?? s;
  const filter = facet(name, config, team);
  if (!filter && !by && !whose) return;
  if (!by && !whose && /^(?:my|won|lost|closed won|closed lost|my open) (deals|opportunities)$/.test(s))
    return;
  if (
    !by &&
    !whose &&
    !prefix &&
    !/^(?:filter|find|search|show|list|only|just) | only$/.test(text.toLowerCase())
  )
    return;
  const mode = s.includes("pipeline") ? "pipeline" : "table";
  const status = by?.[1] ?? whose?.[2];
  // A named owner replaces the rep's personal scope. Region and source filters
  // can still refine the current view without changing its outcome.
  const scope = status === "won" || status === "lost" || status === "open"
    ? status
    : filter?.owner
      ? "all"
      : undefined;
  return { type: "query", mode, scope, filters: { query: filter ? "" : name, ...filter } };
}
