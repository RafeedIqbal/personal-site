// From the 2026-12-16 UTC study. Regenerate with npm run eval:fluid:policy -- --export.
// Per provider, store median passing milliseconds, known nanodollars per
// pass (including metered failures), and passes in twelve matched trials.
// The Worker updates these starting estimates with live observations.
export type Task = "build" | "edit" | "restyle" | "data" | "photo";
type Results = [median: number, nanoUSD: number, passes: number];
type Policy = { effort: "none" | "low" | "medium"; claude: Results; openai: Results };
export const policy: Record<Task, Policy> = {
  build: { effort: "low", claude: [11358, 2276840, 10], openai: [5066, 405038, 12] },
  photo: { effort: "low", claude: [11050, 2027164, 11], openai: [4757, 353713, 12] },
  data: { effort: "low", claude: [6684, 2809671, 7], openai: [3962, 336688, 12] },
  edit: { effort: "medium", claude: [4847, 954542, 12], openai: [2865, 240401, 12] },
  restyle: { effort: "none", claude: [3092, 809358, 12], openai: [1282, 151261, 12] },
};
