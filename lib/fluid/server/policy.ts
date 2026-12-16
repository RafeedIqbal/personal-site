// From the 2026-12-16 UTC study. Regenerate with npm run eval:fluid:policy -- --export.
// Per provider, store median passing milliseconds, known nanodollars per
// pass (including metered failures), and passes in twelve matched trials.
// The Worker updates these starting estimates with live observations.
export type Task = "build" | "edit" | "restyle" | "data" | "photo";
type Results = [median: number, nanoUSD: number, passes: number];
type Policy = { effort: "none" | "low" | "medium"; claude: Results; openai: Results };
export const policy: Record<Task, Policy> = {
  build: { effort: "low", claude: [10990, 2001173, 11], openai: [4704, 409788, 12] },
  photo: { effort: "low", claude: [10818, 1785692, 12], openai: [3663, 363130, 12] },
  data: { effort: "none", claude: [6861, 2168133, 9], openai: [2871, 352933, 11] },
  edit: { effort: "medium", claude: [4036, 940667, 12], openai: [2350, 247818, 12] },
  restyle: { effort: "none", claude: [3499, 833942, 12], openai: [1097, 151761, 12] },
};
