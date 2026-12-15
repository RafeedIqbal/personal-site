import type { Design, Part } from "./design.ts";

export type Feature = NonNullable<Part["settings"]["feature"]>;
export function destinations(design: Design) {
  return design.parts.filter(
    (p) =>
      !["hero", "sidebar", "navbar", "ticker", "footer", "links", "button"].includes(p.kind) &&
      (!!p.label || !["divider", "quote", "image"].includes(p.kind)),
  );
}

// Page order still controls navigation. A new section that was inserted
// above an existing call to action waits for an empty hero slot.
export function shortcuts(design: Design) {
  const ordered = destinations(design).sort(
    (a, b) => (a.settings.shortcutRank ?? 0) - (b.settings.shortcutRank ?? 0),
  );
  const links = ordered.slice(0, 2);
  const wall = ordered.find((item) => item.kind === "guestbook");
  if (design.theme.style === "orbital" && wall && !links.includes(wall) && !wall.settings.shortcutRank)
    links[1] = wall;
  return links;
}

export function sources(design: Design, type: Feature) {
  const kind = type === "event" ? "schedule" : "products";
  return design.parts.filter((p) => p.kind === kind && p.items.length);
}

// Multiple sources must never share their bookmarks or bag. Preserve a
// previously unambiguous choice, or let the creator pick a specific section.
export function featureSource(design: Design, type?: Feature) {
  if (!type) return;
  const all = sources(design, type);
  const hero = design.parts.find((p) => p.kind === "hero");
  const id = hero?.settings.feature === type && hero.settings.featureTarget;
  if (id) return all.find((part) => part.id === id);
  if (all.length === 1) return all[0];
}

export function preserveHeroLinks(design: Design, previous: Design) {
  const hero = design.parts.find((p) => p.kind === "hero");
  if (!hero || !previous.parts.some((p) => p.id === hero.id)) return;
  const known = new Set(previous.parts.map((p) => p.id));
  const existing = shortcuts(previous).filter((p) => design.parts.some((part) => part.id === p.id));
  const next = shortcuts(design);
  if (existing.some((p, i) => p.id !== next[i]?.id)) {
    const rank = 1 + Math.max(0, ...existing.map((p) => p.settings.shortcutRank ?? 0));
    for (const p of destinations(design)) {
      if (!known.has(p.id)) p.settings.shortcutRank = Math.min(rank, 999999);
    }
  }
  const settings = hero.settings;
  const { feature, featureTarget } = settings;
  if (!feature) return;
  const old = previous.parts.find((p) => p.id === hero.id)?.settings;
  const original = old?.feature === feature && featureSource(previous, feature);
  const from = featureTarget ?? (original ? original.id : undefined);
  if (!from) return;
  const candidates = sources(design, feature);
  if (!candidates.some((p) => p.id === from)) {
    // Removing a connected section never retargets the hero to an unrelated one.
    delete settings.feature;
    delete settings.featureTarget;
  } else if (candidates.length > 1) settings.featureTarget = from;
  else delete settings.featureTarget;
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
