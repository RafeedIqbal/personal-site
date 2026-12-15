// From the 15 Dec 2026 study. Two efforts passed every initial build.
// Six extra briefs settled the tie on reliability (18 vs 13 valid).
// Table coordinates are the selected effort
// for each provider, median passing milliseconds, nanodollars per pass
// (including metered failures), and passes in twelve trials. Keep these
// small enough to use in the Worker without bundling the full report.
export type Task = "build" | "edit" | "restyle" | "data" | "photo";
type Results = [median: number, nanoUSD: number, passes: number];
type Policy = { effort: "none" | "low" | "medium"; claude: Results; openai: Results };
export const policy: Record<Task, Policy> = {
  build: { effort: "low", claude: [10404, 1900227, 11], openai: [6203, 603675, 12] },
  photo: { effort: "low", claude: [10376, 1856736, 11], openai: [5378, 582540, 12] },
  data: { effort: "medium", claude: [5962, 2278950, 8], openai: [6878, 778415, 12] },
  edit: { effort: "medium", claude: [4290, 843033, 12], openai: [3231, 226798, 12] },
  restyle: { effort: "medium", claude: [4393, 1454843, 7], openai: [4070, 413364, 8] },
};
