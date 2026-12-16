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
  releaseA: "Live · set A",
  releaseB: "Live · set B",
  baseline: "Preview · original",
  retest: "Preview · repeat",
  holdout: "Preview · new prompts",
};
const highest = Math.max(...Object.values(study).flatMap(({ rows }) => rows.map((r) => r.elapsedMs)));
const scale = Math.ceil(highest / 1000) * 1000;
const number = (n: number) => n.toLocaleString("en-US");
function duration(ms: number | null) {
  return ms == null ? "—" : ms < 1000 ? ms + " ms" : (ms / 1000).toFixed(2) + " s";
}
const release = wordingSummary([...study.releaseA.rows, ...study.releaseB.rows]);
const durationChart = study.releaseB.rows.find((r) => r.kind === "histogram" && r.index === 10);
const cost = (r: ReturnType<typeof wordingSummary>) => (r.missing ? "≥ " : "") + dollars(r.nanoUSD);
const date = (key: WordingStage) =>
  new Date(study[key].rows[0].submitted).toLocaleDateString("en-GB", {
    timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
  });
const kinds = { headline: "Headline", histogram: "Histogram" };

export default function Wording() {
  const [stage, choose] = useState<WordingStage>("releaseB");
  const live = stage === "releaseA" || stage === "releaseB";
  const [index, select] = useState(0);
  const { rows, revision } = study[stage];
  const sample = rows[index];
  const totals = wordingSummary(rows);
  const one = wordingSummary([sample]);
  return (
    <section className="fr-wording" aria-label="Wording study">
      <h3 id="fr-wording-title" tabIndex={-1}>
        How much does phrasing matter?
      </h3>
      <p>
        The two fast edits in the comparison use familiar wording. On {date("releaseA")}, we repeated
        both sets of prompts on the public site. <strong>{release.passed} of {release.samples} passed.</strong> The{" "}
        {release.direct} local edits took a median of{" "}
        <strong className="whitespace-nowrap">{duration(release.localElapsed)}</strong>. The {release.model}{" "}
        edits that used a model took a median of{" "}
        <strong className="whitespace-nowrap">{duration(release.modelElapsed)}</strong> including network and
        rendering time. The saved ride and open answer survived {release.kept} of {release.samples} edits.
      </p>
      {durationChart?.pass && durationChart.path === "local" && (
        <p>
          In the{" "}
          <a
            href="https://github.com/RafeedIqbal/personal-site/blob/4519fadebde329f2d3a8d6144b869e3e4c9aaab2/public/fluid/benchmarks/wording.json#L1186-L1223"
            target="_blank"
            rel="noreferrer"
          >
            previous run
          </a>
          , 39 of 40 passed. The last chart in set B took <span className="whitespace-nowrap">11.29 s</span>{" "}
          and lost its unit. With the same prompt, Fluid now labels “Time in the saddle” in minutes and
          keeps all 12 values in four bins. The edit took{" "}
          <strong className="whitespace-nowrap">{duration(durationChart.elapsedMs)}</strong>{" "}
          in the browser and used no model tokens.
        </p>
      )}
      <ReportTable
        title="Wording results"
        subject="Prompt set"
        columns={["Passed", "Local edits", "Model calls", "Median", "API cost"]}
        rows={wordingStages.map((key) => {
          const r = wordingSummary(study[key].rows);
          return {
            id: key,
            heading: stages[key],
            current: key === "releaseA" || key === "releaseB",
            values: [
              r.passed + "/" + r.samples,
              r.direct,
              r.calls,
              duration(r.elapsed),
              cost(r),
            ] as const,
          };
        })}
      />
      <p className="fr-caption">
        The live runs used the current club demo at <code>{study.releaseA.revision.slice(0, 7)}</code>.
        Set A asks for distances and a new headline. Set B changes the wording, headline and units.
        The preview rows are the original {date("baseline")} experiments on an earlier design. Only the
        preview’s last set was unseen when tested. Both live sets are repeats. For even sample sizes
        we average the two middle times.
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
          {live
            ? stage === "releaseA"
              ? "Production replay of the first twenty requests. The histogram uses sixteen distances in kilometres."
              : "Production replay of the second twenty requests. The histogram uses twelve durations in minutes."
            : stage === "holdout"
              ? "The second set was new to this preview. Its timing helped check how the parser worked on unfamiliar wording."
              : stage === "baseline"
                ? "The first twenty requests helped us improve local commands."
                : "We tested the same twenty requests again after expanding the local commands."}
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
            <dd>{cost(totals)}</dd>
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
              {sample.calls.map((call) => call.model).join(" + ") || "No receipt"} · {number(one.input)} tokens in · {number(one.output)} out ·{" "}
              {cost(one)}
            </p>
          )}
          {!sample.pass && (
            <p>Checks missed — {Object.keys(sample.checks).filter((key) => !sample.checks[key]).join(", ")}</p>
          )}
          {sample.responseMs != null && (
            <p className="fr-caption">
              The edit request took {duration(sample.responseMs)}, including {duration(one.modelProcessing)}{" "}
              in model calls.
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
          on {live ? "www.rafeed.dev" : "a hosted preview"} (<code>{revision.slice(0, 7)}</code>) with a ride
          saved and an answer open. Both stayed in place for {totals.kept} of {totals.samples} edits.
          We checked the exact text or chart, its measurements and counts, and the rest of the design.
        </p>
        <p>
          One Chromium session per set, one run per prompt on {date(stage)}. We timed Enter to the next
          frame after the edited section was ready, excluding page load. The browser cache warmed during each
          set. These examples cover two tasks and don’t predict how often real requests will run locally.
        </p>
      </details>
    </section>
  );
}
