import { useState } from "react";
import {
  JSONUIProvider,
  Renderer,
  type ComponentRegistry,
  type ComponentRenderProps,
} from "@json-render/react";
import { BookMarked, RotateCcw } from "lucide-react";
import { midpointMedian } from "@/lib/fluid/report/metrics";
import { labels, startStock, stockStep, type Command } from "@/lib/fluid/report/stock";
import { dollars } from "@/lib/fluid/usage";
import study from "@/public/fluid/benchmarks/stock.json";

// Only the frozen, reviewed study is replayed. No user input, remote specs or
// provider calls. The same registry and handlers serve all three controls.
const spec = study.specs[0];
const calls = study.trials.flatMap((t) => t.calls);
const median = midpointMedian(study.trials.map((trial) => trial.ms));
const spend = calls.reduce((total, call) => total + call.nanoUSD, 0);
const registry: ComponentRegistry = {
  Request: ({ children }) => <div className="fr-stock-actions">{children}</div>,
  Command: ({ element, emit }: ComponentRenderProps<{ label: string }>) => {
    const binding = element.on?.press;
    return (
      <button
        type="button"
        data-action={Array.isArray(binding) ? undefined : binding?.action}
        onClick={() => emit("press")}
      >
        {element.props.label}
      </button>
    );
  },
};
const guidance = {
  ready: ["inventory", "Start with Read inventory to see how many notebooks are available."],
  read: ["save", "There’s enough stock. Save a draft for four notebooks."],
  lost: ["save", "The draft was saved, but the reply was lost. Press Save draft again."],
  retried: [
    "approve",
    "Two saves, one draft. A colleague changed the quantity to six. Try approving your older copy.",
  ],
  stale: ["inventory", "Approval blocked. Your copy is out of date. Read inventory again to see the change."],
  refreshed: ["approve", "You’ve reviewed the new quantity of six. Approve this revision."],
  approved: ["", "Approved. One request for six notebooks, with no duplicate draft."],
} as const;

export default function Stock() {
  const [run, setRun] = useState(() => startStock());
  const [next, hint] = guidance[run.result];
  const handlers = Object.fromEntries(
    (Object.keys(labels) as Command[]).map((action) => [
      action,
      () => setRun((previous) => stockStep(previous, action)),
    ]),
  );
  const count = Object.keys(run.db.drafts).length;
  return (
    <>
      <h3 id="fr-stock-title" tabIndex={-1}>
        Can a generated screen protect a draft?
      </h3>
      <p>
        We tested a hand-written stock request first. Then we asked Jev to choose and arrange the controls
        using{" "}
        <a href="https://json-render.dev/docs/jev" target="_blank" rel="noreferrer">
          json-render’s experimental composer
        </a>
        . Try saving twice, then approving a copy that another editor has changed.
      </p>
      <div className="fr-stock" role="group" aria-label="Fictional stock request" data-next={next}>
        <div className="fr-stock-top">
          <strong>
            <BookMarked size={18} aria-hidden /> Notebook request
          </strong>
          <button type="button" onClick={() => setRun(startStock())}>
            <RotateCcw size={14} aria-hidden /> Reset
          </button>
        </div>
        <dl>
          <div>
            <dt>In stock</dt>
            <dd>{run.available ?? "—"}</dd>
          </div>
          <div>
            <dt>Requested</dt>
            <dd>{run.seen?.units ?? 4}</dd>
          </div>
          <div>
            <dt>Drafts saved</dt>
            <dd>{count}</dd>
          </div>
          <div>
            <dt>Your revision</dt>
            <dd>{run.seen?.revision ?? "—"}</dd>
          </div>
        </dl>
        <p role="status" aria-atomic="true">
          {run.detail ?? hint}
        </p>
        <JSONUIProvider registry={registry} handlers={handlers}>
          <Renderer registry={registry} spec={spec} />
        </JSONUIProvider>
        <p className="fr-caption">Fictional stock · Runs in this tab · No live orders or model calls</p>
      </div>
      <p>
        <strong>
          {study.passed} of {study.trials.length} attempts passed without repair.
        </strong>{" "}
        We tried {study.prompts.length} phrasings twice each. Each screen used the same three buttons from
        five available actions. The test also required approval to work after refreshing. Jev chose the
        buttons. The app handled the retry and checked each revision.
      </p>
      <p className="fr-caption">
        The {calls.length} Jev calls cost an estimated {dollars(spend)}. The median was {median} ms
        per screen, including both calls and the local checks. Replaying the example is free.{" "}
        <a href="/fluid/benchmarks/stock.json" download>
          Download prompts, screens and receipts
        </a>
      </p>
    </>
  );
}
