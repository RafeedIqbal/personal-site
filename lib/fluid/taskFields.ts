import { FluidError, type Settings } from "./design.ts";
import {
  canGroup,
  fieldName,
  fieldSchema,
  isFieldKey,
  type FieldKey,
  type TaskColumn,
  type TaskOrder,
} from "./taskSchema.ts";
import { days, hundredths, type Measure } from "./workspace.ts";

type Column = Omit<TaskColumn, "key">;
type SortBy = NonNullable<TaskOrder>["by"];
export const taskStages = ["Planned", "Active", "Done"];
export type Task = {
  key: string;
  title: string;
  owner: string;
  day: number;
  stage: number;
  values?: Partial<Record<FieldKey, string>>;
} & Partial<Record<Measure, string>>;

const orderNames = {
  title: "Task name",
  day: "Due day",
  owner: "Owner",
  status: "Status",
  hours: "Hours",
  points: "Points",
  cost: "Cost",
};
export const sortChoices = Object.entries(orderNames) as [keyof typeof orderNames, string][];
export function orderLabel(field: SortBy, fields: TaskColumn[]) {
  return isFieldKey(field) ? fields.find((f) => f.key === field)?.label : orderNames[field];
}
function orderBy(subject: string, fields: TaskColumn[]): SortBy | undefined {
  const text = fieldName(subject)
    .replace(/^(?:the |my )/, "")
    .replace(/ (?:column|field)$/, "");
  // Custom names such as Deadline take precedence over informal aliases.
  const selected = fields.find((f) => fieldName(f.label) === text);
  if (selected) return selected.key;
  const deadline = fields.find((f) => f.type === "date" && fieldName(f.label) === "deadline");
  if (deadline && /^(?:date|due|due date)$/.test(text)) return deadline.key;
  if (/^(?:date|due day|due|deadline|due date|day|weekday)$/.test(text)) return "day";
  if (/^(?:owner|person|assignee|teammate)$/.test(text)) return "owner";
  if (/^(?:title|name|task name|alphabet|alphabetically)$/.test(text)) return "title";
  if (/^(?:status|stage|progress)$/.test(text)) return "status";
  if (/^(?:(?:estimated )?hours?|time estimates?)$/.test(text)) return "hours";
  if (/^(?:story )?points?$/.test(text)) return "points";
  if (/^costs?$/.test(text)) return "cost";
  return undefined;
}
const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
export function orderTasks(tasks: Task[], order: TaskOrder, fields: TaskColumn[]) {
  if (!order) return tasks;
  const { by, desc } = order;
  const field = fields.find((f) => f.key === by);
  function value(task: Task) {
    if (by === "day") return task.day;
    if (by === "status") return task.stage;
    if (by === "title" || by === "owner") return task[by];
    if (!isFieldKey(by)) return task[by]?.trim() ? hundredths(task[by]) : null;
    const entered = task.values?.[by]?.trim();
    if (field?.type === "checkbox") return entered === "yes" ? 0 : 1;
    if (!entered) return null;
    if (field?.type === "choice") return field.options?.indexOf(entered) ?? null;
    if (field?.type === "number") return Number.isFinite(Number(entered)) ? Number(entered) : null;
    return entered;
  }
  // Keep blanks last in both directions. A stable sort is essential for
  // matching a task on a board to its counterpart in the list or calendar.
  return tasks.slice().sort((a, b) => {
    const x = value(a),
      y = value(b);
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    const result =
      typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y));
    return desc ? -result : result;
  });
}
export function groupName(task: Task, group: NonNullable<Settings["breakdown"]>, fields: TaskColumn[]) {
  if (group === "owner") return task.owner;
  if (group === "day") return days[task.day];
  if (group === "status") return taskStages[task.stage];
  const value = task.values?.[group];
  return fields.find((f) => f.key === group)?.type === "checkbox"
    ? value === "yes"
      ? "Yes"
      : "No"
    : value || "Unset";
}
export function groupLabels(tasks: Task[], group: NonNullable<Settings["breakdown"]>, fields: TaskColumn[]) {
  if (group === "day") return days;
  if (group === "status") return taskStages;
  if (group === "owner")
    return [...new Set(tasks.map((t) => t.owner))].sort((a, b) =>
      a === "You" ? -1 : b === "You" ? 1 : collator.compare(a, b),
    );
  const field = fields.find((f) => f.key === group);
  return field?.type === "checkbox" ? ["Yes", "No"] : [...(field?.options ?? []), "Unset"];
}
function key(): FieldKey {
  return `f${Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}
export function addField(settings: Pick<Settings, "fields">, column: Column) {
  const fields = settings.fields ?? [];
  const normalized = fieldName(column.label);
  const old = fields.find((f) => fieldName(f.label) === normalized);
  if (old) {
    if (old.type === column.type && String(old.options) === String(column.options)) return old;
    throw new FluidError(
      "A field with this name already exists. Choose a different name to keep the current values.",
    );
  }
  if (fields.length >= 6) throw new FluidError("Remove one of the six custom fields before adding another.");
  const parsed = fieldSchema.safeParse({ ...column, key: key() });
  if (!parsed.success)
    throw new FluidError(
      "Use a distinct, non-sensitive label up to 36 characters. A dropdown needs 2–8 different choices.",
    );
  settings.fields = [...fields, parsed.data];
  return parsed.data;
}
function removeField(settings: Settings, field: TaskColumn) {
  settings.fields = settings.fields?.filter((f) => f !== field);
  if (!settings.fields?.length) delete settings.fields;
  if (settings.grouping === field.key) delete settings.grouping;
  if (settings.breakdown === field.key) delete settings.breakdown;
  if (settings.order?.by === field.key) delete settings.order;
}

const clean = (v: string) =>
  v
    .trim()
    .replace(/^["“']|["”']$/g, "")
    .trim();
const labelCase = (s: string) => s[0]?.toUpperCase() + s.slice(1);
const priority: Column = { label: "Priority", type: "choice", options: ["High", "Medium", "Low"] };
const typeFor = (word: string): Column["type"] => {
  switch (word.toLowerCase()) {
    case "dropdown":
    case "select":
    case "choice":
      return "choice";
    case "number":
    case "numeric":
      return "number";
    case "checkbox":
    case "check box":
    case "toggle":
      return "checkbox";
    case "time":
    case "date":
      return word.toLowerCase() as "time" | "date";
    default:
      return "text";
  }
};
export function columnRequest(input: string): Column | undefined {
  const request =
    /^(?:let me (?:add|track)|add|give (?:each|every) task|include|create|track|show|enable) (?:an? |the )?(.+)$/i.exec(
      input,
    );
  if (!request) return;
  if (
    /^show /i.test(input) &&
    !/\b(?:field|column|checkbox|dropdown|priorities|priority|due dates?|due time|start date|end date|notes?)\b/i.test(
      input,
    )
  )
    return;
  const description = request[1]
    .replace(/\s+(?:(?:to|for|on) (?:each |every |all |the |my )?tasks?|per task)$/i, "")
    .trim();
  const [, content, options] =
    /^(.+?)(?:(?:\s+(?:with(?: options| choices| values)?|options|choices|including)[: ]+|:\s*)(.+))?$/i.exec(
      description,
    ) ?? [];
  if (!content) return;
  const raw = content.replace(/^(?:a |task |per[- ]task )/i, "").trim();
  if (/^(?:due|end|start) time(?: field| column)?$/i.test(raw))
    return { label: labelCase(raw.split(" ")[0]) + " time", type: "time" };
  if (/^(?:start|end) date(?: field| column)?$/i.test(raw))
    return { label: labelCase(raw.split(" ")[0]) + " date", type: "date" };
  if (/^due dates?(?: field| column)?$/i.test(raw)) return { label: "Deadline", type: "date" };
  // Both "a checkbox called Approved" and "an Approved checkbox".
  const typed =
    /^(text|number|numeric|time|date|choice|dropdown|select|checkbox|check box|toggle|custom)(?: (?:field|column|input|menu))? (?:named|called|for|labelled|labeled) (.+)$/i.exec(
      raw,
    );
  const suffix =
    /^(.+?) (text|number|numeric|time|date|choice|dropdown|select|checkbox|check box|toggle)(?: field| column| input| menu)?$/i.exec(
      raw,
    );
  const plain = /^(.+?) (?:field|column)$/i.exec(raw);
  const explicit = typed?.[1] ?? suffix?.[2];
  let name = clean(typed?.[2] ?? suffix?.[1] ?? plain?.[1] ?? raw);
  const short = fieldName(name);
  if (["priority", "priorities", "priority level", "priority levels"].includes(short)) {
    if (!options && (!explicit || typeFor(explicit) === "choice")) return priority;
    name = "Priority";
  } else if (!explicit && !plain) {
    if (/^(?:notes?|tags?|labels?|task notes?)$/.test(short))
      name = short.startsWith("note") ? "Notes" : labelCase(short);
    else if (!/^(?:deadline|due time|start time|end time|location|milestone)$/.test(short)) return;
  }
  if (/\b(?:with|then|and|but|that|on|to|by)\b/i.test(name) && !typed) return;
  if (
    /^(?:time|time estimate|time estimates|estimated hours|story points?|hours?|points?|costs?|estimates?|owner|status|assignee|due date)$/i.test(
      name,
    )
  )
    return;
  let type: Column["type"] = "text";
  if (explicit) type = typeFor(explicit);
  else if (options) type = "choice";
  else if (/\btime$/i.test(name)) type = "time";
  else if (/^(?:deadline|start date|end date)$/i.test(name)) type = "date";
  if (type === "choice" && options) {
    const values = options
      .split(/\s*(?:[,|/]|\s+or\s+|\s+and\s+)\s*/i)
      .map((o) => clean(o.replace(/^(?:and|or) /i, "")))
      .filter(Boolean);
    return { label: labelCase(name), type, options: values };
  }
  return { label: labelCase(name), type };
}

// The model can request the same small, validated operations. It never
// chooses the key and never supplies a visitor value or executable code.
export function fieldPatch(settings: Settings, command: string, raw: string) {
  if (command === "field") {
    const [type, label, ...options] = raw.split("|").map((s) => s.trim());
    if (!label || !["text", "choice", "number", "checkbox", "time", "date"].includes(type)) return false;
    addField(settings, { type: type as Column["type"], label, ...(options.length ? { options } : {}) });
    return true;
  }
  if (command === "removefield") {
    const field = settings.fields?.find((f) => fieldName(f.label) === fieldName(raw));
    if (!field) return false;
    removeField(settings, field);
    return true;
  }
  if (command === "sort") {
    if (!raw) {
      delete settings.order;
      return true;
    }
    return taskFieldEdit(settings, "Sort tasks by " + raw);
  }
  return false;
}

export function taskFieldEdit(settings: Settings, input: string): boolean {
  const text = input
    .trim()
    .replace(/^(?:please |can you )/i, "")
    .replace(/[.?!]+$/, "")
    .trim();
  const fields = settings.fields ?? [];
  const match = /^(?:remove|hide|delete) (?:the |my )?(.+?)(?: field| column| checkbox| dropdown)?$/i.exec(
    text,
  );
  const removal = match && fields.find((f) => fieldName(f.label) === fieldName(match[1]));
  if (removal) {
    removeField(settings, removal);
    return true;
  }
  const sort =
    /^(?:sort|order)(?: (?:the |my |these )?(?:tasks|list|items|cards|board))? (?:by )?(.+?)(?: (ascending|descending|asc|desc|a to z|z to a|earliest first|latest first|highest first|lowest first))?$/i.exec(
      text,
    );
  const group =
    /^(?:group|organize|arrange|split) (?:(?:the |my |these )?(?:board|tasks|columns) )?(?:by|per) (.+)$/i.exec(
      text,
    );
  const chart =
    /^(?:show|compare|chart|plot|graph|break down|visualize|display) (?:(?:a |the |my |team )?(?:(?:bar )?(?:chart|graph) of )?(?:chart|tasks|workload|progress|task count|hours|costs?|points) )?(?:by|per|for each) (.+)$/i.exec(
      text,
    );
  if (
    /^(?:clear (?:the )?sort(?:ing)?|reset (?:the )?(?:sort|order)|restore (?:the )?original order|unsort(?: tasks)?)$/i.test(
      text,
    )
  ) {
    delete settings.order;
    return true;
  }
  if (sort || group || chart) {
    const subject = (sort ?? group ?? chart)![1];
    let by = orderBy(subject, fields);
    if (!by && /^priorit(?:y|ies)$/i.test(subject)) by = addField(settings, priority).key;
    if (!by) return false;
    if (sort) {
      if (by === "points" || by === "hours" || by === "cost") settings.measure = by;
      const desc = /desc|z to a|highest|latest/i.test(sort[2] ?? "");
      const choices = settings.fields?.find((f) => f.key === by)?.options?.map(fieldName);
      const highFirst =
        choices && choices.includes("high") && choices.indexOf("high") < choices.indexOf("low");
      settings.order = {
        by,
        desc: highFirst && /^(?:highest|lowest)/i.test(sort[2] ?? "") ? !desc : desc,
      };
      return true;
    }
    if (!isFieldKey(by)) return false;
    const field = settings.fields!.find((f) => f.key === by)!;
    if (!canGroup(field))
      throw new FluidError("Group tasks by a dropdown or checkbox, or ask to sort by this field.");
    if (group) {
      settings.grouping = by;
      settings.variant = "board";
    }
    if (chart) {
      settings.breakdown = by;
      if (/\bhours\b/i.test(text)) settings.measure = "hours";
      if (/\bpoints\b/i.test(text)) settings.measure = "points";
      if (/\bcosts?\b/i.test(text)) settings.measure = "cost";
    }
    return true;
  }
  const column = columnRequest(text);
  if (column) {
    addField(settings, column);
    return true;
  }
  return false;
}
