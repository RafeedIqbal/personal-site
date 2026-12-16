import type { CSSProperties } from "react";
import { hasEdition } from "@/lib/fluid/directions";
import type { Design, Font, Part, Theme } from "@/lib/fluid/design";
import { contrast, mix, palette, readableTheme, visible, visibleAccent, surfaceColors } from "@/lib/fluid/colors";
export { visible } from "@/lib/fluid/colors";

export const faces: Record<Font, string> = {
  tall: '"Bebas Neue", Impact, sans-serif',
  condensed: '"Barlow Condensed",Impact,sans-serif',
  wide: '"Unbounded Variable", sans-serif',
  outfit: '"Outfit Variable", sans-serif',
  rounded: "Righteous, sans-serif",
  editorial: '"DM Serif Display", Georgia, serif',
  fine: '"Cormorant Garamond Variable", Georgia, serif',
  book: '"Lora Variable", Georgia, serif',
  plex: '"IBM Plex Mono",monospace',
  bitmap: "Silkscreen,monospace",
  block: "Bungee,Impact,sans-serif",
  script: "Pacifico,cursive",
  sans: '"DM Sans Variable", system-ui, sans-serif',
  grotesk: '"Space Grotesk Variable", system-ui, sans-serif',
  serif: '"Fraunces Variable", Georgia, serif',
  mono: '"Space Mono", monospace',
  heavy: '"Archivo Black", Impact, sans-serif',
  hand: "Caveat, cursive",
  pixel: 'VT323, "Space Mono", monospace',
  classic: "Georgia, serif",
  system: "system-ui, sans-serif",
  syne: '"Syne Variable", sans-serif',
  news: '"Newsreader Variable", Georgia, serif',
  tech: '"Chakra Petch", sans-serif',
  chunk: '"Rowdies", sans-serif',
  ornate: '"Yeseva One", Georgia, serif',
  bodoni: '"Bodoni Moda Variable", Georgia, serif',
  stencil: '"Black Ops One", sans-serif',
  swash: '"Shrikhand", Georgia, serif',
  elite: '"Special Elite", monospace',
  soft: '"Fredoka Variable", sans-serif',
  sora: '"Sora Variable", sans-serif',
  alegreya: '"Alegreya Sans", sans-serif',
};
type Variables = CSSProperties & Record<`--${string}`, string | number | undefined>;
export function tokens(theme: Theme, part?: Part): Variables {
  const [paper, ink, accent, heading, body, , radius, width, spacing] = palette(theme);
  const s = part?.settings;
  const isButton = part?.kind === "button";
  const bg = (!isButton ? s?.background : undefined) ?? theme.background ?? paper;
  const fg = visible(bg, s?.ink ?? theme.ink ?? ink);
  const primary =
    (isButton ? s?.background : undefined) ?? visibleAccent(bg, fg, s?.accent ?? theme.accent ?? accent);
  // A dark primary can disappear against a photograph. Use the first
  // brand colour that stands clear of the shaded area behind the links.
  const cover =
    part?.kind === "hero" ? [primary, bg, fg, "#ffffff"].find((c) => contrast("#293044", c) >= 3) : undefined;
  const size = s?.size ? s.size + "px" : undefined;
  const scale: Partial<Record<Font, number>> = { hand: 1.2, pixel: 1.19, bitmap: 1.03 };
  return {
    ...surfaceColors(bg, fg, primary),
    "--heading-ink":
      !s?.ink && theme.headingColor && contrast(bg, theme.headingColor) >= 4.5 ? theme.headingColor : fg,
    "--heading-scale": scale[s?.font ?? theme.heading ?? heading] ?? 1,
    "--copy-scale": scale[s?.font ?? theme.body ?? body] ?? 1,
    "--paper": bg,
    "--card": contrast(bg,"#ffffff") < contrast(bg,"#000000") ? mix(bg,"#ffffff",68) : mix(bg,"#ffffff",7),
    "--detail": contrast(primary,fg)<1.6 ? (contrast(bg,"#ffffff")<3?"#db853a":"#ffbf69") : primary,
    "--ink": fg,
    "--accent": primary,
    "--photo-action": cover,
    "--on-photo-action": cover ? visible(cover, cover === bg ? fg : bg) : undefined,
    "--on-accent": visible(primary, (isButton ? s?.ink : undefined) ?? bg),
    "--heading": faces[s?.font ?? theme.heading ?? heading],
    "--copy": faces[s?.font ?? theme.body ?? body],
    "--radius": (s?.radius ?? theme.radius ?? radius) + "px",
    "--gap":
      (s?.spacing ??
        (theme.spacing ?? spacing) * (s?.density === "compact" ? 0.5 : s?.density === "roomy" ? 1.4 : 1)) +
      "px",
    "--limit": ((!isButton ? s?.width : undefined) ?? theme.width ?? width) + "px",
    "--rail": (s?.width ?? 244) + "px",
    "--height": s?.height ? s.height + "px" : undefined,
    "--local-size": size,
    "--cols": s?.columns ?? (part?.items.length === 4 ? 4 : 3),
    "--phone-cols": s?.mobile ?? 1,
    "--crop-x": s?.focalX !== undefined ? s.focalX + "%" : undefined,
    "--crop-y": s?.focalY !== undefined ? s.focalY + "%" : undefined,
    "--ratio": { wide: "3/2", portrait: "4/5", square: "1", original: "auto" }[s?.crop ?? "wide"],
    "--body-size": (theme.size ?? (theme.style === "journal" ? 19 : 16)) + "px",
    fontFamily: "var(--copy)",
    color: fg,
    backgroundColor: isButton || (part && !s?.background) ? undefined : bg,
  };
}
// Only the canvas section owns the transition name. Other surfaces
// reuse its theme (including the editor shell around a standalone CRM).
export function sectionTokens(theme: Theme, part: Part): Variables {
  return { ...tokens(theme, part), viewTransitionName: "fd-" + part.id };
}
export const pattern = (theme: Theme) => theme.pattern ?? palette(theme)[5];

// Derive section colours at paint time. An explicit section style, a
// palette remix or a return to an older design always takes precedence.
export function sectionSurface(design: Design, part: Part): Part | undefined {
  const { theme, parts } = design;
  const { settings } = part;
  if (
    !hasEdition(design) ||
    settings.background ||
    settings.accent ||
    settings.ink ||
    !parts.some((p) => p.kind === "hero") ||
    parts.length < 3
  )
    return;
  const { background, ink } = readableTheme(theme);
  const primary = theme.accent ?? palette(theme)[2];
  const index = parts.indexOf(part);
  if (part.kind === "footer") {
    // The footer belongs to the brand. Inserting a graph or moving a
    // section above it must not swap its foreground and background.
    const accent = contrast(ink, primary) >= 3 ? primary : background;
    return { ...part, settings: { ...settings, background: ink, ink: background, accent } };
  }
  const afterHero = parts[index - 1]?.kind === "hero";
  const closing = ["faq", "form", "reviews", "testimonials", "guestbook", "quote", "pricing"];
  const anchor =
    parts.find((p) => closing.includes(p.kind)) ??
    parts.find((p) => ["poll", "playlist", "schedule", "team", "hours", "calendar"].includes(p.kind));
  const deep =
    (parts.length >= 4 && part === anchor) ||
    (["faq", "form", "reviews", "testimonials", "guestbook", "quote", "pricing"].includes(part.kind) &&
      !["faq", "form", "reviews", "testimonials", "guestbook", "quote", "pricing"].includes(
        parts[index - 1]?.kind,
      ));
  const light =
    [
      "schedule",
      "hours",
      "menu",
      "team",
      "gallery",
      "calendar",
      "poll",
      "products",
      "playlist",
      "stats",
      "table",
      "cards",
      "timeline",
    ].includes(part.kind) &&
    (afterHero ||
      parts
        .slice(0, index)
        .filter((item) => !["histogram", "trend", "scatter", "radar", "donut"].includes(item.kind)).length %
        2 ===
        0);
  if (!deep && !light) return;
  const inverse = deep && !["orbital", "vapor", "y2k", "arcade"].includes(theme.style);
  const base = contrast(background, "#ffffff") < contrast(background, "#000000") ? "#ffffff" : "#000000";
  const bright = contrast(background, base) < 1.15;
  const paint = inverse
    ? ink
    : bright
      ? mix(background, primary, deep ? 16 : 7)
      : mix(background, base, deep ? 25 : 12);
  // Keep text readable on midtones. The primary must also work as a
  // chart stroke or border against this surface.
  const lettering = inverse ? background : visible(paint, ink);
  const accent = contrast(paint, primary) >= 3 ? primary : lettering;
  return { ...part, settings: { ...settings, background: paint, ink: lettering, accent } };
}
