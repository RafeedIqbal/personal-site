// Loaded on first input. These functions do not contact providers or persist
// any data. The server uses the very same parser if this chunk is unavailable.
import { demo } from "@/lib/fluid/adapt";
import { directEdit } from "@/lib/fluid/edits";
import type { Design, Edit } from "@/lib/fluid/design";
import { taskScopeHint } from "@/lib/fluid/workspace";
import { alternateLooks } from "@/lib/fluid/server/looks";

export function tryLocal(prompt: string, design: Design | null, focus: string, id: string) {
  const result = directEdit(prompt, design, focus);
  if (!result) return null;
  return {
    ...result,
    looks:
      !design && !demo(prompt.toLowerCase().trim()) ? alternateLooks(result.design, prompt, id) : undefined,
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
    JSON.stringify(design) === JSON.stringify(edit.design)
  );
}

export function visualPreview(prompt: string, design: Design | null, focus: string) {
  const result = directEdit(prompt, design, focus);
  return result && !confirmsView(prompt, design, result) ? result.design : null;
}
