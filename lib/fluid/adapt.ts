import { taskFieldEdit } from "./taskFields.ts";
import { filteredView, workspaceRequest, workspaceScope } from "./workspace.ts";
import { starterStyle } from "./alignment.ts";
import { aliases } from "./aliases.ts";
import { insert } from "./catalog.ts";
import { FluidError, single, type Design } from "./design.ts";
import { setMode, currentMode, modesFor, resolveMode } from "./modes.ts";

export const demo = (value: string) =>
  /^(?:(?:open|try|start|show|launch|run)(?: me)? (?:a |the )?)?(?:(?:interactive|live|fluid|adaptive|workspace|task|crm|sales|dynamic ui|live workspace) )?demo$/.test(
    value,
  );

// Use a narrow command grammar here. A request to insert an independent
// bar chart or a progress indicator must still create that component.
function workloadRequest(input: string, onlyChart: boolean) {
  if (
    /^(?:who has (?:the )?(?:most work|heaviest workload|most tasks)|who.s (?:the )?busiest|workload|team workload)$/.test(
      input,
    )
  )
    return "owner";
  if (/^(?:chart|graph|plot) (?:by|per) (?:person|owner|assignee|teammate)$/.test(input)) return "owner";
  if (/^(?:chart|graph|plot) (?:by|per) (?:day|date|weekday|due date)$/.test(input)) return "day";
  if (/^(?:chart|graph|plot) (?:by|per) (?:status|stage)$/.test(input)) return "status";
  if (
    /^(?:hide|close|remove) (?:the |my )?(?:team |task )?(?:workload|progress)(?: chart| graph| breakdown)?$/.test(
      input,
    ) ||
    (onlyChart && /^(?:hide|close|remove) (?:the |my )?(?:chart|breakdown)$/.test(input))
  )
    return "hide";
  const action = /^(show|chart|plot|graph|add|display|visualize|break down|give me)(?: me)? (.+)$/.exec(
    input,
  );
  if (!action) return;
  const group =
    / (?:grouped )?(?:by|per|for each) (?:the )?(owner|person|assignee|team member|teammate|day|date|due date|weekday|status|stage)$/.exec(
      action[2],
    );
  const subject = action[2]
    .slice(0, group?.index)
    .replace(/^(?:a |an |the )?(?:live )?(?:bar )?(?:chart|graph|breakdown|summary) of /, "")
    .replace(/^(?:a |an |the |our |my )?(?:live )?(?:team |project )?/, "");
  const chart = /^(?:task |workload |progress )(?:bar )?(?:chart|graph|breakdown|summary)$/.test(subject);
  const tasks =
    subject === "tasks" &&
    (group || /^(?:chart|plot|graph|visualize|break down)$/.test(action[1]) || / of /.test(action[2]));
  if (!chart && !tasks && subject !== "workload" && !(subject === "progress" && group)) return;
  if (group && /day|date/.test(group[1])) return "day";
  if (group && /status|stage/.test(group[1])) return "status";
  return "owner";
}

// Parse only complete commands. Free-form requests still go to the planner.
// Never convert the page's data into a different record shape to change a view.
export function adapt(design: Design, s: string, focus: string, existing: boolean, raw = s) {
  const selected = design.parts.find((p) => p.id === focus);
  function find(subject?: string) {
    if (!subject || /^(?:it|this|that|section|this section|selected section)$/.test(subject)) {
      if (selected) return selected;
      const sections = design.parts.filter((p) => !["navbar", "sidebar", "hero", "footer"].includes(p.kind));
      return sections.length === 1 ? sections[0] : undefined;
    }
    const kind = aliases.get(subject);
    const matches = design.parts.filter((p) => (kind ? p.kind === kind : p.title.toLowerCase() === subject));
    if (selected && matches.includes(selected)) return selected;
    if (matches.length > 1) throw new FluidError("Select the section you want to change first.");
    return matches[0];
  }

  if (!existing) {
    const launch = /^(?:open|launch|try) (?:a |an |the )?(.+)$/.exec(s);
    const kind = launch && aliases.get(launch[1]);
    if (kind) {
      design.theme.style = starterStyle(kind);
      return insert(design, kind);
    }
  }
  const add =
    /^(?:add|insert|create) (?:an? |the )?(.+) (?:in|with|as) (?:the |an? )?([a-z]+(?: [a-z]+){0,2}?)(?: (?:variant|layout|view|mode))?$/.exec(
      s,
    );
  if (add) {
    const kind = aliases.get(add[1]);
    const mode = kind && resolveMode(kind, add[2]);
    if (kind && mode) {
      if (!existing) design.theme.style = starterStyle(kind);
      const item = insert(design, kind);
      if (kind === "hero" && !existing) item.image = "studio";
      if (single.has(kind) && item.settings.variant === mode) return item;
      return setMode(design, item, mode);
    }
  }
  if (!existing) return;
  const simple =
    /^(?:switch to|use|change to|show(?: in| as)?|try) (?:a |an |the )?([a-z]+(?: [a-z]+){0,2}) (?:view|mode|layout|variant)$/.exec(
      s,
    );
  if (simple) {
    const part = find();
    const mode = part && resolveMode(part.kind, simple[1]);
    if (part && mode) return setMode(design, part, mode);
  }
  const next =
    /^(?:try|use|show|give me) (?:another|a different|a new) (?:(.+?) )?(?:variant|view|layout)$/.exec(s);
  if (next && next[1] !== "hero") {
    const part = find(next[1]);
    if (part) {
      const list = modesFor(part.kind).filter(
        (v) => v !== "jump" || design.parts.some((p) => !["navbar", "sidebar", "button"].includes(p.kind)),
      );
      if (list.length)
        return setMode(design, part, list[(list.indexOf(currentMode(design, part)) + 1) % list.length]);
    }
  }
  const named =
    /^(?:make|change|set|switch|use|show|display|turn) (?:the |my )?(.+?) (?:variant|view|layout|mode) (?:to )?([a-z]+(?: [a-z]+){0,2})$/.exec(
      s,
    );
  const view =
    /^(?:show|switch|turn|change|convert|make|display|view|put|use) (?:(?:the |my )?(.+?) )?(?:in |as |into |to )?(?:an? |the )?([a-z]+)(?: view| layout| mode| variant)?$/.exec(
      s,
    );
  const task = design.parts.filter((p) => p.kind === "workspace");
  const workspace = selected?.kind === "workspace" ? selected : task.length === 1 ? task[0] : undefined;
  // A projection of private task data belongs inside the existing workspace.
  // Only the chosen grouping enters the design. No rows or task titles need
  // to travel to a model, the gallery, or a shared snapshot.
  // “One task at a time” is a complete view request, even with a
  // project that has time fields. Resolve it before the field grammar.
  if (
    /^(?:(?:let me|please|can you) )?(?:(?:show|see|focus on|display|give)(?: me)? )?(?:just |only )?(?:1|one|a single) task(?: at a time)?$/.test(
      s,
    )
  ) {
    if (workspace) return setMode(design, workspace, "focus");
    if (task.length > 1) throw new FluidError("Select the workspace you want to change first.");
  }
  if (workspace && taskFieldEdit(workspace.settings, raw)) return workspace;
  if (!workspace && task.length > 1 && taskFieldEdit({}, raw))
    throw new FluidError("Select the workspace you want to change first.");
  const singleApp = design.parts.length === 1 && workspace;
  const breakdown =
    singleApp &&
    /^(?:(?:show|display|create|add|give)(?: me)? )?(?:a |the |our |my )?(?:live )?(?:chart|graph|task chart|workload chart)$/.test(
      s,
    )
      ? "owner"
      : singleApp &&
          /^(?:(?:show|display|track|chart|visualize|see|check)(?: me)? )?(?:my |our |team |project )?progress(?: so far)?$/.test(
            s,
          )
        ? "status"
        : workloadRequest(s, design.parts.length === 1 && !!workspace?.settings.breakdown);
  const controls = workspaceRequest(s);
  const projected = filteredView(s);
  if ((controls || breakdown || projected || workspaceScope(s)) && task.length > 1 && !workspace)
    throw new FluidError("Select the workspace you want to change first.");
  if (projected && workspace) {
    if (projected.scope) workspace.settings.scope = projected.scope;
    if (projected.density) workspace.settings.density = projected.density;
    return setMode(design, workspace, projected.view);
  }
  if (controls && workspace) {
    const { measure, hide, chart, board } = controls;
    if (board) {
      if (board !== "day") workspace.settings.grouping = board;
      return setMode(design, workspace, board === "day" ? "calendar" : "board");
    }
    if (hide) {
      if (workspace.settings.measure !== hide) return;
      delete workspace.settings.measure;
    }
    if (measure) workspace.settings.measure = measure;
    if (chart) workspace.settings.breakdown = chart;
    return workspace;
  }
  if (breakdown && workspace) {
    if (breakdown === "hide") delete workspace.settings.breakdown;
    else workspace.settings.breakdown = breakdown;
    return workspace;
  }
  if (workspace) {
    const layout =
      /^(?:(?:i want|please|can you|let me) )?(?:(?:switch|change|view|use|show|display|make|put|turn|give)(?: me)? )?(?:(?:all |my |these |the )?(?:it|tasks?|todo|this|workspace|board|list|project|everything) )?(?:(?:on|in|as|into|to) )?(?:a |an |the )?(?:kanban |weekly |task )?(calendar|kanban|list|board|focus|timeline|table)(?: view| mode| format| instead)?$/.exec(
        s,
      );
    if (layout) {
      if (/\bmy tasks?\b/.test(s)) workspace.settings.scope = "mine";
      if (/\ball tasks?\b/.test(s)) workspace.settings.scope = "all";
      const mode =
        ({ kanban: "board", table: "list", timeline: "calendar" } as Record<string, string>)[layout[1]] ??
        layout[1];
      return setMode(design, workspace, mode);
    }
    const scope = workspaceScope(s);
    if (scope) {
      workspace.settings.scope = scope;
      return workspace;
    }
  }
  const match = named ?? view;
  if (match) {
    const subject = named ? named[1] : match[1]?.replace(/ (?:as|in|into|to)(?: (?:a|an|the))?$/, "");
    const part = find(subject);
    const mode = part && resolveMode(part.kind, match[2]);
    if (part && mode && (named || /\b(?:view|variant|mode|layout|in|as|into|to)\b/.test(s))) {
      return setMode(design, part, mode);
    }
  }
  const density =
    /^(?:make |switch to |use |set )?(?:(?:the )?(it|this|workspace|page|site|layout|interface|everything|section) )?(?:more |a )?(compact|condensed|comfortable|roomy|spacious)(?: (?:mode|view|layout|density))?$/.exec(
      s,
    );
  if (density) {
    const value =
      density[2] === "comfortable"
        ? "comfortable"
        : /compact|condensed/.test(density[2])
          ? "compact"
          : "roomy";
    const part =
      density[1] === "workspace"
        ? workspace
        : /^(it|this|section)$/.test(density[1] ?? "")
          ? find()
          : undefined;
    if (!part && /^(it|this|section|workspace)$/.test(density[1] ?? "")) return;
    const targets = part ? [part] : design.parts;
    for (const item of targets) item.settings.density = value;
    return part ?? { id: "page" };
  }
}
