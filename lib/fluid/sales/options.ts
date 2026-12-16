import { canGroup, isFieldKey } from "../taskSchema.ts";
import type { Sales, SalesColumn, SortKey, Metric, Dimension, SalesMode } from "./schema.ts";

export const views: Record<SalesMode, string> = {
  overview: "Overview",
  pipeline: "Pipeline",
  table: "Deals",
  accounts: "Accounts",
  forecast: "Forecast",
  followups: "Follow-ups",
  calendar: "Calendar",
};
export const labels: Record<Exclude<SortKey | Metric | Dimension, `f${string}`>, string> = {
  company: "Company",
  amount: "Deal value",
  stage: "Stage",
  owner: "Owner",
  close: "Close date",
  probability: "Probability",
  weighted: "Weighted value",
  expected: "Weighted pipeline",
  pipeline: "Open pipeline",
  average: "Average deal size",
  winRate: "Win rate",
  region: "Region",
  source: "Source",
  contact: "Contact",
  email: "Email",
  next: "Next step",
  notes: "Notes",
  cost: "Cost",
  profit: "Profit",
  margin: "Profit margin",
  commission: "Commission",
  month: "Close month",
  quarter: "Close quarter",
  year: "Close year",
  count: "Deals",
  won: "Revenue won",
};
export function describe(s: Sales, key: SortKey | Metric | Dimension) {
  return isFieldKey(key) ? (s.fields?.find((f) => f.key === key)?.label ?? "Custom field") : labels[key];
}
export function defaultColumns(s: Sales): SalesColumn[] {
  return [
    "stage",
    "amount",
    "owner",
    "close",
    ...(s.rate != null ? ["commission" as const] : []),
    ...(s.costs ? ["cost" as const, "profit" as const] : []),
  ];
}
export const visibleColumns = (s: Sales) => s.columns ?? defaultColumns(s);
export const columnEnabled = (s: Sales, key: SalesColumn) =>
  key === "commission"
    ? s.rate != null
    : key === "cost" || key === "profit" || key === "margin"
      ? !!s.costs
      : true;

export function suggestionsForCrm(s: Sales, mode: string) {
  const suggestions: string[] = [];
  if (mode !== "pipeline" || s.group !== "owner") suggestions.push("Group deals by owner");
  else suggestions.push("Group deals by stage");
  const named = (name: string) => s.fields?.find((f) => f.label.toLowerCase() === name.toLowerCase());
  const room = (s.fields?.length ?? 0) < 6;
  const priority = named("Priority");
  const group = priority && canGroup(priority) ? priority : s.fields?.find(canGroup);
  if (!priority && room) suggestions.push("Add a priority field");
  else if (group)
    suggestions.push((s.group !== group.key ? "Group deals by " : "Chart deals by ") + group.label);
  if (s.rate == null) suggestions.push("Calculate 8% commission");
  else suggestions.push("Chart commission by owner");
  suggestions.push(s.highlight ? "Remove highlights" : "Flag open deals over $40k");
  if (!s.panels?.includes("tasks")) suggestions.push("Pin follow-ups to the dashboard");
  if (!s.panels?.includes("owners")) suggestions.push("Show the team leaderboard");
  if (mode !== "forecast") suggestions.push("Show a revenue forecast");
  if (!s.panels?.includes("funnel")) suggestions.push("Pin the sales funnel");
  if (mode !== "calendar") suggestions.push("Show the deals calendar");
  if (!s.costs) suggestions.push("Track cost and profit");
  else suggestions.push("Chart profit margin by owner");
  if (!named("MRR") && room) suggestions.push("Calculate MRR as deal value / 12");
  if (!named("Seats") && room) suggestions.push("Add a number field called Seats");
  if (named("Seats")?.type === "number") suggestions.push("Flag deals with Seats over 10");
  if (s.rate != null) suggestions.push("Flag commission over $2k");
  if (!named("Signed") && room) suggestions.push("Add a checkbox called Signed");
  if (mode !== "table") suggestions.push("Switch to table view");
  if (mode !== "overview") suggestions.push("Show the dashboard");
  if (mode !== "followups") suggestions.push("Show my follow-ups");
  if (s.scope && s.scope !== "all") suggestions.push("Show all deals");
  else suggestions.push("Show only open deals");
  suggestions.push(
    "Add a histogram of deal values",
    "Chart weighted value by region",
    "Sort deals by amount descending",
    "Set the sales goal to $250k",
  );
  if ((s.workflow?.length ?? 0) < 8 && !s.workflow?.some((v) => v.label.toLowerCase() === "negotiation"))
    suggestions.push("Add a stage called Negotiation at 90%");
  const proposal = s.workflow?.find((v) => v.id === "Proposal");
  if (proposal?.chance !== 75)
    suggestions.push("Set the probability for " + (proposal?.label ?? "Proposal") + " to 75%");
  return suggestions;
}
