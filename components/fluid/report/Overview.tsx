import { useState } from "react";
import { ArrowRight, ArrowUpRight, ChartNoAxesColumn, Columns2, ListChecks } from "lucide-react";

const tasks = ["Print the stall signs", "Call the musicians", "Light the lanterns"];
const views = [
  ["List", ListChecks],
  ["Board", Columns2],
  ["Chart", ChartNoAxesColumn],
] as const;

function SwitchViews() {
  const [view, select] = useState(0);
  const [checked, toggle] = useState([true, false, false]);
  const done = checked.filter(Boolean).length;
  const row = (i: number) => (
    <label key={tasks[i]} className="fr-task">
      <input
        type="checkbox"
        checked={checked[i]}
        onChange={() => toggle((old) => old.map((v, n) => (i === n ? !v : v)))}
      />
      <span>{tasks[i]}</span>
    </label>
  );
  return (
    <div className="fr-live">
      <div className="fr-row">
        <strong>Night Market</strong>
        <span role="status">
          {done} of {tasks.length} done
        </span>
      </div>
      <div className="fr-switch" role="group" aria-label="Task view">
        {views.map(([label, Icon], i) => (
          <button key={label} aria-pressed={view === i} onClick={() => select(i)}>
            <Icon size={15} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      {view === 0 ? (
        <div className="fr-list">{tasks.map((_, i) => row(i))}</div>
      ) : view === 1 ? (
        <div className="fr-board">
          {["To do", "Done"].map((title, n) => (
            <div key={title}>
              <b>{title}</b>
              {tasks.map((_, i) => Number(checked[i]) === n && row(i))}
              {!checked.includes(!!n) && <p>No tasks</p>}
            </div>
          ))}
        </div>
      ) : (
        <div className="fr-progress">
          <div
            aria-hidden
            className="fr-dial"
            style={{ background: "conic-gradient(var(--strong) " + (done / 3) * 100 + "%,var(--wash) 0)" }}
          >
            <strong>{Math.round((done / 3) * 100)}%</strong>
          </div>
          <div>
            <strong>{done} complete</strong>
            <p>{tasks.length - done} remaining</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Overview({ jump }: { jump: (i: number) => void }) {
  return (
    <>
      <div className="fr-lead">
        <div>
          <p className="fr-kicker">A live experiment in adaptive UI</p>
          <h2>
            Change views.
            <br />
            Keep your work.
          </h2>
          <p>
            What if you could ask software to rearrange itself while you use it? Tick a task here. Switch to a
            board, then a chart. Each view reads the same three tasks.
          </p>
          <a className="fr-button" href="/fluid/demo" target="_blank" rel="noopener noreferrer">
            Try the full demo <ArrowUpRight size={16} aria-hidden />
          </a>
        </div>
        <SwitchViews />
      </div>
      <div className="fr-pair">
        <article>
          <h3>From a blank page</h3>
          <p>
            Describe a site or a tool. Type <kbd>/</kbd> for examples. Ask for a different layout or pick{" "}
            <strong>Visual edits</strong> to change text, pictures and spacing on the page. Preview a phone
            layout before applying a change.
          </p>
        </article>
        <article>
          <h3>Where the demo ends</h3>
          <p>
            Fluid builds one interactive page inside this site. It can simulate a checkout or a booking, but
            it cannot process a payment, send a form, provision a backend, export a codebase or deploy an
            independent app.
          </p>
        </article>
      </div>
      <div className="fr-next">
        {["How a prompt becomes a page", "Provider results and costs", "Compare the same prompts"].map(
          (label, i) => (
            <button key={label} onClick={() => jump(i + 1)}>
              {label} <ArrowRight size={17} aria-hidden />
            </button>
          ),
        )}
      </div>
    </>
  );
}
