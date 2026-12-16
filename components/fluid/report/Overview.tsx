import { useState } from "react";
import { ArrowUpRight, ChartNoAxesColumn, Columns2, Table2 } from "lucide-react";
import { changeStage, starterDeals } from "@/lib/fluid/sales/data";
import { money, summarize } from "@/lib/fluid/sales/metrics";

const sample = starterDeals("2026-12-15").deals.slice(0, 3);
const views = [
  ["Deals", Table2],
  ["Board", Columns2],
  ["Chart", ChartNoAxesColumn],
] as const;

function SwitchViews() {
  const [view, select] = useState(0);
  const [deals, update] = useState(sample);
  const total = summarize(deals);
  const portion = (100 * total.revenue) / total.amount;
  const row = (i: number) => {
    const deal = deals[i];
    const checked = deal.stage === "Won";
    return (
      <label key={deal.id} className="fr-mini-deal">
        <input
          type="checkbox"
          checked={checked}
          aria-label={deal.company + " won"}
          onChange={() =>
            update((old) =>
              old.map((d, n) =>
                n === i
                  ? changeStage(
                      d,
                      checked ? (sample[n].stage === "Won" ? "Proposal" : sample[n].stage) : "Won",
                    )
                  : d,
              ),
            )
          }
        />
        <span>{deal.company}</span>
        <strong>{money(deal.amount)}</strong>
      </label>
    );
  };
  return (
    <div className="fr-live">
      <div className="fr-row">
        <strong>Relay CRM</strong>
        <span role="status" aria-label="Won revenue">
          {money(total.revenue)} won
        </span>
      </div>
      <div className="fr-switch" role="group" aria-label="Deal view">
        {views.map(([label, Icon], i) => (
          <button type="button" key={label} aria-pressed={view === i} onClick={() => select(i)}>
            <Icon size={15} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      {view === 0 ? (
        <div className="fr-list">{deals.map((_, i) => row(i))}</div>
      ) : view === 1 ? (
        <div className="fr-board">
          {["Open", "Won"].map((title, n) => (
            <div key={title}>
              <b>
                {title} · {n ? total.won : total.open}
              </b>
              {deals.map((d, i) => (d.stage === "Won") === Boolean(n) && row(i))}
              {!(n ? total.won : total.open) && <p>No deals</p>}
            </div>
          ))}
        </div>
      ) : (
        <div className="fr-progress">
          <div
            aria-hidden
            className="fr-dial"
            style={{ background: "conic-gradient(var(--strong) " + portion + "%,var(--wash) 0)" }}
          >
            <strong>{Math.round(portion)}%</strong>
          </div>
          <div>
            <strong>{money(total.revenue)} won</strong>
            <p>{money(total.pipeline)} open</p>
          </div>
        </div>
      )}
      <p className="fr-mini-note">
        {view === 2 ? "Share of total deal value won." : "Check a deal to mark it won."} Three sample deals.
      </p>
    </div>
  );
}

export default function Overview() {
  return (
    <>
      <div className="fr-lead">
        <div>
          <p className="fr-kicker">Adaptive software</p>
          <h1>Change the interface. Keep your work.</h1>
          <p>
            Fluid lets you describe a change to an app while you use it. Try marking Northstar won. Switch to
            the board, then the chart. All three views read the same deals.
          </p>
          <a className="fr-button" href="/fluid/demo#tour" target="_blank" rel="noopener noreferrer">
            Try the CRM walkthrough <ArrowUpRight size={16} aria-hidden />
          </a>
        </div>
        <SwitchViews />
      </div>
      <div className="fr-pair">
        <div>
          <h2>Try it in a workspace</h2>
          <p>
            In the CRM, ask “Calculate 8% commission” and then “Chart commission by owner”. Change one deal
            and both results update. You can also open the{" "}
            <a href="/fluid/demo/tasks" target="_blank" rel="noopener noreferrer">
              task planner
            </a>{" "}
            or a{" "}
            <a href="/fluid" target="_blank" rel="noopener noreferrer">
              blank canvas
            </a>
            . Type <kbd>/</kbd> for ideas or use Visual Edits.
          </p>
        </div>
        <div>
          <h2>What stays in the demo</h2>
          <p>
            The CRM runs on sample data in this tab. Export a CSV before reloading to keep your deals. Share
            saves a fixed design with fresh samples. Fluid builds one interactive page. It can’t generate a
            backend, send forms, process payments, export code or deploy an app.
          </p>
        </div>
      </div>
    </>
  );
}
