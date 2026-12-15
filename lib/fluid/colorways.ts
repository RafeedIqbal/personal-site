import type { Style, Theme } from "./design.ts";
import { mix, contrast, palette, visible } from "./colors.ts";
import { seedFor } from "./palettes.ts";

// Edited together with docs/fluid-themes.md. Each row groups styles with a
// related visual vocabulary, then lists five paper / ink / accent studies.
// Store resolved hex values on the document, never a pointer into this table.
// prettier-ignore
const studies: [Style[], string[]][] = [
  [["orbital"],
    ["0d1852 fff0c9 49f5f0", "271336 fde9fc ff966f", "062c30 f2ffa7 4afbbc", "241451 fdf6cc ff98d1", "1a1231 e7edff b1ed47"]],
  [["y2k"],
    ["dbf7ff 00286f c60074", "f8cfed 2e1262 6427bd", "b4faef 0c2b54 8140a1", "241151 e7e5ff fca7e9", "efe5ff 31106a 1154be"]],
  [["vapor", "cyber", "afterglow", "sequenceroom", "cipher", "pipeworks", "radial"],
    ["131038 e6ffdf fa82de", "051e2f d5ffff a9ff29", "331035 fceed5 ff964f", "160f16 ede9ff 46fed1", "01272b bbf5e9 fc7a9f"]],
  [["studio", "cloud", "slate", "lantern", "panelside", "inbox", "rounds", "release", "floor", "commons", "outline", "vote"],
    ["f1f5e9 112b20 116147", "f0f5fe 081c3e 1244b4", "1d1b25 fffbfa 76e1cc", "f7e9dc 312232 93352a", "f0ebfa 31203f 5e3ca1"]],
  [["jazz", "disco", "stylus", "cinema", "noir", "safelight", "gold"],
    ["0c2227 f5ead6 d59257", "421431 f7e6b8 f9b5bb", "161c44 e1f0fd ffe89e", "302721 eee6d0 f78068", "1e3325 f2f2dd c2d16d"]],
  [["basement", "night", "stereo", "decibel", "soundpage", "pier"],
    ["19171e eddeda fa673c", "e8bd88 291a11 673341", "14243b f0f5ed ae9dfd", "401f29 ffeebf f79050", "121e1a eefaff d4ff75"]],
  [["coast", "alpine", "glacier", "ridgeline", "knapsack", "summit"],
    ["e1eff1 19283a 225d67", "132e3f f6fff4 74dac1", "e9e7d8 133120 964d25", "a0c7d6 0a1e32 294872", "d8e7c3 152e38 85432a"]],
  [["index", "plaster", "installation", "museum", "gallery", "trifold", "aperture", "silver", "segments", "editing", "shutter"],
    ["eeebe6 191713 8a3921", "e8eee9 171a21 1841a3", "1b1918 f1f1e1 ff8193", "ffffff 211f23 25625e", "dde2ec 191820 6f415d"]],
  [["xerox", "blacked", "magnet", "critique", "brutal", "boxing"],
    ["efe9cd 140f14 b71148", "131418 effe34 f97685", "ee99b3 10151a 341895", "ef5627 140c0f 25134f", "f7f3ea 030c26 004bad"]],
  [["poster", "fairground", "pop", "overprint", "separation", "stacked", "bins", "workshop"],
    ["ffe743 2b123a 93174e", "180a47 f2f0d3 b1ec33", "d2b0ff 150c33 6e1839", "f16c4e 261028 192161", "2953d1 f8ffe6 ffce71"]],
  [["journal", "crossing", "voices", "library", "annotations", "margins", "chapter", "stacks", "tabbed", "codex"],
    ["fbf0d2 24160f 7d2535", "e2eeea 1a2a20 005761", "f5e2ca 34221b 004ca8", "311d2b fef8e9 e7a87c", "f5eee5 1b1324 224963"]],
  [["kitchen", "diner", "cafe", "crema", "patisserie", "bistro", "market"],
    ["efefcc 233624 922e22", "fcdaca 331c2c 8b1750", "fad296 29121c 484623", "2a1e1c f9f4e2 f5a65f", "feeec9 19264e 96362d"]],
  [["signal", "threshold", "dispersion", "delta", "squares", "ledger", "receipt", "blockswork", "switchback", "pulp", "presscheck"],
    ["e7edf2 183243 204fcf", "20262a f0ffff c3fc43", "f8f2e8 3a1a18 a33320", "def3e6 143239 026450", "19244a e9e7ff 6ff0b3"]],
  [["garden", "seasons", "flora", "moss", "matcha", "safari", "desert"],
    ["e6eacf 153422 35592c", "2b3022 eaf9d7 efc590", "f1e1b9 292816 88412b", "bfded0 122a20 76332a", "efe0e0 33321f 446128"]],
  [["candy", "bubble", "interests", "applause", "toy", "comic", "letterbag"],
    ["edf3a4 33330c bb1043", "fbbdae 2d1634 4d29af", "96d4ef 111945 82104d", "f2daff 38152b 913114", "8aecd8 101a4b 1d2f9e"]],
  [["swiss", "foundry", "glyph", "bauhaus", "equator", "folds", "construct"],
    ["f2ede2 191719 b02f1f", "04239a f2efda fcbc55", "f8c44e 1e1824 28345b", "141821 f2fcff ea6844", "edbabc 141721 402483"]],
  [["memphis", "vibration", "daisychain", "cork", "rollcall", "shelter"],
    ["ffc3af 30124a 6240a6", "caf163 142133 224491", "fbf5d5 47213c c30b59", "4b2e9f ffdada ffcb40", "b8edfa 133745 9c2332"]],
  [["gazette", "metropolis", "columnist", "archive", "registry", "carbon", "citation", "decoder", "graphite"],
    ["efe7d3 201a16 712d1a", "e3edeb 141b28 145d71", "e0d7c5 1b2824 233494", "f4ddd1 2a1e14 962827", "2b2924 f5efd3 efb886"]],
  [["luxe", "atelier", "signet", "ink", "raffia", "maker", "selvedge", "gavel"],
    ["f2eddb 2f251c 7c3b1c", "e3dad0 362339 7c2540", "2b1a15 fbf4df e0ba81", "e1ece5 162827 275f49", "f2edec 18253e 534771"]],
  [["terminal", "keystroke", "launchpad", "arcade", "arcadia", "dotmatrix"],
    ["131f27 d6ffc6 57dba4", "001a56 eaf4ff f7fa46", "1b1118 fde4cd f7ae39", "212338 f3e0ff bf97fa", "172114 eaf28b c8fe27"]],
  [["blueprint", "wire", "legend", "drafts", "almanac", "meridian", "words", "sync"],
    ["dae5e9 152c48 005793", "12295d ebf5ff 78deef", "e3e9df 142b24 465331", "f1efcf 191926 a31c56", "dad8fa 19123d 4530b8"]],
  [["marine", "sextant", "resort", "veranda", "passage", "azulejo", "mailroom", "airmail", "souvenir", "harbor"],
    ["bfeacb 133945 344921", "11556b fffacf fdc87d", "efe6bc 0f2842 094f83", "fdd2ad 25223e 95274d", "d2f4ef 04294d a63320"]],
  [["petal", "papeterie", "valentine", "fete", "seal", "vellum", "spa", "lavender", "pause", "consult"],
    ["f3d6d8 422233 823740", "f4eccb 3c331e 47591f", "e1edee 202637 89413e", "4b2337 fbedeb ffc087", "ceecd7 243327 8d303d"]],
  [["race", "startingline", "cycle", "odometer", "varsity", "court", "sneakers", "training", "peloton", "gate"],
    ["f7f6dd 0c3126 006243", "132f24 fbeed8 d9f637", "143e72 e2f3ff fd9936", "efeae4 271420 aa1719", "bbf35a 111b21 3836a1"]],
  [["space", "syzygy", "sundial", "aurora", "finder", "slide"],
    ["031d35 e8f7ff 94e5f4", "121226 f9ebd2 e89fcc", "0a2f32 f2eecd 5ffc9c", "261335 f5edff f7c16b", "121b3d eaf1ff 959dff"]],
  [["sunset", "ceramic", "keepsake", "layers", "spool", "shoreline", "clatter"],
    ["f8ca9a 2d1918 7c2720", "feecd8 3e2438 9f2345", "f6e9cf 203444 12565c", "9cded4 172e27 8b3044", "332452 ffeceb ff9178"]],
  [["wayboard", "platform", "loopline", "thread", "mentors", "scalehouse"],
    ["f4ecbe 211b36 974531", "f4e7db 19232c b11f17", "edeff7 19283e 244caa", "17181f f8f3ce f6bd55", "e5ecdb 163834 245270"]],
];

const byStyle = new Map(studies.flatMap(([ids, values]) => ids.map((style) => [style, values] as const)));
export type Colorway = Required<Pick<Theme, "background" | "ink" | "accent">>;

export function colorways(style: Style): Colorway[] {
  const [paper, text, primary] = palette({ style });
  return byStyle.get(style)!.map((family) => {
    const [bg, fg, accent] = family.split(" ").map((value) => "#" + value);
    // Keep a trace of the original stock, even for a dark/light inversion.
    const aligned = contrast(bg, text) > contrast(bg, paper);
    const background = mix(bg, aligned ? paper : text, 12);
    const preferred = mix(fg, aligned ? text : paper, 12);
    const ink = visible(background, preferred);
    const tinted = mix(accent, primary, 10);
    return { background, ink, accent: contrast(background, tinted) >= 3 ? tinted : accent };
  });
}

export function freshColors(style: Style, variation: string) {
  const options = colorways(style);
  return options[seedFor(style + "/" + variation) % options.length];
}

export function remixColors(theme: Theme) {
  const options = colorways(theme.style);
  const from = options.findIndex((item) => item.background === theme.background);
  return { ...theme, ...options[(from + 1) % options.length] };
}
