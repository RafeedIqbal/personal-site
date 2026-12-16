import session from "./session.json" with { type: "json" };
import { dollars, totals, type Receipt } from "../usage.ts";

export const fluidVersion = session.commit;
export const fluidSession = session;
export const fluidUse = totals(session.steps.map((step) => step.receipt as Receipt));
export const fluidCost = (fluidUse.missing ? "≥ " : "") + dollars(fluidUse.nanoUSD);
const [build, headline, histogram] = session.steps;
const buildCall = build.receipt.calls.at(-1);
const effort = session.effort.slice(0, 1).toUpperCase() + session.effort.slice(1);
const number = (n: number) => n.toLocaleString("en-US");

export const prompts = [
  "Build a one-page website for North Loop, a neighborhood cycling club. Add a navbar, a hero with the headline “Ride together”, a list of upcoming rides and a collapsible FAQ. Use cream and forest green. No backend.",
  "Change the hero headline to “Weekend riders”.",
  "Add a histogram titled “Ride lengths” with these distances in km: 5, 7, 8, 8, 10, 12, 12, 12, 14, 18, 21, 24, 25, 28, 32, 35. Use 5 bins.",
] as const;

export const services = {
  fluid: {
    name: "Fluid",
    scope:
      "A single interactive page built from a component library. Local edits can skip generation. No independent deployment, arbitrary code or application backend.",
    url: "/fluid/demo",
  },
  lovable: {
    name: "Lovable",
    scope:
      "A site builder with a preview toolbar for selecting elements, writing inline, annotating and commenting. It can also host a project.",
    url: "https://docs.lovable.dev/features/preview-toolbar",
  },
  v0: {
    name: "Vercel v0",
    scope:
      "Generates code and offers a design mode with a layer tree and visual properties. Useful when a designer wants to refine a running preview.",
    url: "https://v0.app/docs/design-mode",
  },
  bolt: {
    name: "Bolt.new",
    scope:
      "Can build a working app, connect a database and publish it. Its token budget covers work far beyond a single UI patch.",
    url: "https://support.bolt.new/building/quickstart",
  },
  figma: {
    name: "Figma Make",
    scope:
      "Turns design references and instructions into interactive prototypes with visual editing. This test supplied only text, so it cannot assess fidelity to a design file.",
    url: "https://help.figma.com/hc/en-us/articles/42009840449175-Edit-a-Figma-Make-file",
  },
  claude: {
    name: "Claude Artifacts",
    scope:
      "Creates editable content and interactive tools alongside the conversation. The task here is a single page, a close match for an artifact.",
    url: "https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them",
  },
  gemini: {
    name: "Gemini Canvas",
    scope:
      "The conversation can build and revise an app in Canvas. Readers can copy a shared canvas to continue working.",
    url: "https://support.google.com/gemini/answer/16047321?hl=en",
  },
};
export type Service = keyof typeof services;
export type Step = 0 | 1 | 2;
export type Observation = {
  ms?: number;
  bound?: "upper" | "lower";
  lastPendingMs?: number;
  note: string;
  cost?: string;
  image?: string;
  alt?: string;
  outcome: "observed" | "partial" | "blocked";
};
export type Trial = {
  date: string;
  plan: string;
  mode?: string;
  planChecked?: string;
  usage: string;
  note: string;
  steps: Observation[];
};
export const trials: Record<Service, Trial> = {
  lovable: {
    date: "15 Dec 2026",
    plan: "Free",
    usage: "3 credits",
    note: "Three credits total. I skipped an optional question, then kept the default. The live preview appeared before Lovable finished its own checks.",
    steps: [
      {
        ms: 149642,
        lastPendingMs: 111006,
        bound: "upper",
        image: "lovable-1.jpg",
        alt: "Lovable’s cream page pairs a serif headline with an arched cycling photo above a green ride list.",
        outcome: "observed",
        cost: "2 credits",
        note: "Five dated rides, a group photo and a working FAQ. I opened the bike question.",
      },
      {
        ms: 15379,
        image: "lovable-2.jpg",
        alt: "Lovable’s updated Weekend riders headline wraps across two lines next to the original photograph.",
        outcome: "observed",
        cost: "0.2 credits",
        note: "The new headline wrapped onto two lines. The layout, photo and ride list stayed in place.",
      },
      {
        ms: 38850,
        image: "lovable-3.jpg",
        alt: "Lovable’s updated club page with five adjacent bars between the ride list and the FAQ.",
        outcome: "observed",
        cost: "0.8 credits",
        note: "All 16 rides accounted for. Five adjacent bars with counts 5, 4, 2, 3, 2 and units in km.",
      },
    ],
  },
  bolt: {
    date: "15 Dec 2026",
    plan: "Free",
    mode: "Standard",
    usage: "Unreported",
    note: "Bolt showed account-wide usage only. No project token count was available. A first-run survey overlapped the build.",
    steps: [
      {
        ms: 105819,
        lastPendingMs: 66433,
        bound: "upper",
        image: "bolt-1.jpg",
        alt: "Bolt’s cycling site uses light type over a dark green photo, five rows of rides and a stacked FAQ.",
        outcome: "observed",
        cost: "Tokens unreported",
        note: "Five rides and six questions. Expanding the bike question closed the first answer.",
      },
      {
        ms: 65216,
        lastPendingMs: 48600,
        bound: "upper",
        image: "bolt-2.jpg",
        alt: "Weekend riders replaces the headline on Bolt’s full-width photo.",
        outcome: "observed",
        cost: "Tokens unreported",
        note: "Headline and browser title changed. The first FAQ reopened after the update.",
      },
      {
        ms: 50844,
        image: "bolt-3.jpg",
        alt: "Bolt’s page with a five-bar Ride lengths chart between the ride listings and FAQ.",
        outcome: "observed",
        cost: "Tokens unreported",
        note: "The five intervals and counts matched. Gaps between the bars make it read like a bar chart.",
      },
    ],
  },
  fluid: {
    date: new Date(build.submitted).toLocaleDateString("en-GB", {
      day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
    }),
    plan: session.host === "preview" ? "Hosted preview" : "Production API",
    mode: buildCall?.provider === "claude" ? "Claude Haiku 5.5" : "GPT-6 Luna · " + effort,
    usage: fluidCost,
    note: number(fluidUse.input) + " input and " + number(fluidUse.output) +
      " output tokens. Both changes ran in the browser. The screenshots omit the editor controls.",
    steps: [
      {
        ms: build.ms,
        image: "fluid-1.jpg",
        alt: "A green Ride together headline above four cyclists under trees, a schedule of four rides and a dark green FAQ.",
        outcome: "observed",
        cost: fluidCost,
        note: "Canopy Loop leads the four-ride schedule. Each ride has a save button. The FAQ opened and closed.",
      },
      {
        ms: headline.ms,
        image: "fluid-2.jpg",
        alt: "Weekend riders on two lines beside the ride and FAQ buttons, above the original group photo.",
        outcome: "observed",
        cost: "$0 · local",
        note: "The new headline wraps to two lines. The page kept its photo, ride list and working FAQ.",
      },
      {
        ms: histogram.ms,
        image: "fluid-3.jpg",
        alt: "Ride lengths shows 16 distances in five bins, a median of 13 km and controls to edit the data.",
        outcome: "observed",
        cost: "$0 · local",
        note: "The five bins contain 5, 4, 2, 3 and 2 rides. The chart includes a bin slider and an Edit values button. The FAQ still works.",
      },
    ],
  },
  figma: {
    date: "15 Dec 2026",
    plan: "Free",
    mode: "Auto",
    usage: "57 AI credits",
    note: "57 AI credits in total. Captures show the relevant part of the preview. The connection paused during the initial build, so its time is an upper bound.",
    steps: [
      {
        ms: 116992,
        bound: "upper",
        image: "figma-1.jpg",
        alt: "Figma’s oversized Ride together headline sits over a city cycling photograph with a calendar button.",
        outcome: "observed",
        cost: "29 AI credits",
        note: "Working FAQ and three rides. The upcoming calendar said June 2025, already past at test time.",
      },
      {
        ms: 8630,
        image: "figma-2.jpg",
        alt: "Weekend riders wraps onto two lines above the unchanged photograph of a cycling group.",
        outcome: "observed",
        cost: "6 AI credits",
        note: "The new headline wrapped. The layout adapted and kept the original photo and punctuation.",
      },
      {
        ms: 22130,
        image: "figma-3.jpg",
        alt: "Figma’s green columns on lime with five integer ranges and a cream accordion below.",
        outcome: "observed",
        cost: "22 AI credits",
        note: "Counts matched. Figma used integer ranges from 5–10 to 29–35 and supplied a screen-reader description.",
      },
    ],
  },
  gemini: {
    date: "15 Dec 2026",
    plan: "Work Pro",
    mode: "Canvas · Hydrogen",
    planChecked: "16 Dec 2026",
    usage: "Unreported",
    note: "No token or per-request price was shown. Images show the corresponding part of the fullscreen preview.",
    steps: [
      {
        ms: 42363,
        bound: "upper",
        image: "gemini-1.jpg",
        alt: "Gemini’s two-column club page features a serif title and a green-tinted image with the next ride overlaid.",
        outcome: "observed",
        cost: "Unreported",
        note: "Four rides, five questions and a working FAQ. I filtered to gravel, joined the ride locally, then undid it.",
      },
      {
        ms: 9275,
        image: "gemini-2.jpg",
        alt: "Gemini’s Weekend riders headline sits on one line next to the same photo and Saturday ride card.",
        outcome: "observed",
        cost: "Unreported",
        note: "The new headline stayed on one line. All four ride buttons and the FAQ remained.",
      },
      {
        ms: 11590,
        image: "gemini-3.jpg",
        alt: "Gemini’s five dark green bars, each with a count and a distance range, above the FAQ.",
        outcome: "observed",
        cost: "Unreported",
        note: "All five counts and distances matched. Bars are separated and neighboring labels share a boundary.",
      },
    ],
  },
  claude: {
    date: "15 Dec 2026",
    plan: "Ultra",
    mode: "Fable 5.2 · Extra",
    planChecked: "16 Dec 2026",
    usage: "Unreported",
    note: "The web app didn’t show a price or token count for each change. Gaps between preview checks make the first and last times upper bounds.",
    steps: [
      {
        ms: 546202,
        bound: "upper",
        image: "claude-1.jpg",
        alt: "Claude’s green club page with a cream headline, a winding route and illustrated waypoints.",
        outcome: "observed",
        cost: "Unreported",
        note: "Four rides and an animated route illustration. The bike question opened and closed.",
      },
      {
        ms: 37263,
        image: "claude-2.jpg",
        alt: "Weekend riders with the original winding route and markers in Claude’s preview.",
        outcome: "observed",
        cost: "Unreported",
        note: "The headline changed. The route illustration and the four ride names stayed in place.",
      },
      {
        ms: 337359,
        bound: "upper",
        image: "claude-3.jpg",
        alt: "Claude’s five green bars with distance ticks, a written summary and an option to view a table.",
        cost: "Unreported",
        outcome: "observed",
        note: "Correct counts and half-open intervals, a text summary and an optional table. The final bin includes 35 km.",
      },
    ],
  },
  v0: {
    date: "15 Dec 2026",
    plan: "Free",
    mode: "v0 Max",
    usage: "≈ $1.54 balance drop",
    note: "The credit meter ended $1.54 below the free grant. The starting balance was rounded and the last $0.36 changed while the final turn finished. There was no itemized bill or token count.",
    steps: [
      {
        ms: 92591,
        image: "v0-1.jpg",
        alt: "An uppercase Ride together headline above a group photo and five rides on a forest green background.",
        outcome: "observed",
        cost: "Unreported",
        note: "Five rides and a sticky navigation bar. I opened the bike question. v0 continued checking the page after the preview appeared.",
      },
      {
        ms: 66401,
        lastPendingMs: 13500,
        bound: "upper",
        image: "v0-2.jpg",
        alt: "Weekend riders spans two lines above the same street photo, ride list and six FAQ entries.",
        outcome: "observed",
        cost: "Unreported",
        note: "The earlier check still showed the old title. The photo and ride list stayed in place.",
      },
      {
        ms: 26379,
        image: "v0-3.jpg",
        alt: "Five green bars labeled 5, 4, 2, 3 and 2 between the rides and FAQ, with a note about bin boundaries.",
        outcome: "observed",
        cost: "Unreported",
        note: "v0 plotted all 16 distances correctly. The caption explains the inclusive final boundary. The FAQ still opened and closed.",
      },
    ],
  },
};
export function time(observation?: Observation) {
  if (!observation || observation.ms === undefined) return "—";
  const { ms, bound, lastPendingMs } = observation;
  const round = bound === "upper" ? Math.ceil : bound === "lower" ? Math.floor : Math.round;
  const prefix = bound === "upper" ? "≤ " : bound === "lower" ? "≥ " : "";
  // An observer returning to a browser tab gives a bound, not a stopwatch
  // reading. Round bounds outwards and preserve the raw ms in the download.
  if (ms < 1000) return prefix + ms + " ms";
  const end = (round(ms / 100) / 10).toFixed(1) + " s";
  if (bound === "upper" && lastPendingMs != null) {
    return (Math.floor(lastPendingMs / 100) / 10).toFixed(1) + "–" + end;
  }
  return prefix + end;
}

// The demo was generated separately from the timed builder workflow.
// Its provider receipt covers one generation, not a browser timing.
export const clubExample: Trial = {
  date: "15 Dec 2026",
  plan: "Separate generation",
  mode: "GPT-6 Luna · Low",
  usage: "$0.000747",
  note: "We re-rendered a separate generation with the new layout rules and a built-in AI-generated cycling image. The token estimate covers the site plan. Both follow-ups ran locally.",
  steps: [
    {
      image: "club-1.jpg",
      alt: "Ride together above a wide photograph-style illustration of four cyclists on a tree-lined street, followed by four dates and an FAQ.",
      outcome: "observed",
      note: "A separate saved example, with a bookmarked ride control in the hero.",
      cost: "$0.000747",
    },
    {
      image: "club-2.jpg",
      alt: "Weekend riders wraps onto two lines alongside the same group of cyclists and ride schedule.",
      outcome: "observed",
      note: "The revised heading keeps the existing photo and event controls.",
      cost: "$0 · local",
    },
    {
      image: "club-3.jpg",
      alt: "A chart of the sixteen distances appears after the ride schedule with counts 5, 4, 2, 3 and 2 and median 13 km.",
      outcome: "observed",
      note: "Five bins sit between the ride list and questions. The FAQ opened and closed at every step.",
      cost: "$0 · local",
    },
  ],
};

// Fractional vertical crop of the excess height in long captures. The full
// file remains available in the viewer and the evidence download.
export function chartPosition(id: Service, step: Step) {
  if (step !== 2) return 0;
  const position: Partial<Record<Service, number>> = { fluid: 77, lovable: 74, bolt: 61, v0: 74 };
  return position[id] ?? 0;
}

export function captureType(item?: Observation) {
  if (item?.outcome === "blocked") return item.image ? "Notice" : undefined;
  if (item?.image) return /^(?:fluid|lovable|bolt|v0|club)-/.test(item.image) ? "Full page" : "Partial view";
}
