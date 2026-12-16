import { z } from "../schema.ts";
import { canGroup, fieldName, fieldSchema, isFieldKey, type FieldKey } from "../taskSchema.ts";

export const salesModes = [
  "overview",
  "pipeline",
  "table",
  "forecast",
  "accounts",
  "followups",
  "calendar",
] as const;
export type SalesMode = (typeof salesModes)[number];
export const panels = ["kpis", "charts", "deals", "owners", "tasks", "funnel"] as const;
export type PanelKey = (typeof panels)[number];

const field = z.custom<FieldKey>(isFieldKey);
const comparison = z.enum(["above", "below", "minimum", "maximum"]);
const ruleSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("amount"),
    limit: z.number().int().min(0).max(1e11),
    comparison,
    open: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("metric"),
    key: z.union([field, z.enum(["weighted", "profit", "cost", "commission", "margin"])]),
    limit: z.number().min(-1e9).max(1e9),
    open: z.boolean(),
    comparison,
  }),
  z.strictObject({ type: z.literal("probability"), limit: z.number().int().min(0).max(100), comparison }),
  z.strictObject({ type: z.literal("closing"), days: z.number().int().min(0).max(365) }),
  z.strictObject({ type: z.literal("overdue") }),
  z.strictObject({ type: z.literal("stalled") }),
]);
export type Highlight = z.infer<typeof ruleSchema>;
export const salesGroups = ["stage", "owner", "region", "source"] as const;
export const salesMeasures = [
  "amount",
  "weighted",
  "count",
  "won",
  "pipeline",
  "expected",
  "average",
  "winRate",
  "commission",
  "profit",
  "margin",
] as const;
export const salesColumns = [
  "amount",
  "stage",
  "owner",
  "close",
  "probability",
  "weighted",
  "region",
  "source",
  "contact",
  "email",
  "next",
  "notes",
  "cost",
  "profit",
  "margin",
  "commission",
] as const;
export type SalesColumn = (typeof salesColumns)[number];

export const formulaBases = ["amount", "weighted", "commission", "cost", "profit"] as const;
export const formulaOperators = ["add", "subtract", "multiply", "divide", "percent", "discount"] as const;
// One read-only USD result from a fixed operation and a literal or a real
// input. Reject cycles and dangling references before rendering a snapshot.
const formula = z.strictObject({
  key: field,
  base: z.enum(formulaBases),
  op: z.enum(formulaOperators),
  operand: z.union([z.number().min(-1e9).max(1e9), field, z.enum([...formulaBases, "probability"])]),
});
export type Formula = z.infer<typeof formula>;
const group = z.union([z.enum(salesGroups), field]);
export const salesLabelReserved = (label: string) =>
  /^(?:account|contact|company|deal|opportunity|name|lead|stage|owner|source|region|amount|value|close|close date|probability|chance|weighted|weighted value|forecast|commission|costs?|profit|(?:profit |gross )?margin|follow.?up|next action|next step|notes?|deal size|revenue|month|quarter|year|count|won)$/i.test(
    label,
  );

const baseStages = ["Discovery", "Qualified", "Proposal"];
export const workflowSchema = z
  .array(
    z.strictObject({
      id: z.string().regex(/^(Discovery|Qualified|Proposal|step_[0-9a-f]{12})$/),
      label: z
        .string()
        .trim()
        .min(1)
        .max(28)
        .regex(/^[\p{L}\p{N}][\p{L}\p{M}\d .&'’()/-]*$/u),
      chance: z.number().int().min(0).max(100),
    }),
  )
  .min(3)
  .max(8)
  .refine((steps) => {
    const names = steps.map((v) => fieldName(v.label));
    const ids = new Set(steps.map((v) => v.id));
    return (
      new Set(names).size === steps.length &&
      ids.size === steps.length &&
      baseStages.every((key) => ids.has(key)) &&
      steps.every(
        (step) =>
          ![
            ...baseStages.filter((v) => v !== step.id),
            "Won",
            "Lost",
            "Closed won",
            "Closed lost",
            "Open",
            "All",
            "My",
          ]
            .map(fieldName)
            .includes(fieldName(step.label)),
      )
    );
  });
export type PipelineStep = z.infer<typeof workflowSchema>[number];

export const timeGroups = ["month", "quarter", "year"] as const;
export const timeGroup = (key: string): key is (typeof timeGroups)[number] =>
  timeGroups.some((unit) => unit === key);
const chartFields = {
  dimension: z.union([z.enum(timeGroups), group]).optional(),
  metric: z.union([z.enum(salesMeasures), field]).optional(),
  plot: z.enum(["bars", "line", "donut", "histogram"]).optional(),
  bins: z.number().int().min(2).max(12).optional(),
};
const chartSchema = z.strictObject(chartFields);
export type SalesChart = z.infer<typeof chartSchema>;
export const aggregateOnly = (metric?: SalesChart["metric"]) =>
  metric === "winRate" || metric === "average" || metric === "margin";
export function chartFor(s: Sales, onDashboard: boolean): SalesChart {
  const { metric, dimension, plot, bins } = onDashboard ? (s.homeChart ?? {}) : s;
  return { metric, dimension, plot, bins };
}

// Only presentation and the definitions of calculated fields cross the
// persistence boundary. No account names, record filters, notes or values.
export const salesSchema = z
  .strictObject({
    workflow: workflowSchema.optional(),
    role: z.enum(["rep", "lead", "finance"]).optional(),
    largeChart: z.boolean().optional(),
    calendar: z.enum(["all", "close", "due"]).optional(),
    group: group.optional(),
    accountOrder: z.enum(["name", "amount", "count"]).optional(),
    ...chartFields,
    homeChart: chartSchema.optional(),
    order: z
      .strictObject({
        by: z.union([z.enum(["company", ...salesColumns]), field]),
        desc: z.boolean(),
      })
      .optional(),
    scope: z.enum(["all", "open", "mine", "won", "lost", "overdue", "mine-open", "retained"]).optional(),
    pageSize: z.number().int().min(1).max(100).optional(),
    columns: z.array(z.enum(salesColumns)).max(salesColumns.length).optional(),
    panels: z
      .array(z.enum(panels))
      .min(1)
      .max(panels.length)
      .refine((p) => new Set(p).size === p.length)
      .optional(),
    highlight: ruleSchema.optional(),
    sidebar: z.boolean().optional(),
    navigation: z.enum(["left", "right", "top"]).optional(),
    rail: z.enum(["ink", "light"]).optional(),
    surface: z.enum(["layered", "lined"]).optional(),
    rate: z.number().int().min(0).max(10000).optional(),
    costs: z.boolean().optional(),
    goal: z.number().int().min(1).max(1000000000).optional(),
    formulas: z.array(formula).max(6).optional(),
    fields: z.array(fieldSchema).min(1).max(6).optional(),
  })
  .refine((s) => {
    const columns = s.columns ?? [];
    const fields = s.fields ?? [];
    const names = fields.map((f) => fieldName(f.label));
    if (
      new Set(columns).size !== columns.length ||
      new Set(names).size !== names.length ||
      new Set(fields.map((f) => f.key)).size !== fields.length ||
      names.some(salesLabelReserved)
    )
      return false;
    const outputs = new Set(s.formulas?.map((f) => f.key));
    if (outputs.size !== (s.formulas?.length ?? 0)) return false;
    const numberField = (key: unknown) => fields.some((f) => f.key === key && f.type === "number");
    if (s.highlight?.type === "metric") {
      const { key } = s.highlight;
      if (isFieldKey(key) && !numberField(key)) return false;
      if (key === "commission" && s.rate == null) return false;
      if (["margin", "profit", "cost"].includes(key) && !s.costs) return false;
    }
    for (const f of s.formulas ?? []) {
      if (!numberField(f.key)) return false;
      if (isFieldKey(f.operand) && (!numberField(f.operand) || outputs.has(f.operand))) return false;
      if (f.op === "divide" && f.operand === 0) return false;
      if (s.rate === undefined && (f.base === "commission" || f.operand === "commission")) return false;
      if (!s.costs && [f.base, f.operand].some((v) => v === "cost" || v === "profit")) return false;
      if (
        typeof f.operand === "string" &&
        !isFieldKey(f.operand) &&
        f.operand !== "probability" &&
        !["add", "subtract"].includes(f.op)
      )
        return false;
      if (f.operand === "probability" && !["percent", "discount"].includes(f.op)) return false;
    }
    if (isFieldKey(s.order?.by) && !fields.some((f) => f.key === s.order?.by)) return false;
    for (const plot of [s, s.homeChart]) {
      if (!plot) continue;
      if (isFieldKey(plot.metric) && !numberField(plot.metric)) return false;
      if (
        (plot.metric === "commission" && s.rate === undefined) ||
        ((plot.metric === "profit" || plot.metric === "margin") && !s.costs)
      )
        return false;
      if (aggregateOnly(plot.metric) && (plot.plot === "histogram" || plot.plot === "donut")) return false;
      if (plot.plot === "histogram" && plot.metric === "count") return false;
    }
    if (s.rate === undefined && (s.order?.by === "commission" || columns.includes("commission")))
      return false;
    if (
      !s.costs &&
      (s.order?.by === "cost" ||
        s.order?.by === "profit" ||
        s.order?.by === "margin" ||
        columns.some((k) => k === "cost" || k === "profit" || k === "margin"))
    )
      return false;
    return [s.dimension, s.homeChart?.dimension, s.group].every(
      (key) => !isFieldKey(key) || fields.some((f) => f.key === key && canGroup(f)),
    );
  });
export type Sales = z.infer<typeof salesSchema>;
export type Group = NonNullable<Sales["group"]>;
export type Dimension = NonNullable<Sales["dimension"]>;
export type Metric = NonNullable<Sales["metric"]>;
export type SortKey = NonNullable<Sales["order"]>["by"];
