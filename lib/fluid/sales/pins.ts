import { FluidError } from "../design.ts";
import { fieldName, isFieldKey } from "../taskSchema.ts";
import type { Filters } from "./metrics.ts";
import { stageFor } from "./pipeline.ts";
import { salesSchema, type Sales, type SalesMode } from "./schema.ts";

// A pin references the current book. It must never roll back business rules
// such as the commission rate or the definition of a deal field. Keep every
// optional key, even when empty, to clear settings from an intervening view.
function layout(s: Sales) {
  return {
    scope: s.scope,
    role: s.role,
    group: s.group,
    accountOrder: s.accountOrder,
    calendar: s.calendar,
    largeChart: s.largeChart,
    panels: s.panels,
    plot: s.plot,
    dimension: s.dimension,
    bins: s.bins,
    metric: s.metric,
    homeChart: s.homeChart && {
      plot: s.homeChart.plot,
      dimension: s.homeChart.dimension,
      metric: s.homeChart.metric,
      bins: s.homeChart.bins,
    },
    columns: s.columns,
    order: s.order,
    pageSize: s.pageSize,
    highlight: s.highlight,
    navigation: s.navigation,
    sidebar: s.sidebar,
  };
}
export type Pin = { name: string; mode: SalesMode; settings: ReturnType<typeof layout>; filters: Filters };

export const findPin = (items: Pin[], name: string) =>
  items.find((item) => fieldName(item.name) === fieldName(name));
export function pinView(pins: Pin[], input: string, mode: SalesMode, s: Sales, filters: Filters) {
  const name = input.trim().replace(/\s+/g, " ");
  if (!name || name.length > 48) throw new FluidError("Give this view a name of up to 48 characters.");
  if (findPin(pins, name))
    throw new FluidError("That name is already pinned. Choose another name or unpin the original.");
  return [...pins, structuredClone({ name, mode, settings: layout(s), filters })];
}

export function layoutForPin(pin: Pin, config: Sales) {
  const { settings, filters } = pin;
  const { slice, status } = filters;
  const keys = [
    slice?.key,
    slice && "metric" in slice ? slice.metric : undefined,
    slice && "measure" in slice ? slice.measure : undefined,
  ];
  const missingField = keys.some((key) => isFieldKey(key) && !config.fields?.some((f) => f.key === key));
  const missingStage =
    (status && !stageFor(status, config)) ||
    ((slice?.key === "stage" || slice?.key === "pipelineStep") && !stageFor(slice.name, config));
  const missingMeasure =
    slice?.key === "range" &&
    ((slice.metric === "commission" && config.rate === undefined) ||
      (slice.metric === "profit" && !config.costs));
  if (
    missingField ||
    missingStage ||
    missingMeasure ||
    !salesSchema.safeParse({ ...config, ...settings }).success
  ) {
    throw new FluidError(
      "This view uses a field or stage that is no longer available. Restore it with Undo or pin a new view.",
    );
  }
  return structuredClone(settings);
}
