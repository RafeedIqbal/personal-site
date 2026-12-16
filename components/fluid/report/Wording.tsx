import { useState } from "react";
import { ReportTable } from "./ReportTable";
import { Download } from "lucide-react";
import source from "@/public/fluid/benchmarks/wording.json";
import { dollars } from "@/lib/fluid/usage";
import {
  wordingStages,
  wordingSummary,
  type WordingStudy,
  type WordingStage,
} from "@/lib/fluid/report/wording";

const study = source as WordingStudy;
const stages: Record<WordingStage, string> = {
  holdout: "Fresh prompts",
  baseline: "Original set",
  retest: "Same set, retested",
};
const highest = Math.max(...Object.values(study).flatMap(({ rows }) => rows.map((r) => r.elapsedMs)));
const scale = Math.ceil(highest / 1000) * 1000;
const number = (n: number) => n.toLocaleString("en-US");
function duration(ms: number | null) {
  return ms == null ? "—" : ms < 1000 ? ms + " ms" : (ms / 1000).toFixed(2) + " s";
}
const fresh = wordingSummary(study.holdout.rows);
const kinds = { headline: "Headline", histogram: "Histogram" };

export default function Wording() {
  const [stage, choose] = useState<WordingStage>("holdout");
  const [index, select] = useState(0);
  const { rows, revision } = study[stage];
  const sample = rows[index];
  const totals = wordingSummary(rows);
  const one = wordingSummary([sample]);
  return (
    <section className="fr-wording" aria-label="Wording study">
      <h3>How much does phrasing matter?</h3>
      <p>
        The headline and histogram commands were developed with the club brief in mind. We tried 20 new
        phrasings on a version built before seeing them. All {fresh.passed} worked. The {fresh.direct} local
        edits took a median of <strong>{duration(fresh.localElapsed)}</strong>. The {fresh.model} that needed
        a model took <strong>{duration(fresh.modelElapsed)}</strong> including rendering and network time.
      </p>
      <ReportTable
        title="Wording results"
        subject="Prompt set"
        columns={["Passed", "Local edits", "Model calls", "Median", "API cost"]}
        rows={wordingStages.map((key) => {
          const r = wordingSummary(study[key].rows);
          return {
            id: key,
            heading: stages[key],
            current: key === "holdout",
            values: [
              r.passed + "/" + r.samples,
              r.direct,
              r.calls,
              duration(r.elapsed),
              dollars(r.nanoUSD),
            ] as const,
          };
        })}
      />
      <p className="fr-caption">
        We used the first set to improve local commands, then repeated it. The fresh set changed the wording,
        headline and units. Each test kept a saved ride and an open FAQ. These samples cover two kinds of
        edit.
      </p>
      <a href="/fluid/benchmarks/wording.json" download className="fr-ref">
        <Download size={16} aria-hidden /> Download prompts, checks, timings and tokens
      </a>
      <details>
        <summary>Inspect individual edit receipts</summary>
        <div role="group" aria-label="Prompt set" className="fr-switch">
          {(Object.keys(stages) as WordingStage[]).map((key) => (
            <button type="button" key={key} aria-pressed={key === stage} onClick={() => choose(key)}>
              {stages[key]}
            </button>
          ))}
        </div>
        <p>
          {stage === "holdout"
            ? "New wording, a different headline and twelve durations in minutes. We used a version of Fluid built before we saw these requests."
            : stage === "baseline"
              ? "The first twenty phrasings used a new headline and sixteen distances in kilometres. We used these results to improve the editor."
              : "A repeat of the first twenty prompts after we expanded the local commands. These were familiar examples."}
        </p>
        <dl className="fr-figures" aria-live="polite" aria-atomic="true">
          <div>
            <dt>Passed</dt>
            <dd>
              {totals.passed} / {totals.samples}
            </dd>
          </div>
          <div>
            <dt>Median time</dt>
            <dd>{duration(totals.elapsed)}</dd>
          </div>
          <div>
            <dt>Local edits</dt>
            <dd>{totals.direct}</dd>
          </div>
          <div>
            <dt>Model calls</dt>
            <dd>{totals.calls}</dd>
          </div>
          <div>
            <dt>API cost for the set</dt>
            <dd>{dollars(totals.nanoUSD)}</dd>
          </div>
        </dl>
        <p className="fr-caption">
          Select any bar for the prompt and receipt. Each scale runs from 0 to {scale / 1000} seconds.
        </p>
        <div className="fr-plot" role="radiogroup" aria-label="Inspect an edit">
          {(["headline", "histogram"] as const).map((kind) => (
            <div key={kind}>
              <strong aria-hidden>{kinds[kind]}</strong>
              <div className="fr-observations">
                {rows.map(
                  (r, i) =>
                    r.kind === kind && (
                      <label key={i} data-local={r.path === "local"}>
                        <input
                          type="radio"
                          name="fr-sample"
                          aria-label={
                            kinds[kind] + " " + r.index + ", " + duration(r.elapsedMs) + ", " + r.path
                          }
                          checked={i === index}
                          onChange={() => select(i)}
                        />
                        <i style={{ height: (r.elapsedMs / scale) * 100 + "%" }} />
                        <span aria-hidden>{r.index}</span>
                      </label>
                    ),
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="fr-record" aria-live="polite" aria-atomic="true">
          <strong>
            {kinds[sample.kind]} {sample.index} · {duration(sample.elapsedMs)} ·{" "}
            {sample.pass ? "Passed" : "Failed"}
          </strong>
          <blockquote>{sample.prompt}</blockquote>
          {sample.path === "local" ? (
            <p>Browser only · 0 tokens · $0</p>
          ) : (
            <p>
              {sample.calls[0]?.model} · {number(one.input)} tokens in · {number(one.output)} out ·{" "}
              {dollars(one.nanoUSD)}
            </p>
          )}
          {sample.responseMs != null && (
            <p className="fr-caption">
              The edit request took {duration(sample.responseMs)}, including {duration(one.modelProcessing)}{" "}
              in the model call.
            </p>
          )}
        </div>
        <p>
          The median local edit took {duration(totals.localElapsed)}. Edits involving a model took{" "}
          {duration(totals.modelElapsed)} including network and rendering. In total the API reported{" "}
          {number(totals.input)} input and {number(totals.output)} output tokens.
        </p>
        <p>
          Claude Code generated both sets of prompts independently. Each edit started from the same club page
          on a hosted preview (<code>{revision.slice(0, 7)}</code>) with a ride saved and an answer open. Both
          stayed in place for all {totals.kept} edits. We checked the exact text or chart, its measurements
          and counts, and the rest of the design.
        </p>
        <p>
          One Chromium session per set, one run per prompt on 15 December 2026. We timed Enter to the next
          frame after the edited section was ready, excluding page load. The browser cache warmed during each
          set. These examples cover two tasks and don’t predict how often real requests will run locally.
        </p>
      </details>
    </section>
  );
}
