import { metricValue } from "./value.ts";
import { fieldName, isFieldKey } from "../taskSchema.ts";
import { formulaFor } from "./formulas.ts";
import { describe } from "./options.ts";
import { FluidError } from "../design.ts";
import { live, overdue, offsetDay, type Deal } from "./data.ts";
import type { Highlight, PanelKey, Sales } from "./schema.ts";

export const defaultPanels: PanelKey[] = ["kpis", "charts", "deals"];
export const panelTitles: Record<PanelKey, string> = {
  kpis: "Sales metrics",
  charts: "Charts",
  deals: "Deals",
  owners: "Team leaderboard",
  tasks: "Next follow-ups",
  funnel: "Pipeline funnel",
};
export const dashboard = (s: Sales) => s.panels ?? defaultPanels;
function identify(raw: string) {
  const name = raw
    .replace(/^(?:an? |my |our |the )+/, "")
    .replace(/^(?:dashboard |sales |crm )/, "")
    .replace(/ (?:panel|widget|section|block|module)$/, "");
  if (/^(?:overview|summary|stats|kpis?|metrics|key metrics|summary cards|totals)$/.test(name)) return "kpis";
  if (/^(?:revenue )?(?:charts?|graphs?|reports?)$/.test(name)) return "charts";
  if (/^(?:(?:open |sales )?pipeline |conversion |deal |stage )?funnel(?: chart)?$/.test(name))
    return "funnel";
  if (/^(?:deals?|deals? (?:list|table)|table|recent deals|opportunities)$/.test(name)) return "deals";
  if (
    /^(?:(?:team|owners?|sales|reps?|sales rep) )?(?:performance|leader ?board|rankings?|scoreboard|standings)$/.test(
      name,
    )
  )
    return "owners";
  if (/^(?:(?:next|upcoming|today'?s) )?(?:follow[ -]?ups?|tasks?|next steps|reminders?)$/.test(name))
    return "tasks";
}

// Change just the order of mounted modules. A single dashboard can combine
// standard app views, live aggregates, and the visitor's own columns.
export function dashboardChange(s: Sales, text: string) {
  const onPage =
    / (?:to|on|in|from|onto|of) (?:my |our |the |this )?(?:sales )?(?:overview|dashboard|home ?(?:page|screen))$/;
  const command = text.replace(onPage, "");
  const layout = dashboard(s).slice();
  if (/^(?:reset|restore) (?:my |the )?(?:default )?(?:dashboard|overview)(?: layout)?$/.test(text)) {
    delete s.panels;
    return true;
  }
  const relative =
    /^(?:move|show|put|place|pin|add|bring|display) (.+?) (?:to )?(?:the )?(top|bottom|first|last|up|down|first thing|(?:above|before|below|after|under|ahead of) (.+))$/.exec(
      command,
    );
  if (relative) {
    const key = identify(relative[1]);
    if (!key) return false;
    const from = layout.indexOf(key);
    if (from >= 0) layout.splice(from, 1);
    const where = relative[2];
    let to = 0;
    if (relative[3]) {
      const target = identify(relative[3]);
      if (!target || target === key) return false;
      const anchor = layout.indexOf(target);
      if (anchor < 0)
        throw new FluidError("Show " + panelTitles[target].toLowerCase() + " on the dashboard first.");
      to = anchor + Number(/^(?:after|below|under) /.test(where));
    } else if (/^(?:bottom|last)$/.test(where)) to = layout.length;
    else if (where === "down" || where === "up") to = Math.max(0, from + (where === "down" ? 1 : -1));
    layout.splice(to, 0, key);
    s.panels = layout;
    return true;
  }
  const single = /^(?:show|keep|display) (?:only |just )(.+)$/.exec(command);
  if (single && (onPage.test(text) || /\b(?:charts?|kpis?|metrics|leaderboard)\b/.test(command))) {
    const key = identify(single[1]);
    if (key) {
      s.panels = [key];
      return true;
    }
  }
  const change =
    /^(show|pin|hide|add|put|remove|enable|disable|bring back|turn on|turn off|include|unpin|display) (.+)$/.exec(
      command,
    );
  if (!change) return false;
  const key = identify(change[2]);
  if (!key) return false;
  const show = !/hide|remove|disable|turn off|unpin/.test(change[1]);
  // "Show deals" and "Show follow-ups" are navigations even after a redesign.
  if ((key === "tasks" || key === "deals") && show && command === text && !/^(?:pin|put) /.test(command))
    return false;
  if (show) {
    if (!layout.includes(key)) {
      if (key === "kpis" || change[1] === "pin") layout.unshift(key);
      else if (key === "deals" || !layout.includes("deals")) layout.push(key);
      else layout.splice(layout.indexOf("deals"), 0, key);
      s.panels = layout;
    } else if (change[1] === "pin") s.panels = [key, ...layout.filter((k) => k !== key)];
  } else {
    const rest = layout.filter((k) => k !== key);
    if (!rest.length) throw new FluidError("Keep at least one section on the dashboard.");
    s.panels = rest;
  }
  return true;
}

export const comparisons = {
  above: "over",
  below: "under",
  minimum: "at least",
  maximum: "at most",
} as const;
// The sample book has scheduled activities, not a log of every past
// interaction. Use only observable next steps and close dates for risk.
export const stalled = (d: Deal, today: string) =>
  live(d) && (overdue(d, today) || d.close < today || !d.next.trim() || d.completed);
export const highValueThreshold = 40_000;
type FlagKey = Extract<Highlight, { type: "metric" }>["key"];
export function flagMetrics(config: Sales): FlagKey[] {
  const fields: FlagKey[] = ["weighted"];
  if (config.rate != null) fields.push("commission");
  if (config.costs) fields.push("cost", "profit", "margin");
  for (const f of config.fields ?? []) if (f.type === "number") fields.push(f.key);
  return fields;
}
export function flagUnits(config: Sales, key: FlagKey) {
  if (key === "margin") return "%";
  return isFieldKey(key) && !formulaFor(config, key) ? "" : "USD";
}
// Thresholds for configured fields use displayed units. Treat an empty
// numeric input or an undefined ratio as missing, never as zero.
function flagValue(d: Deal, key: FlagKey, config: Sales) {
  const n = key === "cost" ? d.cost : metricValue(d, key, config);
  if (n == null) return undefined;
  return flagUnits(config, key) === "USD" ? n / 100 : n;
}
export function highlighted(d: Deal, rule: Highlight | undefined, today: string, config: Sales = {}) {
  if (!rule) return false;
  if (rule.type === "stalled") return stalled(d, today);
  if (rule.type === "overdue") return overdue(d, today);
  if (rule.type === "closing") return live(d) && d.close >= today && d.close <= offsetDay(today, rule.days);
  if ((rule.type === "probability" || rule.open) && !live(d)) return false;
  const v =
    rule.type === "metric"
      ? flagValue(d, rule.key, config)
      : rule.type === "amount"
        ? d.amount
        : d.probability;
  if (v == null) return false;
  switch (rule.comparison) {
    case "above":
      return v > rule.limit;
    case "below":
      return v < rule.limit;
    case "minimum":
      return v >= rule.limit;
    case "maximum":
      return v <= rule.limit;
  }
}

export function highlightChange(s: Sales, text: string, amount: (raw: string) => number) {
  if (
    /^(?:clear|hide|turn off|stop|disable|remove|delete|reset) (?:the |all |my )?(?:deal |sales |crm |value )?(?:highlight(?:s|ing)?|alerts?|rules?|flags?|warnings?|highlight rule)$/.test(
      text,
    )
  ) {
    delete s.highlight;
    return true;
  }
  const requested =
    /^(?:highlight|flag|mark|call out|spotlight|emphasize|alert(?: me)? (?:for|when|on|about)|warn me (?:about|when|of)) (?:all |any |my |the )?(.*)$/.exec(
      text,
    );
  if (!requested) return false;
  const phrase = requested[1];
  if (/^(?:(?:stale|stuck|stalled) deals|deals (?:with no|without) (?:activity|a next step))$/.test(phrase)) {
    s.highlight = { type: "stalled" };
    return true;
  }
  if (/^(?:big|large|high[- ]value) deals$/.test(phrase)) {
    s.highlight = { type: "amount", comparison: "above", open: false, limit: highValueThreshold * 100 };
    return true;
  }
  if (
    /^(?:(?:deals|accounts) (?:with )?)?(?:overdue|past due|late)(?: (?:follow[ -]?ups?|deals|tasks|next steps))?$/.test(
      phrase,
    )
  ) {
    s.highlight = { type: "overdue" };
    return true;
  }
  const closing =
    /^(?:(?:open )?(?:deals?|opportunities) )?(?:due|clos(?:e|ing)) (?:soon|today|this week|(?:within |in )?(?:the )?(?:next )?(\d+) days?)$/.exec(
      phrase,
    );
  if (closing) {
    const days = closing[1] ? Number(closing[1]) : phrase.endsWith("today") ? 0 : 7;
    if (days > 365) throw new FluidError("Highlight deals closing within 365 days.");
    s.highlight = { type: "closing", days };
    return true;
  }
  const compare =
    /^(open |active )?(?:deals?|opportunities|opportunity|deal value|probability)(?: (?:worth|valued|with|a|value|has|is|are|win|probability|chance|of|more|that|size))* (over|above|greater than|higher than|more than|under|below|less than|lower than|at least|at most|>=?|<=?|exceeds?) (.+?)(?: (?:win )?(?:probability|chance|likelihood))?$/.exec(
      phrase,
    );
  const custom =
    !compare &&
    /^(open |active )?(?:(?:deals?|opportunities) (?:where |with |by |having )?)?(.+?)(?: is)? (over|above|greater than|higher than|more than|under|below|less than|lower than|at least|at most|>=?|<=?|exceeds?) (.+)$/.exec(
      phrase,
    );
  if (!compare && !custom) return false;
  const operator = custom ? custom[3] : compare![2];
  const comparison = /^(?:under|below|less than|lower than|<)$/.test(operator)
    ? "below"
    : /^(?:at most|<=)$/.test(operator)
      ? "maximum"
      : /^(?:at least|>=)$/.test(operator)
        ? "minimum"
        : "above";
  if (custom) {
    const name = fieldName(custom[2]).replace(/^profit margin$/, "margin");
    const key = flagMetrics(s).find((k) => k === name || fieldName(describe(s, k)) === name);
    if (!key)
      throw new FluidError("Add or enable that numeric field first. Try “Add a number field called Seats”.");
    const units = flagUnits(s, key);
    const raw = custom[4];
    const limit = amount(raw.replace(/^-/, "").replace(/%$/, "")) * (raw.startsWith("-") ? -1 : 1);
    if (
      (raw.endsWith("%") && units !== "%") ||
      (raw.includes("$") && units !== "USD") ||
      !Number.isFinite(limit) ||
      Math.abs(limit) > 1e9
    )
      throw new FluidError("Enter a valid threshold in " + (units || "the field’s own units") + ".");
    s.highlight = { type: "metric", key, limit, comparison, open: !!custom[1] };
    return true;
  }
  if (!compare) return false;
  const n = amount(compare[3].replace(/%$/, ""));
  if (/%|probability|chance|likelihood/.test(phrase)) {
    if (!Number.isInteger(n) || n < 0 || n > 100)
      throw new FluidError("Choose a probability from 0% to 100%.");
    s.highlight = { type: "probability", limit: n, comparison };
  } else {
    if (!Number.isFinite(n) || n < 0 || n > 1e9)
      throw new FluidError("Choose a deal value between $0 and $1 billion.");
    s.highlight = { type: "amount", limit: Math.round(n * 100), open: !!compare[1], comparison };
  }
  return true;
}
