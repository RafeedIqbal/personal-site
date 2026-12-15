import { ArrowUpRight } from "lucide-react";
import { palette, contrast } from "@/lib/fluid/colors";
import type { Part } from "@/lib/fluid/design";
import { canGroup } from "@/lib/fluid/taskSchema";
import { currentMode, modesFor } from "@/lib/fluid/modes";
import { trialFor, viewPrompt } from "@/lib/fluid/trials";
import { useInteractions } from "./Interactions";

// A short, reversible preview of the actual edit. Only the editor shows
// these prompts. No tutorial chrome travels with a shared seed.
export function LiveGuide({ part }: { part: Part }) {
  const { showMode, suggest, design } = useInteractions();
  if (!showMode || !design || design.parts.length !== 1) return null;
  const trial = trialFor(part.kind);
  if (!trial) return null;
  const view = currentMode(design, part);
  const commands =
    part.kind === "workspace"
      ? [
          view === "calendar" ? "Show as a list" : "Switch to calendar view",
          part.settings.breakdown
            ? part.settings.measure
              ? part.settings.grouping === "owner" && view === "board"
                ? "Group tasks by status"
                : "Group tasks by person"
              : "Add time estimates"
            : "Show team workload",
        ]
      : modesFor(part.kind)
          .filter((value) => value !== view)
          .slice(0, 2)
          .map(viewPrompt);
  if (part.kind === "workspace") {
    const { fields = [], grouping, breakdown, order } = part.settings;
    const priority = fields.find((field) => field.label.toLowerCase() === "priority");
    const field = priority ?? fields.find(canGroup) ?? fields[0];
    if (!priority && fields.length < 6) commands.push("Add a priority field");
    else if (field && canGroup(field) && (grouping !== field.key || view !== "board"))
      commands.push("Group tasks by " + field.label);
    else if (field && canGroup(field) && breakdown !== field.key)
      commands.push("Chart tasks by " + field.label);
    else if (field && order?.by !== field.key) commands.push("Sort tasks by " + field.label);
    else commands.push("Show one task at a time");
    // On small screens only two prompts fit. Advance the second example
    // once a visitor has tried both the chart and time estimates.
    if (breakdown && part.settings.measure && !priority && fields.length < 6) {
      [commands[1], commands[2]] = [commands[2], commands[1]];
    }
  }
  const paper = design.theme.background ?? palette(design.theme)[0];
  commands.push(
    contrast(paper, "#ffffff") > contrast(paper, "#000000") ? "Switch to light mode" : "Switch to dark mode",
  );
  function mobile(command: string) {
    return command.replace(/^(?:Switch to |Show (?=team )|Add (?:a )?)/, "");
  }
  return (
    <div className="fd-experiment">
      <span>{trial[2]}</span>
      <div role="group" aria-label="Try a change">
        {commands.map((command) => (
          <button
            key={command}
            aria-label={command}
            type="button"
            disabled={!suggest}
            onClick={() => suggest?.(command)}
          >
            <span>{command}</span>
            <span>{mobile(command)}</span>
            <ArrowUpRight size={14} aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}
