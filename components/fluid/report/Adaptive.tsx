import { Download } from "lucide-react";
import { distribution } from "@/lib/fluid/report/adaptive";
import everyday from "@/public/fluid/benchmarks/requests.json";
import study from "@/public/fluid/benchmarks/adaptive.json";
import earlier from "@/public/fluid/benchmarks/adaptive-4519fad.json";
import { ReportTable } from "./ReportTable";

const ms = (value: number | null) => (value === null ? "—" : value.toFixed(1) + " ms");
const { observations, environment, commands, completed } = study;
const input = distribution(observations, "inputMs");
const submitted = distribution(observations);
const prior = distribution(earlier.observations);
const [desktop, phone] = environment.viewports;
const timings = commands.map(({ id, text }) => {
  const samples = observations.filter((v) => v.step === id);
  const fromEnter = distribution(samples);
  return {
    id,
    heading: text,
    values: [
      ms(distribution(samples, "inputMs").median),
      ms(fromEnter.median),
      ms(fromEnter.p95),
      ms(distribution(samples.filter((v) => v.width === desktop.width)).median),
      ms(distribution(samples.filter((v) => v.width === phone.width)).median),
    ] as const,
  };
});

export default function Adaptive() {
  const date = new Date(study.ranAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <>
      <p className="fr-kicker">Production CRM test · {date}</p>
      <h2>{commands.length} changes to one CRM</h2>
      <p className="fr-intro">
        We changed Northstar to $60,000, selected the deal and left a note unfinished. All {completed}{" "}
        sessions kept the value, $4,800 commission, priority, selection and draft note through the last
        change.
      </p>
      <dl className="fr-measures">
        <div>
          <dt>Median from input</dt>
          <dd>{ms(input.median)}</dd>
        </div>
        <div>
          <dt>Median from Enter</dt>
          <dd>{ms(submitted.median)}</dd>
        </div>
        <div>
          <dt>Model cost for {observations.length} edits</dt>
          <dd>{"$" + study.modelCostUSD}</dd>
        </div>
      </dl>
      <p>
        All {observations.length} edits ran in the browser. After we pressed Enter, half were ready within{" "}
        <strong className="whitespace-nowrap">{ms(submitted.median)}</strong> and 95% within{" "}
        <strong className="whitespace-nowrap">{ms(submitted.p95)}</strong>. Requests that need a model can
        take seconds.
      </p>
      <p>
        The{" "}
        <a href="/fluid/benchmarks/adaptive-4519fad.json" download>
          earlier production run
        </a>{" "}
        at <code>{earlier.environment.revision.slice(0, 7)}</code> recorded a median of{" "}
        <strong><span className="whitespace-nowrap">{ms(prior.median)}</span> from Enter</strong> and{" "}
        <span className="whitespace-nowrap">{ms(prior.p95)}</span> at the 95th percentile.
        The{" "}
        <a
          href="https://github.com/RafeedIqbal/personal-site/blob/cd8413a184b12d4a4a416cd2818f154d8290e2f6/public/fluid/benchmarks/adaptive.json"
          target="_blank"
          rel="noreferrer"
        >
          intermediate run
        </a>{" "}
        at <code>5215989</code> had a median of <span className="whitespace-nowrap">204.6 ms</span> from Enter.
        All three runs used the same {commands.length} commands at two widths. Browser timings vary.
      </p>
      <h3>Time to a usable result</h3>
      <p>
        Fluid can preview a change while you type. The first timer starts when the complete prompt arrives.
        The others start at Enter. The last two columns split the median by browser width.
      </p>
      <ReportTable
        title="CRM prompt timings"
        subject="Prompt"
        columns={["Full input", "Enter", "95th percentile", desktop.width + " px", phone.width + " px"]}
        rows={timings}
      />
      <p className="fr-caption">
        We opened {environment.host} at <code>{environment.revision.slice(0, 7)}</code> for {study.rounds}{" "}
        fresh sessions per width in {environment.browser} on one computer. The narrow window
        tests a phone layout on desktop hardware. Each clock stops after two consecutive frames with the
        result visible, the prompt cleared and the workspace active. Typing, loading and manual form edits are
        excluded. We use nearest-rank percentiles.
      </p>
      <a className="fr-ref" href="/fluid/benchmarks/adaptive.json" download>
        <Download size={16} aria-hidden /> Download CRM timings
      </a>
      <h3>Which requests worked?</h3>
      <p>
        In a separate check, {everyday.passed} of {everyday.results.length} familiar requests behaved as
        expected. {everyday.passed - everyday.safeguards} showed a result or a review. For the other{" "}
        {everyday.safeguards}, including a request to delete all deals, Fluid explained the limit and
        kept all 48 deals and their totals intact.
      </p>
      <p className="fr-caption">
        Each check opened a fresh demo with the same date. These are regression tests for known requests.
        They don’t predict how often new wording will work. The browser attempted {everyday.calls} API or
        third-party requests.
      </p>
      <a className="fr-ref" href="/fluid/benchmarks/requests.json" download>
        <Download size={16} aria-hidden /> Download the {everyday.results.length} request checks
      </a>
    </>
  );
}
