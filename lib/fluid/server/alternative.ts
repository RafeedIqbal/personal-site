import {
  belongsToWorkspace,
  starterBrief,
  nameStarter,
  applicationExample,
  communityExample,
} from "./starter.ts";
import { insert } from "../catalog.ts";
import { MAX_SECTIONS, validateEdit, type Kind } from "../design.ts";
import { colorNames, configure, hex, mentions } from "../edits.ts";
import { sites } from "../examples.ts";
import { applyPalette } from "../palettes.ts";
import { couponCode } from "../price.ts";
import { showcase } from "../showcase.ts";
import { colorIdea, componentBrief, namedDirection, themeCandidates } from "./brief.ts";

// For a new site only. The failed plan never crosses this boundary. Match
// a curated example to the subject and controls in the visitor's request.
export function closestStarter(prompt: string, variation = "") {
  const { subject, name } = starterBrief(prompt);
  const text = componentBrief(subject).toLowerCase();
  const omitted = new Set<Kind>();
  const requested = new Set<Kind>();
  for (const { kind, index } of mentions(text)) {
    const negative =
      /\b(?:no|without|omit|exclude|skip|(?:do not|don['’]t) (?:add|include|use|show)) (?:a |an |the |any )?$/.test(
        text.slice(0, index),
      );
    (negative ? omitted : requested).add(kind);
  }
  const words = new Set(text.match(/[\p{L}\p{N}]{4,}/gu));
  const choices = themeCandidates(subject, null, variation);
  const ranked = choices.map((key, index) => {
    const [name, , description, ...parts] = sites[key];
    const matches = parts.filter((kind) => requested.has(kind)).length;
    const terms = new Set((name + " " + description).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu));
    const overlap = [...terms].filter((word) => words.has(word)).length;
    return { key, score: matches * 6 + overlap * 2 - index };
  });
  const app = communityExample(text) ?? applicationExample(text);
  const page = nameStarter(app ?? showcase(ranked.sort((a, b) => b.score - a.score)[0].key), name);
  page.theme.style = namedDirection(subject) ?? page.theme.style;
  const swatch = colorIdea(subject, variation);
  const named = text
    .match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|\b[a-z]+\b/g)
    ?.find((token) => token.startsWith("#") || Object.hasOwn(colorNames, token));
  if (named) page.theme.background = hex(named);
  else if (swatch) applyPalette(page.theme, swatch);
  page.parts = page.parts.filter((p) => !omitted.has(p.kind));
  for (const kind of requested) {
    if (app?.parts.some((p) => p.kind === "workspace") && belongsToWorkspace(kind, text)) continue;
    if (page.parts.length >= MAX_SECTIONS) break;
    if (!omitted.has(kind) && !page.parts.some((p) => p.kind === kind)) insert(page, kind);
  }
  for (const part of page.parts) {
    if (requested.has(part.kind)) configure(part, text);
    if (part.kind === "coupon" && requested.has("coupon")) {
      const code = couponCode(prompt);
      if (/^[a-z0-9_-]{2,32}$/i.test(code) && code !== prompt.trim()) part.text = code;
      const percent = /\b([1-9]\d?|100)\s*%\s*off\b/i.exec(prompt)?.[1];
      if (percent) part.title = "Save " + percent + "%";
    }
  }
  return validateEdit(
    page,
    "page",
    "I couldn’t verify the generated page, so I adapted a built-in example. You can edit it here.",
  );
}
