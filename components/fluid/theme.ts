import type { CSSProperties } from "react";
import type { Font, Part, Style, Theme } from "@/lib/fluid/design";

const faces: Record<Font, string> = {
  sans: '"DM Sans Variable", system-ui, sans-serif',
  grotesk: '"Space Grotesk Variable", system-ui, sans-serif',
  serif: '"Fraunces Variable", Georgia, serif',
  mono: '"Space Mono", monospace',
  heavy: '"Archivo Black", Impact, sans-serif',
  hand: "Caveat, cursive",
  pixel: 'VT323, "Space Mono", monospace',
  classic: "Georgia, serif",
  system: "system-ui, sans-serif",
};
type Palette = [
  paper: string,
  ink: string,
  accent: string,
  display: Font,
  body: Font,
  pattern: string,
  radius: number,
  width: number,
  spacing: number,
];
const palettes: Record<Style, Palette> = {
  studio: ["#fbfbfa", "#161e2a", "#2956dc", "grotesk", "sans", "plain", 16, 1240, 60],
  orbital: ["#1c114e", "#fff6b4", "#ff9bd7", "serif", "mono", "stars", 0, 1070, 40],
  coast: ["#f6f7f4", "#1b302e", "#235c59", "serif", "sans", "plain", 0, 1440, 80],
  index: ["#f3f4f3", "#171817", "#214edd", "grotesk", "sans", "plain", 0, 1480, 72],
  xerox: ["#f3f1e2", "#191915", "#af1726", "heavy", "mono", "paper", 0, 1210, 48],
  poster: ["#ffe433", "#331574", "#eb4c23", "heavy", "grotesk", "plain", 6, 1240, 54],
  journal: ["#faf9f6", "#212420", "#665a3b", "serif", "classic", "plain", 0, 1024, 64],
  kitchen: ["#fff9e9", "#263d2b", "#396445", "hand", "sans", "paper", 14, 1170, 56],
  signal: ["#10121c", "#f1f2ff", "#b6a4ff", "grotesk", "sans", "plain", 18, 1250, 28],
  night: ["#101923", "#e6f1f7", "#7bb5fc", "grotesk", "sans", "plain", 10, 1210, 60],
  garden: ["#e7efcf", "#18382e", "#286541", "serif", "sans", "plain", 32, 1220, 74],
  candy: ["#ffebf7", "#38185a", "#7134ba", "heavy", "sans", "dots", 30, 1250, 56],
};

function luminance(value: string) {
  const rgb = [1, 3, 5].map((offset) => {
    const v = parseInt(value.slice(offset, offset + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function visible(bg: string, requested: string) {
  const x = luminance(bg) + 0.05;
  const y = luminance(requested) + 0.05;
  if (Math.max(x, y) / Math.min(x, y) >= 4.5) return requested;
  return x > 0.1792 + 0.05 ? "#000000" : "#ffffff";
}

type Variables = CSSProperties & Record<`--${string}`, string | number | undefined>;
export function tokens(theme: Theme, part?: Part): Variables {
  const [paper, ink, accent, heading, body, , radius, width, spacing] = palettes[theme.style];
  const s = part?.settings;
  const isButton = part?.kind === "button";
  const bg = (!isButton ? s?.background : undefined) ?? theme.background ?? paper;
  const fg = visible(bg, s?.ink ?? theme.ink ?? ink);
  const primary = (isButton ? s?.background : undefined) ?? s?.accent ?? theme.accent ?? accent;
  const size = s?.size ? s.size + "px" : undefined;
  return {
    "--paper": bg,
    "--ink": fg,
    "--accent": primary,
    "--on-accent": visible(primary, (isButton ? s?.ink : undefined) ?? bg),
    "--strong": visible(bg, primary),
    "--heading": faces[s?.font ?? theme.heading ?? heading],
    "--copy": faces[s?.font ?? theme.body ?? body],
    "--radius": (s?.radius ?? theme.radius ?? radius) + "px",
    "--gap": (s?.spacing ?? theme.spacing ?? spacing) + "px",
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
    textAlign: s?.align,
    backgroundColor: isButton || (part && !s?.background) ? undefined : bg,
  };
}
export const pattern = (theme: Theme) => theme.pattern ?? palettes[theme.style][5];
