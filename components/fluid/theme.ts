import type { CSSProperties } from "react";
import type { Font, Part, Theme } from "@/lib/fluid/design";
import { palette, visible, surfaceColors } from "@/lib/fluid/colors";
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
  const primary = (isButton ? s?.background : undefined) ?? s?.accent ?? theme.accent ?? accent;
  const size = s?.size ? s.size + "px" : undefined;
  const scale: Partial<Record<Font, number>> = { hand: 1.2, pixel: 1.19, bitmap: 1.03 };
  return {
    ...surfaceColors(bg, fg, primary),
    "--heading-scale": scale[s?.font ?? theme.heading ?? heading] ?? 1,
    "--copy-scale": scale[s?.font ?? theme.body ?? body] ?? 1,
    "--paper": bg,
    "--ink": fg,
    "--accent": primary,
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
    "--ratio": { wide: "3/2", portrait: "4/5", square: "1", original: "auto" }[s?.crop ?? "wide"],
    "--body-size": (theme.size ?? (theme.style === "journal" ? 19 : 16)) + "px",
    fontFamily: "var(--copy)",
    color: fg,
    viewTransitionName: part ? "fd-" + part.id : undefined,
    backgroundColor: isButton || (part && !s?.background) ? undefined : bg,
  };
}
export const pattern = (theme: Theme) => theme.pattern ?? palette(theme)[5];
