// Loaded on first input. These functions do not contact providers or persist
// any data. The server uses the very same parser if this chunk is unavailable.
import { resetSalesScope, salesAction } from "@/lib/fluid/sales/actions";
import { demo } from "@/lib/fluid/adapt";
import { directEdit } from "@/lib/fluid/edits";
import type { Design, Edit } from "@/lib/fluid/design";
import { taskScopeHint } from "@/lib/fluid/workspace";
import { alternateLooks } from "@/lib/fluid/server/looks";

export function tryLocal(prompt: string, design: Design | null, focus: string, id: string) {
  const result = directEdit(prompt, design, focus, id);
  if (!result) return null;
  return {
    ...result,
    looks:
      !design && result.design.parts[0]?.kind !== "crm" && !demo(prompt.toLowerCase().trim())
        ? alternateLooks(result.design, prompt, id)
        : undefined,
    usage: { route: "direct" as const, calls: [] },
  };
}

// Annotations add model context, but should not turn a known local
// command into a paid request. Resolve every target before committing.
export function trySelection(prompt: string, design: Design, ids: string[], id: string) {
  if (!ids.length || ids.includes("page")) return null;
  let current = design;
  const notes = new Set<string>();
  for (const target of ids) {
    const result = directEdit(prompt, current, target, id);
    if (!result || result.focus !== target) return null;
    current = result.design;
    if (result.note) notes.add(result.note);
  }
  return {
    design: current,
    focus: ids.length === 1 ? ids[0] : "page",
    note: [...notes].join(" "),
    looks: undefined,
    usage: { route: "direct" as const, calls: [] },
  };
}

// A view can already be active, especially on a generated page. Repeating
// it can locate the section without creating an undo point. A scope change
// can still clear a private search even if the saved design is identical.
export function confirmsView(
  prompt: string,
  design: Design | null,
  edit: Edit,
): edit is Edit & { note: string } {
  return !!(
    design &&
    edit.note &&
    !taskScopeHint(prompt) &&
    !resetSalesScope(prompt) &&
    JSON.stringify(design) === JSON.stringify(edit.design)
  );
}

export function visualPreview(prompt: string, design: Design | null, focus: string) {
  // A private sales query can also resemble a layout command. Previewing
  // the layout alone would hide the query's actual result and temporarily
  // disable view changes when the visitor presses Enter.
  const active = design?.parts.find((p) => p.id === focus);
  const crm = active?.kind === "crm" ? active : design?.parts.find((p) => p.kind === "crm");
  if (crm && active?.kind !== "workspace" && salesAction(prompt, crm.settings.sales)) return null;
  const result = directEdit(prompt, design, focus);
  return result && !confirmsView(prompt, design, result) ? result.design : null;
}
