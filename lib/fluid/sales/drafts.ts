import type { Deal } from "./data.ts";
import { isFieldKey } from "../taskSchema.ts";

// Temporary form state. The original row allows a three-way merge after
// another control, a prompt, or an undo changes the underlying record.
export type Draft = { base?: Deal; value: Deal; amount: string; cost: string; dirty: boolean };
export function makeDraft(d: Deal, create: boolean): Draft {
  return {
    base: create ? undefined : d,
    value: d,
    amount: create && !d.amount ? "" : String(d.amount / 100),
    cost: String(d.cost / 100),
    dirty: false,
  };
}

export function updateDraft(draft: Draft, latest: Deal): { draft: Draft; conflicts: string[] } {
  const { base, value } = draft;
  if (!base || base.id !== latest.id) throw new Error("Cannot merge different deals.");
  const conflicts = new Set<string>();
  const merge = <T>(key: string, initial: T, mine: T, theirs: T) => {
    if (initial === mine) return theirs;
    if (theirs !== initial && theirs !== mine) conflicts.add(key);
    return mine;
  };
  const merged = { ...latest };
  const mergeField = <
    K extends
      | "company"
      | "title"
      | "contact"
      | "email"
      | "owner"
      | "source"
      | "region"
      | "next"
      | "due"
      | "completed"
      | "close"
      | "notes",
  >(
    k: K,
  ) => {
    merged[k] = merge(k, base[k], value[k], latest[k]);
  };
  for (const k of [
    "company",
    "title",
    "contact",
    "email",
    "owner",
    "source",
    "region",
    "next",
    "due",
    "completed",
    "close",
    "notes",
  ] as const)
    mergeField(k);
  if (value.next !== base.next) merged.completed = false;
  // The explicit step and its fallback are one field. Merging the two
  // independently can silently close an open draft on a concurrent win.
  if (value.step !== base.step || value.stage !== base.stage) {
    if (
      (latest.step !== base.step || latest.stage !== base.stage) &&
      (latest.step !== value.step || latest.stage !== value.stage)
    )
      conflicts.add("stage");
    merged.step = value.step;
    merged.stage = value.stage;
  }
  merged.probability = merge("probability", base.probability, value.probability, latest.probability);
  if (merged.stage === "Won") merged.probability = 100;
  else if (merged.stage === "Lost") merged.probability = 0;
  const values = { ...latest.values };
  for (const key of Object.keys(value.values)) {
    if (isFieldKey(key))
      values[key] = merge("custom fields", base.values[key], value.values[key], latest.values[key]);
  }
  merged.values = values;
  const amount = merge("value", String(base.amount / 100), draft.amount, String(latest.amount / 100));
  const cost = merge("cost", String(base.cost / 100), draft.cost, String(latest.cost / 100));
  return { draft: { base: latest, value: merged, amount, cost, dirty: true }, conflicts: [...conflicts] };
}
