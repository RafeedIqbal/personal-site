import { motifFor } from "@/lib/fluid/directions";
import type { Style } from "@/lib/fluid/design";
import type { Motif } from "@/lib/fluid/editions";

// Drawn on a 32-unit grid. The visitor's chosen navigation icon takes precedence.
const marks: Record<Motif, string> = {
  station: "M1 21H7V31H1zM9 14H15V31H9zM17 7H23V31H17zM25 1H31V31H25z",
  tape: "M1 10L27 2L26 6L30 7L28 10L31 13L3 22L4 18L1 16L3 13ZM5 26L27 19V24L5 31Z",
  duplex: "M1 1H21V11H31V31H11V21H1ZM11 11V21H21V11Z",
  twine: "M2 2H12V12H22V2H30V20H20V30H2V22H12V12H2ZM20 20H12V22H20Z",
  margin: "M2 1H7V31H2ZM11 2H30V7H11ZM11 12H24V17H11ZM11 22H27V27H11Z",
  tabular: "M2 3H30V7H2ZM2 10H7V29H2ZM10 10H21V29H10ZM24 10H30V29H24Z",
  satellite:
    "M2 16A14 14 0 1 0 30 16H25A9 9 0 1 1 16 7V2A14 14 0 0 0 2 16ZM19 7a5.5 5.5 0 1 0 11 0 5.5 5.5 0 1 0 -11 0M12 16a4 4 0 1 0 8 0 4 4 0 1 0 -8 0",
  scope: "M13 0H19V8H13ZM13 24H19V32H13ZM0 13H8V19H0ZM24 13H32V19H24ZM10 16a6 6 0 1 0 12 0 6 6 0 1 0 -12 0",
  punch: "M1 5H31V12a4 4 0 0 0 0 8V27H1V20a4 4 0 0 0 0 -8ZM19 7V11H22V7ZM19 14V18H22V14ZM19 21V25H22V21Z",
  banner: "M1 4H31L23 15L31 26H1L9 15ZM14 10L10 15L14 20H20L16 15L20 10Z",
  ring: "M1 16a15 15 0 1 0 30 0 15 15 0 1 0 -30 0M7 16a9 9 0 1 0 18 0 9 9 0 1 0 -18 0M13 16a3 3 0 1 0 6 0 3 3 0 1 0 -6 0",
  brass: "M2 29V15A14 14 0 0 1 30 15V29H24V15A8 8 0 0 0 8 15V29ZM12 15A4 4 0 0 1 20 15V29H12Z",
  leaflet: "M2 3Q17 2 15 16Q1 17 2 3ZM18 16Q16 0 30 2Q31 16 18 16ZM7 18Q26 18 21 31Q7 32 7 18Z",
  folder: "M2 3H14L18 7H30V11H2ZM2 14H30V29H2ZM17 18H26V21H17Z",
  atlas: "M1 6L10 2V26L1 30ZM13 2L21 6V30L13 26ZM24 6L31 2V26L24 30Z",
  stamp: "M2 2H14V6H18V2H30V14H26V18H30V30H18V26H14V30H2V18H6V14H2ZM9 16A7 7 0 1 0 23 16A7 7 0 1 0 9 16Z",
  focus: "M1 1H13V6H6V13H1ZM19 1H31V13H26V6H19ZM1 19H6V26H13V31H1ZM19 26H26V19H31V31H19ZM11 11H21V21H11Z",
  quilt: "M1 1H15V15H1ZM17 1H31V15ZM1 17H15V31ZM17 17H31V31H17Z",
  groove:
    "M1 16a15 15 0 1 0 30 0 15 15 0 1 0 -30 0M6 16a10 10 0 0 1 10 -10V8a8 8 0 0 0 -8 8ZM11 16a5 5 0 1 0 10 0 5 5 0 1 0 -10 0",
  plate: "M2 2H30V30H2ZM6 6V26H26V6ZM10 10H22V19H10Z",
  trail: "M6 2H29V7H6L1 4.5ZM26 13H3V18H26L31 15.5ZM6 24H29V29H6L1 26.5Z",
  prism: "M16 1L31 12L16 30L1 12ZM16 6V22L25 13Z",
  cameo: "M16 1C31 1 31 31 16 31C1 31 1 1 16 1ZM16 5C7 7 7 25 16 27Z",
  suture: "M1 5H8V10H1ZM12 5H20V10H12ZM24 5H31V10H24ZM1 14H31V27H1ZM7 18V22H25V18Z",
  pulse: "M0 13H6L11 1L18 21L22 10L25 14H32V19H23L17 31L11 13L9 18H0Z",
  ribbon: "M6 1H26V31L16 22L6 31ZM11 6V11H21V6Z",
};

// Older themes predate the layout motifs. Give new sites a mark that
// matches their visual language without opting into a different layout.
// Type-led styles (gazette, journal, luxe, etc.) keep a wordmark.
const alpine = "M0 28L13 3L19 15L23 8L32 28ZM9 18L13 15L17 18L13 10Z";
const wave = "M1 9Q9 1 17 7T31 6V12Q24 19 15 13T1 15ZM1 20Q9 12 17 18T31 17V23Q24 30 15 24T1 26Z";
const star = "M13 0H19V7H24V12H31V19H24V24H19V31H13V24H8V19H1V12H8V7H13ZM13 13V18H19V13Z";
const sky = "M1 20A15 15 0 0 1 31 20ZM1 22H31V25H1ZM6 27H26V29H6Z";
const bloom =
  "M16 9C5 -2 -2 5 9 16C-2 27 5 34 16 23C27 34 34 27 23 16C34 5 27 -2 16 9ZM13 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0";
const cup =
  "M1 11H24V13H31V18Q31 24 22 23Q20 27 12 27Q1 27 1 18ZM24 16V20Q28 20 28 16ZM4 29H24V31H4ZM7 8Q12 5 7 1H11Q15 5 10 8ZM15 8Q20 5 15 1H19Q23 5 18 8Z";
const studioMarks: Partial<Record<Style, string>> = {
  studio: marks.duplex,
  orbital: star,
  coast: wave,
  xerox: marks.tape,
  swiss: marks.duplex,
  bauhaus: marks.quilt,
  brutal: marks.station,
  memphis: marks.banner,
  pop: bloom,
  construct: marks.margin,
  ink: marks.cameo,
  library: marks.atlas,
  museum: marks.plate,
  terminal: marks.station,
  blueprint: marks.scope,
  cyber: marks.prism,
  cloud: marks.satellite,
  wire: marks.focus,
  slate: marks.tabular,
  vapor: sky,
  arcade: star,
  y2k: marks.satellite,
  disco: marks.groove,
  basement: marks.tape,
  jazz: marks.brass,
  diner: marks.punch,
  cafe: cup,
  patisserie: bloom,
  market: marks.stamp,
  matcha: marks.leaflet,
  alpine,
  safari: sky,
  marine: wave,
  resort: sky,
  desert: sky,
  glacier: alpine,
  petal: bloom,
  moss: marks.leaflet,
  spa: wave,
  gold: marks.prism,
  lavender: bloom,
  race: marks.banner,
  varsity: marks.ribbon,
  court: marks.ring,
  sneakers: marks.trail,
  cinema: marks.punch,
  toy: bloom,
  comic: star,
  space: marks.satellite,
  aurora: wave,
  sunset: sky,
  bubble: bloom,
};
export default function Signature({ theme }: { theme: Style }) {
  const motif = motifFor(theme);
  const mark = motif ? marks[motif] : studioMarks[theme];
  return mark ? (
    <svg aria-hidden="true" className="fd-signature" width="1.15em" height="1.15em" viewBox="0 0 32 32">
      <path d={mark} fill="currentColor" fillRule="evenodd" />
    </svg>
  ) : null;
}
