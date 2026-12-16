import { services, type Service, type Step } from "./builders.ts";

// Accept only known public report anchors. Keep arbitrary URL fragments
// out of DOM selectors and preserve the editor’s own tour and seed links.
const topics = [
  "crm", "architecture", "stock", "comparison", "wording", "screenshots", "models", "costs",
] as const;
export type ReportTopic = "overview" | (typeof topics)[number];
export function readReport(hash: string): ReportTopic | null {
  if (hash === "#learn") return "overview";
  return topics.find((id) => hash === "#learn/" + id) ?? null;
}

export type Comparison = { other: Exclude<Service, "fluid">; all: boolean; step: Step };
export const initialComparison: Comparison = { other: "lovable", all: false, step: 0 };
const stages = ["build", "headline", "histogram"] as const;
const path = "/fluid/demo/club";

// Share only a public benchmark selection. The caller might be on a
// private draft, a seed URL, or a preview URL with query parameters.
export function comparisonPath({ other, all, step }: Comparison) {
  return path + "#compare/" + (all ? "all" : other) + "/" + stages[step];
}

export function readComparison({ pathname, hash }: Pick<URL, "pathname" | "hash">): Comparison | null {
  if (pathname !== path) return null;
  const [prefix, tool, stage, ...extra] = hash.split("/");
  if (prefix !== "#compare" || extra.length) return null;
  const step = stages.findIndex((name) => stage === name);
  if (step !== 0 && step !== 1 && step !== 2) return null;
  if (tool === "all") return { ...initialComparison, all: true, step };
  const other = (Object.keys(services) as Service[]).find((id) => id === tool);
  return other && other !== "fluid" ? { other, all: false, step } : null;
}
