import { rowKeys } from "./rowKeys.ts";
import type { Settings, Item } from "./design.ts";

export type Measure = NonNullable<Settings["measure"]>;
type Breakdown = NonNullable<Settings["breakdown"]>;
export const measures = {
  hours: { label: "Hours", field: "Time estimates", unit: "h" },
  points: { label: "Points", field: "Story points", unit: "pt" },
  cost: { label: "Cost", field: "Costs", unit: "$" },
} as const;

// Parse the text of a private field without sending it through the prompt
// parser. Keep hundredths as integers so 0.10 + 0.20 displays as 0.30.
export function hundredths(text = ""): number | null {
  if (!text.trim()) return 0;
  const decimal = /^(?=\d|[.,]\d)(\d{0,6})(?:[.,](\d{0,2}))?$/.exec(text.trim());
  if (!decimal) return null;
  return Number(decimal[1]) * 100 + Number((decimal[2] ?? "").padEnd(2, "0"));
}

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const quantity = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
export function amount(value: number, measure: Measure) {
  if (measure === "cost") return money.format(value / 100);
  return quantity.format(value / 100) + " " + measures[measure].unit;
}

// Settings describe the available control and projection only. Runtime
// values stay in the workspace, keyed separately for each unit.
type Request = { measure?: Measure; hide?: Measure; chart?: Breakdown; board?: Breakdown };
function unit(text: string): Measure | undefined {
  if (/^(?:(?:estimated|planned|work) )?hours?$|^(?:time|hour|hourly) estimates?$|^estimates?$/.test(text))
    return "hours";
  if (/^(?:story )?points?$/.test(text)) return "points";
  if (/^(?:estimated )?(?:costs?|budgets?|expenses?)$/.test(text)) return "cost";
}
function dimension(text: string): Breakdown | undefined {
  if (/^(?:owner|person|assignee|teammate|team member|people)$/.test(text)) return "owner";
  if (/^(?:day|weekday|date|due date)$/.test(text)) return "day";
  if (/^(?:status|stage)$/.test(text)) return "status";
}
function viewCommand(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^(?:please |can you )/, "")
    .replace(/[.?!]+$/, "");
}

const taskSubject =
  /(?:only |just )?(?:my |the |all )?(?:(?:unfinished|open|active|incomplete) )?(?:tasks|assignments)(?: assigned to me)?/;
const taskLayout =
  /(?:a |the )?(?:(compact|roomy|comfortable) )?(?:weekly )?(calendar|list|board|kanban|focus)(?: view| mode)?/;
const scopeRequest = new RegExp(
  "^(?:(?:show|list|display) (?:me )?)?(" + taskSubject.source + ")(?: only)?$",
);
const subjectFirst = new RegExp("^(" + taskSubject.source + ") (?:on|as|in) " + taskLayout.source + "$");
const viewFirst = new RegExp("^" + taskLayout.source + " (?:of|for|with) (" + taskSubject.source + ")$");

function taskFilter(subject: string): Settings["scope"] {
  const mine = /\b(?:my|assigned to me)\b/.test(subject);
  const open = /\b(?:open|active|unfinished|incomplete|uncompleted)\b/.test(subject);
  if (mine) return open ? "mine-open" : "mine";
  if (open) return "open";
  if (/\ball\b/.test(subject)) return "all";
}

export function workspaceScope(input: string): Settings["scope"] {
  const text = viewCommand(input);
  const subject = scopeRequest.exec(text.replace(/^(?:filter (?:to|by)|narrow (?:it )?to) /, "show "))?.[1];
  if (subject) return taskFilter(subject);
  if (text === "assigned to me") return "mine";
  if (/^hide (?:the )?(?:completed|finished|done)(?: tasks)?$/.test(text)) return "open";
  if (/^(?:show (?:me )?all items|(?:clear|reset) (?:all )?(?:task )?filters|everyone)$/.test(text))
    return "all";
}
// Short view changes can carry a filter and a density in the same phrase.
// Only handle the complete command here. More complex briefs use a planner.
export function filteredView(input: string) {
  const text = viewCommand(input).replace(/^(?:show|display|put|give|view|list|make|use)(?: me)? /, "");
  const first = subjectFirst.exec(text);
  const reverse = viewFirst.exec(text);
  const match = first?.slice(1) ?? (reverse && [reverse[3], reverse[1], reverse[2]]);
  if (!match) return;
  const [subject, density, view] = match;
  return {
    scope: taskFilter(subject),
    density: density as Settings["density"],
    view: view === "kanban" ? "board" : view,
  };
}

// Use strong modifiers from a longer brief only when a planner is actually
// changing the presentation of an existing workspace. Never treat prose
// about a task, quoted copy or a negated filter as a request to hide data.
export function taskScopeHint(input: string): Settings["scope"] {
  const direct = workspaceScope(input) ?? filteredView(input)?.scope;
  if (direct) return direct;
  const text = viewCommand(input).replaceAll("’", "'");
  if (
    /["“”]|\b(?:not|never|don't|without|except|exclude|remove|rename|call|title|heading|write|label|hide|delete|archive|chart|plot|graph|preserve|keep all)\b/.test(
      text,
    )
  )
    return;
  if (!/\b(?:show|see|display|view|board|list|calendar|focus|only|one at a time)\b/.test(text)) return;
  const subject =
    /\b(?:my )?(?:(?:unfinished|uncompleted|incomplete|open|active) )?(?:tasks?|assignments?|work)(?: assigned to me)?\b/g;
  const scopes = new Set([...text.matchAll(subject)].map(([phrase]) => taskFilter(phrase)).filter(Boolean));
  if (scopes.size === 1) return [...scopes][0];
}

export function workspaceRequest(input: string): Request | undefined {
  if (input.length > 115) return;
  const text = input
    .trim()
    .toLowerCase()
    .replace(/^(?:please |can you )/, "")
    .replace(/[.?!]+$/, "");
  if (/^(?:track time|add time tracking|add hours|estimate time|track time per task)$/.test(text))
    return { measure: "hours" };
  const lanes =
    /^(?:group|organize|arrange|split) (?:(?:the |my |these )?(?:board|tasks|columns) )?(?:by|per) (.+)$/.exec(
      text,
    );
  const board = lanes && dimension(lanes[1]);
  if (board) return { board };
  const chart =
    /^(?:sum|total|plot|graph|chart|show|compare|break down|visualize|display) (?:the |my )?(?:total )?(?:task )?(.+?) (?:by|per|for each) (.+)$/.exec(
      text,
    );
  if (chart) {
    const measure = unit(chart[1]),
      group = dimension(chart[2]);
    if (measure && group) return { measure, chart: group };
  }
  const toggle =
    /^(add|show|let me track|track|use|enable|hide|remove|turn off|stop tracking) (?:a |an |the )?(?:per[ -]task |task )?(.+?)(?: (?:fields?|inputs?|column|tracking))?(?: (?:to|on|for) (?:each |every |all |my |the )?tasks?| per task)?$/.exec(
      text,
    );
  if (!toggle) return;
  const measure = unit(toggle[2]);
  if (!measure) return;
  return /^(?:hide|remove|turn off|stop tracking)$/.test(toggle[1]) ? { hide: measure } : { measure };
}

export const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// A generated example may start with values in its public rows, e.g.
// "Wed · 1.5 h". Read only explicitly identified units. In particular a
// price must not become an hour estimate after a view change.
export function initialTask({ title, text = "", meta = "", tag = "" }: Item, index: number) {
  const owner = text.replace(/^\s*(?:owner|assignee|assigned to)\s*:\s*/i, "").trim() || "You";
  const status = tag.toLowerCase();
  const stage = /\b(?:not (?:done|complete|finished)|incomplete|to do|todo|backlog)\b/.test(status)
    ? 0
    : /\b(?:done|complete|completed|finished|closed|shipped)\b/.test(status)
      ? 2
      : /\b(?:progress|active|doing|started|underway)\b/.test(status)
        ? 1
        : 0;
  const weekday =
    /^\s*(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/i.exec(
      meta,
    );
  const day = weekday
    ? days.findIndex((d) => d.toLowerCase() === weekday[1].slice(0, 3).toLowerCase())
    : index % 7;
  const values: Partial<Record<Measure, string>> = {};
  for (const part of meta.slice(weekday?.[0].length ?? 0).split(/[|·•—;]/)) {
    const entry = part.trim().replace(/^(?:estimate|time|budget|cost)\s*:\s*/i, "");
    const usd = /^(?:(?:USD\s*)?\$|USD\s+)\s*([\d.,]+)$/i.exec(entry);
    const units = /^([\d.,]+)\s*(h(?:ours?|rs?)?|points?|pts?|sp|usd)$/i.exec(entry);
    const value = usd ?? units;
    if (!value) continue;
    const [, number, suffix = "usd"] = value;
    const key: Measure = /^usd$/i.test(suffix) ? "cost" : /^h/i.test(suffix) ? "hours" : "points";
    const normalized =
      key === "cost" && /^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(number)
        ? number.replaceAll(",", "")
        : number.replace(",", ".");
    if (hundredths(normalized) !== null) values[key] = normalized;
  }
  return { title, owner, stage, day, ...values };
}

export function initialTasks(items: Item[], keys = rowKeys(items)) {
  return items.map((item, index) => ({ ...initialTask(item, index), key: keys[index] }));
}
