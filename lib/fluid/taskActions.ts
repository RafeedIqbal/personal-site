import { FluidError } from "./design.ts";
import type { Task } from "./taskFields.ts";
import { days } from "./workspace.ts";

type Change = Partial<Omit<Task, "key">>;
export type TaskRecords = {
  added: Task[];
  updates: Record<string, Change>;
  hidden: string[];
};
type Matches = { all: "all" | "mine" } | { name: string };
export type TaskAction =
  | { kind: "add"; title: string; day?: number }
  | { kind: "complete" | "reopen"; match: Matches }
  | { kind: "assign"; match: Matches; owner: string }
  | { kind: "move"; match: Matches; day: number }
  | { kind: "archive" | "restore" | "undo" };
export type TaskResult = {
  patch: Partial<TaskRecords> & { next?: number; focus?: string };
  message: string;
};

const clean = (value: string) =>
  value
    .trim()
    .replace(/^["“](.+)["”]$/, "$1")
    .trim();
const date = (value: string) =>
  days.findIndex((day) => day.toLowerCase() === value.slice(0, 3).toLowerCase());
function match(subject: string): Matches {
  if (/^(?:everything|all|all (?:the |these )?tasks)$/i.test(subject)) return { all: "all" };
  if (/^(?:all )?my tasks$/i.test(subject)) return { all: "mine" };
  return { name: clean(subject.replace(/^(?:the )?task (?:called |named )?/i, "")) };
}

// This grammar runs before any planning, request, analytics or history write.
// Quoted task names are literal, even when a name is "all" or ends in a day.
export function taskAction(prompt: string): TaskAction | undefined {
  const text = prompt
    .trim()
    .replace(/^(?:please |can you )/i, "")
    .replace(/[.!?]$/, "")
    .trim();
  if (/^undo (?:that |the |last )?task (?:change|action|edit)$/i.test(text)) return { kind: "undo" };
  if (/^(?:archive|clear|delete|remove) (?:all |the )?(?:completed|done|finished) tasks$/i.test(text))
    return { kind: "archive" };
  if (/^(?:restore|unarchive) (?:all |the )?(?:archived )?tasks$/i.test(text)) return { kind: "restore" };
  const add =
    /^(?:add|create|make) (?:a |one )?(?:new )?(?:task|to-do|todo)(?: (?:called|named|titled) |:\s*| (?=["“]))(.+)$/i.exec(
      text,
    );
  if (add) {
    const due =
      / (?:due (?:on )?|on |for )(mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)$/i.exec(
        add[1],
      );
    return { kind: "add", title: clean(add[1].slice(0, due?.index)), day: due ? date(due[1]) : undefined };
  }
  const mark = /^mark (.+?) (?:as )?(done|complete|completed|open|incomplete|unfinished)$/i.exec(text);
  if (mark)
    return {
      kind: /^(?:incomplete|open|unfinished)$/i.test(mark[2]) ? "reopen" : "complete",
      match: match(mark[1]),
    };
  const finish = /^(complete|reopen|finish) ((?:the )?task .+|(?:all|my|all my) tasks|["“].+["”])$/i.exec(
    text,
  );
  if (finish) return { kind: /^reopen$/i.test(finish[1]) ? "reopen" : "complete", match: match(finish[2]) };
  const assign = /^assign (.+) to (.+)$/i.exec(text);
  if (assign) return { kind: "assign", match: match(assign[1]), owner: clean(assign[2]) };
  const move =
    /^(?:move|reschedule|schedule) (.+?) (?:to|for|on) (mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)$/i.exec(
      text,
    );
  if (move) return { kind: "move", match: match(move[1]), day: date(move[2]) };
}

const normalize = (s: string) => s.normalize().toLowerCase().trim().replace(/\s+/g, " ");

// Apply to the actual rows the visitor is using. The public design stays
// unchanged. Match names exactly and never guess between duplicate tasks.
export function changeTasks(
  command: TaskAction,
  tasks: Task[],
  state: TaskRecords & { day: number; next: number },
): TaskResult {
  if (command.kind === "add") {
    if (!command.title || command.title.length > 160)
      throw new FluidError("Use a task name between 1 and 160 characters.");
    const key = "mine-" + state.next;
    const task = { key, title: command.title, day: command.day ?? state.day, stage: 0, owner: "You" };
    return {
      patch: { added: [task, ...state.added], focus: key, next: state.next + 1 },
      message: "Added a task for " + days[task.day] + ".",
    };
  }
  if (command.kind === "restore") {
    if (!state.hidden.length) throw new FluidError("There are no archived tasks to restore.");
    return { patch: { hidden: [] }, message: "Restored archived tasks." };
  }
  if (command.kind === "archive") {
    const keys = tasks.filter((t) => t.stage === 2).map((t) => t.key);
    if (!keys.length) throw new FluidError("There are no completed tasks to archive.");
    return {
      patch: { hidden: [...state.hidden, ...keys] },
      message: "Archived " + keys.length + " completed " + (keys.length === 1 ? "task." : "tasks."),
    };
  }
  if (!("match" in command)) throw new FluidError("There is no recent task change to undo.");
  const target = command.match;
  const selected =
    "all" in target
      ? tasks.filter((t) => target.all === "all" || normalize(t.owner) === "you")
      : tasks.filter((t) => normalize(t.title) === normalize(target.name));
  if (!selected.length) throw new FluidError("No matching task. Use the full name shown on its card.");
  if (selected.length > 1 && "name" in target)
    throw new FluidError("Several tasks have that name. Use the controls on the card you want.");
  const updates = { ...state.updates };
  let count = 0;
  for (const task of selected) {
    let change: Change;
    if (command.kind === "assign") {
      if (!command.owner || command.owner.length > 36 || /[<>]/.test(command.owner))
        throw new FluidError("Use a person’s name up to 36 characters.");
      const owner = /^(?:me|myself|you)$/i.test(command.owner)
        ? "You"
        : (tasks.find((t) => normalize(t.owner) === normalize(command.owner))?.owner ?? command.owner);
      if (owner === task.owner) continue;
      change = { owner };
    } else if (command.kind === "move") {
      if (command.day === task.day) continue;
      change = { day: command.day };
    } else {
      if ((command.kind === "complete") === (task.stage === 2)) continue;
      change = { stage: command.kind === "complete" ? 2 : 1 };
    }
    updates[task.key] = { ...updates[task.key], ...change };
    count++;
  }
  if (!count) throw new FluidError("Those tasks already match that request.");
  const verb =
    command.kind === "complete"
      ? "Completed"
      : command.kind === "reopen"
        ? "Reopened"
        : command.kind === "assign"
          ? "Reassigned"
          : "Rescheduled";
  return {
    patch: { updates, focus: selected[0].key },
    message: verb + " " + count + (count === 1 ? " task." : " tasks."),
  };
}
