import { percentile } from "./metrics.ts";

// Public test inputs. The postconditions belong to the browser harness, so
// a changed prompt cannot count as passing just because the composer opens.
export const changes = [
  ["board", "Group deals by owner"],
  ["priority", "Add a priority field"],
  ["commission", "Calculate 8% commission"],
  ["chart", "Chart commission by owner"],
  ["bins", "Add a histogram of deal values"],
  ["dark", "Switch to dark mode"],
  ["rep", "Plan my day as a sales rep"],
  ["lead", "Build my team dashboard"],
  ["finance", "Show the finance view"],
  ["stage", "Add a stage called Negotiation at 90%"],
  ["selection", "Show selected deals"],
] as const;
export type Change = (typeof changes)[number][0];
export const frames = [
  { width: 1440, height: 960 },
  { width: 390, height: 844 },
];
export type Observation = {
  round: number;
  width: number;
  step: string;
  inputMs: number;
  submitMs: number;
};
export function distribution(samples: Observation[], metric: "inputMs" | "submitMs" = "submitMs") {
  const values = samples.map((s) => s[metric]);
  return {
    count: values.length,
    median: percentile(values, 0.5),
    p95: percentile(values, 0.95),
    max: percentile(values, 1),
  };
}
