import { useState } from "react";
import { ArrowUpRight, Check, Copy, Expand } from "lucide-react";
import { prompts, services, trials, time, type Service, type Step } from "@/lib/fluid/report/builders";
import Dialog from "../Dialog";

const labels = ["Build", "Change headline", "Add histogram"];
const tools = Object.keys(services) as Service[];
function Prompt({ step }: { step: Step }) {
  const [copied, set] = useState<boolean>();
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompts[step]);
      set(true);
    } catch {
      set(false);
    }
  }
  return (
    <div className="fr-brief">
      <blockquote>{prompts[step]}</blockquote>
      <button type="button" onClick={copy} aria-label="Copy comparison prompt" title="Copy prompt">
        {copied ? <Check size={17} /> : <Copy size={17} />}
      </button>
      {copied !== undefined && (
        <span role="status" className={copied ? "sr-only" : ""}>
          {copied ? "Prompt copied." : "Select the prompt to copy it."}
        </span>
      )}
    </div>
  );
}
function Example({ id, step }: { id: Service; step: Step }) {
  const [zoom, open] = useState(false);
  const tool = services[id];
  const trial = trials[id];
  const item = trial?.steps[step];
  const title = tool.name + " · " + labels[step];
  // A capture is an immutable record of a third-party interface. Serve the
  // original file locally. Never embed signed preview URLs or remote frames.
  const capture =
    item?.image && item.alt ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={"/fluid/benchmarks/" + item.image} alt={item.alt} />
    ) : null;
  return (
    <article className="fr-example">
      <div className="fr-row">
        <h3>{tool.name}</h3>
        <b>{time(item)}</b>
      </div>
      {capture && (
        <>
          <button className="fr-shot" aria-label={"Enlarge " + title} onClick={() => open(true)}>
            {capture}
            <span>
              <Expand size={17} aria-hidden />
            </span>
          </button>
          {zoom && (
            <Dialog name={title} className="fr-zoom" onClose={() => open(false)}>
              <h3>{title}</h3>
              {capture}
              <a href={"/fluid/benchmarks/" + item?.image} target="_blank" rel="noreferrer">
                Open full image <ArrowUpRight size={15} aria-hidden />
              </a>
            </Dialog>
          )}
        </>
      )}
      {item && <p className="fr-observation">{item.note}</p>}
      <p className="fr-caption">
        {trial?.plan ?? "Reference only"}
        {item?.cost ? " · " + item.cost : ""}
        {trial ? " · " + trial.date : ""}
      </p>
      {trial?.note && <p>{trial.note}</p>}
      <p>{tool.scope}</p>
      <a className="fr-ref" href={tool.url} target="_blank" rel="noreferrer">
        {id === "fluid" ? "Open demo" : tool.name + " documentation"} <ArrowUpRight size={13} aria-hidden />
      </a>
    </article>
  );
}
export default function Builders() {
  const [step, select] = useState<Step>(0);
  const [other, compare] = useState<Service>("lovable");
  return (
    <>
      <p className="fr-kicker">North Loop · one brief, two revisions</p>
      <h2>How long until you see it?</h2>
      <p className="fr-intro">
        Compare the wait and the result. A fast edit is useful only if it keeps the page working. A builder
        that writes and runs a whole project takes on a different job.
      </p>
      <div className="fr-switch fr-filters" role="group" aria-label="Comparison step">
        {labels.map((label, i) => (
          <button key={label} aria-pressed={step === i} onClick={() => select(i as Step)}>
            {label}
          </button>
        ))}
      </div>
      <Prompt step={step} key={step} />
      <div className="fr-selector">
        <label htmlFor="fr-vs">Compare Fluid with</label>
        <select id="fr-vs" value={other} onChange={(e) => compare(e.target.value as Service)}>
          {tools.slice(1).map((id) => (
            <option key={id} value={id}>
              {services[id].name}
            </option>
          ))}
        </select>
      </div>
      <div className="fr-compare">
        <Example id="fluid" step={step} />
        <Example key={other} id={other} step={step} />
      </div>
      <h3 className="fr-standings">All tools · {labels[step]}</h3>
      <div className="fr-scroll" role="region" aria-label="All comparison results" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Tool</th>
              <th>Time</th>
              <th>Usage</th>
              <th>Observation</th>
            </tr>
          </thead>
          <tbody>
            {tools.map((id) => {
              const row = trials[id]?.steps[step];
              return (
                <tr key={id} data-current={id === other || id === "fluid"}>
                  <th>
                    {id === "fluid" ? (
                      "Fluid"
                    ) : (
                      <button
                        aria-pressed={other === id}
                        onClick={() => {
                          compare(id);
                          document.getElementById("fr-vs")?.focus();
                        }}
                      >
                        {services[id].name}
                      </button>
                    )}
                  </th>
                  <td>{time(row)}</td>
                  <td>{row?.cost ?? "—"}</td>
                  <td>{row?.note ?? trials[id]?.note ?? "Documentation only"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <details>
        <summary>Method, costs and limits</summary>
        <p>
          The same three prompts go into one new project per tool, in order. The clock starts at submission
          and ends when the requested change appears in the rendered preview. A streamed reply or code listing
          alone doesn’t count. We check the FAQ and look for the revised heading and five bins. We don’t
          deploy or connect a backend.
        </p>
        <p>
          For the histogram, equal intervals over 5–35 km give counts of 5, 4, 2, 3 and 2. The last bin
          includes the maximum. A different binning rule can be valid. Screenshots show the actual output at a
          given stage and may show only the relevant part of a longer page.
        </p>
        <p>
          These timings describe one observed workflow. Accounts, credits, optional questions, network, render
          area and model defaults differ. Some builders ran in parallel in separate tabs. The timer includes
          any waiting for default choices and browser checks. We opened standalone previews separately to
          capture images. A ≤ is the time by which a preview was observed. A ≥ means it was still waiting at
          that point. A dash means no comparable measurement.
        </p>
        <p>
          Fluid reports token-based API cost. Other tools may report proprietary credits or subscription
          usage. Unknown charges stay unpriced. A credit has a different value in each product. Trial results
          cover this particular brief. No result here measures long-term maintainability or backend quality.
        </p>
      </details>
    </>
  );
}
