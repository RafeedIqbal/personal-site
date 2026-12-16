import { useState } from "react";
import { Download } from "lucide-react";
import { distribution } from "@/lib/fluid/report/adaptive";
import study from "@/public/fluid/benchmarks/adaptive.json";
import { ReportTable } from "./ReportTable";

const ms = (value: number | null) => (value === null ? "—" : value.toFixed(1) + " ms");
const { observations, environment, commands, completed } = study;

export default function Adaptive() {
  const [width, filter] = useState(0);
  const [from, setStart] = useState<"inputMs" | "submitMs">("inputMs");
  const samples = width ? observations.filter((v) => v.width === width) : observations;
  const report = distribution(samples, from);
  const date = new Date(study.ranAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <section className="fr-crm-study" aria-label="Adaptive interface benchmark">
      <div className="fr-kicker">Local benchmark · {date}</div>
      <h3>{commands.length} changes to one CRM</h3>
      <p>
        A $60,000 deal moved from a board to a commission chart, a sales rep’s day and a finance forecast. All{" "}
        {completed} runs kept the amount, the $4,800 commission, a priority, the row selection and an
        unfinished note.
      </p>
      <dl className="fr-measures">
        <div>
          <dt>Median from input</dt>
          <dd>{ms(distribution(observations, "inputMs").median)}</dd>
        </div>
        <div>
          <dt>Median from Enter</dt>
          <dd>{ms(distribution(observations).median)}</dd>
        </div>
        <div>
          <dt>Model cost</dt>
          <dd>{"$" + study.modelCostUSD}</dd>
        </div>
      </dl>
      <p className="fr-test-note">
        {observations.length} local edits after page load. No AI calls. Complex requests that need a model can
        take seconds.
      </p>
      <details>
        <summary>See the prompts, timing and test method</summary>
        <p>
          Fluid can start a preview while you type. Input timing starts when the complete prompt arrives and
          includes the delay before Enter. Submit timing starts at Enter. Both stop on the second consecutive
          animation frame with the expected result, an empty prompt and an active workspace.
        </p>
        <div className="fr-method">
          <label>
            Measure from
            <select
              value={from}
              onChange={(e) => setStart(e.target.value === "submitMs" ? "submitMs" : "inputMs")}
            >
              <option value="inputMs">Full prompt input</option>
              <option value="submitMs">Enter key</option>
            </select>
          </label>
          <label>
            Browser width
            <select value={width} onChange={(e) => filter(Number(e.target.value))}>
              <option value={0}>Both widths</option>
              {environment.viewports.map((v) => (
                <option key={v.width} value={v.width}>
                  {v.width} × {v.height} px
                </option>
              ))}
            </select>
          </label>
        </div>
        <p aria-live="polite">
          {report.count} edits. Half finished within {ms(report.median)} and 95% within {ms(report.p95)}.
        </p>
        <ReportTable
          title="CRM prompt timings"
          subject="Prompt"
          columns={["Runs", "Median", "95th percentile", "Slowest"]}
          rows={commands.map(({ id, text }) => {
            const row = distribution(
              samples.filter((v) => v.step === id),
              from,
            );
            return {
              id,
              heading: text,
              values: [row.count, ms(row.median), ms(row.p95), ms(row.max)] as const,
            };
          })}
        />
        <p>
          {study.rounds} fresh sessions at each size on the same computer using {environment.browser} and a
          local production build. The narrow viewport simulates a phone layout. The timer approximates when a
          change becomes usable. Loading, typing and manual form edits are excluded. The website comparison
          uses a different task.
        </p>
        <p>
          Each session started by selecting Northstar and setting its amount. After adding Priority, we chose
          High and left the note open as a draft. We reopened it after the final prompt.
        </p>
        <a className="fr-ref" href="/fluid/benchmarks/adaptive.json" download>
          <Download size={15} aria-hidden /> Download CRM timings
        </a>
      </details>
    </section>
  );
}
