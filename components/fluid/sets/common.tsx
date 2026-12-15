import type { ComponentType, ReactNode } from "react";
import { additions, isAddition } from "@/lib/fluid/sets";
import type { Props } from "../extra/common";
import "./common.css";

export { useScratch } from "../Interactions";

// View mode is a prop, never a component type or key. Switching layout keeps
// controls, work in progress and private session data attached to the section.
export type ViewProps = Props & { mode: string; index: number };
export function collection<K extends string>(widgets: Record<K, ComponentType<ViewProps>>) {
  return function Group(props: Props) {
    const { kind, settings } = props.part;
    if (!isAddition(kind) || !Object.hasOwn(widgets, kind)) return null;
    const View: ComponentType<ViewProps> = widgets[kind as K];
    const modes = additions[kind].modes;
    const mode = settings.variant ?? modes[0];
    return <View {...props} mode={mode} index={modes.indexOf(mode)} />;
  };
}

export function Slider({
  name,
  value,
  set,
  min = 0,
  max = 100,
  step = 1,
  unit = "",
}: {
  name: string;
  value: number;
  set: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}) {
  return (
    <label className="fa-slider">
      <span>
        {name}{" "}
        <b>
          {value}
          {unit}
        </b>
      </span>
      <input
        type="range"
        aria-label={name}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(e.currentTarget.valueAsNumber)}
      />
    </label>
  );
}
export function Choices({
  name,
  options,
  value,
  choose,
}: {
  name: string;
  options: string[];
  value: number;
  choose: (n: number) => void;
}) {
  return (
    <div className="fa-choices" role="group" aria-label={name}>
      {options.map((label, i) => (
        <button key={i} type="button" aria-pressed={value === i} onClick={() => choose(i)}>
          {label}
        </button>
      ))}
    </div>
  );
}
export function Select({
  label,
  options,
  value,
  set,
}: {
  label: string;
  options: string[];
  value: number;
  set: (n: number) => void;
}) {
  return (
    <label className="fa-select">
      <span>{label}</span>
      <select aria-label={label} value={value} onChange={(e) => set(Number(e.currentTarget.value))}>
        {options.map((name, i) => (
          <option key={i} value={i}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Metric({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="fa-metric">
      <small>{name}</small>
      <div>{children}</div>
    </div>
  );
}
export function shuffle<T>(source: T[]) {
  const order = [...source];
  for (let i = order.length - 1; i > 0; i--) {
    const next = Math.floor(Math.random() * (i + 1));
    [order[i], order[next]] = [order[next], order[i]];
  }
  return order;
}
export function swap<T>(list: T[], a: number, b: number) {
  const result = list.slice();
  if (list[a] !== undefined && list[b] !== undefined) [result[a], result[b]] = [list[b], list[a]];
  return result;
}
export function duration(seconds: number) {
  return (
    String(Math.floor(seconds / 60)).padStart(2, "0") +
    ":" +
    String(Math.floor(seconds % 60)).padStart(2, "0")
  );
}
