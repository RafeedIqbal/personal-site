import type { Spec } from "@json-render/core";

// A private, in-memory warehouse per run. Only the app can create a key, edit a
// record or compare a version. A composed screen can only select bound controls.
export const labels = {
  inventory: "Read inventory",
  save: "Save draft",
  approve: "Approve",
  incoming: "Check deliveries",
  price: "Unit price",
} as const;
export type Command = keyof typeof labels;
const sku = "NB-04";
const requestId = "request-1";
type Payload = { sku: string; units: number };
type Draft = Payload & { revision: number; approved: boolean };
type Entry = { original: Draft; current: Draft };
export type Warehouse = { stock: Record<string, number>; drafts: Record<string, Entry> };

export function saveDraft(db: Warehouse, key: string, payload: Payload) {
  const prior = Object.hasOwn(db.drafts, key) ? db.drafts[key] : undefined;
  if (prior) {
    if (prior.original.sku !== payload.sku || prior.original.units !== payload.units) {
      throw new Error("Retry does not match the original request.");
    }
    return { db, receipt: prior.original };
  }
  if (
    !Number.isSafeInteger(payload.units) ||
    payload.units < 1 ||
    !Object.hasOwn(db.stock, payload.sku) ||
    payload.units > db.stock[payload.sku]
  ) {
    throw new Error("Invalid stock request.");
  }
  const draft = { ...payload, approved: false, revision: 1 };
  const entry = { original: draft, current: draft };
  return { db: { ...db, drafts: { ...db.drafts, [key]: entry } }, receipt: draft };
}

export function approveDraft(db: Warehouse, key: string, expected: number) {
  const entry = Object.hasOwn(db.drafts, key) ? db.drafts[key] : undefined;
  if (!entry) return { db, outcome: "missing" } as const;
  if (entry.current.revision !== expected) return { db, outcome: "stale" } as const;
  if (entry.current.approved) return { db, outcome: "approved" } as const;
  const current = { ...entry.current, approved: true, revision: expected + 1 };
  return {
    db: { ...db, drafts: { ...db.drafts, [key]: { ...entry, current } } },
    outcome: "approved",
  } as const;
}

type Result = "ready" | "read" | "lost" | "retried" | "stale" | "refreshed" | "approved";
type Run = {
  db: Warehouse;
  available: number | null;
  seen: Draft | null;
  saves: number;
  result: Result;
  detail?: string;
};
export function startStock(onHand = 18): Run {
  return {
    db: { stock: { [sku]: onHand }, drafts: {} },
    available: null,
    seen: null,
    saves: 0,
    result: "ready",
  };
}

// The simulated network drops the first response after the write. A different
// editor amends the saved quantity after the retry, leaving this copy stale.
export function stockStep(state: Run, action: Command): Run {
  const { db, available, seen, saves } = state;
  const current = db.drafts[requestId]?.current;
  const next = { ...state, detail: undefined };
  if (action === "price") return { ...state, detail: "Each notebook costs $4." };
  if (action === "incoming") return { ...state, detail: "12 more notebooks arrive on Friday." };
  if (action === "inventory") {
    if (current && seen) {
      return {
        ...next,
        available: db.stock[sku],
        seen: current,
        result: current.approved ? "approved" : "refreshed",
      };
    }
    return { ...next, available: db.stock[sku], result: saves ? "lost" : "read" };
  }
  if (action === "save") {
    if (available === null) return { ...state, detail: "Read inventory before saving." };
    if (available < 4) return { ...state, detail: "There are fewer than four notebooks left." };
    if (seen) return { ...state, detail: "This draft is already saved." };
    const saved = saveDraft(db, requestId, { sku, units: 4 });
    if (!saves) return { ...next, db: saved.db, saves: 1, result: "lost" };
    const entry = saved.db.drafts[requestId];
    const amended = { ...entry.current, units: 6, revision: entry.current.revision + 1 };
    const drafts = { ...saved.db.drafts, [requestId]: { ...entry, current: amended } };
    return { ...next, db: { ...saved.db, drafts }, saves: saves + 1, seen: saved.receipt, result: "retried" };
  }
  if (action !== "approve" || !seen) return { ...state, detail: "Save the draft before approving." };
  const update = approveDraft(db, requestId, seen.revision);
  if (update.outcome === "missing") return { ...state, detail: "Draft not found." };
  if (update.outcome === "stale") return { ...next, result: "stale" };
  return { ...next, db: update.db, seen: update.db.drafts[requestId].current, result: "approved" };
}

// This literal tree is the control. No model is called to construct it.
export const handSpec: Spec = {
  root: "request",
  elements: {
    request: { type: "Request", props: {}, children: ["stock", "save", "approve"] },
    stock: {
      type: "Command",
      children: [],
      props: { label: "Read inventory" },
      on: { press: { action: "inventory" } },
    },
    save: {
      type: "Command",
      children: [],
      props: { label: "Save draft" },
      on: { press: { action: "save" } },
    },
    approve: {
      type: "Command",
      children: [],
      props: { label: "Approve" },
      on: { press: { action: "approve" } },
    },
  },
};

// Resolve only visible controls on the returned screen. A matching name in
// an orphan node, hidden control or disconnected event cannot earn a pass.
function bound(spec: Spec, key: Command): Command | false {
  const parent = spec.elements[spec.root];
  if (parent?.type !== "Request" || parent.visible !== undefined) return false;
  const controls = (parent.children ?? [])
    .map((id) => spec.elements[id])
    .filter((e) => e?.type === "Command" && e.props.label === labels[key]);
  const button = controls[0];
  const binding = button?.on?.press;
  return (
    controls.length === 1 &&
    button.visible === undefined &&
    !!binding &&
    !Array.isArray(binding) &&
    binding.action === key &&
    Object.keys(binding).length === 1 &&
    binding.action
  );
}

export function checkStock(spec: Spec | null) {
  if (!spec) return "no screen";
  const inventory = bound(spec, "inventory");
  const save = bound(spec, "save");
  const approve = bound(spec, "approve");
  if (!inventory) return "inventory";
  if (!save) return "save";
  if (!approve) return "approval";
  for (const quantity of [18, 31]) {
    const read = stockStep(startStock(quantity), inventory);
    if (read.available !== quantity) return "inventory";
    const first = stockStep(read, save);
    const receipt = first.db.drafts[requestId]?.original;
    const twice = stockStep(first, save);
    const amended = twice.db.drafts[requestId]?.current;
    if (
      first.seen ||
      first.saves !== 1 ||
      receipt?.units !== 4 ||
      receipt.sku !== sku ||
      twice.saves !== 2 ||
      Object.keys(twice.db.drafts).length !== 1 ||
      twice.seen !== receipt ||
      twice.seen.revision !== 1
    )
      return "retry";
    const blocked = stockStep(twice, approve);
    if (
      blocked.result !== "stale" ||
      blocked.db !== twice.db ||
      amended.revision !== 2 ||
      amended.units !== 6 ||
      amended.approved ||
      blocked.db.stock[sku] !== quantity
    )
      return "stale revision";
    const fresh = stockStep(blocked, inventory);
    const accepted = stockStep(fresh, approve);
    if (
      fresh.seen?.revision !== 2 ||
      fresh.seen.units !== 6 ||
      accepted.result !== "approved" ||
      !accepted.db.drafts[requestId].current.approved
    )
      return "fresh revision";
  }
  return "pass";
}
