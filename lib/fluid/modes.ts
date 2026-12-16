import { FluidError, variants, type Design, type Kind, type Part } from "./design.ts";
import { compositions, isComposition } from "./compositions.ts";
import { hasEdition, preferredCover, direction } from "./directions.ts";

// Each entry is a named rendering of the same data. Hero compositions have
// their own gallery. They never contribute to the component variant count.
export const modesFor = (kind: Kind): string[] => (variants as Partial<Record<Kind, string[]>>)[kind] ?? [];

// Preserve the positions of existing thumbnails when extending the catalog.
export const modeGallery = [...Object.keys(variants).filter((k) => k !== "hero" && k !== "crm"), "crm"]
  .flatMap((k) => modesFor(k as Kind).map((mode) => ({ kind: k as Kind, mode })));

export function currentMode(design: Design, part: Part) {
  if (part.settings.variant) return part.settings.variant;
  const style = design.theme.style;
  const look = direction(style);
  if (part.kind === "hero" && part.image === "nightwave" && style === "orbital") return "split";
  if (part.kind === "hero")
    return (
      preferredCover(style, hasEdition(design)) ??
      (style === "coast" || style === "index"
        ? "stack"
        : style === "orbital" || !part.image
          ? "center"
          : "split")
    );
  if (style === "index" && ["navbar", "sidebar", "links"].includes(part.kind)) return "numbered";
  if (part.kind === "navbar") return look?.nav ?? (style === "orbital" ? "toolbar" : "bar");
  return modesFor(part.kind)[0];
}

export function modeLabel(mode: string, kind?: Kind) {
  if (kind === "hero" && isComposition(mode)) return compositions[mode].label;
  const names: Record<string, string> = {
    splitband: "Split band",
    dropcap: "Drop cap",
    fullscreen: "Full screen",
    followups: "Follow-ups",
    drilldown: "Drill down",
  };
  return names[mode] ?? mode[0].toUpperCase() + mode.slice(1);
}
// Keep old compact identifiers usable in saved prompts alongside descriptive labels.
export function resolveMode(kind: Kind, term: string) {
  const choices = modesFor(kind);
  if (choices.includes(term)) return term;
  return choices.find((id) => modeLabel(id, kind).toLowerCase() === term);
}

export function canShow(design: Design | null, part: Part | undefined, mode: string) {
  return (
    mode !== "jump" ||
    !!design?.parts.some((p) => p !== part && !["button", "sidebar", "navbar"].includes(p.kind))
  );
}

export function setMode(design: Design, part: Part, mode: string) {
  if (!modesFor(part.kind).includes(mode))
    throw new FluidError("Choose an available variant for this section.");
  if (part.kind === "button") {
    if (mode === "jump") {
      const target = design.parts.find((p) => !["button", "navbar", "sidebar"].includes(p.kind));
      if (!target) throw new FluidError("Add another section for this button to link to.");
      part.settings.destination ??= target.id;
    } else {
      delete part.settings.destination;
      part.text ||= "Thanks for stopping by.";
    }
  }
  part.settings.variant = mode;
  return part;
}
