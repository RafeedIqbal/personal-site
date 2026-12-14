import { kinds, type Kind } from "./design.ts";
import { elements, extraKinds } from "./elements.ts";

// Resolve collisions once, before the parser, search and prompt suggestions
// read the names. A component's canonical ID takes priority over an alias.
export const aliases = new Map<string, Kind>(
  Object.entries<Kind>({
    "nav bar": "navbar",
    "navigation bar": "navbar",
    nav: "navbar",
    header: "navbar",
    navigation: "navbar",
    "side bar": "sidebar",
    "side panel": "sidebar",
    "side menu": "sidebar",
    "guest book": "guestbook",
    "message wall": "guestbook",
    wall: "guestbook",
    "photo gallery": "gallery",
    "image gallery": "gallery",
    carousel: "gallery",
    slider: "gallery",
    photos: "gallery",
    photoset: "gallery",
    "hero section": "hero",
    "hero banner": "hero",
    intro: "hero",
    banner: "hero",
    about: "article",
    bio: "article",
    paragraph: "article",
    text: "article",
    "contact form": "form",
    contact: "form",
    newsletter: "form",
    "signup form": "form",
    "booking form": "form",
    "pricing table": "pricing",
    "pricing plans": "pricing",
    prices: "pricing",
    events: "schedule",
    "event schedule": "schedule",
    "event calendar": "schedule",
    chart: "dashboard",
    statistics: "stats",
    "to do list": "tasks",
    todo: "tasks",
    "task list": "tasks",
    checklist: "tasks",
    "music player": "playlist",
    player: "playlist",
    mixtape: "playlist",
    projects: "cards",
    card: "cards",
    "project cards": "cards",
    grid: "cards",
    recipes: "cards",
    "faq section": "faq",
    accordion: "faq",
    questions: "faq",
    "countdown timer": "countdown",
    photo: "image",
    picture: "image",
    "announcement bar": "ticker",
    "news ticker": "ticker",
    marquee: "ticker",
    sections: "links",
  }),
);
for (const key of extraKinds) {
  const { label, aliases: names } = elements[key];
  for (const name of [label, ...names]) aliases.set(name.toLowerCase(), key);
}
aliases.set("section links", "links");
for (const kind of kinds) aliases.set(kind, kind);

const terms = new Map<Kind, string[]>();
for (const [name, key] of aliases) {
  const names = terms.get(key) ?? [];
  names.push(name);
  terms.set(key, names);
}
export function termsFor(kind: Kind): readonly string[] {
  return terms.get(kind) ?? [];
}
