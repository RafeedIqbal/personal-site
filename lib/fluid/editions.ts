import type { Font } from "./design.ts";
import type { HeroLayout, Palette } from "./directions.ts";

export const families = [
  "Work & time",
  "Interfaces",
  "Photography",
  "Type & motion",
  "Shops & services",
  "Reading & writing",
  "Community",
  "Places & nature",
  "Data & sound",
  "Play & making",
] as const;
export type Family = (typeof families)[number];
export type Motif =
  | "station"
  | "tape"
  | "duplex"
  | "twine"
  | "margin"
  | "tabular"
  | "satellite"
  | "scope"
  | "punch"
  | "banner"
  | "ring"
  | "brass"
  | "leaflet"
  | "folder"
  | "atlas"
  | "stamp"
  | "focus"
  | "quilt"
  | "groove"
  | "plate"
  | "trail"
  | "prism"
  | "cameo"
  | "suture"
  | "pulse"
  | "ribbon";

type Treatment =
  | "press"
  | "signal"
  | "organic"
  | "graphic"
  | "print"
  | "classic"
  | "soft"
  | "console"
  | "frame"
  | "sport"
  | "sleek"
  | "raw";
type Nav = "bar" | "pill" | "numbered" | "toolbar" | "line" | "flag" | "tabs" | "stitch";
export function style(
  label: string,
  description: string,
  colors: string,
  display: Font,
  body: Font,
  treatment: Treatment,
  hero: HeroLayout,
  nav: Nav,
  pattern: Palette[5],
  radius: number,
  width: number,
  spacing: number,
  motif?: Motif,
  family?: Family,
) {
  const [paper, ink, accent] = colors.split(" ").map((hex) => "#" + hex);
  const palette: Palette = [paper, ink, accent, display, body, pattern, radius, width, spacing];
  return { label, description, palette, treatment, hero, nav, motif, family };
}

// prettier-ignore
export const editions = {
  lantern: style("Lantern Works", "apricot action labels on a midnight project desk", "161629 fcf0de ff9459", "sora", "sans", "signal", "dashboard", "tabs", "lines", 13, 1440, 40, "station", "Work & time"),
  critique: style("Pin Up", "art school critique with a binder edge and blocky ink", "fcf5e2 222233 da3220", "syne", "grotesk", "raw", "fieldnotes", "numbered", "grid", 2, 1330, 48, "tape", "Work & time"),
  boxing: style("Cut Paper", "egg yolk cutouts and asymmetric ink corners", "ffde61 191412 075176", "heavy", "sans", "graphic", "steps", "flag", "blocks", 0, 1510, 72, "duplex", "Work & time"),
  ceramic: style("Pottery Week", "milky white curves, porcelain blues and a soft scallop", "e9f3f8 153944 376499", "bodoni", "alegreya", "organic", "pavilion", "stitch", "ripple", 28, 1240, 83, "twine", "Work & time"),
  papeterie: style("Plum Ledger", "faint grey rulings, plum type and turned pages", "fbf8fc 451f45 813b6b", "news", "sans", "classic", "folio", "line", "lines", 4, 1140, 66, "margin", "Work & time"),
  ledger: style("Work Order", "moss green bookkeeping slips and square markers", "ebf3e6 122c22 a6380f", "plex", "sans", "frame", "cardfile", "toolbar", "grid", 3, 1220, 36, "tabular", "Work & time"),
  sync: style("Relay Room", "dark plum, acid yellow cues and a constellation of schedules", "26133d f7ebff deff78", "wide", "outfit", "sleek", "orbits", "pill", "mesh", 24, 1390, 58, "satellite", "Work & time"),
  meridian: style("Meridian", "orange time marks on industrial navy with split scales", "0a2535 d9f0fc efb45f", "tech", "plex", "console", "porthole", "numbered", "blueprint", 6, 1168, 39, "scope", "Work & time"),
  almanac: style("Yearbook", "a red calendar leaf with split flaps and slim black type", "fffaf4 321416 c21b2f", "tall", "system", "print", "tickets", "tabs", "dots", 0, 1090, 70, "punch", "Work & time"),
  training: style("Tempo Track", "racing lane numbers under sharply slanted lime banners", "d2ff32 131e0a 992f09", "stencil", "grotesk", "sport", "shards", "bar", "stripes", 5, 1560, 60, "banner", "Work & time"),
  pause: style("Still Minute", "fog, soft recessed dials and a quiet serif", "eee5df 3a2727 763e36", "fine", "book", "classic", "hourmark", "line", "grain", 42, 1020, 96, "ring", "Work & time"),
  gate: style("Counterfoil", "an usher’s ticket book in burgundy, cream and warm brass", "46122a fdf0d0 f6bf6b", "chunk", "sans", "frame", "ticket", "stitch", "grain", 6, 1210, 53, "brass", "Work & time"),
  seasons: style("Seedling", "paper leaves climbing an orchard green timeline", "f4efcb 1f3627 427140", "soft", "alegreya", "organic", "blossom", "pill", "weave", 30, 1170, 68, "leaflet", "Work & time"),
  archive: style("Archive Box", "scanned folders, thumb tabs and small accession numbers", "dfdfcc 32372b 9a330b", "elite", "system", "print", "cardfile", "numbered", "paper", 3, 1240, 46, "folder", "Interfaces"),
  launchpad: style("Launch Pad", "a cobalt operating system with docked white controls", "183bd8 f2f8ff d1fe69", "sora", "grotesk", "sleek", "handset", "pill", "mesh", 22, 1400, 50, "satellite", "Interfaces"),
  keystroke: style("Hot Key", "command line lime, keyboard caps and narrow prompt rules", "121915 d2ffdf a3ed27", "mono", "plex", "console", "console", "toolbar", "scanlines", 4, 1110, 38, "station", "Interfaces"),
  legend: style("Map Room", "bird’s eye thumbnails on precision drafting paper", "eff3f0 18312d b54e27", "condensed", "sans", "frame", "monitor", "line", "blueprint", 1, 1480, 47, "atlas", "Interfaces"),
  registry: style("Library Card", "sepia index stamps and regimented serif columns", "eee1c8 39210f 8f2f24", "book", "classic", "press", "catalogue", "numbered", "lines", 0, 1115, 54, "stamp", "Interfaces"),
  outline: style("Outline", "oversize folios set against a cobalt rule and grey stock", "f3f4fb 172460 2432ff", "syne", "news", "press", "contents", "line", "plain", 0, 1530, 76, "margin", "Interfaces"),
  finder: style("Spotlight Desk", "oversized lens, frosted indigo and luminous focus rings", "130e22 f6eeff b38cff", "grotesk", "sora", "signal", "loupe", "pill", "stars", 32, 1170, 47, "focus", "Interfaces"),
  panelside: style("Show Windows", "mosaic department tiles and boxed dark green wayfinding", "eef1ed 142917 9e3213", "outfit", "system", "graphic", "lattice", "tabs", "blocks", 14, 1350, 62, "quilt", "Interfaces"),
  drafts: style("Draft Table", "pale graph sheets, tab cuts and a blunt red pen", "fffef6 313037 c33026", "tech", "mono", "frame", "browser", "toolbar", "grid", 0, 1338, 30, "folder", "Interfaces"),
  interests: style("Sticker Book", "berry stickers on lavender stationery with scalloped labels", "e3d5ff 2b1347 811784", "swash", "outfit", "soft", "orbits", "flag", "confetti", 21, 1176, 80, "punch", "Interfaces"),
  inbox: style("Inbox Zero", "newsprint utility ribbon on a nearly black workspace", "151619 f2f1ef 65e7cf", "sans", "system", "sleek", "inset", "bar", "dots", 8, 1270, 34, "tabular", "Interfaces"),
  silver: style("Silver Halide", "contact sheet on dark grey with silver registration marks", "191917 f7f7ec f4b549", "plex", "sans", "frame", "loupe", "numbered", "grain", 1, 1350, 63, "focus", "Photography"),
  safelight: style("Safelight", "red light, deep blacks and a cinematic frame counter", "150404 fff2df ff6351", "tall", "mono", "raw", "cinemascope", "flag", "scanlines", 0, 1520, 49, "groove", "Photography"),
  segments: style("White Frames", "gallery mat boards, black labels and panels of coast", "ffffff 11181c 344754", "bodoni", "sans", "classic", "panels", "line", "plain", 0, 1680, 94, "plate", "Photography"),
  ridgeline: style("Wide Angle", "a mountain horizon set in pine, bone and amber", "202b22 f9f6e3 ecb341", "condensed", "book", "sport", "horizon", "numbered", "lines", 2, 1580, 76, "trail", "Photography"),
  editing: style("Contact Sheet", "black on pale amber with crop corners and gallery numbering", "fff6c5 201c0b 7b3810", "grotesk", "plex", "press", "film", "toolbar", "dots", 0, 1460, 40, "focus", "Photography"),
  plaster: style("Plaster", "warm museum white, soft pink walls and shadow boxes", "f6eee8 302723 88503f", "fine", "sans", "classic", "wraparound", "line", "grain", 2, 1228, 88, "plate", "Photography"),
  overprint: style("Ink Trap", "magenta over yellow, split color shadows and printer dots", "fff437 241242 ab005f", "chunk", "grotesk", "graphic", "prism", "flag", "halftone", 5, 1310, 58, "prism", "Photography"),
  spool: style("Super Eight", "sepia film edges and a perforated projector reel", "362515 fff0c0 ffbc76", "elite", "alegreya", "print", "film", "tabs", "paper", 6, 1288, 61, "groove", "Photography"),
  installation: style("Salon Wall", "asymmetric plaster portals and narrow olive caption plates", "e9e6c9 1f2c22 8a311f", "editorial", "sans", "organic", "vault", "bar", "weave", 11, 1380, 82, "cameo", "Photography"),
  aperture: style("Aperture", "technical mattes, bright chartreuse guides and split corners", "282925 f9ffea d1ff4a", "tech", "system", "signal", "radar", "toolbar", "crosses", 5, 1374, 45, "scope", "Photography"),
  keepsake: style("Keepsake", "handwritten notes, sky blue pasteboard and sticker edges", "c7e7ff 182349 8b2470", "hand", "sans", "soft", "postage", "stitch", "gingham", 18, 1056, 72, "tape", "Photography"),
  trifold: style("Screen Fold", "three upright leaves, rust seal and fine vertical rules", "fff8f0 351e16 a4370e", "news", "book", "classic", "columns", "numbered", "lines", 0, 1470, 94, "margin", "Photography"),
  shutter: style("Keyhole", "moody forest greens and overlapping rings of light", "0e241c e8f7c7 9dd477", "syne", "outfit", "sleek", "crescent", "pill", "mesh", 36, 1240, 75, "ring", "Photography"),
  layers: style("Ghost Print", "violet spectral overlays with a foil edge", "1b1423 f9eaff fe99ba", "bodoni", "grotesk", "soft", "shards", "bar", "ripple", 12, 1460, 61, "prism", "Photography"),
  carbon: style("Carbon Copy", "typewriter ribbons on faded blue letter paper", "dfecf4 13223c 2538a8", "elite", "plex", "print", "dispatch", "stitch", "paper", 1, 1080, 58, "suture", "Type & motion"),
  vibration: style("Vibration", "electrified green type under an oscilloscope line", "080d14 e5fff6 34fe96", "wide", "sans", "signal", "matrix", "toolbar", "scanlines", 6, 1410, 48, "pulse", "Type & motion"),
  shoreline: style("Sea Letters", "giant image filled initials on a powdery sky", "daeafa 12345c 164da2", "heavy", "news", "sleek", "letterform", "line", "plain", 10, 1450, 80, "plate", "Type & motion"),
  cipher: style("Intercept", "dark signals, orange brackets and dense teletype", "11120e f8dfb4 ffa23e", "pixel", "mono", "console", "radar", "tabs", "grid", 1, 1238, 42, "station", "Type & motion"),
  seal: style("Letter Seal", "a circle of ornate serifs inside a red wax border", "fdf0de 532525 a52219", "ornate", "classic", "organic", "stamp", "stitch", "paper", 14, 1150, 74, "brass", "Type & motion"),
  wayboard: style("Concourse", "charcoal flip tiles with ivory letters and yellow wayfinding", "262521 fffadd ffc926", "condensed", "plex", "frame", "rails", "toolbar", "plain", 3, 1520, 38, "station", "Type & motion"),
  signet: style("Signet", "fine fashion type, indigo borders and a cut gem", "111730 edeeff c6a2fc", "bodoni", "book", "classic", "obelisk", "line", "weave", 0, 1160, 96, "cameo", "Type & motion"),
  glyph: style("Glyph Lab", "saturated royal blue slabs on a strict type grid", "2533be f9f5f3 fcc2af", "syne", "mono", "graphic", "catalogue", "numbered", "grid", 2, 1516, 62, "quilt", "Type & motion"),
  magnet: style("Magnet Poems", "cut up words scattered on a tomato red board", "a41d15 fffbe7 ffe64a", "news", "system", "raw", "cutline", "flag", "confetti", 2, 1288, 69, "tape", "Type & motion"),
  slide: style("Slide Show", "pastel panels on a smooth horizontal track", "ffddb4 3b1767 6b38cc", "soft", "sans", "soft", "slideshow", "pill", "mesh", 30, 1310, 60, "duplex", "Type & motion"),
  codex: style("Gilt Edges", "antique initials and fine gold lines on a dark binding", "2c231c fce6bf e2b567", "fine", "news", "classic", "folio", "bar", "grain", 2, 1208, 82, "brass", "Type & motion"),
  stereo: style("Red Shift", "cyan and red type shadows with a stereoscopic grid", "e8fafa 151d36 be1431", "block", "outfit", "raw", "splitter", "tabs", "dots", 0, 1464, 54, "prism", "Type & motion"),
  foundry: style("Hot Metal", "black cast lettering under punch red rules", "e6e5df 161614 c62a12", "tall", "grotesk", "press", "billboard", "numbered", "grain", 0, 1630, 46, "tabular", "Type & motion"),
  words: style("Word Time", "moss text on glowing charcoal with dial marks", "182522 e4f6ef b3f49b", "mono", "sans", "console", "lattice", "line", "dots", 12, 1150, 52, "ring", "Type & motion"),
  raffia: style("Raffia", "woven sand cards and blush paper swatches", "f7ecdb 423325 8e4134", "news", "outfit", "organic", "concertina", "bar", "weave", 12, 1320, 66, "twine", "Shops & services"),
  selvedge: style("Selvedge", "denim blue tailoring with white stitching and small size tags", "172953 fff9e1 ff987b", "condensed", "sans", "print", "diptych", "stitch", "lines", 2, 1420, 56, "suture", "Shops & services"),
  stacked: style("Wrapped Set", "layered yellow sleeves under inky display type", "fff5a0 292031 672fb1", "syne", "sora", "graphic", "cardfile", "flag", "confetti", 2, 1460, 44, "duplex", "Shops & services"),
  mailroom: style("Postal Route", "par avion stripes on lavender paper and rubber stamped labels", "f1edff 302951 7722b8", "plex", "sans", "print", "film", "numbered", "stripes", 4, 1150, 60, "stamp", "Shops & services"),
  separation: style("Process Color", "offset dots and hard blue panels with warm coral labels", "efffff 14254e dc392f", "wide", "grotesk", "raw", "columns", "toolbar", "halftone", 0, 1380, 51, "prism", "Shops & services"),
  valentine: style("Heart Note", "raspberry ribbon, peach stationery and sweeping script", "ffe9db 591d32 b21242", "script", "sans", "soft", "wrap", "pill", "gingham", 20, 1110, 84, "ribbon", "Shops & services"),
  maker: style("Fair Price", "clear stock labels, coral highlights and a thin ledger grid", "fffefd 262d33 bb3c21", "sans", "plex", "press", "steps", "line", "grid", 2, 1260, 48, "tabular", "Shops & services"),
  crema: style("Coffee Card", "roasted walnut, stamped circles and foamy lettering", "452316 ffefc6 f6ab67", "swash", "alegreya", "organic", "disc", "pill", "grain", 26, 1232, 68, "punch", "Shops & services"),
  bins: style("Inventory", "high visibility orange tabs on a workshop shelf", "ff832f 101208 3d2a70", "tech", "plex", "frame", "dashboard", "tabs", "plain", 3, 1470, 37, "folder", "Shops & services"),
  gavel: style("Saleroom", "midnight green, lot numbers and brass gallery frames", "092d2d f3ebca cda657", "bodoni", "sans", "classic", "obelisk", "numbered", "grain", 4, 1290, 85, "brass", "Shops & services"),
  cycle: style("Bike Lane", "diagonal road paint, red gear markings and deep asphalt", "f8f7ef 171716 e4230c", "stencil", "system", "sport", "stair", "flag", "stripes", 1, 1360, 52, "trail", "Shops & services"),
  consult: style("Open Session", "soft violet tiles under a calm, wide sans", "f8f6ff 1b1547 513ac8", "sora", "sans", "sleek", "handset", "pill", "dots", 26, 1184, 67, "ring", "Shops & services"),
  atelier: style("Daylight Rooms", "linen walls and tall window frames, restrained ink type", "fdfcf8 3d3926 696c39", "fine", "sans", "organic", "window", "bar", "plain", 18, 1352, 90, "leaflet", "Shops & services"),
  receipt: style("Paper Roll", "thermal type, perforated edges and a blue till screen", "edfbf6 152826 07585e", "mono", "system", "console", "tickets", "toolbar", "lines", 0, 1004, 33, "punch", "Shops & services"),
  crossing: style("Crossing", "a book jacket across a fog blue horizon", "edf1f1 132d31 315b68", "news", "book", "classic", "horizon", "bar", "grain", 2, 1072, 84, "margin", "Reading & writing"),
  annotations: style("Red Pencil", "red margin notes, narrow columns and small roman type", "faf6eb 24241c b42c1c", "classic", "news", "press", "spine", "numbered", "lines", 1, 1140, 60, "margin", "Reading & writing"),
  voices: style("Collected Voices", "an oral history in warm plum with dramatic quotation marks", "4a2031 ffeaeb f0a290", "serif", "news", "classic", "cutline", "line", "plain", 8, 1232, 79, "cameo", "Reading & writing"),
  tabbed: style("Reading Queue", "folded blue corner tabs on mint reading cards", "e7faf5 0f332f 1e4ddc", "sora", "book", "soft", "contents", "tabs", "weave", 15, 1260, 52, "folder", "Reading & writing"),
  citation: style("Reference", "an academic monograph with precise navy catalog labels", "f4f4ec 262c48 263c98", "editorial", "classic", "frame", "mast", "numbered", "grid", 1, 1220, 56, "tabular", "Reading & writing"),
  blacked: style("Blackout", "thick bars, photocopied charcoal and a highlighter strip", "deddd5 181915 fbef16", "heavy", "elite", "raw", "billboard", "flag", "grain", 0, 1400, 49, "banner", "Reading & writing"),
  pier: style("Listener", "longform interviews on pale teal with soft sound waves", "d0f3f0 062d37 7c2432", "bodoni", "sans", "organic", "swoop", "pill", "ripple", 26, 1380, 83, "pulse", "Reading & writing"),
  metropolis: style("Daily Edition", "big city news, blue kickers and tight column rules", "fcfaf2 0c172b 2051c3", "condensed", "news", "press", "broadsheet", "numbered", "paper", 0, 1550, 51, "tabular", "Reading & writing"),
  chapter: style("Cliffhanger", "a midnight paperback with a tangerine spine", "141e30 f7e9ca ff8a43", "news", "sans", "print", "wrap", "bar", "stars", 1, 1034, 76, "suture", "Reading & writing"),
  stacks: style("Back Issues", "covers arranged on a butter colored library cart", "f9efba 29250b 534596", "syne", "classic", "graphic", "concertina", "tabs", "dots", 3, 1428, 63, "groove", "Reading & writing"),
  columnist: style("Byline", "acid mint guest column with bold cropped initials", "bafcd2 142e28 66268c", "grotesk", "news", "press", "letterform", "line", "plain", 0, 1378, 82, "ribbon", "Reading & writing"),
  soundpage: style("Spoken Page", "radio documentary with warm tape reels on ink", "211e2e fdebcf f59462", "editorial", "plex", "signal", "player", "pill", "scanlines", 20, 1190, 59, "pulse", "Reading & writing"),
  vellum: style("Writing Room", "bare linen page with faint rulings and a red silk ribbon", "f6f4eb 373228 835240", "book", "news", "classic", "fieldnotes", "stitch", "paper", 3, 1000, 96, "ribbon", "Reading & writing"),
  floor: style("Assembly", "civil blue, ballot slips and framed public notices", "e3ecff 0d2654 143ba2", "syne", "system", "press", "mast", "bar", "lines", 0, 1390, 58, "stamp", "Community"),
  thread: style("Conversation", "indented threads in pale lilac with linked speech circles", "eae7fb 23153e 742492", "soft", "sora", "soft", "orbits", "pill", "mesh", 28, 1240, 53, "ring", "Community"),
  cork: style("Corkboard", "scraps of cream paper and pin red index tabs", "debc8c 361b0d 81271a", "hand", "system", "print", "collage", "stitch", "paper", 7, 1280, 75, "tape", "Community"),
  shelter: style("Happy Tails", "round paw prints and periwinkle cards on lemon cotton", "fff9bc 26245b 3c44b7", "chunk", "outfit", "soft", "cardfile", "flag", "dots", 38, 1370, 57, "ring", "Community"),
  mentors: style("Pair Up", "intersecting purple circles with precise lime connectors", "402788 fffff9 c4ef60", "outfit", "sora", "sleek", "splitter", "pill", "grid", 23, 1248, 60, "satellite", "Community"),
  fairground: style("Fairground", "paper streamers, tomato red labels and ticket stubs", "ffefd8 401114 cd231d", "chunk", "sans", "graphic", "tickets", "tabs", "stripes", 8, 1384, 63, "banner", "Community"),
  rollcall: style("Class Register", "blue pencil lines and attendance stamps on school paper", "f4f6fc 162453 862020", "tech", "sans", "frame", "catalogue", "toolbar", "lines", 3, 1188, 41, "suture", "Community"),
  fete: style("Garden Party", "floral arches, sage checks and ribbon invitations", "fdf3f2 382a26 286147", "ornate", "book", "classic", "canopy", "pill", "gingham", 18, 1160, 96, "ribbon", "Community"),
  applause: style("Bravo", "candy striped streamers and confetti on lilac", "efd1ff 31084c 8a1575", "swash", "outfit", "graphic", "canopy", "flag", "confetti", 28, 1336, 74, "ribbon", "Community"),
  rounds: style("Daily Round", "muted blue status bars with highlight ticks on a team wall", "0e1924 e4f2fc 37dcac", "sans", "system", "signal", "panels", "tabs", "grid", 13, 1360, 42, "station", "Community"),
  workshop: style("Workshop Kit", "timber blocks and angular tags on a pink work surface", "ffcabd 302122 7d1329", "wide", "mono", "raw", "stair", "numbered", "blocks", 1, 1250, 72, "punch", "Community"),
  vote: style("Referendum", "orange booth stripes, ballot numbers and dark blue slabs", "131f4a fff3e6 f79352", "tall", "grotesk", "sport", "splitband", "flag", "grain", 2, 1538, 57, "punch", "Community"),
  commons: style("Common Rules", "green handbook with interleaved orange chapter markers", "1f412f f7f8d5 f7a558", "news", "sans", "classic", "contents", "numbered", "weave", 0, 1160, 54, "folder", "Community"),
  platform: style("Station Clock", "black rail signs with golden flip digits and enamel ticks", "0c1716 ffeeb6 fcb10a", "tech", "mono", "console", "hourmark", "line", "lines", 2, 1220, 59, "tabular", "Places & nature"),
  loopline: style("Green Line", "mint route diagrams, circular stops and station markers", "d5f4eb 0d342c 007454", "sora", "system", "graphic", "swoop", "numbered", "dots", 14, 1476, 58, "trail", "Places & nature"),
  passage: style("Boarding Pass", "perforated turquoise paper with red luggage tags", "d2f3fa 102247 b2251e", "condensed", "plex", "frame", "tickets", "flag", "crosses", 7, 1270, 53, "punch", "Places & nature"),
  knapsack: style("Base Camp", "waxed canvas, orange trail labels and stitched photo pockets", "393b21 fcf8d3 ffb769", "stencil", "sans", "print", "fieldnotes", "stitch", "grain", 9, 1304, 69, "suture", "Places & nature"),
  summit: style("Traverse", "stacked ridges in slate, snow and safety orange", "e5efee 0c2d33 cf451d", "tall", "outfit", "sport", "stair", "numbered", "blueprint", 0, 1560, 67, "atlas", "Places & nature"),
  sextant: style("Sextant", "engraved bearings on midnight blue charts", "071f31 fbeedd e9b664", "ornate", "plex", "classic", "porthole", "bar", "grid", 0, 1280, 84, "scope", "Places & nature"),
  souvenir: style("Souvenir", "postal marks, terracotta seals and sea glass paper", "fff2dd 3a3023 a73922", "script", "book", "print", "postage", "pill", "paper", 12, 1160, 70, "stamp", "Places & nature"),
  azulejo: style("Blue Tile", "ornate cobalt tiles and sunwashed plaster", "f3f9fe 0b2d64 134cb2", "bodoni", "sans", "organic", "lattice", "stitch", "gingham", 6, 1246, 78, "quilt", "Places & nature"),
  odometer: style("Open Road", "a long sun stripe above umber dashboard dials", "482016 ffeaaf f99142", "rounded", "mono", "sport", "panorama", "tabs", "sunset", 16, 1476, 63, "ring", "Places & nature"),
  veranda: style("Veranda", "ocean blue canopy and airy ivory terraces", "fffbf0 113944 167280", "fine", "sans", "organic", "canopy", "line", "ripple", 36, 1520, 99, "cameo", "Places & nature"),
  airmail: style("Air Mail", "creased postcards tied with indigo string", "ecebfd 271c49 b24060", "elite", "sans", "print", "concertina", "stitch", "lines", 4, 1168, 76, "twine", "Places & nature"),
  syzygy: style("Lunation", "eclipsed discs and pale astronomical type on ink", "090a1a f6f2fc c7b5ff", "fine", "plex", "sleek", "crescent", "pill", "stars", 48, 1236, 96, "satellite", "Places & nature"),
  sundial: style("Long Days", "wedges of saffron, sunrise bands and measured serif time", "ffdaa3 361a20 b32b17", "editorial", "outfit", "soft", "hourmark", "bar", "sunset", 20, 1336, 70, "pulse", "Places & nature"),
  harbor: style("Tide Lines", "cyan surf marks on a dark painted quay", "002f42 e5fffa 61d6ed", "wide", "sans", "signal", "swoop", "tabs", "ripple", 24, 1360, 62, "pulse", "Places & nature"),
  flora: style("Natural History", "pressed flowers in paired botanical plates", "f2f0c9 203a1c 8d2e4a", "book", "alegreya", "classic", "blossom", "line", "paper", 8, 1214, 92, "leaflet", "Places & nature"),
  blockswork: style("Floor Plan", "warm modular rooms, black keys and a cadastral grid", "f2d6b0 241811 a13018", "syne", "sans", "graphic", "splitter", "numbered", "grid", 0, 1430, 48, "atlas", "Data & sound"),
  squares: style("City Counts", "dot matrix tallies in clear blue and persimmon", "f8f9f7 101d42 2256d8", "sora", "sans", "frame", "matrix", "toolbar", "dots", 6, 1350, 40, "quilt", "Data & sound"),
  delta: style("Delta", "subtle baselines and slanted arrows in navy and coral", "09243f efefed ff9679", "outfit", "plex", "signal", "shards", "tabs", "lines", 12, 1480, 44, "trail", "Data & sound"),
  switchback: style("Switchboard", "striped shift cards in industrial yellow and gunmetal", "202124 fdfbda ffc940", "tech", "system", "frame", "matrix", "flag", "stripes", 4, 1470, 52, "pulse", "Data & sound"),
  threshold: style("Threshold", "chronometer scales on a fog white station sign", "f1f8f9 183446 156578", "plex", "sans", "press", "dispatch", "toolbar", "crosses", 1, 1284, 54, "scope", "Data & sound"),
  decibel: style("Decibel", "pulsing fuchsia nodes on a dark plum mixing surface", "230d26 fff3f9 ff6fa5", "wide", "sora", "signal", "orbits", "pill", "scanlines", 22, 1356, 48, "pulse", "Data & sound"),
  stylus: style("Stylus", "record sleeves on an aubergine and tangerine turntable", "230f24 fde9d2 f78845", "swash", "sans", "print", "disc", "bar", "grain", 6, 1410, 54, "groove", "Data & sound"),
  dispersion: style("Range Finder", "scientific brackets, slim captions and scarlet reference lines", "fffef8 21221d bb191d", "mono", "grotesk", "press", "loupe", "numbered", "grid", 0, 1380, 45, "focus", "Data & sound"),
  pulp: style("Pulp", "straw fibers and paper slips under a dark forest rule", "ece2ca 28331f 56692a", "elite", "sans", "organic", "steps", "line", "paper", 5, 1210, 67, "twine", "Data & sound"),
  radial: style("Rotary", "peacock dials on an ink circular instrument panel", "081e22 d9ffed 36dbab", "tech", "mono", "console", "radar", "pill", "dots", 19, 1250, 51, "ring", "Data & sound"),
  peloton: style("Peloton", "vermilion road graphics and a folded sports page", "9d1a11 fff7ed fff77a", "condensed", "sans", "sport", "tunnel", "flag", "lines", 0, 1500, 60, "banner", "Data & sound"),
  presscheck: style("Proof Sheet", "press rollers, multicolor proofs and clipped index cards", "ebebfb 222042 453bc6", "rounded", "plex", "graphic", "dashboard", "tabs", "halftone", 12, 1440, 45, "prism", "Data & sound"),
  release: style("Release Notes", "thin lime progress lines and modular graphite frames", "181c20 f3f5f7 c6fa83", "sora", "mono", "sleek", "monitor", "numbered", "blueprint", 9, 1358, 38, "folder", "Data & sound"),
  afterglow: style("Glow Grid", "pink lights inside indigo arcade cabinets", "111039 fbeaff ff85ed", "bitmap", "plex", "console", "monitor", "toolbar", "scanlines", 4, 1180, 58, "station", "Play & making"),
  arcadia: style("Switch Maze", "mint vector lines in a bright violet tunnel", "42167a f9f7ff 8affcf", "block", "mono", "raw", "tunnel", "tabs", "grid", 0, 1300, 56, "atlas", "Play & making"),
  decoder: style("Decoder", "classified folders, crimson strikes and charcoal stamps", "d9d3ba 241c11 982112", "stencil", "plex", "print", "dispatch", "stitch", "paper", 2, 1160, 54, "stamp", "Play & making"),
  graphite: style("Number Club", "graphite squares, blue check marks and wide exercise margins", "f5f9ff 172834 2648bf", "hand", "sans", "frame", "fieldnotes", "numbered", "grid", 6, 1134, 68, "margin", "Play & making"),
  letterbag: style("Letter Bag", "aqua word tiles under jaunty orange letters", "ffcf75 32153a 7b2784", "chunk", "outfit", "soft", "wraparound", "pill", "confetti", 24, 1326, 70, "punch", "Play & making"),
  daisychain: style("Daisy Chain", "color wheels, rounded petals and fruity gumdrop labels", "faeafd 35234c 732ca3", "rounded", "sans", "organic", "orbits", "stitch", "dots", 36, 1136, 80, "ring", "Play & making"),
  startingline: style("False Start", "checkerboard racing program and condensed track numbers", "faf4e2 181414 cb2424", "tall", "mono", "sport", "billboard", "flag", "blocks", 1, 1500, 59, "banner", "Play & making"),
  clatter: style("Key Caps", "embossed keys, cobalt corners and a noisy paper trail", "c3defd 142647 1734a7", "mono", "sans", "frame", "browser", "tabs", "lines", 8, 1230, 51, "suture", "Play & making"),
  sequenceroom: style("Echo Room", "a stack of bright cassette shells on purple felt", "371653 fceafa ff9b34", "syne", "outfit", "graphic", "player", "bar", "mesh", 18, 1290, 54, "groove", "Play & making"),
  dotmatrix: style("Pixel Almanac", "two tone olive LCD with square buttons and pixel borders", "d6f39e 1d3c18 365711", "bitmap", "plex", "console", "matrix", "toolbar", "dots", 0, 1082, 42, "quilt", "Play & making"),
  equator: style("Balance Point", "warm white gallery pedestals with kinetic primary shapes", "fff8f8 20202c 2347d2", "syne", "grotesk", "graphic", "obelisk", "line", "plain", 0, 1408, 82, "satellite", "Play & making"),
  pipeworks: style("Pipe Organ", "bent copper tracks and glowing amplifier lamps", "261b14 fbe9c5 ef9955", "condensed", "mono", "signal", "rails", "tabs", "grain", 14, 1376, 56, "brass", "Play & making"),
  folds: style("Paper Planes", "saturated orange folds, cobalt shadows and sharp clipped edges", "ff9346 1c1742 2412ad", "heavy", "sans", "raw", "prism", "flag", "plain", 0, 1458, 75, "duplex", "Play & making"),
  scalehouse: style("Music School", "cherry red practice cards and a staff of black lines", "fff8dd 27160d ba2418", "ornate", "alegreya", "classic", "player", "numbered", "lines", 9, 1206, 64, "groove", "Play & making"),
} as const;
