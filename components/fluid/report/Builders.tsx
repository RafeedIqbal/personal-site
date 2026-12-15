import { useState } from "react";
import { ArrowUpRight, Check, ChevronDown, Copy, Expand, Download, ZoomIn, ZoomOut } from "lucide-react";
import {
  prompts,
  observedFirst,
  captureType,
  services,
  trials,
  time,
  chartPosition,
  tableTrial,
  tableInstructions,
  tableRecords,
  fluidVersion,
  type Service,
  type Step,
} from "@/lib/fluid/report/builders";
import Dialog from "../Dialog";

const labels = ["Build", "Change headline", "Add histogram"];
const tools = Object.keys(services) as Service[];
function Prompt({ step, withTable = false }: { step: Step; withTable?: boolean }) {
  const [open, expand] = useState(withTable);
  const [copied, set] = useState<boolean>();
  const content = (withTable && step === 0 ? tableInstructions + " " : "") + prompts[step];
  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      set(true);
    } catch {
      expand(true);
      set(false);
    }
  }
  return (
    <div className="fr-brief" data-open={open}>
      {!withTable && (
        <button
          type="button"
          className="fr-read"
          aria-expanded={open}
          aria-controls="fr-exact"
          onClick={() => expand(!open)}
        >
          Prompt <ChevronDown size={15} aria-hidden />
        </button>
      )}
      <blockquote id={withTable ? undefined : "fr-exact"}>{content}</blockquote>
      <button
        type="button"
        onClick={copy}
        aria-label={withTable ? "Copy Airtable prompt" : "Copy comparison prompt"}
        title="Copy prompt"
        className="fr-copy"
      >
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
type View = Service | "table";
const record = (id: View) => (id === "table" ? tableTrial : trials[id]);
const titleOf = (id: View) => (id === "table" ? "Omni with data" : services[id].name);

function Gallery({
  initial,
  other,
  step,
  close,
}: {
  initial: View;
  other: Service;
  step: Step;
  close: () => void;
}) {
  const [id, choose] = useState(initial);
  const [stage, show] = useState(step);
  const [large, scale] = useState(false);
  const item = record(id)?.steps[stage];
  const shown: View[] = initial === "table" ? ["table"] : ["fluid", other];
  const canSwitch =
    shown.length > 1 && shown.every((key) => record(key)?.steps[stage].outcome === "observed");
  const canRevise = record(id)?.steps.every((entry) => entry.outcome === "observed" && entry.image);
  const name = titleOf(id) + " · " + labels[stage];
  const url = "/fluid/benchmarks/" + item?.image;
  const y = chartPosition(id === "table" ? "omni" : id, stage);
  return (
    <Dialog
      name="Comparison viewer"
      className="fr-zoom"
      onClose={close}
      onArrow={canSwitch && !large ? () => choose(id === "fluid" ? other : "fluid") : undefined}
    >
      <div className="fr-view-head">
        {canSwitch ? (
          <div role="group" className="fr-switch" aria-label="Switch screenshot">
            {shown.map((key) => (
              <button type="button" key={key} aria-pressed={id === key} onClick={() => choose(key)}>
                {titleOf(key)}
              </button>
            ))}
          </div>
        ) : (
          <strong>{titleOf(id)}</strong>
        )}
        <span aria-live="polite">
          <span className="sr-only">{name} </span>
          {time(item)} · {captureType(item)}
        </span>
        {canSwitch && !large && <span className="fr-key-hint">← → switch tools</span>}
      </div>
      <div className="fr-photograph" data-large={large} role="region" aria-label={name} tabIndex={0}>
        {/* Serve the unmodified local JPEG, including the rest of long pages. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={url + large}
          src={url}
          alt={item?.alt}
          onLoad={(e) => {
            const box = e.currentTarget.parentElement!;
            box.scrollTop = ((box.scrollHeight - box.clientHeight) * y) / 100;
            box.scrollLeft = 0;
          }}
        />
      </div>
      <div className="fr-view-foot">
        {canRevise && (
          <div role="group" className="fr-switch" aria-label="View revision">
            {["Build", "Headline", "Histogram"].map((label, index) => (
              <button
                key={label}
                type="button"
                aria-pressed={stage === index}
                onClick={() => show(index as Step)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <button
          aria-label={large ? "Fit to width" : "Zoom in"}
          title={large ? "Fit to width" : "Zoom in"}
          type="button"
          onClick={() => scale(!large)}
        >
          {large ? <ZoomOut size={19} /> : <ZoomIn size={19} />}
        </button>
        <a href={url} target="_blank" rel="noreferrer">
          Open full image <ArrowUpRight size={15} aria-hidden />
        </a>
      </div>
    </Dialog>
  );
}
type ExampleProps = {
  id: Service;
  step: Step;
  withTable?: boolean;
};

function Example({ id, step, withTable, view }: ExampleProps & { view: (id: View) => void }) {
  const tool = services[id];
  const trial = withTable ? tableTrial : trials[id];
  const item = trial?.steps[step];
  const title = titleOf(withTable ? "table" : id) + " · " + labels[step];
  return (
    <article className="fr-example">
      <div className="fr-row">
        <h3>{withTable ? "Omni with data" : tool.name}</h3>
        <b>{time(item)}</b>
      </div>
      {item?.outcome === "observed" && item.image && item.alt ? (
        <button
          type="button"
          className="fr-shot"
          data-outcome={item.outcome}
          aria-label={"Enlarge " + title}
          onClick={() => view(withTable ? "table" : id)}
        >
          {/* Keep the original captures. Signed preview links never leave the browser. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={"/fluid/benchmarks/" + item.image}
            alt={item.alt}
            style={{ objectPosition: "center " + chartPosition(id, step) + "%" }}
          />
          <span>
            <Expand size={17} aria-hidden />
          </span>
        </button>
      ) : (
        <div className="fr-no-shot">
          <div>
            {item?.note ?? "No recorded preview."}
            {item?.image && (
              <a href={"/fluid/benchmarks/" + item.image} className="fr-ref" target="_blank" rel="noreferrer">
                View notice <ArrowUpRight size={14} aria-hidden />
              </a>
            )}
          </div>
        </div>
      )}
      <p className="fr-caption">
        {trial?.plan ?? "Reference only"}
        {item?.cost ? " · " + item.cost : ""}
        {item?.outcome === "observed" && " · " + captureType(item)}
      </p>
      {withTable && <Observations id={id} step={step} withTable />}
    </article>
  );
}
function Observations({ id, step, withTable }: ExampleProps) {
  const tool = services[id];
  const trial = withTable ? tableTrial : trials[id];
  const item = trial?.steps[step];
  return (
    <div className="fr-notes">
      {!withTable && <strong>{tool.name}</strong>}
      {item?.outcome === "observed" && (
        <p className="fr-observation">
          {captureType(item) === "Partial view" && "During testing, including outside the crop — "}
          {item.note}
        </p>
      )}
      {trial?.note && <p>{trial.note}</p>}
      {!withTable && <p>{tool.scope}</p>}
      {!withTable && (
        <a
          className="fr-ref"
          href={id === "fluid" ? "/fluid/demo/club" : tool.url}
          target="_blank"
          rel="noreferrer"
        >
          {id === "fluid" ? "Try both edits on a newer example" : tool.name + " documentation"}{" "}
          <ArrowUpRight size={13} aria-hidden />
        </a>
      )}
    </div>
  );
}
export default function Builders() {
  const [step, select] = useState<Step>(0);
  const [other, compare] = useState<Service>("lovable");
  const [viewer, view] = useState<View>();
  return (
    <>
      <div className="fr-line fr-bench-title">
        <h2>Time to visible change</h2>
        <div className="fr-selector">
          <label htmlFor="fr-vs">Compare Fluid with</label>
          <select id="fr-vs" value={other} onChange={(e) => compare(e.target.value as Service)}>
            {tools
              .filter((id) => id !== "fluid")
              .map((id) => (
                <option key={id} value={id}>
                  {services[id].name}
                </option>
              ))}
          </select>
        </div>
      </div>
      <div className="fr-switch fr-stage" role="group" aria-label="Comparison step">
        {labels.map((label, i) => (
          <button type="button" key={label} aria-pressed={step === i} onClick={() => select(i as Step)}>
            {label}
          </button>
        ))}
      </div>
      <Prompt step={step} key={step} />
      <p className="fr-caption fr-legend">
        North Loop cycling club · {trials.fluid?.date} · One run per tool. ≤ means ready by that time. A dash
        means no timing.
      </p>
      <div className="fr-compare fr-captures">
        <Example id="fluid" step={step} view={view} />
        <Example key={other} id={other} step={step} view={view} />
      </div>
      <div className="fr-compare fr-findings">
        <Observations id="fluid" step={step} />
        <Observations id={other} step={step} />
      </div>
      {other === "omni" && (
        <section className="fr-compare fr-table-base" aria-label="Separate Airtable test">
          <div>
            <p className="fr-kicker">Separate test</p>
            <h3>What if Omni starts with data?</h3>
            <p>
              We named an existing table and added three sample rides before the first request. This changes
              the task, so these times sit outside the comparison.
            </p>
            <details>
              <summary>Table and initial prompt</summary>
              <ul>
                {tableRecords.map((r) => (
                  <li key={r.name}>
                    <strong>{r.name}</strong> · {r.notes}
                  </li>
                ))}
              </ul>
              <Prompt step={0} withTable />
            </details>
          </div>
          <Example id="omni" step={step} withTable view={view} />
        </section>
      )}
      {viewer && <Gallery initial={viewer} other={other} step={step} close={() => view(undefined)} />}
      <h3 className="fr-standings">All tools · {labels[step]}</h3>
      <div className="fr-scroll" role="region" aria-label="All comparison results" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Tool</th>
              <th>Time · n = 1</th>
              <th>Reported usage</th>
              <th>Observation</th>
            </tr>
          </thead>
          <tbody>
            {observedFirst(step).map((id) => {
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
                  <td>
                    {time(row)}
                    {id === "fluid" && (
                      <span className="fr-path">{step ? "Local command" : "Model + render"}</span>
                    )}
                  </td>
                  <td>{row?.cost ?? "—"}</td>
                  <td>{row?.note ?? trials[id]?.note ?? "Documentation only"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="fr-caption">
        Times are shown in order of observation. Checks overlapped and some previews may have been ready
        earlier. Credits have different values in different products. “Unreported” leaves the price unknown.
      </p>
      <a className="fr-ref fr-download" href="/fluid/benchmarks/builders.json" download>
        <Download size={16} aria-hidden />
        Download the prompts, times, usage and image references
      </a>
      <details>
        <summary>Method, costs and limits</summary>
        <p>
          Each completed run used the same three prompts in a new project, in order. The clock starts at
          submission and ends when the requested change appears in the rendered preview. A streamed reply or
          code listing alone doesn’t count. We check the FAQ and look for the revised heading and five bins.
          We don’t deploy or connect a backend.
        </p>
        <p>
          Fluid ran on a hosted preview of revision <code>{fluidVersion.slice(0, 7)}</code>. The initial 11.4
          seconds include 7.56 seconds in the model call and 3.86 seconds for everything else, including
          transport, validation, rendering and observation. The first run didn’t time those pieces separately.
          We added the local histogram and headline commands on the same day as this test, using this brief
          during development. They skip the model. A new phrasing or creative edit may still require a call.
          The original captures include a crop that led us to improve photo framing.
        </p>
        <p>
          For the histogram, equal intervals over 5–35 km give counts of 5, 4, 2, 3 and 2. The last bin
          includes the maximum. A different binning rule can be valid. Screenshots show the actual output at a
          given stage and may show only the relevant part of a longer page.
        </p>
        <p>
          These timings describe one observed workflow. Accounts, credits, optional questions, network, render
          area and model defaults differ. A script watched Fluid in its own browser run. The other tools were
          checked in browser tabs. Lovable and Bolt ran together while the follow-up API study was finishing.
          Parts of the Figma and Gemini runs overlapped, as did Claude and the second Omni test. We tested v0
          separately after sign-in. Timings include default choices and any gaps between checks. The result
          can’t establish a speed ranking across products. We opened standalone previews separately to capture
          images. A ≤ is the time by which a preview was observed. A ≥ means it was still waiting at that
          point. A dash means no comparable measurement.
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
