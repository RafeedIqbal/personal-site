import type { Theme } from "./design.ts";

function colors(label: string, paper: string, ink: string, accent: string) {
  return { label, colors: ["#" + paper, "#" + ink, "#" + accent] as const };
}

// These swatches are independent of typography and composition. Only the
// three resolved colors are saved. Editing this collection can't recolor a seed.
export const families = {
  quiet: [
    colors("Moonstone", "e1e6f1", "242544", "495aaa"),
    colors("Frosted glass", "e6f7fa", "0a3950", "a13a60"),
    colors("Porcelain", "f4f6fb", "10162f", "0741c5"),
    colors("Rice paper", "f9f8f0", "1a322f", "b43020"),
    colors("Pencil lead", "deddd7", "1e2022", "3e4277"),
    colors("Silver sea", "bacbc9", "0b2026", "2b4f5e"),
  ],
  green: [
    colors("Juniper", "113c3c", "edfff8", "d0ec79"),
    colors("Tea garden", "c6d6a5", "183325", "943e2d"),
    colors("Mint milk", "c6f5de", "093f36", "2251af"),
    colors("Rainforest", "123f29", "eff9d4", "ffb763"),
    colors("Lichen", "e3efaa", "27391f", "116339"),
    colors("Blue spruce", "203c4c", "defff2", "86e2bd"),
  ],
  warm: [
    colors("Burnt sugar", "4a221c", "fff0cc", "ffaa56"),
    colors("Vermilion", "b42318", "fff5e2", "ffff76"),
    colors("Tangerine", "ff995d", "3c1609", "652f6d"),
    colors("Rose clay", "e8ad9b", "361518", "923427"),
    colors("Port wine", "581632", "f7ecd2", "ffc2a4"),
    colors("Saffron", "ffcf5e", "381d15", "94262a"),
  ],
  soft: [
    colors("Mallow", "efd7fd", "42264e", "77297c"),
    colors("Sorbet", "ffd3d4", "532529", "b51a35"),
    colors("Pool day", "bdeeff", "163258", "2452c0"),
    colors("Honeydew", "e6f4ca", "29392a", "4b6e1a"),
    colors("Peach ice", "ffdbb9", "602c39", "961e50"),
    colors("Blue bell", "ced3ff", "261956", "4022ad"),
  ],
  vivid: [
    colors("Papaya", "ff7352", "201311", "fff39d"),
    colors("Ultramarine", "1735bf", "fffded", "fada4d"),
    colors("Electric lilac", "bcb4ff", "1c143e", "b21827"),
    colors("Lemon fizz", "fff255", "211b33", "ec4d20"),
    colors("Raspberry jam", "ad0a4e", "fff6ee", "ffeb70"),
    colors("Laser mint", "46f3c9", "092933", "722cb3"),
  ],
  neon: [
    colors("Laser tag", "1f0b50", "f8e7ff", "d3ff4e"),
    colors("Dance floor", "44102d", "fff0cd", "fb8bd0"),
    colors("Hotline", "0a211f", "e9fdf0", "30f7b7"),
    colors("Grape soda", "391363", "ffe5fe", "4beaf6"),
    colors("Blue screen", "091b6a", "fffebf", "ff8876"),
    colors("Night drive", "071014", "d9f8fc", "ff7c39"),
  ],
  dark: [
    colors("Blackberry", "220f22", "fae5f6", "ec9cce"),
    colors("Graphite", "202226", "f3f5fa", "e3e4ed"),
    colors("Rain at midnight", "0e2739", "ecf8ff", "78d6fe"),
    colors("Espresso", "2b1d19", "f8efe8", "f2ad7f"),
    colors("Velvet rope", "440e1b", "ffe8db", "ebb973"),
    colors("Kingfisher", "092f44", "e7fffd", "ff9b78"),
  ],
  sea: [
    colors("Swimming pool", "007079", "f0fffe", "ffe999"),
    colors("Cornflower", "9ac5ff", "102842", "142e9f"),
    colors("Caspian", "0d415d", "e4fffd", "9fe0bb"),
    colors("Lagoon", "9ef1e0", "063230", "922363"),
    colors("Lifeguard", "d6f0ff", "202d43", "bb2f1a"),
    colors("High tide", "2642a2", "e8faff", "b6f7ea"),
  ],
};
export const palettes = Object.values(families).flat();
export type Swatch = (typeof palettes)[number];
export function applyPalette(theme: Theme, swatch: Swatch) {
  [theme.background, theme.ink, theme.accent] = swatch.colors;
}

export function seedFor(s: string) {
  let value = 2166136261;
  for (const c of s) value = Math.imul(value ^ c.charCodeAt(0), 16777619);
  return value >>> 0;
}

export function nextPalette(theme: Theme, title: string): Swatch {
  const index = palettes.findIndex((p) => p.colors[0] === theme.background);
  // A stride coprime to 48 visits the full library and changes color families.
  return palettes[
    index < 0 ? seedFor(title + theme.style) % palettes.length : (index + 19) % palettes.length
  ];
}
