import { contrast, mix, palette } from "../colors.ts";
import { preferredCover, type HeroLayout } from "../directions.ts";
import type { Design, Font, Part, Theme } from "../design.ts";
import { images } from "../images.ts";
import { seedFor } from "../palettes.ts";

function vivid(hex: string) {
  const [r, g, b] = [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
  return Math.max(r, g, b) - Math.min(r, g, b);
}

// In an unassigned two-colour brief such as charcoal and orange, keep
// the saturated colour for actions. An explicit background always wins.
export function strongPair(theme: Theme, a: string, b: string) {
  const [accent, neutral] = vivid(a) > vivid(b) ? [a, b] : [b, a];
  if (vivid(accent) < 123 || vivid(neutral) > 67) return false;
  const dark = contrast(neutral, "#ffffff") >= 4.5;
  theme.background = neutral;
  theme.ink = dark ? "#fffaf1" : "#181a21";
  theme.accent = accent;
  return true;
}

const artFirst =
  /\b(?:y2k|90'?s|nineties|web 1\.0|2000s|geo\s?cities|retro|pixel(?:ated)?|vaporwave|brutalis\w+|maximalist|zine|collage|photomontage|scrapbook|sticker|psychedelic|cyberpunk|cut[- ]?outs?|graphic poster)\b/i;
const material =
  /\b(?:grid (?:background|paper)|graph paper|pattern(?:ed)?|texture[ds]?|gingham|dots?|stripes?|weave|starfield|stars?|wallpaper|halftone|blueprint|scanlines?|grain[y]?|confetti)\b/i;
const requestedFrame =
  /\b(?:clip(?:ped)?|stair(?:case)?|shaped|mask(?:ed)?|arch(?:ed)?|circular|round|cut[- ]?out|framed|window|polaroid|porthole|collage|layered|tilted|torn|tunnel|stamp|badge|record|phone|device|abstract|[a-z]+ (?:hero|cover) layout) (?:hero|cover|image|photo(?:graph)?|picture|frame|crop|layout|opening|mask|effect)\b|\b(?:hero|cover|picture|photo|image) (?:as |in |with )?(?:a |an )?(?:circle|arch|stamp|badge|phone|window|mask|shape|staircase|cutout)\b/i;
const safe: HeroLayout[] = [
  "split",
  "reverse",
  "stack",
  "editorial",
  "banner",
  "panorama",
  "mast",
  "dispatch",
];
const pairs: Partial<Record<Font, Font>> = {
  tall: "heavy",
  script: "serif",
  hand: "book",
  bitmap: "grotesk",
  block: "heavy",
  stencil: "heavy",
  ornate: "editorial",
  pixel: "grotesk",
  soft: "outfit",
  swash: "serif",
  elite: "news",
  chunk: "outfit",
  mono: "grotesk",
  plex: "grotesk",
  rounded: "outfit",
  tech: "sora",
};

function opening(theme: Theme, hero: Part, prompt: string) {
  const art = hero.image!;
  const { width, height } = images[art];
  const choice = hero.settings.variant ?? preferredCover(theme.style, true);
  const key = seedFor(theme.style + art + prompt);
  if (/\b(?:reverse|right[- ]aligned text|image on the left)\b/i.test(prompt)) return "reverse";
  if (/\b(?:split (?:layout|hero|screen)|side.by.side)\b/i.test(prompt)) return "split";
  if (/\b(?:full[- ]bleed|edge[- ]to[- ]edge|text over|overlaid|background (?:image|photo))\b/i.test(prompt))
    return "cover";
  if (/\b(?:panoram\w*|wide (?:image|photo|hero)|stacked hero)\b/i.test(prompt)) return "stack";
  if (/\beditorial (?:hero|cover)\b/i.test(prompt)) return "editorial";
  if (width < height * 0.96) return (["split", "reverse", "dispatch"] as const)[key % 3];
  if (art === "oakride") return "stack";
  if (choice && safe.includes(choice as HeroLayout)) return choice as HeroLayout;
  if (theme.align === "center") return "banner";
  return safe[key % safe.length];
}

// This runs once, after the first structured plan. Persist actual choices
// rather than rewriting themes at render time or changing an older seed.
export function finishSite(design: Design, hero: Part, prompt: string) {
  const { theme } = design;
  const image = hero.image;
  const photo = !!image && !["nightwave", "disc"].includes(image) && !images[image].src.endsWith(".svg");
  const intentional =
    artFirst.test(prompt) ||
    requestedFrame.test(prompt) ||
    (!!hero.settings.variant && new RegExp("\\b" + hero.settings.variant + "\\b", "i").test(prompt));
  if (photo && !intentional) hero.settings.variant = opening(theme, hero, prompt);
  if (intentional || !photo) return;
  design.siteStyle = theme.style;
  if (!material.test(prompt)) theme.pattern = "plain";
  const [, , , heading, body, , radius] = palette(theme);
  const sharp = /\b(?:minimalist|architect\w*|swiss|square corners?|sharp|no (?:rounding|radius))\b/i.test(
    prompt,
  );
  if (theme.radius === undefined)
    theme.radius = sharp ? Math.min(4, radius) : Math.min(28, Math.max(14, radius));
  if (
    !/\b(?:font|typeface|typography|script|handwritten|monospaced?|condensed|stencil|italic|serif|slab|sans)\b/i.test(
      prompt,
    )
  ) {
    theme.body ??= (["sans", "outfit", "grotesk", "sora", "system", "book"] as Font[]).includes(body)
      ? body
      : "sans";
    theme.heading ??= image === "oakride" ? "serif" : (pairs[heading] ?? heading);
  }
  const nav = design.parts.find((p) => p.kind === "navbar");
  if (
    nav &&
    !nav.settings.variant &&
    !/\b(?:navigation|nav|navbar) (?:style|that|with)|\b(?:floating|pill|numbered|tabbed|toolbar) (?:navigation|nav|navbar)\b/i.test(
      prompt,
    )
  )
    nav.settings.variant = "bar";
  // An intense, unconstrained palette is calmer as an accent against paper.
  if (
    !/\b(?:background|color|colour|palette|paper|vibrant|saturated|bold|bright|neon|monochrome|dark|light)\b|#[0-9a-f]{3,6}\b/i.test(
      prompt,
    )
  ) {
    const [paper, ink] = palette(theme);
    const surface = theme.background ?? paper;
    if (vivid(surface) > 161 && contrast(surface, "#fffdf7") < 4.5) {
      theme.background = mix("#fffdf7", surface, 6);
      if (contrast(theme.background, theme.ink ?? ink) < 4.5) theme.ink = "#1e2422";
      theme.accent = surface;
    }
  }
}
