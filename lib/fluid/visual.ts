import { FluidError, MAX_PROMPT, validateEdit, type Design, type Edit } from "./design.ts";
import { setPartImage } from "./pictures.ts";
import { images, type ImageId } from "./images.ts";

type Field = "title" | "text" | "label" | "tag" | "meta" | "image" | "name";
export type Target = { id: string; row?: number; field?: Field };
export type Point = { x: number; y: number };
export type Pin = {
  key: number;
  id: string;
  points: Point[];
  note: string;
  field?: Target["field"];
  row?: number;
};
export function copyValue(design: Design, { id, row, field }: Target) {
  if (field === "name") return design.name;
  if (!field) return "";
  const part = design.parts.find((p) => p.id === id);
  const data = row === undefined ? part : part?.items[row];
  return data && field in data ? ((data[field as keyof typeof data] ?? "") as string) : "";
}

export function copyLimit({ row, field }: Target) {
  if (field === "text") return row === undefined ? 2400 : 900;
  if (field === "title" && row !== undefined) return 160;
  if (field === "label" || field === "tag") return 45;
  return field === "meta" ? 65 : 90;
}

export function changeCopy(design: Design, target: Target, raw: string) {
  const { field, row, id } = target;
  const value = raw.trim();
  const part = design.parts.find((p) => p.id === id);
  if (!field) throw new FluidError("Select a text or image field.");
  if (value.length > copyLimit(target)) throw new FluidError("That text is too long for this field.");
  if ((field === "title" || field === "name") && !value) throw new FluidError("Keep a title here.");
  if (field === "name") {
    design.name = value;
    return;
  }
  if (!part) throw new FluidError("Select a section.");
  const item = row === undefined ? undefined : part.items[row];
  if (row !== undefined && !item) throw new FluidError("Choose a row first.");
  const owner = item ?? part;
  if (field === "image") {
    if (value && !Object.hasOwn(images, value)) throw new FluidError("Choose an image from the library.");
    if (!item) setPartImage(part, value ? (value as ImageId) : undefined);
    else if (value) item.image = value as ImageId;
    else delete item.image;
  } else if (field === "title") owner.title = value;
  else if (field === "text") owner.text = value || undefined;
  else if (field === "label" && !item) part.label = value || undefined;
  else if (item && (field === "tag" || field === "meta")) item[field] = value || undefined;
  else throw new FluidError("Choose an editable field.");
}

// Direct edits never re-create or re-order rows. Always retain their identities,
// including when two different rows happen to contain exactly the same words.
export function visualEdit(prior: Design, edit: (design: Design) => void) {
  const design = structuredClone(prior);
  edit(design);
  return validateEdit(design, "page", undefined, prior);
}

export function relativePoint(
  x: number,
  y: number,
  box: { left: number; top: number; width: number; height: number },
): Point {
  const percent = (n: number) => Math.max(0, Math.min(100, Math.round(n * 1000) / 10));
  return {
    x: percent((x - box.left) / Math.max(1, box.width)),
    y: percent((y - box.top) / Math.max(1, box.height)),
  };
}
export function describePin(pin: Pin) {
  const [x, y] = (["x", "y"] as const).map((axis) => {
    const values = pin.points.map((point) => point[axis]);
    const low = Math.floor(Math.min(...values)),
      high = Math.ceil(Math.max(...values));
    return high - low < 3 ? low + "%" : low + "–" + high + "%";
  });
  // Only public field names and row positions cross the boundary. Notes,
  // typed widget values and drawing paths are intentionally absent.
  const where =
    pin.id + (pin.row === undefined ? "" : " row " + (pin.row + 1)) + (pin.field ? " " + pin.field : "");
  return where + " at " + x + " from the left, " + y + " from the top";
}
export function selectedPrompt(prompt: string, ids: string[], pin?: Pin) {
  const scope = ids.length > 1 ? "Edit only sections " + ids.join(", ") + ". " : "";
  // Comments stay local unless the visitor explicitly copies one into
  // the prompt. Only the bounds of a drawing are used for positioning.
  const area = pin ? "Focus on " + describePin(pin) + ". " : "";
  const request = scope + area + prompt.trim();
  if (request.length > MAX_PROMPT) throw new FluidError("Shorten the prompt to fit the selection.");
  return request;
}

// A multiple selection is a hard edit boundary. Validate again after
// merging, including references from buttons outside the selection.
export function restrictSelection(design: Design, edit: Edit, ids: string[]): Edit {
  if (ids.length < 2) return edit;
  const included = new Set(ids);
  const next = {
    ...design,
    parts: design.parts.flatMap((part) => {
      if (!included.has(part.id)) return [part];
      const changed = edit.design.parts.find((p) => p.id === part.id && p.kind === part.kind);
      return changed ? [changed] : [];
    }),
  };
  const result = validateEdit(next, "page", edit.note, design);
  if (JSON.stringify(result.design) === JSON.stringify(design))
    throw new FluidError("That edit was outside your selection. Select the whole page to change its theme.");
  return result;
}

export function toggleSelection(current: Target[], target: Target, multiple: boolean) {
  if (!multiple || target.id === "page") return [target];
  const parts = current.filter((p) => p.id !== "page");
  if (parts.some((t) => t.id === target.id)) {
    const kept = parts.filter((t) => t.id !== target.id);
    return kept.length ? kept : [{ id: "page" }];
  }
  return [...parts, target];
}
