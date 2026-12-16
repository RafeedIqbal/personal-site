import { FluidError } from "../design.ts";
import { fieldName } from "../taskSchema.ts";
import { live, newDeal, changeStage, stages, odds, type Deal } from "./data.ts";
import { workflowSchema, type Sales, type PipelineStep } from "./schema.ts";

const defaults: PipelineStep[] = stages.slice(0, 3).map((id) => ({ id, label: id, chance: odds[id] }));
const outcomes = stages.slice(3).map((id) => ({ id, label: id, chance: odds[id] }));
export const openStages = (s: Sales) => s.workflow ?? defaults;
export const stageOptions = (s: Sales) => [...openStages(s), ...outcomes];
export const stageId = (d: Deal, s: Sales) =>
  live(d) && d.step && s.workflow?.some((v) => v.id === d.step) ? d.step : d.stage;
export const stageLabel = (id: string, s: Sales) => s.workflow?.find((step) => step.id === id)?.label ?? id;
export const stageFor = (raw: string, s: Sales) =>
  stageOptions(s).find((step) => [step.id, step.label].some((v) => fieldName(v) === fieldName(raw)));

export function moveTo(d: Deal, key: string, s: Sales, day: string) {
  const step = stageFor(key, s);
  if (!step || stageId(d, s) === step.id) return d;
  const builtin = stages.find((n) => n === step.id);
  // A custom step has its own identity. The underlying built-in stage is
  // retained for a previous layout that predates this step.
  const stage = builtin ?? (live(d) ? d.stage : "Proposal");
  const next = changeStage(d, stage, day);
  return { ...next, step: builtin ? undefined : step.id, probability: step.chance };
}
export function newOpportunity(id: string, day: string, s: Sales, stage = openStages(s)[0]) {
  const d = newDeal(id, day);
  return { ...moveTo(d, stage.id, s, day), probability: stage.chance };
}
export function extraStage(label: string, chance: number): PipelineStep {
  const suffix = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return { id: "step_" + suffix, label, chance };
}
export function validateWorkflow(steps: PipelineStep[]) {
  const parsed = workflowSchema.safeParse(steps);
  if (!parsed.success)
    throw new FluidError(
      "Keep 3 to 8 open stages, unique names up to 28 characters and probabilities from 0 to 100%. Won and Lost are reserved.",
    );
  return parsed.data;
}

export function changePipeline(s: Sales, raw: string) {
  const both = /^((?:add|insert|create) .+? stage(?: at \d+%)?) (?:and |then )+(rename .+? to .+)$/i.exec(
    raw.trim(),
  );
  if (both) {
    const copy = { ...s };
    if (!changePipeline(copy, both[1]) || !changePipeline(copy, both[2])) return false;
    Object.assign(s, copy);
    return true;
  }
  let text = raw
    .trim()
    .replace(
      /^(add|create|insert) (?:an? |one )?(?:new )?(?!stage )(.+?) stage( (?:before|after|at|with) .+)?$/i,
      "$1 stage called $2$3",
    );
  const known = (key: string) => openStages(s).some((step) => fieldName(step.label) === fieldName(key));
  const shortRename = /^(?:rename|relabel) (?:the )?(.+?) to (.+)$/i.exec(text);
  if (shortRename && known(shortRename[1])) text = "Rename stage " + shortRename[1] + " to " + shortRename[2];
  const shortProbability = /^(?:set|make|change) (?:the )?(.+?) (?:to |at )?(\d+)%$/i.exec(text);
  if (shortProbability && known(shortProbability[1]))
    text = "Set probability for " + shortProbability[1] + " to " + shortProbability[2] + "%";
  const prefix = /^(?:the |my |our )?/i;
  const rename =
    /^(?:rename|relabel|change) (?:the )?(?:(?:pipeline |sales |deal )?stage (.+?)|(.+?) (?:deal |pipeline )?stage) to (.+)$/i.exec(
      text,
    );
  const add =
    /^(?:add|insert|create) (?:an? |one )?(?:new )?(?:(?:sales|deal|pipeline) )?stage (?:called |named |for )?(.+?)(?: (?:at|with|with a|with an) (\d+)%?(?: (?:win )?(?:rate|chance|probability))?)?(?: (before|after) (?:the )?(.+?)(?: stage)?)?$/i.exec(
      text,
    );
  const percent =
    /^(?:set|update|change) (?:the )?(?:(?:default )?(?:win |stage )?(?:probability|chance|odds) (?:for|of) (.+?)|(.+?)(?: stage)?(?: default)? (?:win )?(?:chance|probability|odds)) (?:to|at) (\d+)%$/i.exec(
      text,
    );
  const reorder =
    /^(?:move|put|place) (?:the )?(?:stage (.+?)|(.+?) stage) (before|after) (?:the )?(.+?)(?: stage)?$/i.exec(
      text,
    );
  if (!rename && !add && !percent && !reorder) return false;
  const steps = openStages(s).map((v) => ({ ...v }));
  const find = (key: string) => {
    const target = fieldName(key.replace(prefix, ""));
    const index = steps.findIndex((v) => fieldName(v.label) === target || fieldName(v.id) === target);
    if (index !== -1) return index;
    const ordinal = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"].indexOf(
      target,
    );
    return ordinal < steps.length ? ordinal : -1;
  };
  const clean = (name: string) => name.replace(/^["“]|["”]$/g, "").trim();
  function position(step: PipelineStep, where?: string, other?: string) {
    if (!other) return steps.push(step);
    const index = find(other);
    if (index < 0) {
      if (/^won$/i.test(other) && where?.toLowerCase() === "before") return steps.push(step);
      throw new FluidError("Choose another open stage to position it beside.");
    }
    steps.splice(index + Number(where?.toLowerCase() === "after"), 0, step);
  }
  if (add) {
    const label = clean(add[1]);
    if (find(label) >= 0) throw new FluidError("This stage already exists. Try changing its probability.");
    position(extraStage(label, Number(add[2] ?? 70)), add[3], add[4]);
  } else {
    const m = (rename ?? percent ?? reorder)!;
    const index = find(clean(m[1] ?? m[2]));
    if (index < 0) {
      if (percent) return false;
      throw new FluidError("Choose an existing open stage. Won and Lost are the final outcomes.");
    }
    if (rename) steps[index].label = clean(rename[3]);
    if (percent) steps[index].chance = Number(percent[3]);
    if (reorder) position(steps.splice(index, 1)[0], reorder[3], reorder[4]);
  }
  s.workflow = validateWorkflow(steps);
  s.group = "stage";
  return true;
}
