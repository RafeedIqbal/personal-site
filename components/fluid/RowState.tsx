import { createContext, useContext, useState, type ReactNode, type SetStateAction } from "react";
import type { Item, Part } from "@/lib/fluid/design";
import { rowKeys } from "@/lib/fluid/rowKeys";
import { useInteractions, useScratch } from "./Interactions";

// Every control can address the current list by position. The state kept
// between renders is keyed to the item, including through undo and redo.
const Rows = createContext<{ part: Part; keys: string[] } | null>(null);

export function RowScope({ part, children }: { part: Part; children: ReactNode }) {
  const { keysFor } = useInteractions();
  const keys = keysFor?.(part) ?? rowKeys(part.items);
  return <Rows.Provider value={{ part, keys }}>{children}</Rows.Provider>;
}

export function useRowKeys(subset?: readonly Item[]) {
  const source = useContext(Rows);
  if (!source) return subset ? rowKeys(subset) : [];
  if (!subset || subset === source.part.items) return source.keys;
  return subset.map((item) => source.keys[source.part.items.indexOf(item)]);
}

function update<T>(change: SetStateAction<T>, current: T) {
  return typeof change === "function" ? (change as (value: T) => T)(current) : change;
}

type Pair<T> = readonly [T, (value: SetStateAction<T>) => void];
export function useRowIndex<T extends number | null>(initial: T, subset?: readonly Item[]) {
  const keys = useRowKeys(subset);
  const [held, hold] = useState<string | T | number>(() =>
    initial === null ? initial : (keys[initial] ?? initial),
  );
  const find = (id: typeof held): number | T => {
    if (typeof id !== "string") return id;
    const index = keys.indexOf(id);
    return index < 0 ? initial : index;
  };
  const select = (change: SetStateAction<number | T>) =>
    hold((current) => {
      const next = update(change, find(current));
      return next === null ? next : (keys[next] ?? next);
    });
  // A new search or category starts at the beginning of the NEW result
  // set. Selecting keys[0] here would retain the first PREVIOUS result.
  const reset = () => hold(initial);
  return [find(held), select, reset] as const;
}

// Some lists also contain private rows appended by the visitor. Index
// those relative to the end of the design so new public rows don't claim them.
function keyAt(keys: string[], index: number) {
  return keys[index] ?? "private:" + (index - keys.length);
}
function indexOf(keys: string[], key: string) {
  return key.startsWith("private:") ? keys.length + Number(key.slice(8)) : keys.indexOf(key);
}

export function useRowSet() {
  const keys = useRowKeys();
  const [values, set] = useState<string[]>([]);
  return {
    values: values.map((key) => indexOf(keys, key)).filter((i) => i >= 0),
    toggle: (index: number) => {
      const key = keyAt(keys, index);
      set((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
    },
    reset: () => set([]),
  };
}

// A programme and its optional hero preview render in different sections.
// Both address the same section lifetime and the same stable row keys.
export function useBookmarks(part: Part) {
  const { selectionFor, keysFor } = useInteractions();
  const selected = selectionFor?.(part);
  const keys = keysFor?.(part) ?? rowKeys(part.items);
  return {
    values: selected?.values.map((key) => keys.indexOf(key)).filter((i) => i >= 0) ?? [],
    toggle(i: number) {
      if (keys[i]) selected?.toggle(keys[i]);
    },
  };
}

export function useRowFields<T>(
  part: Part,
  name: string,
  initial: Record<number, T> = {},
): Pair<Record<number, T>> {
  const keys = useRowKeys();
  const encode = (values: Record<number, T>) =>
    Object.fromEntries(Object.entries(values).map(([i, value]) => [keyAt(keys, Number(i)), value]));
  const decode = (values: Record<string, T>) => {
    const fields: Record<number, T> = {};
    for (const [key, value] of Object.entries(values)) {
      const i = indexOf(keys, key);
      if (i >= 0) fields[i] = value;
    }
    return fields;
  };
  const [values, save] = useScratch<Record<string, T>>(part, name, () => encode(initial));
  return [
    decode(values),
    (change) =>
      save((old) => {
        const hidden = Object.entries(old).filter(([key]) => indexOf(keys, key) < 0);
        return { ...Object.fromEntries(hidden), ...encode(update(change, decode(old))) };
      }),
  ];
}

export function useRowOrder(part: Part, name: string, initial: number[] = []): Pair<number[]> {
  const keys = useRowKeys();
  const encode = (ids: number[]) => ids.map((i) => keyAt(keys, i));
  const decode = (ids: string[]) => ids.map((key) => indexOf(keys, key)).filter((n) => n >= 0);
  const [order, set] = useScratch(part, name, () => encode(initial));
  return [decode(order), (change) => set((old) => encode(update(change, decode(old))))];
}
