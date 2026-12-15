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
  replit: {
    name: "Replit Agent",
    scope:
      "An agent for planning, building and testing software, with backend and publishing tools. This brief uses only a small part of that workflow.",
    url: "https://docs.replit.com/features/agent/overview",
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
  omni: {
    name: "Airtable Omni",
    scope:
      "Generates interface elements, layouts and visualizations around Airtable data. An empty website brief gives it less context than a real base.",
    url: "https://support.airtable.com/articles/6845086569-AI-generated-interface-elements-in-Airtable",
  },
};
export type Service = keyof typeof services;
export type Step = 0 | 1 | 2;
export type Observation = {
  ms?: number;
  bound?: "upper" | "lower";
  note: string;
  cost?: string;
  image?: string;
  alt?: string;
  outcome: "observed" | "partial" | "blocked";
};
export type Trial = {
  date: string;
  plan: string;
  note: string;
  steps: Observation[];
};
export const trials: Partial<Record<Service, Trial>> = {
  lovable: {
    date: "15 Dec 2026",
    plan: "Free",
    note: "Three credits total. I skipped an optional question, then kept the default. The live preview appeared before Lovable finished its own checks.",
    steps: [
      {
        ms: 149642,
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
    plan: "Free · Standard",
    note: "Bolt showed account-wide usage only. No project token count was available. A first-run survey overlapped the build.",
    steps: [
      {
        ms: 105819,
        bound: "upper",
        image: "bolt-1.jpg",
        alt: "Bolt’s cycling site uses light type over a dark green photo, five rows of rides and a stacked FAQ.",
        outcome: "observed",
        cost: "Tokens unreported",
        note: "Five rides and six questions. Expanding the bike question closed the first answer.",
      },
      {
        ms: 65216,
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
};
export function time(observation?: Observation) {
  if (!observation || observation.ms === undefined) return "—";
  const { ms, bound } = observation;
  const round = bound === "upper" ? Math.ceil : bound === "lower" ? Math.floor : Math.round;
  const scale = ms < 1000 ? 1 : ms < 10000 ? 10 : 100;
  const n = round(ms / scale) * scale;
  return (
    (bound === "upper" ? "≤ " : bound === "lower" ? "≥ " : "") +
    (n < 1000 ? n + " ms" : (n / 1000).toFixed(n < 10000 ? 2 : 1) + " s")
  );
}
