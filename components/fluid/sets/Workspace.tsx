import { useContext, useId, useRef, type CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChartBar,
  CalendarDays,
  Check,
  CheckCheck,
  Columns3,
  Crosshair,
  List,
  Plus,
  X,
} from "lucide-react";
import { amount, hundredths, measures, days, initialTasks, type Measure } from "@/lib/fluid/workspace";
import type { Part } from "@/lib/fluid/design";
import { changeTasks, type TaskRecords } from "@/lib/fluid/taskActions";
import { useTaskActions } from "../TaskActions";
import { useTaskFlow } from "./useTaskFlow";
import { TaskFilters, useInteractions } from "../Interactions";
import { useScratch, type ViewProps } from "./common";
import "./Workspace.css";

import { groupLabels, groupName, taskStages as stages, orderTasks, type Task } from "@/lib/fluid/taskFields";
import { canGroup, isFieldKey, type TaskColumn, type TaskOrder } from "@/lib/fluid/taskSchema";
import { TaskInputs, TaskOrderBar } from "./TaskInputs";
const views = [
  ["board", "Board", Columns3],
  ["list", "List", List],
  ["calendar", "Calendar", CalendarDays],
  ["focus", "Focus", Crosshair],
] as const;
type Breakdown = NonNullable<Part["settings"]["breakdown"]>;
type Changes = Partial<Omit<Task, "key">>;
type State = TaskRecords & {
  command?: { previous: TaskRecords; message: string; key?: string };
  draft: string;
  day: number;
  focus: string;
  open: string;
  search: string;
  filterVersion?: number;
  scope?: string;
  view?: string;
  next: number;
  breakdown?: Breakdown | null;
  segment?: string;
  measure?: Measure | null;
  grouping?: Part["settings"]["grouping"];
  order?: TaskOrder | null;
};

function total(tasks: Task[], field: Measure, complete = false) {
  return tasks.reduce(
    (sum, task) => (complete && task.stage !== 2 ? sum : sum + (hundredths(task[field]) ?? 0)),
    0,
  );
}

function TaskField({ task, field, set }: { task: Task; field: Measure; set: (value: string) => void }) {
  const message = useId();
  const value = task[field] ?? "";
  const invalid = hundredths(value) === null;
  return (
    <div className="fw-quantity">
      <label>
        {measures[field].label}
        {field === "cost" && " ($)"}
        <span className="sr-only"> for {task.title}</span>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? message : undefined}
          placeholder={field === "cost" ? "0.00" : "0"}
          onChange={(e) => set(e.currentTarget.value)}
        />
      </label>
      {invalid && (
        <small id={message}>Use 0 to 999999.99 with up to two decimal places. Excluded from totals.</small>
      )}
    </div>
  );
}

// Count from the same records as the board, even in a typed preview. Only a
// bar selection narrows the task list. It never rewrites or hides other bars.
function Workload({
  fields,
  tasks,
  by,
  measure,
  segment,
  filter,
  group,
}: {
  fields: TaskColumn[];
  tasks: Task[];
  by: Breakdown;
  measure?: Measure;
  segment: string;
  filter: (value: string) => void;
  group: (by: Breakdown) => void;
}) {
  const names = groupLabels(tasks, by, fields);
  const custom = fields.find((f) => f.key === by);
  const rows = names.map((name) => {
    const items = tasks.filter((t) => groupName(t, by, fields) === name);
    const count = measure ? total(items, measure) : items.length;
    const done = measure ? total(items, measure, true) : items.filter((t) => t.stage === 2).length;
    return {
      name,
      count,
      done,
      empty: !items.length,
      completed: measure ? amount(done, measure) : String(done),
      overall: measure ? amount(count, measure) : String(count),
    };
  });
  const high = Math.max(1, ...rows.map((r) => r.count));
  const characters = Math.max(3, ...rows.map((row) => row.completed.length + row.overall.length + 1));
  return (
    <div className="fw-summary" role="group" aria-label="Workload chart">
      <div className="fw-summary-info">
        <strong>
          {custom
            ? custom.label
            : by === "day"
              ? "Due this week"
              : by === "status"
                ? "Task progress"
                : "Team workload"}
        </strong>
        <span className="fw-summary-key">
          <i />
          Done
          <i />
          Open
        </span>
        <select
          aria-label="Group workload"
          value={by}
          onChange={(e) => group(e.currentTarget.value as Breakdown)}
        >
          <option value="owner">By person</option>
          <option value="day">By day</option>
          <option value="status">By status</option>
          {fields.filter(canGroup).map((f) => (
            <option key={f.key} value={f.key}>
              By {f.label}
            </option>
          ))}
        </select>
      </div>
      <div
        className="fw-bars"
        data-amount={measure}
        data-long={characters > 16}
        style={{ "--fw-value": characters + 0.75 + "ch" } as CSSProperties}
        data-group={by}
        data-size={rows.length > 3 ? "wide" : "short"}
      >
        {rows.map(({ name, count, done, empty, completed, overall }) => {
          const progress = completed + " of " + overall;
          const key = by + "-" + name;
          return (
            <button
              key={key}
              type="button"
              disabled={empty}
              aria-pressed={segment === key}
              aria-label={name + ", " + progress + " complete"}
              title={segment === key ? "Clear filter" : "Filter tasks by " + name}
              onClick={() => filter(segment === key ? "" : key)}
            >
              <span>{name}</span>
              <span
                className="fw-meter"
                style={
                  {
                    "--total": (count / high) * 100 + "%",
                    "--done": (done / Math.max(1, count)) * 100 + "%",
                  } as CSSProperties
                }
              >
                <i>
                  <b />
                </i>
              </span>
              <span>
                {completed}
                <wbr />/{overall}
              </span>
            </button>
          );
        })}
        {!tasks.length && <span>Add a task to see its progress here.</span>}
      </div>
    </div>
  );
}

// Only the name, initial tasks and presentation are part of a design. Edits
// made inside the running application belong to this tab's private session.
export default function Workspace({ part, mode }: ViewProps) {
  const { showMode, design, keysFor } = useInteractions();
  const [state, change] = useScratch<State>(part, "tasks", {
    added: [],
    updates: {},
    hidden: [],
    draft: "",
    day: 0,
    focus: "",
    open: "",
    search: "",
    next: 1,
  });
  const form = useRef<HTMLInputElement>(null);
  const id = useId();
  const edit = (patch: Partial<State>) =>
    change((s) => ({
      ...s,
      ...(patch.added || patch.hidden || patch.updates ? { command: undefined } : {}),
      ...patch,
    }));
  const update = (key: string, values: Changes) =>
    change((s) => ({
      ...s,
      command: undefined,
      focus: key,
      updates: { ...s.updates, [key]: { ...s.updates[key], ...values } },
    }));
  const initial = initialTasks(part.items, keysFor?.(part));
  const rows = [...state.added, ...initial];
  const archived = state.hidden.findLast((key) => rows.some((t) => t.key === key));
  const tasks = rows
    .filter((t) => !state.hidden.includes(t.key))
    .map((t) => ({ ...t, ...state.updates[t.key] }));
  const view = showMode ? mode : (state.view ?? mode);
  const grouping = !showMode && state.grouping ? state.grouping : part.settings.grouping;
  const fields = part.settings.fields ?? [];
  const order = !showMode && state.order !== undefined ? (state.order ?? undefined) : part.settings.order;
  const people = view === "board" && grouping === "owner";
  const category = view === "board" && isFieldKey(grouping);
  const lane = view === "calendar" ? "day" : (grouping ?? "status");
  const measure =
    !showMode && state.measure !== undefined ? (state.measure ?? undefined) : part.settings.measure;
  const { surface, follow } = useTaskFlow(
    view === "board" ? lane : view,
    state.focus,
    design?.theme.motion !== false && part.settings.motion !== false,
  );
  const by = !showMode && state.breakdown !== undefined ? state.breakdown : part.settings.breakdown;
  const filterVersion = useContext(TaskFilters)[part.id] ?? 0;
  const currentFilters = filterVersion === (state.filterVersion ?? 0);
  const search = currentFilters ? state.search : "";
  const selected =
    currentFilters && by && tasks.find((t) => by + "-" + groupName(t, by, fields) === state.segment);
  const segment = selected ? state.segment! : "";
  function group(breakdown?: Breakdown) {
    if (showMode) showMode(part.id, mode, { breakdown });
    else edit({ breakdown: breakdown ?? null, segment: "" });
  }
  function filter(segment: string) {
    edit({ segment, filterVersion, search: "", scope: "all" });
    if (showMode && part.settings.scope && part.settings.scope !== "all")
      showMode(part.id, mode, { scope: "all" });
  }
  const undoCommand = () => {
    if (state.command) edit({ ...state.command.previous, command: undefined, open: "" });
  };
  useTaskActions(part.id, (action) => {
    if (action.kind === "undo" && state.command) {
      undoCommand();
      return;
    }
    const { patch, message } = changeTasks(action, tasks, state);
    const { added, updates, hidden } = state;
    edit({
      ...patch,
      command: { message, previous: { added, updates, hidden }, key: patch.focus },
      search: "",
      segment: "",
      filterVersion,
      open: "",
    });
    // Leave the command field usable for the next instruction. Scroll the
    // result into view without opening a card or replacing an existing draft.
    requestAnimationFrame(() => {
      const note = surface.current?.querySelector(".fw-action");
      const dock = surface.current?.closest(".fluid-editor")?.querySelector(".fluid-dock:not([hidden])");
      if (!note || !dock) return;
      const box = note.getBoundingClientRect();
      const limit = dock.getBoundingClientRect().top - 100;
      if (box.top < 16 || box.bottom > limit) note.scrollIntoView({ block: "center", behavior: "instant" });
    });
  });
  const savedScope = part.settings.scope ?? "all";
  const scope = !showMode && state.scope ? state.scope : savedScope;
  const mine = scope === "mine" || scope === "mine-open";
  const open = scope === "open" || scope === "mine-open";
  const find = search.toLowerCase().trim();
  const visible = orderTasks(tasks, order, fields).filter(
    (t) =>
      (!segment || !by || by + "-" + groupName(t, by, fields) === segment) &&
      (!mine || t.owner.toLowerCase() === "you") &&
      (!open || t.stage !== 2) &&
      // Finish renaming a match before it can disappear from the results.
      (!find ||
        t.key === state.open ||
        [t.owner, t.title, ...fields.map((f) => t.values?.[f.key] ?? "")]
          .join(" ")
          .toLowerCase()
          .includes(find)),
  );
  const done = tasks.filter((t) => t.stage === 2).length;
  const focused =
    visible.find((t) => t.key === state.focus) ?? visible.find((t) => t.stage !== 2) ?? visible[0];

  function add() {
    if (!state.draft.trim()) return;
    const key = "mine-" + state.next;
    const task = { key, title: state.draft.trim(), day: state.day, stage: 0, owner: "You" };
    edit({
      added: [task, ...state.added],
      next: state.next + 1,
      draft: "",
      focus: key,
      search: "",
      open: "",
      segment: "",
    });
    form.current?.focus();
  }

  function entry(t: Task) {
    const active = state.open === t.key;
    const short = t.owner
      .split(/\s+/)
      .slice(0, 2)
      .map((n) => n[0])
      .join("")
      .toUpperCase();
    return (
      <article
        className="fw-task"
        key={t.key}
        data-task={t.key}
        data-current={state.focus === t.key}
        data-stage={t.stage}
        data-open={active}
      >
        <div className="fw-details">
          <button
            type="button"
            className="fw-check"
            data-action="check"
            aria-label={"Complete " + t.title}
            aria-pressed={t.stage === 2}
            onClick={() => {
              follow(t.key, "check");
              update(t.key, { stage: t.stage === 2 ? 1 : 2 });
            }}
          >
            <span>{t.stage === 2 && <Check size={13} strokeWidth={3} />}</span>
          </button>
          <button
            type="button"
            className="fw-task-name"
            data-action="title"
            aria-expanded={active}
            aria-controls={active ? id + t.key : undefined}
            onClick={() => edit({ open: active ? "" : t.key, focus: t.key })}
          >
            <span>{t.title}</span>
            <span className="fw-meta">
              {(view !== "board" || people) && <span className="fw-tag">{stages[t.stage]}</span>}
              {view !== "calendar" && (
                <span>
                  <CalendarDays size={14} /> {days[t.day]}
                </span>
              )}
              {!people && (
                <span title={t.owner}>
                  <span className="fw-face" aria-hidden>
                    {short}
                  </span>
                  <span className="fw-owner">{t.owner}</span>
                </span>
              )}
            </span>
          </button>
        </div>
        {measure && (
          <TaskField
            key={measure}
            task={t}
            field={measure}
            set={(value) => update(t.key, { [measure]: value })}
          />
        )}
        {fields.length > 0 && (
          <TaskInputs
            fields={fields}
            task={t}
            set={(key, value) => {
              if (grouping === key) follow(t.key, key);
              update(t.key, { values: { ...t.values, [key]: value } });
            }}
          />
        )}
        {active && (
          <div className="fw-expand" id={id + t.key}>
            <label>
              Task
              <input
                aria-label={"Edit task " + t.title}
                value={t.title}
                maxLength={160}
                onChange={(e) => update(t.key, { title: e.currentTarget.value })}
                onBlur={() => {
                  if (!t.title.trim()) update(t.key, { title: "Untitled task" });
                }}
              />
            </label>
            <div className="fa-columns">
              <label>
                Status
                <select
                  data-action="stage"
                  value={t.stage}
                  onChange={(e) => {
                    follow(t.key, "stage");
                    update(t.key, { stage: Number(e.currentTarget.value) });
                  }}
                >
                  {stages.map((s, i) => (
                    <option key={s} value={i}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Due
                <select
                  data-action="day"
                  value={t.day}
                  onChange={(e) => {
                    follow(t.key, "day");
                    update(t.key, { day: Number(e.currentTarget.value) });
                  }}
                >
                  {days.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Owner
                <select
                  data-action="owner"
                  value={t.owner}
                  onChange={(e) => {
                    follow(t.key, "owner");
                    update(t.key, { owner: e.currentTarget.value });
                  }}
                >
                  {[
                    ...new Set([
                      "You",
                      t.owner,
                      ...initial.map((v) => v.owner),
                      ...tasks.map((v) => v.owner),
                    ]),
                  ].map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="fa-spread">
              <button
                className="fa-key"
                type="button"
                onClick={() => {
                  follow(t.key, "title");
                  edit({ open: "" });
                }}
              >
                Close
              </button>
              <button
                className="fa-key"
                type="button"
                onClick={() => {
                  follow(t.key, "restore");
                  edit({ hidden: [...state.hidden, t.key], open: "" });
                }}
              >
                Archive
              </button>
            </div>
          </div>
        )}
      </article>
    );
  }
  const count = visible.length;
  const lanes = groupLabels(tasks, lane, fields);
  return (
    <div
      className="fw"
      ref={surface}
      data-view={view}
      data-grouping={people ? "owner" : category ? "custom" : undefined}
    >
      <div className="fw-bar">
        <div role="group" aria-label="Workspace view" className="fw-tabs">
          {views.map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => {
                if (view !== value) {
                  if (showMode) showMode(part.id, value);
                  else edit({ view: value });
                }
              }}
            >
              <Icon size={17} aria-hidden />
              {label}
            </button>
          ))}
        </div>
        <div className="fw-progress">
          <span role="status">
            <CheckCheck size={17} aria-hidden /> {done} of {tasks.length} complete
          </span>
          <span className="fw-track">
            <i style={{ width: (100 * done) / Math.max(1, tasks.length) + "%" }} />
          </span>
          <button
            type="button"
            aria-expanded={!!by}
            title={by ? "Hide chart" : "Show team workload"}
            aria-label="Toggle workload chart"
            onClick={() => group(by ? undefined : "owner")}
          >
            <ChartBar size={18} aria-hidden />
          </button>
        </div>
      </div>
      {measure && (
        <div className="fw-measures">
          <select
            aria-label="Task field"
            value={measure}
            onChange={(e) => {
              const next = (e.currentTarget.value || undefined) as Measure | undefined;
              if (showMode) showMode(part.id, mode, { measure: next });
              else edit({ measure: next ?? null });
            }}
          >
            {Object.entries(measures).map(([key, option]) => (
              <option key={key} value={key}>
                {option.field}
              </option>
            ))}
            <option value="">Hide field</option>
          </select>
          <span>
            {tasks.some((t) => hundredths(t[measure]) === null)
              ? "Check flagged values below"
              : "Enter a value on each task"}
          </span>
          <output aria-label="Task totals">
            {amount(total(tasks, measure, true), measure)} done · {amount(total(tasks, measure), measure)}{" "}
            total
          </output>
        </div>
      )}
      {by && (
        <Workload
          fields={fields}
          tasks={tasks}
          measure={measure}
          by={by}
          segment={segment}
          group={group}
          filter={filter}
        />
      )}
      <form
        className="fw-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          ref={form}
          maxLength={160}
          aria-label="New task"
          placeholder="New task…"
          value={state.draft}
          onChange={(e) => edit({ draft: e.currentTarget.value })}
        />
        <select
          aria-label="Due day for new tasks"
          value={state.day}
          onChange={(e) => edit({ day: Number(e.currentTarget.value) })}
        >
          {days.map((d, i) => (
            <option key={d} value={i}>
              {d}
            </option>
          ))}
        </select>
        <button type="submit" disabled={!state.draft.trim()} className="fd-button" aria-label="Add task">
          <Plus size={17} aria-hidden />
          <span>Add task</span>
        </button>
      </form>
      <div className="fw-controls">
        {(order || fields.length > 0) && (
          <TaskOrderBar
            fields={fields}
            order={order}
            measure={measure}
            sort={(next) => {
              if (showMode) showMode(part.id, mode, { order: next });
              else edit({ order: next ?? null });
            }}
            grouping={grouping}
            group={
              view === "board"
                ? (next) => {
                    if (showMode) showMode(part.id, mode, { grouping: next });
                    else edit({ grouping: next });
                  }
                : undefined
            }
          />
        )}
        <div className="fw-filters">
          <div role="group" aria-label="Task filter">
            {(["all", "open", "mine"] as const).map((filter, i) => (
              <button
                key={filter}
                type="button"
                aria-pressed={filter === "all" ? scope === "all" : filter === "mine" ? mine : open}
                onClick={() => {
                  // “All tasks” clears every filter. Status and ownership
                  // narrow the current search in either order.
                  if (filter === "all" && search) edit({ segment: "", search: "" });
                  else if (segment) edit({ segment: "" });
                  const nextMine = filter !== "all" && (filter === "mine" ? !mine : mine);
                  const nextOpen = filter !== "all" && (filter === "open" ? !open : open);
                  const next =
                    nextMine && nextOpen ? "mine-open" : nextMine ? "mine" : nextOpen ? "open" : "all";
                  if (scope !== next) {
                    if (showMode) showMode(part.id, mode, { scope: next });
                    else edit({ scope: next });
                  }
                }}
              >
                {["All tasks", "Open", "Mine"][i]}
              </button>
            ))}
          </div>
          {people && !fields.some(canGroup) && (
            <button
              className="fw-filter-tag"
              type="button"
              onClick={() => {
                if (showMode) showMode(part.id, mode, { grouping: "status" });
                else edit({ grouping: "status" });
              }}
            >
              By person <X size={14} aria-hidden />
              <span className="sr-only">Group tasks by status</span>
            </button>
          )}
          {selected && by && (
            <button className="fw-filter-tag" type="button" onClick={() => edit({ segment: "" })}>
              {groupName(selected, by, fields)} <X size={14} aria-hidden />
              <span className="sr-only">Clear workload filter</span>
            </button>
          )}
          {archived && (
            <button
              type="button"
              className="fa-key"
              data-action="restore"
              onClick={() => {
                follow(archived, "title");
                edit({ hidden: state.hidden.filter((key) => key !== archived) });
              }}
            >
              Restore last archived
            </button>
          )}
          <input
            type="search"
            aria-label="Find a task"
            placeholder="Find a task"
            value={search}
            onChange={(e) => edit({ filterVersion, search: e.currentTarget.value, segment, open: "" })}
          />
        </div>
      </div>
      {state.command && (
        <div className="fw-action">
          <span role="status">
            {state.command.message} Only in this session.
            {state.command.key &&
              !visible.some((t) => t.key === state.command?.key) &&
              " Hidden by the current filter."}
          </span>
          <button type="button" className="fa-key" aria-label="Undo task change" onClick={undoCommand}>
            Undo task change
          </button>
          <button
            type="button"
            className="fa-key"
            aria-label="Dismiss task change"
            onClick={() => edit({ command: undefined })}
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      )}
      {!count ? (
        <div className="fw-empty">
          No tasks in this view.{" "}
          <button
            className="fa-key"
            type="button"
            onClick={() => {
              filter("");
            }}
          >
            Show all
          </button>
        </div>
      ) : view === "focus" ? (
        <div className="fw-focus">
          {entry(focused)}
          <div className="fa-spread">
            <button
              disabled={count < 2}
              className="fa-key"
              type="button"
              aria-label="Previous task"
              onClick={() => edit({ focus: visible[(visible.indexOf(focused) + count - 1) % count].key })}
            >
              <ArrowLeft size={17} />
            </button>
            <span>
              Task {visible.indexOf(focused) + 1} of {count}
            </span>
            <button
              disabled={count < 2}
              className="fa-key"
              type="button"
              aria-label="Next task"
              onClick={() => edit({ focus: visible[(visible.indexOf(focused) + 1) % count].key })}
            >
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      ) : view === "list" ? (
        <div className="fw-list">{visible.map(entry)}</div>
      ) : (
        <div className="fw-lanes">
          {lanes.map((label, i) => {
            const items = visible.filter((t) => groupName(t, lane, fields) === label);
            return (
              <div className="fw-lane" key={label} data-stage={people || category ? undefined : i}>
                <div className="fw-label">
                  {label}
                  <span>{items.length}</span>
                </div>
                {items.map(entry)}
                {!items.length && (
                  <span className="fa-quiet">{view === "calendar" ? "Free" : "No tasks"}</span>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div className="fw-hint">
        <span>Select a task to edit, reassign or reschedule it.</span>
        <span>Task edits stay in this session.</span>
        {state.draft && (
          <button type="button" aria-label="Discard unfinished task" onClick={() => edit({ draft: "" })}>
            <X size={15} />
          </button>
        )}
      </div>
    </div>
  );
}
