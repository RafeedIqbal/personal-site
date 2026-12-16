import { FluidError } from "../design.ts";
import { addField } from "../taskFields.ts";
import { fieldName, isFieldKey } from "../taskSchema.ts";
import type { Deal } from "./data.ts";
import type { Formula, Sales } from "./schema.ts";
import { describe } from "./options.ts";

export const formulaFor = (s: Sales, key: string) => s.formulas?.find((item) => item.key === key);
export const operators = {
  add: "+",
  subtract: "−",
  divide: "÷",
  multiply: "×",
  percent: "×",
  discount: "less",
};

export function formulaLabel(s: Sales, rule: Formula) {
  const { base, op, operand } = rule;
  const text =
    typeof operand === "number"
      ? (op === "add" || op === "subtract" ? "$" : "") + operand
      : describe(s, operand);
  return [
    describe(s, base),
    operators[op],
    text + ((op === "discount" || op === "percent") && !text.endsWith("%") ? "%" : ""),
  ].join(" ");
}

export function calculate(d: Deal, rule: Formula, amount: (base: Formula["base"]) => number) {
  const { op, operand } = rule;
  const base = amount(rule.base);
  let factor: number;
  if (isFieldKey(operand)) {
    const val = d.values[operand]?.trim();
    if (!val) return;
    factor = Number(val);
  } else if (typeof operand === "number") factor = operand;
  else if (operand === "probability") factor = d.probability;
  else factor = amount(operand) / 100;
  if (!Number.isFinite(factor)) return;
  let raw: number;
  switch (op) {
    case "add":
      raw = base + factor * 100;
      break;
    case "subtract":
      raw = base - factor * 100;
      break;
    case "divide":
      if (!factor) return;
      raw = base / factor;
      break;
    case "multiply":
      raw = base * factor;
      break;
    case "percent":
      raw = (base * factor) / 100;
      break;
    case "discount":
      raw = (base * (100 - factor)) / 100;
      break;
  }
  const cents = Math.round(raw);
  return Number.isSafeInteger(cents) ? cents : undefined;
}

const moneyField = (text: string): Formula["base"] | undefined => {
  const key = fieldName(text).replace(/^(?:the |each |every )/, "");
  if (
    /^(?:deal|sales?|revenue|price|amount|value|deal (?:amount|price|value|size)|contract value|total contract value|acv|arr)$/.test(
      key,
    )
  )
    return "amount";
  if (/^(?:weighted|weighted value|weighted deal value|expected revenue)$/.test(key)) return "weighted";
  if (/^(?:sales )?commission$/.test(key)) return "commission";
  if (/^(?:deal )?costs?$/.test(key)) return "cost";
  if (/^(?:gross )?profit$/.test(key)) return "profit";
};

const hint = "Try “Calculate MRR as deal value / 12” or “Calculate tax as 5% of deal value”.";
function expression(s: Sales, text: string): Omit<Formula, "key"> {
  const clean = text
    .trim()
    .replace(/^(?:the )/i, "")
    .replace(/\s+(?:per|for each) deal$/i, "");
  const percentage = /^(.+?)%\s+of\s+(.+)$/i.exec(clean);
  const parts =
    /^(.+?)\s*(\+|[-−]|[×*\/÷]| plus | minus | less | times | divided by | multiplied by | over )\s*(.+)$/i.exec(
      clean,
    );
  const base = moneyField(percentage?.[2] ?? parts?.[1] ?? "");
  if (!base) throw new FluidError(hint);
  const symbol = fieldName(parts?.[2] ?? "*");
  const value = (percentage?.[1] ?? parts?.[3] ?? "").trim();
  const name = fieldName(value).replace(/%$/, "").trim();
  const percent = !!percentage || value.endsWith("%") || name === "probability";
  const operand: Formula["operand"] | undefined = /^\$?(?:\d{1,9}(?:\.\d{1,6})?|\.\d{1,6})$/.test(name)
    ? Number(name.replace(/^\$/, ""))
    : (moneyField(name) ??
      (name === "probability"
        ? "probability"
        : s.fields?.find(
            (f) =>
              f.type === "number" &&
              !formulaFor(s, f.key) &&
              fieldName(f.label).replace(/%$/, "").trim() === name,
          )?.key));
  if (operand === undefined) throw new FluidError("Use a number or a numeric deal field. " + hint);
  const operation: Formula["op"] = /^([÷/]|divided by|over)$/.test(symbol)
    ? "divide"
    : /^([+]|plus)$/.test(symbol)
      ? "add"
      : /^([-−]|minus|less)$/.test(symbol)
        ? "subtract"
        : "multiply";
  if (operation === "divide" && operand === 0) throw new FluidError("A divisor cannot be zero.");
  if (
    typeof operand === "string" &&
    !isFieldKey(operand) &&
    operand !== "probability" &&
    (percent || !["add", "subtract"].includes(operation))
  )
    throw new FluidError("Add or subtract money fields, or multiply and divide by a number.");
  if (percent && operation !== "multiply" && operation !== "subtract") throw new FluidError(hint);
  const op = percent ? (operation === "subtract" ? "discount" : "percent") : operation;
  return { base, op, operand };
}

export function setFormula(s: Sales, name: string, expressionText: string) {
  const label = name.trim().replace(/^["“]|["”]$/g, "");
  const calculation = expression(s, expressionText);
  const { base, operand } = calculation;
  if ((base === "commission" || operand === "commission") && s.rate == null)
    throw new FluidError("Set a commission rate first.");
  const existing = s.fields?.find((f) => fieldName(f.label) === fieldName(label));
  if (existing && !formulaFor(s, existing.key))
    throw new FluidError("That name already holds editable values. Choose a new calculation name.");
  const { key } = existing ?? addField(s, { type: "number", label });
  if ([base, operand].some((k) => k === "cost" || k === "profit")) s.costs = true;
  s.formulas = [...(s.formulas ?? []).filter((rule) => rule.key !== key), { key, ...calculation }];
}

export function formulaRequest(raw: string) {
  const discount =
    /^(?:add|apply|calculate|include|set|use) (?:an? |the )?(?:(\d+(?:\.\d+)?)\s*% (discount|tax|fee)|(discount|tax|fee) (?:of |at |to )?(\d+(?:\.\d+)?)\s*%)(?: field| column| per deal)?$/i.exec(
      raw,
    );
  if (discount) {
    const rate = Number(discount[1] ?? discount[4]);
    if (rate > 100) throw new FluidError("Use a percentage from 0 to 100.");
    const kind = (discount[2] ?? discount[3]).toLowerCase();
    return kind === "discount"
      ? { label: "After discount", expression: "Deal value minus " + rate + "%" }
      : { label: kind === "fee" ? "Fee" : "Tax", expression: rate + "% of deal value" };
  }
  if (
    /^(?:show|add|track|calculate|compute|include) (?:a |the )?(?:mrr|monthly recurring revenue)(?: (?:column|field))?$/i.test(
      raw,
    )
  )
    return { label: "MRR", expression: "Deal value / 12" };
  const match =
    /^(?:calculate|compute|track|define|set|add|create|change|update) (?:an? |the )?(?:(?:computed|calculated|formula) (?:field |column )?(?:called |named |for )?)?(.+?)(?: (?:field|column))?(?:\s*=\s*| (?:as|using|equal to|based on) )(.+)$/i.exec(
      raw,
    );
  if (
    !match ||
    !/(?:[+*/÷×−]| - | (?:plus|minus|over|less|times|multiplied by|divided by) |% of )/i.test(match[2])
  )
    return;
  const label = match[1].replace(/^(?:a |the )/i, "");
  return { label: label[0].toUpperCase() + label.slice(1), expression: match[2] };
}
