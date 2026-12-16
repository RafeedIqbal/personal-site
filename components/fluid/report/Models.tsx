import { ReportTable } from "./ReportTable";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import cache from "@/lib/fluid/report/cache.json";
import { policy } from "@/lib/fluid/server/policy";
import adaptive from "@/public/fluid/benchmarks/adaptive.json";
import expenses from "@/public/fluid/benchmarks/costs.json";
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
    <div className="fr-receipt">
      <h3>
        This design{" "}
        <span>
          {receipts?.length
            ? r.missing && !r.nanoUSD
              ? "Partial receipt"
              : cost(r.nanoUSD, r.missing)
            : "No local receipts"}
        </span>
      </h3>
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
    </div>
  );
}
function ExperimentCosts() {
  const { groups, production, summary } = expenses;
  const missing = summary.attempts - summary.reported;
  const values = (r: typeof summary) =>
    [r.reported + "/" + r.attempts, num(r.input), num(r.output), dollars(r.nanoUSD)] as const;
  return (
    <>
      <p className="fr-kicker">Costs &amp; tokens</p>
      <h2>What the experiments cost</h2>
      <p className="fr-intro">
        The live cycling site and both wording replays used {production.attempts} model calls for{" "}
        {production.prompts} prompts, an estimated{" "}
        <strong>{cost(production.nanoUSD, production.reported < production.attempts)}</strong>.
        These runs used {num(production.input)} input tokens and {num(production.output)} output tokens
        on the public site at <code>{production.revision.slice(0, 7)}</code>.
      </p>
      <p>
        Including the separate provider tests, saved demo and earlier previews,{" "}
        {num(summary.reported)} of {num(summary.attempts)} API calls reported usage. Those calls cost an
        estimated {dollars(summary.nanoUSD)} at list prices.
        {missing > 0 && (
          <> We couldn’t price {missing === 1 ? "one call" : num(missing) + " calls"} without receipts.</>
        )}
      </p>
      <ReportTable
        title="Experiment costs"
        subject="Experiment"
        columns={["Receipts / calls", "Tokens in", "Tokens out", "Known cost"]}
        rows={groups.map((group) => ({
          id: group.label,
          current: group.label.startsWith("Live ·"),
          heading: (
            <a href={"/fluid/benchmarks/" + group.file} download>
              {group.label}
            </a>
          ),
          values: values(group),
        }))}
        total={{ id: "total", heading: "Total", values: values(summary) }}
      />
      <p>
        This covers the studies on this page, including reported failures. Local edits cost $0 in model usage.
        Each figure uses the underlying token counts before rounding. Input includes cache reads and writes.
        Other builders’ credits, development runs, subscriptions and hosting are outside this total.
      </p>
      <p>
        The{" "}
        <a href="/fluid/benchmarks/adaptive.json" download>
          CRM benchmark
        </a>{" "}
        ran {adaptive.observations.length} changes with {adaptive.apiRequests} API calls,{" "}
        {adaptive.modelTokens} model tokens and {"$" + adaptive.modelCostUSD} in model usage.
      </p>
      <a className="fr-ref" href="/fluid/benchmarks/costs.json" download>
        <Download size={15} aria-hidden /> Download estimated costs and token counts
      </a>
    </>
  );
}

function CacheComparison() {
  const [before, after, defaultEdit, sharedEdit] = cache;
  const complete = cache.every((r) => r.reported === r.attempts);
  const saving = Math.round(100 * (1 - after.nanoUSD / before.nanoUSD));
  return (
    <>
      <h3>How caching affected cost</h3>
      <p>
        We tried the same 26 requests twice with GPT-6 Luna. In one version the provider chose what to cache.
        In the other we marked only the shared instructions for reuse, leaving the changing brief and design
        outside that block. This is a separate study.
      </p>
      <ReportTable
        title="Cache comparison"
        subject="Task"
        columns={["Cache", "Passed", "Cache hits", "Median", "Total cost", "Tokens in", "Tokens out"]}
        rows={cache.map((r) => {
          const create = r.scope === "create";
          const shared = r.mode === "shared";
          const current = create === shared;
          return {
            id: r.scope + r.mode,
            current,
            heading: create ? "New pages" : "Edits",
            values: [
              <span key="setting">
                {shared ? "Shared rules" : "Default"}
                {current && <strong className="fr-path">In use</strong>}
              </span>,
              r.passed + "/" + r.attempts,
              r.hits + "/" + r.reported,
              seconds(r.median),
              cost(r.nanoUSD, r.reported !== r.attempts),
              num(r.input),
              num(r.output),
            ] as const,
          };
        })}
      />
      <p>
        Fluid shares instructions on new pages and uses the default cache for edits. In this run the
        shared instructions reused {num(after.cached)} input tokens across {after.attempts} builds.{" "}
        {complete
          ? saving === 0
            ? "The two build totals differed by less than 1%."
            : "That set cost " + Math.abs(saving) + "% " + (saving > 0 ? "less" : "more") + " than the default."
          : "Some receipts were missing. Hit rates use reported calls and costs are lower bounds."}
      </p>
      <p>
        For edits, the default passed {defaultEdit.passed} of {defaultEdit.attempts} requests, with a{" "}
        {seconds(defaultEdit.median)} median. Shared rules passed {sharedEdit.passed} of {sharedEdit.attempts}
        {" "}with a {seconds(sharedEdit.median)} median. A single pair per prompt can’t establish a lasting
        advantage.
      </p>
      <p>
        We alternated which version ran first and kept model effort, instructions and test data the same
        within a pair. Times cover all attempts from provider request through validation. They exclude the
        browser. We average the two middle times. The checks match the main model study. See the{" "}
        <a
          href="https://developers.openai.com/api/docs/guides/prompt-caching"
          target="_blank"
          rel="noreferrer"
        >
          prompt caching guide
        </a>
        .
      </p>
      <a className="fr-ref" href="/fluid/benchmarks/cache.json" download>
        <Download size={15} aria-hidden /> Download all 52 cache trials
      </a>
    </>
  );
}

function Rates() {
  return (
    <>
      <h3>Prices used for the study</h3>
      <p>
        Standard US dollars per million tokens for short requests. Each row links to the provider’s price
        list. A credit can cover an API charge, so these estimates don’t measure cash spent.
      </p>
      <ReportTable
        title="Price table"
        subject="Provider"
        columns={["Input", "Cached read", "Output"]}
        rows={[
          {
            id: "openai",
            heading: (
              <a
                href="https://developers.openai.com/api/docs/models/gpt-6-luna"
                target="_blank"
                rel="noreferrer"
              >
                GPT-6 Luna
              </a>
            ),
            values: ["$0.10", "$0.01", "$0.50"],
          },
          {
            id: "claude",
            heading: (
              <a
                href="https://platform.claude.com/docs/en/about-claude/pricing"
                target="_blank"
                rel="noreferrer"
              >
                Claude Haiku 5.5
              </a>
            ),
            values: ["$0.10", "$0.01", "$0.50"],
          },
          {
            id: "jev",
            heading: (
              <a
                href="https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost"
                target="_blank"
                rel="noreferrer"
              >
                Jev
              </a>
            ),
            values: ["$0.042", "—", "Free"],
          },
        ]}
      />
      <p>
        Both general models charge $0.125 per million standard cache writes. Longer writes cost $0.25 for Luna
        and $0.20 for Haiku. The meter separates writes and reads from ordinary input, and counts reasoning
        tokens once within output. These are API prices, separate from subscriptions, hosting and builder
        credits.
      </p>
    </>
  );
}
const extension = builds as Study;
const extra = metrics(extension.runs);
function ExtraBuilds() {
  const missed = extension.cases.filter((c) =>
    extension.runs.filter((r) => r.id === c.id).every((r) => !r.ok || !r.checks.every(Boolean)),
  );
  return (
    <>
      <h3>Six more build briefs</h3>
      <p>
        Each brief ran three times with Luna’s reasoning off and three times on low. This separate set
        breaks a tie only when both settings share the highest Luna pass rate on the original builds.
        Fluid currently uses {laneName["luna-" + policy.build.effort as Lane]} for an OpenAI build.
      </p>
      <ReportTable
        title="Additional build trials"
        subject="Effort"
        columns={["Valid", "Pass", "Median", "Input", "Output", "Cost"]}
        rows={ranked(extension, "build").map((row) => ({
          id: row.lane,
          heading: laneName[row.lane],
          values: [
            row.valid + "/" + row.count,
            row.passed + "/" + row.count,
            seconds(row.p50),
            num(row.input),
            num(row.output),
            cost(row.nanoUSD, row.missing),
          ] as const,
        }))}
      />
      <p>
        {missed.length
          ? "Neither setting passed every check on " + missed.length + " of the six briefs in any round."
          : "At least one attempt passed all checks for each of the six briefs."}{" "}
        A working alternative can still miss a check that expects a specific component. The download
        includes the component types, checks and individual results.
      </p>
      <a className="fr-ref" href="/fluid/benchmarks/builds.json" download="fluid-build-runs.json">
        <Download size={15} aria-hidden />
        Download the {extra.count} extra runs
      </a>
    </>
  );
}
function Results({ study }: { study: Study }) {
  const [task, set] = useState<Test["task"]>("build");
  const order = ranked(study, task);
  const rows = [...order, ...breakdown(study, task).filter((row) => !row.passed)];
  const choice = task === "restyle" ? "jev" : "luna-" + policy[task].effort;
  const totals = metrics(study.runs);
  const complete = metrics([...study.runs, ...extension.runs]);
  const cases = study.cases.filter((c) => c.task === task);
  return (
    <>
      <p className="fr-intro">
        Fluid tries local commands first. When it needs AI, it favors models that finish the job, then
        considers speed and cost. Across {study.cases.length} briefs, {totals.valid} of {totals.count} calls
        returned a valid change and <strong>{totals.passed} passed every check</strong>. We ran another{" "}
        {extra.count} build trials separately.
      </p>
      <ReportTable
        title="Model results by task"
        subject="Task"
        columns={["First study leader", "Passed", "Median", "Cost per pass"]}
        rows={tasks.map((t) => {
          const best = ranked(study, t)[0];
          return {
            id: t,
            heading: taskNames[t],
            values: best
              ? ([
                  laneName[best.lane],
                  best.passed + "/" + best.count,
                  seconds(best.p50),
                  cost(Math.round(best.nanoUSD / best.passed), best.missing),
                ] as const)
              : (["—", "—", "—", "—"] as const),
          };
        })}
      />
      <p>
        A pass requires a valid page and every check for the brief. Median times cover passes only, from
        preparing the request through applying the edit. We use the nearest rank. Costs include reported
        failures. Jev picks a theme. Luna’s settings control reasoning effort.
      </p>
      <p className="fr-caption">
        Started {study.started.slice(0, 10)} UTC. Both studies together recorded{" "}
        {cost(complete.nanoUSD, complete.missing)} in estimated usage from {complete.known} of{" "}
        {complete.count} calls. {complete.missing && "A ≥ marks a lower bound where receipts were missing. "}
        These direct calls to Fluid’s generator exclude browser and hosted relay time.
      </p>
      <a className="fr-ref" href={source} download="fluid-provider-runs.json">
        <Download size={15} aria-hidden /> Download all {totals.count} runs
      </a>
      <ExtraBuilds />
      <CacheComparison />
      <details>
        <summary>Inspect the models, prompts and checks for each task</summary>
        <div className="fr-switch fr-filters" role="group" aria-label="Provider task">
          {tasks.map((t) => (
            <button key={t} aria-pressed={task === t} onClick={() => set(t)}>
              {taskNames[t]}
            </button>
          ))}
        </div>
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
                {choice === row.lane && <span className="fr-choice">{task === "restyle" ? "Theme selector" : "OpenAI setting"}</span>}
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
          settings. The study ranks pass rate first, then median time, then cost. Live routing also considers
          recent responses and remaining credits.
        </p>

        <h4>Prompts and checks for {taskNames[task].toLowerCase()}</h4>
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
        <h4>Tokens, cost and failures</h4>
        <ReportTable
          title="Provider usage table"
          subject="Model"
          columns={["Valid", "Checks", "Median (all)", "Input", "Cached", "Output", "Reasoning", "Cost"]}
          rows={rows.map((row) => ({
            id: row.lane,
            heading: laneName[row.lane],
            values: [
              row.valid + "/" + row.count,
              row.met + "/" + row.checks,
              seconds(row.allMedian),
              num(row.input),
              num(row.cached),
              (row.missingOutput ? "≥ " : "") + num(row.output),
              row.reasoning ? num(row.reasoning) : "—",
              cost(row.nanoUSD, row.missing),
            ] as const,
          }))}
        />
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
      <h3>How we tested</h3>
      <p>
        We rotated providers. Each saw the same prompt, design and variation within a round. We ran one request at
        a time with local commands and fallbacks off. General models had 22 seconds. Jev’s selector also had a
        five-second client timeout. Caching and input length varied by provider.
      </p>
      <p>
        Automated checks measured structure, data, copy and preservation of existing content. They can miss
        visual defects or reject a useful alternative. The same small samples informed the starting choices.
        Success rates, wait times and available credits can change which model runs.
      </p>
    </>
  );
}
export function Costs({ receipts }: { receipts?: (Receipt | null)[] }) {
  return (
    <>
      <ExperimentCosts />
      <ReceiptSummary receipts={receipts} />
      <Rates />
    </>
  );
}

export default function Models() {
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
      <p className="fr-kicker">Model selection</p>
      <h2>Which model for which job?</h2>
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
    </>
  );
}
