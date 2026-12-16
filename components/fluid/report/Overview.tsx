import Adaptive from "./Adaptive";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, ChartNoAxesColumn, Columns2, Table2 } from "lucide-react";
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
        <span role="status">{money(total.revenue)} won</span>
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

export default function Overview({ jump }: { jump: (i: number) => void }) {
  return (
    <>
      <div className="fr-lead">
        <div>
          <p className="fr-kicker">Adaptive software</p>
          <h2>Change the interface. Keep your work.</h2>
          <p>
            Mark Northstar won, then switch to the board or chart. Each view uses the same deals. In the full
            CRM, ask for an 8% commission column or a dashboard for your team. Your records and unfinished
            edits stay with you.
          </p>
          <a className="fr-button" href="/fluid/demo#tour" target="_blank" rel="noopener noreferrer">
            Try the CRM walkthrough <ArrowUpRight size={16} aria-hidden />
          </a>
        </div>
        <SwitchViews />
      </div>
      <Adaptive />
      <div className="fr-pair">
        <article>
          <h3>Make it yours</h3>
          <p>
            Start with the CRM, the{" "}
            <a href="/fluid/demo/tasks" target="_blank" rel="noopener noreferrer">
              task planner
            </a>{" "}
            or a{" "}
            <a href="/fluid" target="_blank" rel="noopener noreferrer">
              blank canvas
            </a>
            . Type <kbd>/</kbd> for examples. Describe a tool or website, then change its layout and behavior
            in plain language. Use Visual Edits for individual details.
          </p>
        </article>
        <article>
          <h3>What a demo can do</h3>
          <p>
            This single page runs in your browser. You can export a CSV of deals. Records reset on reload.
            Shared links freeze the design and start with sample data. Fluid cannot generate a backend, make
            payments, send forms, export source code or deploy a standalone app.
          </p>
        </article>
      </div>
      <div className="fr-next">
        {["How the interface adapts", "Provider results and costs", "Compare the same prompts"].map(
          (label, i) => (
            <button type="button" key={label} onClick={() => jump(i + 1)}>
              {label} <ArrowRight size={17} aria-hidden />
            </button>
          ),
        )}
      </div>
    </>
  );
}
