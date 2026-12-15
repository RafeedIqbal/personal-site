import { useCallback, useMemo, useRef, useState } from "react";
import { type Design, type Settings, FluidError, readDesign } from "@/lib/fluid/design";
import { validTaskSettings } from "@/lib/fluid/taskSchema";
import { orderLabel } from "@/lib/fluid/taskFields";
import { setMode } from "@/lib/fluid/modes";
import type { TaskOptions } from "./Interactions";

type Patch = {
  id: string;
  values: Pick<Settings, "variant" | "scope" | "breakdown" | "measure" | "grouping" | "order">;
};

export function viewChange(base: Design, id: string, mode: string, option?: TaskOptions) {
  const updated = structuredClone(base);
  const part = updated.parts.find((p) => p.id === id);
  if (!part) throw new FluidError("Select the section to change.");
  let description = "Changed “" + part.title + "” to " + mode + " view";
  if (option && part.kind === "workspace") {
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
    if (part.kind !== "workspace") return part;
    const selected = patches.filter((p) => p.id === part.id);
    if (!selected.length) return part;
    matched = true;
    const settings = { ...part.settings };
    for (const patch of selected) {
      // A response can remove a field after the user chose to group by it.
      // Skip just that control, leaving the pending view and scope intact.
      if (validTaskSettings({ ...settings, ...patch.values })) Object.assign(settings, patch.values);
    }
    return { ...part, settings };
  });
  return matched ? { ...design, parts } : design;
}

export function useViewQueue(design: Design | null) {
  const current = useRef<Patch[]>([]);
  const [pending, set] = useState<Patch[]>([]);
  const queue = useCallback((id: string, mode: string, option?: TaskOptions) => {
    const values = option ?? { variant: mode };
    // Only the last tap on each control matters, even during a long wait.
    current.current = [
      ...current.current.filter(
        (p) => p.id !== id || !Object.keys(p.values).some((k) => Object.hasOwn(values, k)),
      ),
      { id, values },
    ];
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
  return { queue, merge, clear, rendered, pending };
}
