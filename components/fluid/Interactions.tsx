import { createContext, useCallback, useContext, useState, useLayoutEffect, type ReactNode } from "react";
import { mapRows, rowKeys, tracksRows, type RowMap } from "@/lib/fluid/rowKeys";
import { couponCode } from "@/lib/fluid/price";
import type { Design, Part } from "@/lib/fluid/design";

// Only link pairs with a single unambiguous destination on the same canvas.
// Visitor interaction state belongs to this mounted page, never to a seed.
type Offer = { code: string; percent: number; active: boolean; toggle: () => void };
type Bag = {
  products: Part;
  quantities: Record<number, number>;
  change: (index: number, amount: number) => void;
  clear: () => void;
};
type Selection = { values: string[]; toggle: (name: string) => void };
export type ViewOptions =
  | { sales: NonNullable<Part["settings"]["sales"]>; filterChange?: boolean }
  | { order: Part["settings"]["order"] }
  | { scope: NonNullable<Part["settings"]["scope"]> }
  | { breakdown: Part["settings"]["breakdown"] }
  | { measure: Part["settings"]["measure"] }
  | { grouping: NonNullable<Part["settings"]["grouping"]> };
export type ShowMode = (id: string, mode: string, filter?: ViewOptions) => void;
type Suggest = (prompt: string) => void;
const Context = createContext<{
  showMode?: ShowMode;
  suggest?: Suggest;
  design?: Design;
  bag?: Bag;
  bagFor?: (products: Part) => Bag;
  session?: WeakMap<Part, Map<string, unknown>>;
  offer?: Offer;
  seats?: Selection;
  selectionFor?: (part: Part) => Selection;
  owner?: (part: Part) => Part;
  keysFor?: (part: Part) => string[];
}>({});
// Only the reset counter crosses the editor boundary. Search text and
// chart selections stay inside the running task view.
// The editor only needs to know that a control was changed. The values
// themselves remain in this tree, separate from designs and requests.
export const SessionActivity = createContext<() => void>(() => {});
export const AppFilters = createContext<Record<string, number>>({});
export const useInteractions = () => useContext(Context);

// The copy inspector never changes the number or order of source rows.
// Mark just that immutable result. No bookkeeping is persisted or shared.
const retitled = new WeakSet<Part>();
export function markTextEdit(design: Design, id: string) {
  const updated = design.parts.find((p) => p.id === id);
  if (updated) retitled.add(updated);
}
type Identity = { source: Part; rows?: RowMap };
function identify(part: Part, revision: number, previous?: Identity): Identity {
  const prior = previous?.source.kind === part.kind ? previous : undefined;
  if (!tracksRows(part)) return prior ?? { source: part };
  return {
    source: prior?.source ?? part,
    rows: mapRows(part.items, revision, prior?.rows, retitled.has(part)),
  };
}

// Restore the exact identities on undo. New sections and rows have distinct
// keys even if they reuse an earlier ID, title or position in the document.
function useOwners(design: Design) {
  const [archive] = useState(() => new WeakMap<Part, Identity>());
  const [current, remember] = useState(() => ({
    design,
    revision: 0,
    owners: new Map(design.parts.map((p) => [p.id, identify(p, 0)])),
  }));
  let owners = current.owners;
  if (current.design !== design) {
    const revision = current.revision + 1;
    owners = new Map(
      design.parts.map((p) => [p.id, archive.get(p) ?? identify(p, revision, current.owners.get(p.id))]),
    );
    remember({ design, revision, owners });
  }
  useLayoutEffect(() => {
    for (const part of design.parts) archive.set(part, owners.get(part.id)!);
  }, [archive, design, owners]);
  return {
    owner: (part: Part) => owners.get(part.id)!.source,
    keysFor: (part: Part) => owners.get(part.id)?.rows?.keys ?? rowKeys(part.items),
  };
}

// Store unfinished work by the lifetime of the section. A duplicate or
// replacement starts clean, even if it happens to reuse the same section ID.
// Undoing removal restores the latest private values, not a historical copy.
export function useScratch<T>(part: Part, name: string, initial: T | (() => T)) {
  const { session, owner } = useInteractions();
  const source = owner?.(part) ?? part;
  const [value, set] = useState<T>(() => {
    const fields = session?.get(source);
    if (fields?.has(name)) return fields.get(name) as T;
    return typeof initial === "function" ? (initial as () => T)() : initial;
  });
  useLayoutEffect(() => {
    if (!session) return;
    const fields = session.get(source) ?? new Map<string, unknown>();
    fields.set(name, value);
    session.set(source, fields);
  }, [source, name, session, value]);
  const note = useContext(SessionActivity);
  const update = useCallback<typeof set>(
    (next) => {
      note();
      set(next);
    },
    [note],
  );
  return [value, update] as const;
}

export default function Interactions({
  design,
  children,
  showMode,
  suggest,
}: {
  design: Design;
  children: ReactNode;
  showMode?: ShowMode;
  suggest?: Suggest;
}) {
  const note = useContext(SessionActivity);
  const { owner, keysFor } = useOwners(design);
  const [bags] = useState(() => new WeakMap<Part, Map<string, number>>());
  const [selected] = useState(() => new WeakMap<Part, string[]>());
  const [, refresh] = useState(0);
  const [chosen, choose] = useState<{ products: Part; coupon: Part; id: string }>();
  const [session] = useState(() => new WeakMap<Part, Map<string, unknown>>());
  const single = (kind: string) => {
    const parts = design.parts.filter((p) => p.kind === kind);
    return parts.length === 1 ? parts[0] : undefined;
  };
  const coupon = single("coupon");
  const products = single("products");
  // Products and checkout are two views of the same cart, even if checkout
  // is added later. Keep separate product sections independent.
  const bagFor = (products: Part): Bag => {
    const key = owner(products);
    const keys = keysFor(products);
    const saved = bags.get(key);
    const quantities = Object.fromEntries(keys.map((k, index) => [index, saved?.get(k) ?? 0]));
    return {
      products,
      quantities,
      change: (index, amount) => {
        note();
        const bag = bags.get(key) ?? new Map<string, number>();
        if (amount > 0) bag.set(keys[index], amount);
        else bag.delete(keys[index]);
        bags.set(key, bag);
        refresh((n) => n + 1);
      },
      clear: () => {
        bags.delete(key);
        refresh((n) => n + 1);
      },
    };
  };
  const bag = products ? bagFor(products) : undefined;
  const selectionFor = (part: Part): Selection => {
    const key = owner(part);
    return {
      values: selected.get(key) ?? [],
      toggle: (value) => {
        note();
        const previous = selected.get(key) ?? [];
        selected.set(
          key,
          previous.includes(value) ? previous.filter((s) => s !== value) : [...previous, value],
        );
        refresh((n) => n + 1);
      },
    };
  };
  const theater = single("seating");
  const seats = theater && single("ticket") ? selectionFor(theater) : undefined;
  let offer: Offer | undefined;
  if (coupon && products) {
    const code = couponCode(coupon.text);
    const amount = Number(/(?:^|\s)(\d{1,2}|100)\s*%/.exec(coupon.title)?.[1]);
    // Complex and conditional discounts still support reveal and copy.
    if (
      amount &&
      /^[a-z0-9_-]{2,32}$/i.test(code) &&
      !/\b(over|minimum|up to|spend|orders? above|only|when)\b|%.*%|[$£€৳]/i.test(coupon.title)
    ) {
      const id = JSON.stringify([code, amount]);
      const active =
        chosen?.id === id && chosen.coupon === owner(coupon) && chosen.products === owner(products);
      offer = {
        code,
        percent: amount,
        active,
        toggle: () => choose(active ? undefined : { id, products: owner(products), coupon: owner(coupon) }),
      };
    }
  }
  return (
    <Context.Provider
      value={{ offer, seats, selectionFor, bag, bagFor, owner, keysFor, design, session, showMode, suggest }}
    >
      {children}
    </Context.Provider>
  );
}
