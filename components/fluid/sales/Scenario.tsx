import { ArrowUpRight, ChartNoAxesCombined, RotateCcw, X } from "lucide-react";
import { live, titleFor } from "@/lib/fluid/sales/data";
import { money, summarize } from "@/lib/fluid/sales/metrics";
import { discountedValue } from "@/lib/fluid/sales/pricing";
import { projectOpen, type Scenario } from "@/lib/fluid/sales/simulation";
import { Choice } from "./Parts";
import { useCrm } from "./controller";
import "./scenario.css";

export function ScenarioCard({ scenario }: { scenario: Scenario }) {
  const { records, filters, updateFilters, reset, edit, reviewDiscount } = useCrm();
  const open = records.filter(live);
  const selected = open.find((d) => d.id === scenario.target);
  const { projected, current, delta, total, count, scope, applied } = projectOpen(open, scenario);
  const offer = selected ? discountedValue(selected.amount, scenario.discount) : 0;
  const baseline = selected?.probability ?? (total ? Math.round((100 * current) / total) : 0);
  const change = (part: Partial<Scenario>) => updateFilters({ scenario: { ...scenario, ...part } });
  const close = () => updateFilters({ scenario: undefined });
  const unit = count === 1 ? "deal" : "deals";
  const range = (key: "chance" | "discount", label: string) => {
    const n = key === "chance" ? (scenario.chance ?? baseline) : scenario.discount;
    const unchanged = key === "chance" && scenario.chance === undefined && !scenario.target;
    return (
      <label>
        <span>
          {label}
          <b>{unchanged ? "As recorded" : n + "%"}</b>
        </span>
        <input
          type="range"
          aria-label={label}
          aria-valuetext={unchanged ? "Current deal probabilities" : n + "%"}
          min="0"
          max="100"
          value={n}
          step={Number.isInteger(n) ? 1 : 0.01}
          onChange={(event) => change({ [key]: Number(event.currentTarget.value) })}
        />
      </label>
    );
  };
  const dismiss = (
    <button
      className="rs-icon"
      type="button"
      aria-label="Close scenario"
      title="Close scenario"
      onClick={close}
    >
      <X size={16} />
    </button>
  );
  if (!applied) {
    return (
      <section className="rs-notice" aria-label="Forecast scenario">
        <span role="status">
          {scenario.target
            ? "This deal is closed, removed or filtered out."
            : "No open deals match this view."}
        </span>
        {open.length > 0 && (
          <button type="button" className="rs-link" onClick={() => change({ target: undefined })}>
            Use all open deals in this view
          </button>
        )}
        {!open.length && (
          <button type="button" className="rs-link" onClick={reset}>
            Clear filters
          </button>
        )}
        {dismiss}
      </section>
    );
  }
  const won = summarize(records).revenue;
  return (
    <section className="rs-panel rs-simulation" aria-label="Forecast scenario">
      <div className="rs-sim-result">
        <div className="rs-inline">
          <ChartNoAxesCombined size={17} aria-hidden />
          What if?
        </div>
        <h3>Weighted open pipeline</h3>
        <strong aria-live="polite" aria-atomic="true">
          {money(projected)}
        </strong>
        <p>
          <b>{delta === 0 ? "No change" : (delta > 0 ? "+" : "−") + money(Math.abs(delta))}</b>
          {" · "}
          {count} open {unit} in view
        </p>
        <div className="rs-sim-bars">
          {(
            [
              ["Current", current],
              ["Scenario", projected],
            ] as const
          ).map(([label, n]) => (
            <div key={label}>
              <span>
                {label}
                <b>{money(n)}</b>
              </span>
              <div aria-hidden>
                <i style={{ width: (total ? (100 * n) / total : 0) + "%" }} />
              </div>
            </div>
          ))}
        </div>
        {!!won && (
          <p>
            Including {money(won)} won · {money(won + projected)}
          </p>
        )}
      </div>
      <div className="rs-assumptions">
        <div className="rs-panel-head">
          <h3>Test a change</h3>
          <div className="rs-inline">
            <button
              type="button"
              className="rs-link"
              onClick={() => change({ chance: undefined, discount: 0 })}
            >
              <RotateCcw size={13} />
              Reset
            </button>
            {dismiss}
          </div>
        </div>
        <div className="rs-inline rs-sim-target">
          <Choice
            name="Simulate for"
            value={scenario.target ?? ""}
            onChange={(target) => change({ target: target || undefined })}
            options={[
              ["", "All open deals in view"],
              ...open.map((d): [string, string] => [d.id, titleFor(d)]),
            ]}
          />
          <b>{money(scope)}</b>
        </div>
        <div className="rs-sim-inputs">
          {range("chance", "Win probability")}
          {range("discount", "Discount")}
        </div>
        <p>
          {selected ? "Current probability " + selected.probability + "%. " : ""}The discount applies before
          weighting. Your records stay unchanged.
        </p>
        {selected && (
          <div className="rs-inline">
            {offer < selected.amount && (
              <button
                type="button"
                className="rs-btn"
                onClick={() => reviewDiscount(selected, scenario.discount)}
              >
                Review discount · {money(offer)}
              </button>
            )}
            <button type="button" className="rs-link" onClick={() => edit(selected)}>
              View deal <ArrowUpRight size={15} />
            </button>
          </div>
        )}
        {filters.slice && <p>Uses only deals in the selected chart group.</p>}
      </div>
    </section>
  );
}
