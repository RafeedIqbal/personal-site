import { ReportTable } from "./ReportTable";
import { useState } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  Columns2,
  LayoutGrid,
  Link2,
  Check,
  ChevronDown,
  Copy,
  Expand,
  Download,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  prompts,
  observedFirst,
  captureType,
  services,
  trials,
  time,
  chartPosition,
  tableTrial,
  clubExample,
  tableInstructions,
  tableRecords,
  fluidVersion,
  type Service,
  type Step,
} from "@/lib/fluid/report/builders";
import Dialog from "../Dialog";
import Wording from "./Wording";
import { comparisonPath, type Comparison } from "@/lib/fluid/report/links";

const labels = ["Build", "Change headline", "Add histogram"];
const tools = Object.keys(services) as Service[];
// Keep positions stable as the reader steps through revisions. Notices belong
// after the actual previews, independent of how quickly each was observed.
const outputOrder = [...tools].sort(
  (a, b) =>
    Number(trials[a]?.steps[0].outcome !== "observed") - Number(trials[b]?.steps[0].outcome !== "observed"),
);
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
type View = Service | "table" | "club";
const record = (id: View) => (id === "table" ? tableTrial : id === "club" ? clubExample : trials[id]);
const titleOf = (id: View) =>
  id === "table" ? "Omni with data" : id === "club" ? "Later demo" : services[id].name;

function Gallery({
  initial,
  other,
  step,
  all,
  close,
}: {
  initial: View;
  other: Service;
  all: boolean;
  step: Step;
  close: () => void;
}) {
  const [id, choose] = useState(initial);
  const [stage, show] = useState(step);
  const [large, scale] = useState(false);
  const item = record(id)?.steps[stage];
  const second = initial === "club" ? "club" : other;
  // Keep the tools in the same order as the image grid, including when the
  // reader switches revisions. A blocked submission has no screenshot to cycle to.
  const shown: View[] = all
    ? outputOrder.filter((key) => trials[key]?.steps[stage].outcome === "observed")
    : initial === "table"
      ? ["table"]
      : ["fluid", second];
  function advance(direction: number) {
    choose(shown[(shown.indexOf(id) + direction + shown.length) % shown.length]);
  }
  const canSwitch =
    shown.length > 1 && shown.every((key) => record(key)?.steps[stage].outcome === "observed");
  const canRevise = record(id)?.steps.every((entry) => entry.outcome === "observed" && entry.image);
  const name = titleOf(id) + " · " + labels[stage];
  const url = "/fluid/benchmarks/" + item?.image;
  const y = id === "club" ? (stage === 2 ? 70 : 0) : chartPosition(id === "table" ? "omni" : id, stage);
  return (
    <Dialog
      name="Comparison viewer"
      className="fr-zoom"
      onClose={close}
      onArrow={canSwitch && !large ? advance : undefined}
    >
      <div className="fr-view-head">
        {all ? (
          <div className="fr-reel" role="group" aria-label="Browse screenshots">
            <button type="button" aria-label="Previous tool" onClick={() => advance(-1)}>
              <ArrowLeft size={17} aria-hidden />
            </button>
            <strong>
              {titleOf(id)}{" "}
              <span className="fr-path">
                {shown.indexOf(id) + 1} of {shown.length}
              </span>
            </strong>
            <button type="button" aria-label="Next tool" onClick={() => advance(1)}>
              <ArrowRight size={17} aria-hidden />
            </button>
          </div>
        ) : canSwitch ? (
          <div role="group" className="fr-switch" aria-label="Switch screenshot">
            {shown.map((key) => (
              <button type="button" key={key} aria-pressed={id === key} onClick={() => choose(key)}>
                {key === "fluid" && initial === "club" ? "Timed run" : titleOf(key)}
              </button>
            ))}
          </div>
        ) : (
          <strong>{titleOf(id)}</strong>
        )}
        <span aria-live="polite">
          <span className="sr-only">{name} </span>
          {id === "club" ? "Untimed" : time(item)} · {captureType(item)}
        </span>
        {canSwitch && !large && <span className="fr-key-hint">← → switch images</span>}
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
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            view(withTable ? "table" : id);
          }}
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
function Observations({ id, step, withTable, showDemo }: ExampleProps & { showDemo?: () => void }) {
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
      {showDemo && (
        <button
          className="fr-ref"
          type="button"
          aria-haspopup="dialog"
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            showDemo();
          }}
        >
          Compare with the later demo <Expand size={14} aria-hidden />
        </button>
      )}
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
function CopyLink({ path }: { path: string }) {
  const [copied, set] = useState<boolean>();
  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(path, location.origin).href);
      set(true);
    } catch {
      set(false);
    }
  }
  return (
    <>
      <button type="button" className="fr-view-mode" onClick={copy} title="Copy a link to this comparison">
        {copied ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}
        {copied ? "Copied" : "Copy link"}
      </button>
      <span className="sr-only" role="status">
        {copied === undefined ? "" : copied ? "Comparison link copied" : "Use the link to copy the address"}
      </span>
      {copied === false && (
        <a className="fr-ref" href={path} target="_blank" rel="noreferrer">
          Open this comparison to copy its address <ArrowUpRight size={14} aria-hidden />
        </a>
      )}
    </>
  );
}

export default function Builders({
  selection,
  change,
}: {
  selection: Comparison;
  change: (selection: Comparison) => void;
}) {
  const { step, other, all } = selection;
  const [viewer, view] = useState<View>();
  const path = comparisonPath(selection);
  function pair(id: Service) {
    if (id === "fluid") return;
    change({ other: id, all: false, step });
    document.getElementById("fr-vs")?.focus();
  }
  return (
    <>
      <div className="fr-line fr-bench-title">
        <h2>Time to visible change</h2>
        <div className="fr-selector">
          <label htmlFor="fr-vs">Compare Fluid with</label>
          <select id="fr-vs" value={all ? "" : other} onChange={(e) => pair(e.target.value as Service)}>
            {all && (
              <option value="" disabled>
                Choose a tool
              </option>
            )}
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
      <div className="fr-evidence" data-grid={all}>
        <div className="fr-switch fr-stage" role="group" aria-label="Comparison step">
          {labels.map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={step === i}
              onClick={() => change({ ...selection, step: i as Step })}
            >
              {label}
            </button>
          ))}
        </div>
        <Prompt step={step} key={step} />
        <div className="fr-display">
          <p className="fr-caption">
            North Loop cycling club · {trials.fluid?.date} · One run per tool. ≤ means ready by that time. A
            dash means no timing.
          </p>
          <button type="button" className="fr-view-mode" onClick={() => change({ ...selection, all: !all })}>
            {all ? <Columns2 size={16} aria-hidden /> : <LayoutGrid size={16} aria-hidden />}
            {all ? "Compare two" : "All outputs"}
          </button>
          <CopyLink key={path} path={path} />
        </div>
        {all ? (
          <section className="fr-grid" aria-label="All outputs for the same prompt">
            {outputOrder.map((id) => (
              <div key={id}>
                <Example id={id} step={step} view={view} />
                {id !== "fluid" ? (
                  <button
                    className="fr-ref"
                    type="button"
                    onClick={() => pair(id)}
                    aria-label={"Compare with Fluid · " + services[id].name}
                  >
                    Compare with Fluid <ArrowUpRight size={14} aria-hidden />
                  </button>
                ) : (
                  <a className="fr-ref" href="/fluid/demo/club" target="_blank" rel="noreferrer">
                    Try a later example <ArrowUpRight size={14} aria-hidden />
                  </a>
                )}
              </div>
            ))}
          </section>
        ) : (
          <>
            <div className="fr-compare fr-captures">
              <Example id="fluid" step={step} view={view} />
              <Example key={other} id={other} step={step} view={view} />
            </div>
            <div className="fr-compare fr-findings">
              <Observations id="fluid" step={step} showDemo={() => view("club")} />
              <Observations id={other} step={step} />
            </div>
            {other === "omni" && (
              <section className="fr-compare fr-table-base" aria-label="Separate Airtable test">
                <div>
                  <p className="fr-kicker">Separate test</p>
                  <h3>What if Omni starts with data?</h3>
                  <p>
                    We named an existing table and added three sample rides before the first request. This
                    changes the task, so these times sit outside the comparison.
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
          </>
        )}
      </div>
      {viewer && (
        <Gallery initial={viewer} other={other} step={step} all={all} close={() => view(undefined)} />
      )}
      <Wording />
      <h3 className="fr-standings">All tools · {labels[step]}</h3>
      <ReportTable
        title="All comparison results"
        narrative
        subject="Tool"
        columns={["Time · n = 1", "Reported usage", "Observation"]}
        rows={observedFirst(step).map((id) => {
          const row = trials[id]?.steps[step];
          return {
            id,
            current: (!all && id === other) || id === "fluid",
            heading:
              id === "fluid" ? (
                "Fluid"
              ) : (
                <button aria-pressed={!all && other === id} onClick={() => pair(id)}>
                  {services[id].name}
                </button>
              ),
            values: [
              <span key="timing">
                {time(row)}
                {id === "fluid" && (
                  <span className="fr-path">{step ? "Local command" : "Model + render"}</span>
                )}
              </span>,
              row?.cost ?? "—",
              row?.note ?? trials[id]?.note ?? "Documentation only",
            ] as const,
          };
        })}
      />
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
          The original captures include a crop that led us to improve photo framing. The later demo shows a
          separate generation from the same brief. It used 3,668 input and 578 output tokens (about $0.000747)
          for the site plan. We re-rendered it with the updated layout and a built-in AI-generated image of four riders. Both edits ran locally. This example has no browser timing.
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
