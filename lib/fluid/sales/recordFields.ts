import { FluidError } from "../design.ts";
import { fieldName, isFieldKey, type FieldKey, type TaskColumn } from "../taskSchema.ts";
import { regions, sources, type Deal } from "./data.ts";
import { requestedCloseDay } from "./period.ts";
import type { Sales } from "./schema.ts";

const fixed = {
  contact: "Contact",
  email: "Email",
  title: "Deal name",
  region: "Region",
  source: "Source",
  cost: "Cost",
} as const;
type Key = keyof typeof fixed | FieldKey;
export type FieldCommand = { type: "recordField"; company: string; key: Key; value: string };

// Match the current workspace's labels, never interpolate those labels into
// a regex. A schema rename keeps its key, so the value follows the field.
export function recordFieldCommand(text: string, config: Sales): FieldCommand | undefined {
  const fields = config.fields ?? [];
  const write = /^(?:set|change|edit|update|make) (?:the )?(.+?) (?:to|as|=) (.+)$/i.exec(text);
  if (write) {
    const [, left, raw] = write;
    const value = raw.replace(/^["“](.*)["”]$/, "$1");
    const request = fieldName(left);
    const keys: [string, Key][] = [
      ...fields.map((f) => [f.label, f.key] as [string, Key]),
      ...Object.entries(fixed).map(([k, v]) => [v, k as Key] as [string, Key]),
      ["email address", "email"],
      ["lead source", "source"],
      ["contact name", "contact"],
    ];
    for (const [label, key] of keys.sort((a, b) => b[0].length - a[0].length)) {
      const name = fieldName(label);
      if (request.endsWith(" " + name)) {
        const company = left.slice(0, -1 - name.length).replace(/['’]s$/i, "");
        if (company) return { type: "recordField", company, key, value };
      }
      for (const prefix of [name + " for ", name + " on ", name + " of "]) {
        if (request.startsWith(prefix) && request.length > prefix.length)
          return { type: "recordField", company: left.slice(prefix.length), key, value };
      }
    }
  }
  const toggle = /^(mark|unmark|check|uncheck|make|set) (.+)$/i.exec(text);
  if (toggle) {
    const rest = fieldName(toggle[2]);
    for (const f of fields) {
      const label = fieldName(f.label);
      if (f.type === "checkbox" && rest.endsWith(" " + label)) {
        const who = toggle[2].slice(0, -label.length - 1);
        const company = who.replace(/(?: as)?(?: not)?$/i, "").replace(/['’]s$/i, "");
        if (company)
          return {
            type: "recordField",
            company,
            key: f.key,
            value: /^un/i.test(toggle[1]) || / not$/i.test(who) ? "no" : "yes",
          };
      }
      if (f.type === "choice" && !/^un/i.test(toggle[1])) {
        for (const value of f.options ?? []) {
          const tail = " " + fieldName(value) + " " + label;
          if (rest.endsWith(tail)) {
            const company = toggle[2].slice(0, -tail.length).replace(/ as$/i, "");
            if (company) return { type: "recordField", company, key: f.key, value };
          }
        }
      }
    }
  }
}

function option(raw: string, options: string[]) {
  const found = options.find((o) => fieldName(o) === fieldName(raw));
  if (!found) throw new FluidError("Choose one of " + options.join(", ") + ".");
  return found;
}
function freeText(raw: string, max: number) {
  if (!raw.trim() || raw.length > max) throw new FluidError("Enter a value up to " + max + " characters.");
  return raw.trim();
}
function customValue(f: TaskColumn, raw: string, today: string) {
  if (f.type === "choice") return option(raw, f.options ?? []);
  if (f.type === "checkbox") {
    if (/^(yes|true|on|checked|done|1)$/i.test(raw)) return "yes";
    if (/^(no|false|off|unchecked|0)$/i.test(raw)) return "no";
    throw new FluidError("Choose Yes or No for " + f.label + ".");
  }
  if (f.type === "number") {
    const number = Number(raw);
    if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw) || !Number.isFinite(number) || Math.abs(number) > 1e9)
      throw new FluidError("Enter a number between −1 billion and 1 billion.");
    return String(number);
  }
  if (f.type === "date") {
    const date = requestedCloseDay(raw, today);
    if (!date) throw new FluidError("Use a date such as tomorrow or YYYY-MM-DD.");
    return date;
  }
  if (f.type === "time" && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(raw))
    throw new FluidError("Use a 24-hour time such as 09:30.");
  return freeText(raw, 160);
}

export function applyRecordField(
  d: Deal,
  config: Sales,
  action: FieldCommand,
  today: string,
  amount: (text: string) => number,
) {
  const { key, value } = action;
  if (isFieldKey(key)) {
    const f = config.fields?.find((field) => field.key === key);
    if (!f) throw new FluidError("That field is no longer available.");
    if (config.formulas?.some((rule) => rule.key === key))
      throw new FluidError(f.label + " is calculated. Edit its inputs or change its formula.");
    const next = customValue(f, value, today);
    return {
      record: { ...d, values: { ...d.values, [key]: next } },
      label: f.label,
      summary: f.type === "text" ? "" : next,
    };
  }
  if (key === "cost") {
    if (!config.costs) throw new FluidError("Enable costs first with “Track cost and profit”.");
    const n = amount(value);
    if (!Number.isFinite(n) || n < 0 || n > 1e9)
      throw new FluidError("Enter a cost between $0 and $1 billion.");
    return { record: { ...d, cost: Math.round(n * 100) }, label: fixed[key], summary: "" };
  }
  if (key === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    throw new FluidError("Enter an email address such as name@example.org.");
  const next =
    key === "source"
      ? option(value, sources)
      : key === "region"
        ? option(value, regions)
        : freeText(value, key === "email" ? 150 : key === "title" ? 88 : 80);
  return {
    record: { ...d, [key]: next },
    label: fixed[key],
    summary: key === "source" || key === "region" ? next : "",
  };
}
