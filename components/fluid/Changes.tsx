import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Design, Part } from "@/lib/fluid/design";
import { labelFor } from "@/lib/fluid/suggestions";

export type Change = { name: string; id: string; hint: string };
export function changesBetween(previous: Design, next: Design, focus: string) {
  const changes: Change[] = [];
  const old = new Map(previous.parts.map((p) => [p.id, p]));
  const current = new Map(next.parts.map((p) => [p.id, p]));
  function push(verb: string, part: Part) {
    const label = part.kind === "hero" ? "hero" : labelFor(part.kind);
    const sequence = part.id.split("-")[1] ?? "";
    const id = current.has(part.id) ? part.id : "page";
    const name = verb + " " + label + (sequence ? " " + sequence : "");
    changes.push({ name, id, hint: part.title });
  }
  for (const part of next.parts) {
    const before = old.get(part.id);
    if (!before) push("Added", part);
    else if (JSON.stringify(before) !== JSON.stringify(part)) push("Changed", part);
  }
  for (const part of previous.parts) if (!current.has(part.id)) push("Removed", part);
  // Compare surviving IDs only. Inserting a section doesn't move all its siblings.
  const was = previous.parts.filter((p) => current.has(p.id)).map((p) => p.id);
  const moved = next.parts.filter((p) => old.has(p.id)).filter((p, i) => p.id !== was[i]);
  if (moved.length) push("Moved", moved.find((p) => p.id === focus) ?? moved[0]);
  if (previous.name !== next.name) changes.push({ id: "page", name: "Renamed page", hint: next.name });
  if (JSON.stringify(previous.theme) !== JSON.stringify(next.theme))
    changes.push({ id: "page", name: "Changed style", hint: "Page style" });
  return changes.sort((a, b) => Number(b.id === focus) - Number(a.id === focus));
}
export default function Changes({ items, go }: { items: Change[]; go: (id: string) => void }) {
  const [all, setAll] = useState(false);
  return (
    <div role="group" aria-label="Latest changes" className="fluid-changes">
      {(all ? items : items.slice(0, 2)).map(({ name, id, hint }, i) => (
        <button type="button" key={i} title={hint} onClick={() => go(id)}>
          <span>{name}</span>
          <ArrowUpRight size={13} aria-hidden />
        </button>
      ))}
      {items.length > 2 && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Less" : "+" + (items.length - 2)}
        </button>
      )}
    </div>
  );
}
