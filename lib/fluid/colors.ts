import type { Theme } from "./design.ts";
import { direction, originalPalettes } from "./directions.ts";

export function palette(theme: Theme) {
  return direction(theme.style)?.palette ?? originalPalettes[theme.style as keyof typeof originalPalettes];
}
function luminance(value: string) {
  const rgb = [1, 3, 5].map((offset) => {
    const v = parseInt(value.slice(offset, offset + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
export function contrast(a: string, b: string) {
  const x = luminance(a) + 0.05;
  const y = luminance(b) + 0.05;
  return Math.max(x, y) / Math.min(x, y);
}
export function visible(bg: string, requested: string) {
  if (contrast(bg, requested) >= 4.5) return requested;
  return contrast(bg, "#000000") > contrast(bg, "#ffffff") ? "#000000" : "#ffffff";
}
export function readableTheme(theme: Theme) {
  const [paper, ink] = palette(theme);
  const background = theme.background ?? paper;
  const requested = theme.ink ?? ink;
  return { background, ink: visible(background, requested), requested };
}

export function darkMode(theme: Theme) {
  const { background, ink } = readableTheme(theme);
  return luminance(background) < luminance(ink);
}

// Keep the actual brand pair, including a visitor’s palette. Reversing the
// readable pair maintains contrast, and switching back restores the page
// without touching its composition, pattern, or section-level overrides.
export function setColorMode(theme: Theme, dark: boolean) {
  if (darkMode(theme) === dark) return;
  const { background, ink } = readableTheme(theme);
  const [paper, text] = palette(theme);
  if (ink === paper) delete theme.background;
  else theme.background = ink;
  if (background === text) delete theme.ink;
  else theme.ink = background;
}

// Resolve in sRGB so the contrast check covers the actual mixed color.
export function mix(background: string, ink: string, amount: number) {
  const rgb = [1, 3, 5].map((offset) => {
    const a = parseInt(background.slice(offset, offset + 2), 16);
    const b = parseInt(ink.slice(offset, offset + 2), 16);
    return Math.round(a + ((b - a) * amount) / 100)
      .toString(16)
      .padStart(2, "0");
  });
  return "#" + rgb.join("");
}

// A brand color chosen on light paper can almost disappear in dark mode.
// Tone it only at paint time so the original swatch survives a round trip.
// Text that uses the accent goes through the stricter --strong check below.
export function visibleAccent(background: string, ink: string, accent: string) {
  if (contrast(background, accent) >= 3) return accent;
  for (let n = 5; n < 100; n += 5) {
    const tone = mix(accent, ink, n);
    if (contrast(background, tone) >= 3.5) return tone;
  }
  return ink;
}

// A readable page can still have unreadable cards, especially near middle gray.
// In that case tint away from the text instead of toward it.
function panel(background: string, ink: string, color: string, amount: number) {
  const tone = mix(background, color, amount);
  if (contrast(tone, ink) >= 4.5) return tone;
  return mix(background, luminance(ink) < luminance(background) ? "#ffffff" : "#000000", amount);
}
function tint(surfaces: string[], ink: string, amount: number, minimum: number) {
  for (let i = amount; i < 100; i += 4) {
    const tone = mix(surfaces[0], ink, i);
    if (surfaces.every((bg) => contrast(tone, bg) >= minimum)) return tone;
  }
  return ink;
}
export function surfaceColors(background: string, ink: string, primary: string) {
  const inverse = contrast(ink, primary) >= 3 ? primary : background;
  const soft = panel(background, ink, ink, 6);
  const wash = panel(background, ink, primary, 13);
  const surfaces = [background, soft, wash];
  const strong = visible(background, primary);
  return {
    "--soft": soft,
    "--wash": wash,
    "--strong": surfaces.every((bg) => contrast(strong, bg) >= 4.5) ? strong : ink,
    "--muted": tint(surfaces, ink, 76, 4.5),
    "--field": tint(surfaces, ink, 45, 3),
    "--accent-inv": inverse,
    "--on-accent-inv": visible(inverse, ink),
    "--strong-inv": visible(ink, primary),
  };
}
