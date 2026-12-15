// Loaded on first input. These functions do not contact providers or persist
// any data. The server uses the very same parser if this chunk is unavailable.
import { demo } from "@/lib/fluid/adapt";
import { directEdit } from "@/lib/fluid/edits";
import type { Design } from "@/lib/fluid/design";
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
export function visualPreview(prompt: string, design: Design | null, focus: string) {
  return directEdit(prompt, design, focus)?.design ?? null;
}
