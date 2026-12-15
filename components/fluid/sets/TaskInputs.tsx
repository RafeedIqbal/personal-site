import { ArrowDownWideNarrow, ArrowUpWideNarrow, X } from "lucide-react";
import { canGroup, type TaskColumn, type FieldKey, type TaskOrder } from "@/lib/fluid/taskSchema";
import { sortChoices, type Task } from "@/lib/fluid/taskFields";
import type { Settings } from "@/lib/fluid/design";
import "./TaskInputs.css";

export function TaskInputs({
  task,
  fields,
  set,
}: {
  task: Task;
  fields: TaskColumn[];
  set: (key: FieldKey, value: string) => void;
}) {
  return (
    <div className="fw-inputs">
      {fields.map(({ key, type, label, options }) => {
        const value = task.values?.[key] ?? "";
        return (
          <label key={key} data-type={type}>
            <span>
              {label}
              <span className="sr-only"> for {task.title}</span>
            </span>
            {type === "choice" ? (
              <select value={value} data-action={key} onChange={(e) => set(key, e.currentTarget.value)}>
                <option value="">Unset</option>
                {options!.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : type === "checkbox" ? (
              <input
                type="checkbox"
                checked={value === "yes"}
                data-action={key}
                onChange={(e) => set(key, e.currentTarget.checked ? "yes" : "no")}
              />
            ) : (
              <input
                type={type}
                step={type === "number" ? "any" : undefined}
                maxLength={type === "text" ? 240 : undefined}
                autoComplete="off"
                data-action={key}
                value={value}
                onChange={(e) => set(key, e.currentTarget.value)}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}

export function TaskOrderBar({
  fields,
  measure,
  order,
  sort,
  grouping,
  group,
}: {
  fields: TaskColumn[];
  measure: Settings["measure"];
  order: TaskOrder;
  sort: (order: TaskOrder) => void;
  grouping: Settings["grouping"];
  group?: (key: NonNullable<Settings["grouping"]>) => void;
}) {
  const groups = fields.filter(canGroup);
  const Sort = order?.desc ? ArrowDownWideNarrow : ArrowUpWideNarrow;
  return (
    <div className="fw-order">
      {group && groups.length > 0 && (
        <label>
          Group by
          <select
            value={grouping ?? "status"}
            onChange={(e) => group(e.currentTarget.value as NonNullable<Settings["grouping"]>)}
          >
            <option value="status">Status</option>
            <option value="owner">Person</option>
            {groups.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Sort by
        <select
          value={order?.by ?? ""}
          onChange={(e) =>
            sort(
              e.currentTarget.value
                ? { by: e.currentTarget.value as NonNullable<TaskOrder>["by"], desc: false }
                : undefined,
            )
          }
        >
          <option value="">Default</option>
          {sortChoices
            .filter(
              ([key]) => !["hours", "points", "cost"].includes(key) || key === measure || key === order?.by,
            )
            .map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          {fields.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
      {order && (
        <>
          <button
            type="button"
            title="Reverse sort"
            aria-label="Sort descending"
            aria-pressed={order.desc}
            onClick={() => sort({ ...order, desc: !order.desc })}
          >
            <Sort size={18} aria-hidden />
          </button>
          <button type="button" aria-label="Clear sort" title="Clear sort" onClick={() => sort(undefined)}>
            <X size={16} aria-hidden />
          </button>
        </>
      )}
    </div>
  );
}
