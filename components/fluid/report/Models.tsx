import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import builds from "@/public/fluid/benchmarks/builds.json";
import { totals, dollars, type Receipt } from "@/lib/fluid/usage";
import {
  breakdown,
  metrics,
  ranked,
  tasks,
  type Lane,
  type Study,
  type Test,
} from "@/lib/fluid/report/metrics";

const source = "/fluid/benchmarks/providers.json";
const laneName: Record<Lane, string> = {
  "luna-none": "GPT-6 Luna · none",
  "luna-low": "GPT-6 Luna · low",
  "luna-medium": "GPT-6 Luna · medium",
  haiku: "Claude Haiku 5.5",
  jev: "Jev",
};
const taskNames = {
  build: "Sites & tools",
  photo: "Photography",
  data: "Data",
  edit: "Edits",
  restyle: "Themes",
};
const num = (v: number) => v.toLocaleString("en-US");
const seconds = (v: number | null) => (v === null ? "—" : (v / 1000).toFixed(2) + "s");
const cost = (v: number, partial: boolean) => (partial ? "≥ " : "") + dollars(v);
function ReceiptSummary({ receipts }: { receipts?: (Receipt | null)[] }) {
  const r = totals(receipts ?? []);
  return (
    <details className="fr-receipt">
      <summary>
        This design{" "}
        <span>
          {receipts?.length
            ? r.missing && !r.nanoUSD
              ? "Partial receipt"
              : cost(r.nanoUSD, r.missing)
            : "No local receipts"}
        </span>
      </summary>
      {receipts?.length ? (
        <>
          <dl className="fr-figures">
            <div>
              <dt>Direct changes</dt>
              <dd>{r.direct}</dd>
            </div>
            <div>
              <dt>API calls</dt>
              <dd>{r.calls}</dd>
            </div>
            <div>
              <dt>Input tokens</dt>
              <dd>{num(r.input)}</dd>
            </div>
            <div>
              <dt>Output tokens</dt>
              <dd>
                {num(r.output)}
                {r.missingOutput && "+"}
              </dd>
            </div>
          </dl>
          <p>
            Recorded with this draft in your browser. {num(r.cached)} input tokens came from cache. A direct
            change uses no API tokens.{" "}
            {r.missing && "Some usage is unavailable. The amount shown covers known calls only."}{" "}
            {r.missingOutput && "At least one output count was unavailable."}
          </p>
        </>
      ) : (
        <p>
          After you make a change, this browser can show its receipt. Shared links exclude their creator’s
          private history.
        </p>
      )}
    </details>
  );
}
function Rates() {
  return (
    <details>
      <summary>How much does a token cost?</summary>
      <p>
        Standard US dollars per million tokens for short requests. Each row links to the provider’s price
        list. A credit can cover an API charge, so these estimates don’t measure cash spent.
      </p>
      <div className="fr-scroll" tabIndex={0} role="region" aria-label="Price table">
        <table>
          <thead>
            <tr>
              <th>Provider</th>
              <th>Input</th>
              <th>Cached read</th>
              <th>Output</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>
                <a
                  href="https://developers.openai.com/api/docs/models/gpt-6-luna"
                  target="_blank"
                  rel="noreferrer"
                >
                  GPT-6 Luna
                </a>
              </th>
              <td>$0.10</td>
              <td>$0.01</td>
              <td>$0.50</td>
            </tr>
            <tr>
              <th>
                <a
                  href="https://platform.claude.com/docs/en/about-claude/pricing"
                  target="_blank"
                  rel="noreferrer"
                >
                  Claude Haiku 5.5
                </a>
              </th>
              <td>$0.10</td>
              <td>$0.01</td>
              <td>$0.50</td>
            </tr>
            <tr>
              <th>
                <a
                  href="https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost"
                  target="_blank"
                  rel="noreferrer"
                >
                  Jev
                </a>
              </th>
              <td>$0.042</td>
              <td>—</td>
              <td>Free</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Both general models charge $0.125 per million standard cache writes. Longer writes cost $0.25 for Luna
        and $0.20 for Haiku. The meter separates writes and reads from ordinary input, and counts reasoning
        tokens once within output. These are API prices, separate from subscriptions, hosting and builder
        credits.
      </p>
    </details>
  );
}
const extension = builds as Study;
const extra = metrics(extension.runs);
function TieBreak() {
  return (
    <details>
      <summary>Why Fluid uses low effort for new sites</summary>
      <p>
        Low and no reasoning tied at 12/12 on the first four briefs. Turning reasoning off was faster. A
        second test used six new builds and three rounds on the revised planner. All 18 low-effort responses
        produced valid pages. Five attempts with reasoning off failed, three with HTTP 400 and two with
        unreadable responses.
      </p>
      <div className="fr-scroll" role="region" aria-label="Additional build trials" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Effort</th>
              <th>Valid</th>
              <th>Pass</th>
              <th>Median</th>
              <th>Input</th>
              <th>Output</th>
              <th>Cost</th>
            </tr>
          </thead>
          <tbody>
            {ranked(extension, "build").map((row) => (
              <tr key={row.lane}>
                <th>{laneName[row.lane]}</th>
                <td>
                  {row.valid}/{row.count}
                </td>
                <td>
                  {row.passed}/{row.count}
                </td>
                <td>{seconds(row.p50)}</td>
                <td>{num(row.input)}</td>
                <td>{num(row.output)}</td>
                <td>{cost(row.nanoUSD, row.missing)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        On three of the six briefs, neither setting ever met all the requirements. Some checks were too
        specific. A weekly grid missed the schedule check. An interactive task list missed the packing check.
        A product grid with its own bag missed the separate checkout check. The original scores stand so
        readers can see what the test measured.
      </p>
      <a className="fr-button" href="/fluid/benchmarks/builds.json" download="fluid-build-runs.json">
        <Download size={15} aria-hidden />
        Download the {extra.count} extra runs
      </a>
    </details>
  );
}
function Results({ study }: { study: Study }) {
  const [task, set] = useState<Test["task"]>("build");
  const order = ranked(study, task);
  const rows = [...order, ...breakdown(study, task).filter((row) => !row.passed)];
  const winner = order[0];
  const choice = task === "build" ? ranked(extension, task)[0]?.lane : winner?.lane;
  const totals = metrics(study.runs);
  const complete = metrics([...study.runs, ...extension.runs]);
  const cases = study.cases.filter((c) => c.task === task);
  return (
    <>
      <p className="fr-kicker">API study · {study.started.slice(0, 10)} UTC</p>
      <h2>Which model for which job?</h2>
      <p className="fr-intro">
        {totals.count} API attempts on {study.cases.length} briefs, plus {extra.count} follow-ups. We recorded{" "}
        {dollars(complete.nanoUSD)} in estimated usage for {complete.known} of {complete.count} calls. {complete.count - complete.known} had no receipt. Model time excludes the browser and hosted
        relay.
      </p>
      <div className="fr-switch fr-filters" role="group" aria-label="Provider task">
        {tasks.map((t) => (
          <button key={t} aria-pressed={task === t} onClick={() => set(t)}>
            {taskNames[t]}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="fr-verdict">
        {winner ? (
          <>
            <strong>{laneName[winner.lane]}</strong> led on {taskNames[task].toLowerCase()} with{" "}
            {winner.passed}/{winner.count} passes and a median of {seconds(winner.p50)}.
          </>
        ) : (
          "No run passed all the checks."
        )}{" "}
        {task === "build" &&
          "On six new briefs, low effort gave 18 valid pages and passed 9/18. With reasoning off, 13 were valid and 6/18 passed. Fluid starts new builds on low."}
        {task === "data" && "Faster settings missed checks. Fluid gives priority to a complete result."}
        {task === "photo" && "This was the only setting that passed every photography check."}
        {task === "edit" && "Haiku also passed every check. Median time broke the tie."}
        {task === "restyle" &&
          "Jev only selects a style. Fluid can now handle many named themes locally. This test forced API calls."}
      </p>
      <div className="fr-bench">
        <div className="fr-labels" aria-hidden>
          <span>Model · reasoning</span>
          <span>Pass</span>
          <span>Median</span>
          <span>Slowest</span>
          <span>Cost / pass</span>
        </div>
        {rows.map((row) => (
          <div
            className="fr-result"
            key={row.lane}
            data-choice={choice === row.lane}
            data-weak={row.passed * 2 < row.count}
          >
            <div>
              <b>{laneName[row.lane]}</b>
              {choice === row.lane && <span className="fr-choice">Initial pick</span>}
              <span className="fr-meter" aria-hidden>
                <i style={{ width: (row.passed * 100) / row.count + "%" }} />
              </span>
            </div>
            <span>
              <small>Pass</small>
              {row.passed}/{row.count}
            </span>
            <span>
              <small>Median</small>
              {seconds(row.p50)}
            </span>
            <span>
              <small>Slowest</small>
              {seconds(row.slowest)}
            </span>
            <span>
              <small>Cost / pass</small>
              {row.passed ? cost(Math.round(row.nanoUSD / row.passed), row.missing) : "—"}
            </span>
          </div>
        ))}
      </div>
      <p className="fr-caption">
        Bars show the share that passed. Muted bars passed fewer than half. Times cover passes only. Costs
        include metered failures. A ≥ marks incomplete billing. The same small samples informed the initial
        picks. Reliability comes first, then median time, then cost.
      </p>
      {task === "build" && <TieBreak />}
      <details key={task}>
        <summary>Prompts and checks for {taskNames[task].toLowerCase()}</summary>
        {cases.map((c) => (
          <article key={c.id} className="fr-case">
            <blockquote>{c.prompt}</blockquote>
            <ul>
              {c.checks.map((check) => (
                <li key={check}>{check}</li>
              ))}
            </ul>
            <div className="fr-line">
              {rows.map((row) => {
                const subset = metrics(study.runs.filter((m) => m.id === c.id && m.lane === row.lane));
                return (
                  <span key={row.lane}>
                    {laneName[row.lane]}{" "}
                    <b>
                      {subset.passed}/{subset.count}
                    </b>
                  </span>
                );
              })}
            </div>
          </article>
        ))}
      </details>
      <details key={task + "usage"}>
        <summary>Tokens, cost and failures for this task</summary>
        <div className="fr-scroll" role="region" tabIndex={0} aria-label="Provider usage table">
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th>Valid</th>
                <th>Checks</th>
                <th>Median (all)</th>
                <th>Input</th>
                <th>Cached</th>
                <th>Output</th>
                <th>Reasoning</th>
                <th>Cost</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.lane}>
                  <th>{laneName[row.lane]}</th>
                  <td>
                    {row.valid}/{row.count}
                  </td>
                  <td>
                    {row.met}/{row.checks}
                  </td>
                  <td>{seconds(row.allMedian)}</td>
                  <td>{num(row.input)}</td>
                  <td>{num(row.cached)}</td>
                  <td>
                    {row.missingOutput ? "≥ " : ""}
                    {num(row.output)}
                  </td>
                  <td>{row.reasoning ? num(row.reasoning) : "—"}</td>
                  <td>{cost(row.nanoUSD, row.missing)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Valid means Fluid accepted the page. A pass also requires every listed check. For each model, counts
          include all reported usage, including attempts that produced no usable design. Unknown token counts
          are excluded.
        </p>
        <ul>
          {rows
            .filter((r) => r.valid < r.count)
            .map((r) => (
              <li key={r.lane}>
                {laneName[r.lane]} ·{" "}
                {study.runs
                  .filter((s) => s.lane === r.lane && !s.ok && cases.some((c) => c.id === s.id))
                  .map((s) => s.id + " / " + (s.error ?? "invalid"))
                  .join(", ")}
              </li>
            ))}
        </ul>
      </details>
      <details>
        <summary>Method and full study cost</summary>
        <dl className="fr-figures">
          <div>
            <dt>All known costs</dt>
            <dd>{cost(totals.nanoUSD, totals.missing)}</dd>
          </div>
          <div>
            <dt>Metered calls</dt>
            <dd>
              {totals.known}/{totals.count}
            </dd>
          </div>
          <div>
            <dt>Input tokens</dt>
            <dd>{num(totals.input)}</dd>
          </div>
          <div>
            <dt>Output tokens</dt>
            <dd>
              {num(totals.output)}
              {totals.missingOutput && "+"}
            </dd>
          </div>
        </dl>
        <p>
          These figures cover the first study. Including the separate {extra.count} build trials,{" "}
          {totals.known + extra.known} of {totals.count + extra.count} attempts returned usage worth{" "}
          {dollars(totals.nanoUSD + extra.nanoUSD)} at list prices. The remaining attempts had no token
          receipt. We did not assign them a cost.
        </p>
        <p>
          We ran one request at a time from a single test machine, rotated provider order, and matched the
          prompt, starting design and variation within a round. Edits start with a radio page with navigation,
          a hero and a guestbook. Each run gets one attempt. The usual direct commands and provider fallbacks
          are disabled. General models have a 22-second timeout. Jev’s selector also has a 5-second client
          timeout.
        </p>
        <p>
          Timing includes assembling the request, network time and applying a valid edit. Times are nearest
          ranks from passing samples. Luna’s labels refer to reasoning effort. The checks cover structure,
          data, copy or preserved content as listed. They can miss visual defects or reject a useful
          alternative. The downloads include each result’s component types and row counts. The app can choose
          differently as success rates, wait times and available credits change.
        </p>
        <p>
          Provider configurations differed. Haiku used its standard prompt without an explicit cache. Luna
          reported no cache reads on new pages, despite cache writes. It did reuse prompts on edits and
          restyles. Both input length and caching affect the price comparison.
        </p>
        <a className="fr-button" href={source} download="fluid-provider-runs.json">
          <Download size={15} aria-hidden />
          Download all {totals.count} runs
        </a>
      </details>
    </>
  );
}
export default function Models({ receipts }: { receipts?: (Receipt | null)[] }) {
  const [study, set] = useState<Study | null>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    fetch(source, { signal: abort.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data: Study = await r.json();
        if (data.version !== 1 || !data.runs?.length || !data.cases?.length) throw Error();
        if (!abort.signal.aborted) set(data);
      })
      .catch(() => {
        if (!abort.signal.aborted) set(null);
      });
    return () => abort.abort();
  }, [attempt]);
  return (
    <>
      {study ? (
        <Results study={study} />
      ) : study === null ? (
        <p role="status">
          The study could not load.{" "}
          <button
            className="fr-button"
            onClick={() => {
              set(undefined);
              retry((n) => n + 1);
            }}
          >
            Retry
          </button>
        </p>
      ) : (
        <p role="status">Loading measured results…</p>
      )}
      <ReceiptSummary receipts={receipts} />
      <Rates />
    </>
  );
}
