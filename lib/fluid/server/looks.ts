import { readDesign, type Design, type Theme } from "../design.ts";
import { palette, readableTheme } from "../colors.ts";
import { colorIdea, styleColors, themeCandidates } from "./brief.ts";

// Three art directions share one set of content. Returning the two small
// alternatives avoids sending the full page twice or running another model.
export function alternateLooks(design: Design, prompt: string, variation: string) {
  const original = palette(design.theme);
  const alternatives: Theme[] = [];
  const used = new Set([design.theme.background ?? original[0]]);
  for (const style of themeCandidates(prompt, design)) {
    if (style === design.theme.style) continue;
    const theme: Theme = {
      style,
      align: design.theme.align,
      mobilealign: design.theme.mobilealign,
      motion: design.theme.motion,
    };
    let choice = colorIdea(prompt, variation + style) ?? styleColors(prompt, style, variation);
    if (!choice) {
      theme.background = design.theme.background ?? original[0];
      theme.ink = design.theme.ink ?? original[1];
      theme.accent = design.theme.accent ?? original[2];
    } else {
      for (let i = 0; i < 20 && choice && used.has(choice.colors[0]); i++)
        choice = colorIdea(prompt, variation + style + i);
      if (choice && !used.has(choice.colors[0])) [theme.background, theme.ink, theme.accent] = choice.colors;
    }
    const { background, ink } = readableTheme(theme);
    theme.ink = ink;
    used.add(background);
    if (readDesign({ ...design, theme })) alternatives.push(theme);
    if (alternatives.length === 2) break;
  }
  return alternatives;
}
