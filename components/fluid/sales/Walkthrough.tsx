import { useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { commission, money, rateLabel } from "@/lib/fluid/sales/metrics";
import type { Deal } from "@/lib/fluid/sales/data";
import { stageId, stageLabel } from "@/lib/fluid/sales/pipeline";
import { useCrm } from "./controller";
import "./walkthrough.css";

const prices = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

// The guide observes the app. Typing the same commands in Fluid, changing
// the amount in a form or using ordinary controls can advance it as well.
export function Walkthrough({ deal }: { deal: Deal }) {
  const { config, mode, follow, runExample, replace, edit, records, selected } = useCrm();
  const [start] = useState(deal.amount);
  const [step, advance] = useState(0);
  const hasRate = config.rate != null;
  const achieved = [
    deal.amount !== start,
    mode === "pipeline" && config.group === "owner",
    hasRate,
    mode === "forecast" && config.metric === "commission" && config.dimension === "owner",
    config.role === "finance",
  ];
  // Previewing a suggestion temporarily changes the surface. Only count the
  // change once the editor accepts it and the live controls return.
  if (runExample && achieved[step]) advance(step + 1);
  const visible = records.some((d) => d.id === deal.id);
  const payout = hasRate ? money(commission(deal, config)) : "";
  const inChart =
    hasRate && config.metric === "commission" && config.dimension === "owner" && mode === "forecast";
  const done = step >= achieved.length;
  const action =
    step === 1
      ? "Group deals by owner"
      : step === 2 || !hasRate
        ? "Calculate 8% commission"
        : step === 3
          ? "Chart commission by owner"
          : "Show the finance view";
  const title = done
    ? "Your changes are still here"
    : [
        "Change a deal value",
        "Turn your deals into a board",
        "Add a calculation",
        "Build a report from those values",
        "Switch to a different job",
      ][step];
  const tip = done
    ? "Try your own prompt below. Closing this guide keeps the workspace as it is."
    : step === 0
      ? "Pick a new value, then follow this deal across layouts."
      : step === 1
        ? "Each person gets a column. Look for " + deal.owner + "."
        : step === 2 || !hasRate
          ? "Add a commission column that updates when deal values change."
          : step === 3
            ? "Break commission down by owner. Select a result to see those deals."
            : "Bring forecasts, costs and profit into view. The underlying deals stay the same.";
  const sample =
    deal.amount > 0 && deal.amount < 8e10
      ? Math.max(deal.amount + 1, Math.round(deal.amount * 1.25))
      : deal.amount === 0
        ? 6000000
        : Math.round(deal.amount * 0.8);
  const exit = () => follow(null);
  return (
    <section className="rs-tour" aria-label="Live walkthrough">
      <div className="rs-tour-card">
        <div className="rs-tour-name">
          <button className="rs-link" type="button" onClick={() => edit(deal)} title={"View " + deal.company}>
            {deal.company}
          </button>
          <span>{stageLabel(stageId(deal, config), config)}</span>
        </div>
        <div className="rs-tour-value" aria-live="polite">
          <strong>{money(deal.amount)}</strong>
          {deal.amount !== start && <small>was {money(start)}</small>}
        </div>
        <div className="rs-tour-summary">
          <span>{deal.owner}</span>
          {hasRate && (
            <b>
              {payout} at {rateLabel(config)}
            </b>
          )}
          {selected.includes(deal.id) && <span>Selected</span>}
        </div>
        {!visible && <small>Outside the current filters</small>}
        {inChart && visible && (
          <small>
            {deal.stage === "Lost"
              ? "Lost deals pay no commission"
              : "Included in " + deal.owner + "’s total"}
          </small>
        )}
      </div>
      <div className="rs-tour-step">
        <div className="rs-tour-dots" aria-hidden>
          {achieved.map((_, i) => (
            <span key={i} data-lit={i <= step} />
          ))}
        </div>
        <h3 aria-live="polite">
          {!done && (
            <span>
              {step + 1} / {achieved.length} ·{" "}
            </span>
          )}
          {title}
        </h3>
        <p>{tip}</p>
        {!step ? (
          <form
            className="rs-inline"
            onSubmit={(e) => {
              e.preventDefault();
              const amount = Math.round(Number(new FormData(e.currentTarget).get("amount")) * 100);
              if (!Number.isSafeInteger(amount) || amount < 0 || amount > 1e11) return;
              // The live card already presents both amounts and announces the change.
              if (amount !== deal.amount) replace({ ...deal, amount }, "");
              advance(1);
            }}
          >
            <label className="rs-tour-amount">
              <span>$</span>
              <input
                aria-label="New deal value (USD)"
                type="number"
                required
                name="amount"
                min={0}
                max={1e9}
                step={0.01}
                defaultValue={sample / 100}
              />
            </label>
            <button type="submit" className="rs-primary" disabled={!runExample}>
              Update value <ArrowRight size={14} />
            </button>
            <button type="button" className="rs-link" disabled={!runExample} onClick={() => advance(1)}>
              Keep ${prices.format(deal.amount / 100)}
            </button>
          </form>
        ) : done ? (
          <button type="button" className="rs-btn" onClick={exit}>
            <Check size={15} />
            Finish walkthrough
          </button>
        ) : (
          <button
            type="button"
            className="rs-primary"
            disabled={!runExample}
            onClick={() => runExample?.(action)}
          >
            {action}
            <ArrowRight size={14} />
          </button>
        )}
      </div>
      <button className="rs-icon" type="button" aria-label="Close walkthrough" onClick={exit}>
        <X size={16} />
      </button>
    </section>
  );
}
