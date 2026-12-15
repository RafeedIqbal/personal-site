import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Copy, Minus, Plus, Search } from "lucide-react";
import { useRowIndex } from "../RowState";
import type { Item, Part, Theme } from "@/lib/fluid/design";
export type Props = { part: Part; motion: boolean; primary: boolean; theme: Theme };
export const limit = (n: number, low = 0, high = 100) => Math.max(low, Math.min(high, n));
export function numeric(s?: string, fallback = 0) {
  const digits = s?.replaceAll(",", "").match(/-?\d+(?:\.\d+)?/)?.[0];
  return digits ? limit(Number(digits), -1e9, 1e9) : fallback;
}
export const money = (n: number) =>
  "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
export function usePick(size: number, subset?: Item[]) {
  const [index, set] = useRowIndex(0, subset);
  const count = Math.max(1, size);
  const active = index % count;
  return { active, select: set, step: (dir: number) => set((n) => (n + dir + count) % count) };
}
export function Switcher({
  active,
  size,
  step,
  name = "item",
  children,
}: {
  active: number;
  size: number;
  step: (dir: number) => void;
  name?: string;
  children?: ReactNode;
}) {
  if (size < 2) return null;
  return (
    <div className="fx-actions">
      <button type="button" aria-label={"Previous " + name} onClick={() => step(-1)}>
        <ArrowLeft size={17} />
      </button>
      <span className="fx-count" aria-live="polite">
        {active + 1} / {size}
      </span>
      <button type="button" aria-label={"Next " + name} onClick={() => step(1)}>
        <ArrowRight size={17} />
      </button>
      {children}
    </div>
  );
}
export function Stepper({
  value,
  onValue,
  name,
  min = 0,
  max = 99,
}: {
  value: number;
  onValue: (n: number) => void;
  name: string;
  min?: number;
  max?: number;
}) {
  return (
    <div className="fx-actions fx-counter">
      <button
        type="button"
        aria-label={"Decrease " + name}
        aria-disabled={value <= min}
        onClick={() => {
          if (value > min) onValue(value - 1);
        }}
      >
        <Minus size={15} />
      </button>
      <output aria-label={name}>{value}</output>
      <button
        type="button"
        aria-label={"Increase " + name}
        aria-disabled={value >= max}
        onClick={() => {
          if (value < max) onValue(value + 1);
        }}
      >
        <Plus size={15} />
      </button>
    </div>
  );
}
export function CopyText({ value }: { value: string }) {
  const [state, set] = useState<"Copy" | "Copied" | "Select text to copy">("Copy");
  const [copied, remember] = useState("");
  return (
    <button
      className="fd-secondary"
      onClick={async () => {
        remember(value);
        try {
          await navigator.clipboard.writeText(value);
          set("Copied");
        } catch {
          set("Select text to copy");
        }
      }}
    >
      {state === "Copied" && copied === value ? <Check size={16} /> : <Copy size={16} />}
      {copied === value ? state : "Copy"}
    </button>
  );
}
export function Finder({ value, set, label }: { value: string; set: (q: string) => void; label: string }) {
  return (
    <label className="fx-find">
      <Search size={18} />
      <input
        type="search"
        placeholder="Search"
        aria-label={"Search " + label}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
export function useSet<T extends number | string>() {
  const [values, change] = useState<T[]>([]);
  return {
    values,
    toggle: (id: T) => change((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id])),
    reset: () => change([]),
  };
}
export function Bar({ percent }: { percent: number }) {
  return (
    <div className="fx-bar" aria-hidden="true">
      <span style={{ width: limit(percent) + "%" }} />
    </div>
  );
}
