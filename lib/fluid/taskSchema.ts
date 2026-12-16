import { z } from "./schema.ts";

// Only the structure of a task field can be part of a page or a snapshot.
// Values are owned by the mounted app. Fresh keys keep a recreated field
// independent of any older field with the same name in the undo stack.
export type FieldKey = `f${string}`;
export const isFieldKey = (v: unknown): v is FieldKey => typeof v === "string" && /^f[0-9a-f]{16}$/.test(v);
const fieldKey = z.custom<FieldKey>(isFieldKey);
export const fieldName = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
const label = z
  .string()
  .trim()
  .min(1)
  .max(36)
  .regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'’&()/+%-]*$/u);
const reserved =
  /^(?:title|task|day|date|due|due date|owner|person|assignee|status|stage|hours?|costs?|points?|story points?|time estimates?)$/i;
const sensitive =
  /(?:pass\s*(?:word|code|phrase)|\bpin\b|secret|token|api[ _-]*key|social security|\bssn\b|credit card|debit card|card number|security code|\bcvv\b|private key|routing number|bank account|recovery phrase|login code)/i;
export const fieldSchema = z
  .strictObject({
    key: fieldKey,
    label: label.refine((v) => !reserved.test(v) && !sensitive.test(v)),
    type: z.enum(["choice", "checkbox", "text", "number", "time", "date"]),
    options: z
      .array(label.refine((v) => fieldName(v) !== "unset" && !sensitive.test(v)))
      .min(2)
      .max(8)
      .optional(),
  })
  .refine(
    ({ type, options }) =>
      (type === "choice") === !!options &&
      (!options || new Set(options.map(fieldName)).size === options.length),
  );
export type TaskColumn = z.infer<typeof fieldSchema>;
const builtin = z.enum(["title", "owner", "day", "status", "hours", "points", "cost"]);
export const taskSettings = {
  fields: z.array(fieldSchema).min(1).max(6).optional(),
  order: z.strictObject({ by: z.union([builtin, fieldKey]), desc: z.boolean() }).optional(),
  grouping: z.union([z.enum(["owner", "status"]), fieldKey]).optional(),
  breakdown: z.union([z.enum(["day", "owner", "status"]), fieldKey]).optional(),
};
export type TaskOrder = z.infer<typeof taskSettings.order>;
export const canGroup = (field: TaskColumn) => field.type === "choice" || field.type === "checkbox";
export function validTaskSettings({
  fields = [],
  grouping,
  breakdown,
  order,
}: {
  fields?: TaskColumn[];
  grouping?: string;
  breakdown?: string;
  order?: TaskOrder;
}) {
  const keys = new Set(fields.map((f) => f.key));
  const labels = new Set(fields.map((f) => fieldName(f.label)));
  if (keys.size !== fields.length || labels.size !== fields.length) return false;
  if (isFieldKey(order?.by) && !keys.has(order.by)) return false;
  return [grouping, breakdown].every(
    (group) => !isFieldKey(group) || fields.some((f) => f.key === group && canGroup(f)),
  );
}
