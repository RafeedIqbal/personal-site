import type { Style } from "../design.ts";

// Metadata travels with search and validation. Keep example content and the
// interactive implementations in separate modules so opening Fluid stays cheap.
export const collections = {
  sales: "Sales & reporting",
  lab: "Creative coding",
  sound: "Sound studio",
  playroom: "Puzzles",
  time: "Planning & time",
  optics: "Photography",
  interface: "Navigation & inputs",
  letters: "Type & motion",
  retail: "Retail & services",
  stories: "Reading & publishing",
  community: "Community",
  plots: "Visualizations",
  travel: "Travel & fieldwork",
};
export type Collection = keyof typeof collections;
export function entry(
  group: Collection,
  label: string,
  aliases: string,
  guide: string,
  style: Style,
  modes: [string, string, string, ...string[]],
  rows = false,
) {
  return { group, label, aliases: aliases ? aliases.split("|") : [], guide, style, modes, rows };
}
