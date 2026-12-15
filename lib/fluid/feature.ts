import type { Design, Part } from "./design.ts";

export type Feature = NonNullable<Part["settings"]["feature"]>;
// Never merge unrelated inventories or schedules. An ambiguous companion
// stays hidden until there is just one unambiguous source again.
export function featureSource(design: Design, type?: Feature) {
  if (!type) return;
  const kind = type === "event" ? "schedule" : "products";
  const all = design.parts.filter((p) => p.kind === kind);
  if (all.length === 1 && all[0].items.length) return all[0];
}
export function featureRequest(prompt: string): Feature | "off" | undefined {
  const command =
    /^(show|add|display|feature|include|put|hide|remove) (?:the |a |our |my )?(next (?:ride|show|hike|outing|concert|class|event|meetup)|featured event|upcoming event|(?:shopping )?(?:bag|cart)(?: summary| preview)?|live (?:detail|preview)|hero detail)(?: (?:to|on|in|from|under|at) (?:the |my |our )?(?:hero(?: section)?|top|cover))?$/i.exec(
      prompt,
    );
  if (!command) return;
  const [, verb, what] = command;
  if (!/\b(?:hero|top|cover)\b/i.test(prompt)) return;
  if (/hide|remove/i.test(verb)) return "off";
  if (/bag|cart/i.test(what)) return "bag";
  if (/event|next/i.test(what)) return "event";
}
