import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { extraStage, openStages, stageId, validateWorkflow } from "@/lib/fluid/sales/pipeline";
import { useCrm } from "./controller";

export function PipelineEditor() {
  const { config, deals, draft, close, update, warn, warning } = useCrm();
  const [steps, setSteps] = useState(() => openStages(config));
  const [message, announce] = useState("");
  function move(from: number, to: number) {
    const next = steps.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    setSteps(next);
    announce("Moved stage " + (from + 1) + " to position " + (to + 1) + ".");
  }
  function add() {
    const step = extraStage("", 70);
    setSteps([...steps, step]);
    requestAnimationFrame(() => document.getElementById("stage-" + step.id)?.focus());
  }
  return (
    <form
      className="rs-stage-editor rs-edit-form"
      onInput={() => {
        if (warning) warn("");
      }}
      onFocusCapture={(e) => {
        // WebKit may reveal only the last few pixels of a newly focused
        // number input after validation has resized the dialog.
        if (e.target instanceof HTMLInputElement)
          e.target.closest(".rs-step")?.scrollIntoView({ block: "nearest", behavior: "instant" });
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        try {
          const workflow = validateWorkflow(
            steps.map(({ id }) => ({
              id,
              label: String(data.get("label-" + id)),
              chance: Number(data.get("chance-" + id)),
            })),
          );
          update({ workflow, group: "stage" }, "pipeline");
          close();
        } catch (error) {
          warn(error instanceof Error ? error.message : "Check your stage names and probabilities.");
          e.currentTarget.closest("dialog")?.scrollTo({ top: 0 });
        }
      }}
    >
      <div className="rs-edit-scroll">
        <p>
          New deals start in the first stage. A deal takes the default win probability when it enters a stage.
          Editing these defaults keeps existing forecasts intact.
        </p>
        <span className="sr-only" role="status">
          {message}
        </span>
        <div className="rs-steps">
          {steps.map((step, i) => {
            const { id, label, chance } = step;
            const count = deals.filter((d) => stageId(d, config) === id).length;
            const used = !!count || (!!draft && stageId(draft.value, config) === id);
            const removable = id.startsWith("step_");
            const name = label || "stage " + (i + 1);
            return (
              <div key={id} className="rs-step">
                <label>
                  Stage {i + 1}
                  <input
                    required
                    id={"stage-" + id}
                    name={"label-" + id}
                    maxLength={28}
                    defaultValue={label}
                    placeholder="Stage name"
                    data-initial-focus={i === 0 || undefined}
                  />
                </label>
                <label>
                  Win %
                  <input
                    aria-label={"Win probability for " + name}
                    required
                    type="number"
                    min="0"
                    max="100"
                    name={"chance-" + id}
                    defaultValue={chance}
                  />
                </label>
                <div className="rs-inline">
                  <span className="rs-count">
                    {count} {count === 1 ? "deal" : "deals"}
                  </span>
                  <button
                    type="button"
                    className="rs-icon"
                    disabled={!i}
                    onClick={() => move(i, i - 1)}
                    aria-label={"Move " + name + " earlier"}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    className="rs-icon"
                    disabled={i === steps.length - 1}
                    onClick={() => move(i, i + 1)}
                    aria-label={"Move " + name + " later"}
                  >
                    <ArrowDown size={16} />
                  </button>
                  {removable && (
                    <button
                      type="button"
                      className="rs-icon"
                      disabled={used}
                      onClick={() => {
                        setSteps(steps.filter((v) => v.id !== id));
                        announce("Removed " + name + ".");
                      }}
                      aria-label={"Remove " + name + " stage"}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p>Won and Lost always come last. You can remove an added stage after moving its deals and drafts.</p>
      </div>
      <div className="rs-form-actions">
        <button type="button" className="rs-link" disabled={steps.length >= 8} onClick={add}>
          <Plus size={16} />
          Add stage
        </button>
        <button type="button" className="rs-btn" onClick={close}>
          Cancel
        </button>
        <button className="rs-primary" type="submit">
          Save stages
        </button>
      </div>
    </form>
  );
}
