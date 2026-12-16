import {
  FluidError,
  MAX_SECTIONS,
  single,
  validateEdit,
  type Design,
  type Edit,
  type Part,
} from "./design.ts";

export type Arrangement = "up" | "down" | "top" | "bottom" | "duplicate" | "remove";
export type SectionEdit = Arrangement | { patch: Pick<Part, "title" | "items" | "text" | "label"> };
const content = (part: Part) => part.kind !== "navbar" && part.kind !== "sidebar";

// The navigation bar and sidebar live in their own slots outside the reading order.
export function sectionLimits(design: Design, part: Part) {
  const body = design.parts.filter(content);
  const position = body.findIndex((p) => p.id === part.id);
  const linked = design.parts.find((p) => p.settings.destination === part.id);
  return {
    up: position <= 0,
    down: position < 0 || position === body.length - 1,
    duplicate: single.has(part.kind) || design.parts.length >= MAX_SECTIONS,
    remove: design.parts.length === 1 || !!linked,
    linked,
  };
}

export function editSection(prior: Design, id: string, change: SectionEdit): Edit {
  const design = structuredClone(prior);
  const index = design.parts.findIndex((p) => p.id === id);
  if (index < 0) throw new FluidError("Pick a section to edit it.");
  const part = design.parts[index];
  const limits = sectionLimits(design, part);
  let focus = id;
  if (typeof change === "object") {
    const { title, items, text, label } = change.patch;
    part.title = title.trim();
    part.items = structuredClone(items);
    if (text?.trim()) part.text = text.trim();
    else delete part.text;
    if (label?.trim()) part.label = label.trim();
    else delete part.label;
    if (!part.title) throw new FluidError("Keep a title for this section.");
    if (part.kind === "quote" && !part.text) throw new FluidError("Enter a quotation.");
  } else if (change === "duplicate") {
    if (limits.duplicate)
      throw new FluidError(
        single.has(part.kind)
          ? "This section can appear only once on a page."
          : `The page already has ${MAX_SECTIONS} sections.`,
      );
    const copy = structuredClone(part);
    const ids = new Set(design.parts.map((p) => p.id));
    let number = 2;
    while (ids.has(copy.kind + "-" + number)) number++;
    copy.id = copy.kind + "-" + number;
    design.parts.splice(index + 1, 0, copy);
    focus = copy.id;
  } else if (change === "remove") {
    if (limits.linked)
      throw new FluidError(
        "The button “" +
          limits.linked.title +
          "” leads here. Remove it or point it to another section first.",
      );
    if (limits.remove)
      throw new FluidError("That’s the last section. Use New design to start with a blank page.");
    design.parts.splice(index, 1);
    focus = "page";
  } else {
    if (!content(part)) throw new FluidError("The navigation bar and sidebar have dedicated positions.");
    const towardsStart = change === "up" || change === "top";
    if (towardsStart ? limits.up : limits.down)
      throw new FluidError("This section is already " + (towardsStart ? "first." : "last."));
    const body = design.parts.filter(content);
    const at = body.indexOf(part);
    const sibling =
      change === "top"
        ? body[0]
        : change === "bottom"
          ? body[body.length - 1]
          : body[at + (towardsStart ? -1 : 1)];
    const to = design.parts.indexOf(sibling);
    design.parts.splice(index, 1);
    design.parts.splice(to, 0, part);
  }
  if (JSON.stringify(design) === JSON.stringify(prior)) throw new FluidError("That’s already on the page.");
  return validateEdit(design, focus, undefined, prior);
}
