import type { Sales } from "./schema.ts";

// A role is just a shortcut for editable settings. It never changes
// identities, permissions, currency, commission rates, fields, or records.
export const roleChanges = [
  {
    id: "rep",
    title: "Sales rep",
    phrase: "Plan my day as a sales rep",
    detail: "My open deals, next steps and overdue follow-ups",
  },
  {
    id: "lead",
    title: "Sales lead",
    phrase: "Build my team dashboard",
    detail: "Team totals, owner rankings and won revenue",
  },
  {
    id: "finance",
    title: "Finance",
    phrase: "Show the finance view",
    detail: "Forecast, costs and calculated profit by deal",
  },
] as const;
export type Perspective = (typeof roleChanges)[number]["id"];

export function perspectiveFor(input: string): Perspective | undefined {
  const cmd = input
    .toLowerCase()
    .trim()
    .replace(/[?!.,]+$/, "")
    .replace(/^(?:please|can you|could you) /, "");
  const choice = roleChanges.find((r) => r.phrase.toLowerCase() === cmd);
  if (choice) return choice.id;
  const role = cmd
    .replace(
      /^(?:set me up as|i['’]m|i am|switch(?: (?:it|me|this|the (?:app|crm)))? to|give me|use|try|show(?: me)?|open|make(?: this| it)?|turn (?:it|this) into|adapt (?:the |my )?(?:crm|workspace|dashboard) for|build|customize (?:the |my )?(?:crm|workspace|dashboard) for) /,
      "",
    )
    .replace(/^(?:my |our |the |an? )/, "")
    .replace(/ (?:mode|layout|view|workspace|dashboard|perspective|crm)$/, "");
  if (
    /^(?:rep|sales rep|salesperson|account executive|personal pipeline|sales representative|my day)$/.test(
      role,
    )
  )
    return "rep";
  if (
    /^(?:manager|sales manager|team (?:lead|manager)|sales lead|head of sales|management|vp of sales)$/.test(
      role,
    )
  )
    return "lead";
  if (
    /^(?:finance|finance team|cfo|finance manager|finance analyst|financial analyst|finance lead)$/.test(role)
  )
    return "finance";
}

export function adaptToRole(s: Sales, role: Perspective) {
  // Only the panel and view choices change. Any calculated or custom fields
  // stay available, even when the person switches to a different workflow.
  s.role = role;
  switch (role) {
    case "rep":
      s.scope = "mine-open";
      s.panels = ["tasks", "deals", "kpis"];
      s.columns = ["stage", "next", "close", "amount"];
      s.order = { by: "close", desc: false };
      s.highlight = { type: "overdue" };
      break;
    case "lead":
      s.scope = "all";
      s.panels = ["kpis", "owners", "charts", "deals"];
      s.columns = ["stage", "owner", "weighted", "probability", "close"];
      s.order = { by: "weighted", desc: true };
      s.homeChart = { plot: "bars", dimension: "owner", metric: "won" };
      delete s.highlight;
      break;
    case "finance":
      s.scope = "all";
      s.panels = ["charts", "deals", "kpis"];
      s.costs = true;
      s.columns = ["amount", "cost", "profit", "margin", "weighted", "close"];
      if (s.rate != null) s.columns.push("commission");
      s.order = { by: "amount", desc: true };
      s.plot = "bars";
      s.dimension = "month";
      s.metric = "weighted";
      delete s.highlight;
  }
}
