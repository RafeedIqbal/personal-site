import { useCallback, useMemo, useRef, useState } from "react";
import { type Design, type Settings, FluidError, readDesign } from "@/lib/fluid/design";
import { salesSchema, type Sales } from "@/lib/fluid/sales/schema";
import { validTaskSettings } from "@/lib/fluid/taskSchema";
import { orderLabel } from "@/lib/fluid/taskFields";
import { setMode } from "@/lib/fluid/modes";
import type { ViewOptions } from "./Interactions";

function mergeSales(current: Sales | undefined, patch: Sales): Sales {
  const next = { ...current, ...patch };
  if (patch.homeChart) next.homeChart = { ...current?.homeChart, ...patch.homeChart };
  return next;
}

type Patch = {
  id: string;
  values: Pick<Settings, "variant" | "scope" | "breakdown" | "measure" | "grouping" | "order" | "sales">;
};

export function viewChange(base: Design, id: string, mode: string, option?: ViewOptions) {
  const updated = structuredClone(base);
  const part = updated.parts.find((p) => p.id === id);
  if (!part) throw new FluidError("Select the section to change.");
  let description = "Changed “" + part.title + "” to " + mode + " view";
  if (option && "sales" in option && part.kind === "crm") {
    part.settings.sales = mergeSales(part.settings.sales, option.sales);
    setMode(updated, part, mode);
    description = "Changed the sales workspace";
  } else if (option && !("sales" in option) && part.kind === "workspace") {
    const fields = part.settings.fields ?? [];
    const label = (value: string) => fields.find((field) => field.key === value)?.label ?? value;
    if ("order" in option)
      description = option.order
        ? "Sort tasks by " + orderLabel(option.order.by, fields) + (option.order.desc ? " descending" : "")
        : "Reset task order";
    else if ("scope" in option) description = "Filtered tasks · " + option.scope;
    else if ("measure" in option)
      description = option.measure ? "Track task " + option.measure : "Hide task field";
    else if ("grouping" in option) description = "Group tasks by " + label(option.grouping);
    else
      description = option.breakdown ? "Show workload by " + label(option.breakdown) : "Hide workload chart";
    Object.assign(part.settings, option);
  } else setMode(updated, part, mode);
  const design = readDesign(updated);
  if (!design) throw new FluidError("This view isn’t available for that section.");
  return { design, focus: id, description };
}

// The plan sees a frozen snapshot. Changes made while it runs override only
// the keys the visitor touched. An unrelated or removed section never gets
// the settings. Nothing a visitor types in the app enters this queue.
function apply(design: Design, patches: Patch[]) {
  if (!patches.length) return design;
  let matched = false;
  const parts = design.parts.map((part) => {
    if (part.kind !== "workspace" && part.kind !== "crm") return part;
    const selected = patches.filter((p) => p.id === part.id);
    if (!selected.length) return part;
    matched = true;
    const settings = { ...part.settings };
    for (const patch of selected) {
      // A response can remove a field after the user chose to group by it.
      // Skip just that control, leaving the pending view and scope intact.
      if (part.kind === "crm") {
        if (patch.values.variant) settings.variant = patch.values.variant;
        if (patch.values.sales) {
          const next = salesSchema.safeParse(mergeSales(settings.sales, patch.values.sales));
          if (next.success) settings.sales = next.data;
        }
      } else if (validTaskSettings({ ...settings, ...patch.values })) Object.assign(settings, patch.values);
    }
    return { ...part, settings };
  });
  return matched ? { ...design, parts } : design;
}

export function useViewQueue(design: Design | null, applying: Design | null) {
  const current = useRef<Patch[]>([]);
  const [pending, set] = useState<Patch[]>([]);
  const queue = useCallback((id: string, mode: string, option?: ViewOptions) => {
    const changes =
      option && "sales" in option
        ? [{ sales: option.sales }, { variant: mode }]
        : [option ?? { variant: mode }];
    // The selected view and changes to that view are independent. A later
    // navigation must not undo a field, rule, or grouping chosen in flight.
    for (const change of changes) {
      const overlaps = (p: Patch) =>
        p.id === id && Object.keys(p.values).some((k) => Object.hasOwn(change, k));
      const previous = current.current.find(overlaps);
      const values =
        "sales" in change ? { sales: mergeSales(previous?.values.sales, change.sales ?? {}) } : change;
      current.current = [...current.current.filter((p) => !overlaps(p)), { id, values }];
    }
    set(current.current);
  }, []);
  const clear = useCallback((saved?: Patch[]) => {
    current.current = saved ? current.current.filter((p) => !saved.includes(p)) : [];
    set(current.current);
  }, []);
  const merge = useCallback(
    (next: Design) => {
      const snapshot = current.current;
      const updated = apply(next, snapshot);
      // A generated change can remove a field a particular view relies on.
      // Revalidate the combination before putting it into history.
      return {
        design: updated === next ? next : (readDesign(updated) ?? next),
        finish: () => {
          if (snapshot.length) clear(snapshot);
        },
      };
    },
    [clear],
  );
  const rendered = useMemo(() => design && apply(design, pending), [design, pending]);
  // Show taps against the approved preview immediately, even if a second
  // tab still holds the storage lock. The next commit saves these patches.
  const approved = useMemo(() => applying && apply(applying, pending), [applying, pending]);
  return { queue, merge, clear, rendered, approved, pending };
}
