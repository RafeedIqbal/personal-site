import { ReportTable } from "./ReportTable";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  Columns2,
  Link2,
  Check,
  Copy,
  Expand,
  Download,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  prompts,
  captureType,
  services,
  trials,
  time,
  chartPosition,
  clubExample,
  fluidVersion,
  fluidUse,
  fluidSession,
  type Service,
  type Step,
} from "@/lib/fluid/report/builders";
import Dialog from "../Dialog";
import Wording from "./Wording";
import { comparisonPath, type Comparison } from "@/lib/fluid/report/links";

const labels = ["Build", "Change headline", "Add histogram"];
const tools = Object.keys(services) as Service[];
const revisions = [0, 1, 2] as const;
type View = Service | "club";
const record = (id: View) => (id === "club" ? clubExample : trials[id]);
const titleOf = (id: View) => (id === "club" ? "Saved demo" : services[id].name);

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
  const photograph = useRef<HTMLDivElement>(null);
  const item = record(id).steps[stage];
  const second = initial === "club" ? "club" : other;
  const shown: View[] = all ? tools : ["fluid", second];
  function advance(direction: number) {
    choose(shown[(shown.indexOf(id) + direction + shown.length) % shown.length]);
  }
  const name = titleOf(id) + " · " + labels[stage];
  const url = "/fluid/benchmarks/" + item?.image;
  const y = id === "club" ? (stage === 2 ? 70 : 0) : chartPosition(id, stage);
  // Position a newly selected capture once it has dimensions. Zooming
  // keeps the same image node, so a late load cannot cancel keyboard panning.
  useLayoutEffect(() => {
    const box = photograph.current!;
    const image = box.querySelector("img")!;
    const align = () => {
      box.scrollTop = ((box.scrollHeight - box.clientHeight) * y) / 100;
    };
    box.scrollLeft = 0;
    if (image.complete) align();
    else image.addEventListener("load", align);
    return () => image.removeEventListener("load", align);
  }, [url, y, large]);
  return (
    <Dialog
      name="Comparison viewer"
      className="fr-zoom"
      onClose={close}
      onArrow={!large ? advance : undefined}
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
        ) : (
          <div role="group" className="fr-switch" aria-label="Switch screenshot">
            {shown.map((key) => (
              <button type="button" key={key} aria-pressed={id === key} onClick={() => choose(key)}>
                {key === "fluid" && initial === "club" ? "Timed run" : titleOf(key)}
              </button>
            ))}
          </div>
        )}
        <span aria-live="polite">
          <span className="sr-only">{name} </span>
          {id === "club" ? "Untimed" : time(item)} · {captureType(item)}
        </span>
        <span className="fr-key-hint">{large ? "Arrow keys pan the image" : "← → switch images"}</span>
      </div>
      <div
        className="fr-photograph"
        ref={photograph}
        data-large={large}
        onKeyDown={(event) => {
          if (!large || event.metaKey || event.ctrlKey || event.altKey) return;
          const offset = { ArrowRight: [96, 0], ArrowLeft: [-96, 0], ArrowDown: [0, 96], ArrowUp: [0, -96] };
          if (!Object.hasOwn(offset, event.key)) return;
          const [left, top] = offset[event.key as keyof typeof offset];
          event.preventDefault();
          event.currentTarget.scrollBy({ left, top, behavior: "instant" });
        }}
        role="region"
        aria-label={name}
        tabIndex={0}
      >
        {/* Serve the unmodified local JPEG, including the rest of long pages. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={url} src={url} alt={item?.alt} />
      </div>
      <div className="fr-view-foot">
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
        <button
          aria-label={large ? "Fit to width" : "Zoom in"}
          title={large ? "Fit to width" : "Zoom in"}
          type="button"
          onClick={() => {
            scale(!large);
            photograph.current?.focus({ preventScroll: true });
          }}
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

function CopyButton({ path, prompt }: { path: string; prompt?: never } | { prompt: string; path?: never }) {
  const [copied, setCopied] = useState<boolean>();
  const link = path !== undefined;
  const label = link ? "Copy link" : "Copy prompt";
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(undefined), 2600);
    return () => window.clearTimeout(timer);
  }, [copied]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(link ? new URL(path, location.origin).href : prompt);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <>
      <button type="button" className="fr-view-mode" onClick={copy}>
        {copied ? (
          <Check size={15} aria-hidden />
        ) : link ? (
          <Link2 size={15} aria-hidden />
        ) : (
          <Copy size={15} aria-hidden />
        )}
        {copied ? (link ? "Link copied" : "Prompt copied") : label}
      </button>
      {copied === true && (
        <span className="sr-only" role="status">
          {link ? "Comparison link" : "Prompt"} copied
        </span>
      )}
      {copied === false &&
        (link ? (
          <a className="fr-ref" href={path} target="_blank" rel="noreferrer">
            Open this comparison to copy its address <ArrowUpRight size={14} aria-hidden />
          </a>
        ) : (
          <span role="status">Select the prompt to copy it.</span>
        ))}
    </>
  );
}

export function Builders() {
  const [viewer, view] = useState<Service>();
  const [build, headline, histogram] = fluidSession.steps;
  const modelMs = build.receipt.calls.reduce((sum, c) => sum + c.ms, 0);
  const quick = headline.ms < 1000 && histogram.ms < 1000;
  const hosted = fluidSession.host !== "preview";
  return (
    <>
      <p className="fr-kicker">Builder comparison · {hosted ? "Production" : "Preview"}</p>
      <h2>One brief, seven tools</h2>
      <p className="fr-intro">
        We asked each tool to build a cycling club site, change its headline and add a histogram.
        Fluid used {fluidUse.calls === 1 ? "one model call" : fluidUse.calls + " model calls"} for the build.
        Both edits ran locally{quick ? " in under a second" : ""}.
      </p>
      <p>
        We timed Fluid on {trials.fluid.date} and the other tools on {trials.lovable.date}. Each tool ran the
        sequence once, timed from submission to a visible change. A range shows the last check without a
        result and the first check with one. <strong>≤ means visible by that time.</strong> Gaps between
        checks were especially long for Claude. Select a tool to see its screenshots.
      </p>
      <ReportTable
        title="All comparison results"
        subject="Tool"
        columns={["Plan", "Build", "Headline", "Histogram", "Total usage"]}
        rows={tools.map((id) => {
          const trial = trials[id];
          const tool = services[id];
          return {
            id,
            current: id === "fluid",
            heading: (
              <>
                <button
                  type="button"
                  className="fr-tool"
                  aria-label={tool.name + " screenshots"}
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    event.currentTarget.focus({ preventScroll: true });
                    view(id);
                  }}
                >
                  {tool.name} <Expand size={13} aria-hidden />
                </button>
                <span className="fr-path">{trial.mode ? "Mode · " + trial.mode : "Mode unrecorded"}</span>
              </>
            ),
            values: [
              trial.plan + (trial.planChecked ? "*" : ""),
              time(trial.steps[0]),
              time(trial.steps[1]),
              time(trial.steps[2]),
              <span className="fr-usage" key={id}>
                {trial.usage}
              </span>,
            ] as const,
          };
        })}
      />
      <p className="fr-caption">
        * We checked Ultra and Work Pro on {trials.claude.planChecked}, one day after the runs, on the
        accounts with the saved projects. Other plans and available model settings were recorded during
        testing. The v0 headline’s first check was logged to a tenth of a second.
      </p>
      <div className="fr-pair">
        <div>
          <h3>What the numbers mean</h3>
          <p>
            Fluid’s estimate covers {fluidUse.input.toLocaleString("en-US")} input and{" "}
            {fluidUse.output.toLocaleString("en-US")} output tokens. The v0 figure is a rounded change in
            account balance. Each product sets its own credit value. Unreported usage has an unknown price.
          </p>
        </div>
        <div>
          <h3>What the test missed</h3>
          <p>
            A fast result can still have an awkward crop. Lovable framed the group in an arch. Claude drew an
            animated route. The test didn’t measure code quality, databases or deployment, all beyond Fluid’s
            scope.
          </p>
        </div>
      </div>
      <p className="fr-caption">
        A script watched {hosted ? "www.rafeed.dev" : "a hosted Fluid preview"} at revision{" "}
        <code>{fluidVersion.slice(0, 7)}</code>. The first build included {(modelMs / 1000).toFixed(2)} s
        waiting on the model and {((build.ms - modelMs) / 1000).toFixed(2)} s elsewhere. Other
        previews were checked in browser tabs. Times
        include time spent choosing defaults. Models, account plans and network conditions varied. Some runs
        overlapped. This sample can’t establish a general speed ranking.
      </p>
      <a className="fr-ref" href="/fluid/benchmarks/builders.json" download>
        <Download size={16} aria-hidden /> Download the prompts, times, usage and image references
      </a>
      <Wording />
      {viewer && <Gallery initial={viewer} other={viewer} step={0} all close={() => view(undefined)} />}
    </>
  );
}

type Browse = {
  selection: Comparison;
  change: (selection: Comparison) => void;
  readFrom: (el: HTMLElement) => void;
};

function Revision({ step, selection, change, readFrom }: Browse & { step: Step }) {
  const root = useRef<HTMLElement>(null);
  const [viewer, view] = useState<View>();
  const paired = selection.step === step && !selection.all;
  const path = comparisonPath({ ...selection, step, all: !paired });
  const next = step === 2 ? "AI models" : labels[step + 1];
  const pair = (id?: Exclude<Service, "fluid">) => {
    change({ other: id ?? selection.other, step, all: !id });
    requestAnimationFrame(() => {
      if (root.current) readFrom(root.current);
    });
  };
  const featured: Service[] = paired ? ["fluid", selection.other] : ["fluid"];

  function example(id: Service) {
    const trial = trials[id];
    const item = trial.steps[step];
    const name = services[id].name;
    const isPaired = paired && id === selection.other;
    return (
      <figure key={id} className="fr-example">
        <div className="fr-row">
          <strong>{name}</strong>
          <span>{time(item)}</span>
        </div>
        <button
          type="button"
          className="fr-shot"
          aria-label={"Enlarge " + name + " · " + labels[step]}
          aria-haspopup="dialog"
          onClick={(e) => {
            e.currentTarget.focus({ preventScroll: true });
            view(id);
          }}
        >
          {/* The exact capture is also available at full size in the viewer. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            loading="lazy"
            decoding="async"
            src={"/fluid/benchmarks/" + item.image}
            alt={item.alt}
            style={{ objectPosition: "center " + chartPosition(id, step) + "%" }}
          />
          <span>
            <Expand size={16} aria-hidden />
          </span>
        </button>
        <figcaption>
          <span className="fr-meta">
            {trial.plan}
            {trial.planChecked && "*"} · {trial.mode ?? "Mode unrecorded"}
            <br />
            {item.cost} · {captureType(item)}
          </span>
          {item.note}
          {(step === 0 || isPaired || (paired && id === "fluid")) && <p>{trial.note}</p>}
          {paired && (isPaired || id === "fluid") && <p>{services[id].scope}</p>}
          {step === 0 && id !== "fluid" && (
            <a href={services[id].url} className="fr-ref" target="_blank" rel="noreferrer">
              {name} guide <ArrowUpRight size={14} aria-hidden />
            </a>
          )}
        </figcaption>
        {id === "fluid" ? (
          <button
            className="fr-ref"
            type="button"
            aria-haspopup="dialog"
            onClick={(e) => {
              e.currentTarget.focus({ preventScroll: true });
              view("club");
            }}
          >
            Compare with the saved demo <Expand size={14} aria-hidden />
          </button>
        ) : (
          !isPaired && (
            <button
              type="button"
              className="fr-ref"
              aria-label={"Compare with Fluid · " + name}
              onClick={() => pair(id)}
            >
              <Columns2 size={14} aria-hidden /> Compare with Fluid
            </button>
          )
        )}
      </figure>
    );
  }

  return (
    <section
      className="fr-revision"
      ref={root}
      id={"fr-revision-" + step}
      data-revision={step}
      tabIndex={-1}
      aria-label={labels[step] + " screenshots"}
    >
      <div className="fr-line">
        <h3>
          {step + 1}. {labels[step]}
        </h3>
        <a
          className="fr-skip fr-ref"
          href={step === 2 ? "#fr-models" : "#fr-revision-" + (step + 1)}
          onClick={(event) => {
            event.preventDefault();
            const target = event.currentTarget
              .closest(".fr-article")
              ?.querySelector<HTMLElement>(event.currentTarget.hash);
            if (target) readFrom(target);
          }}
        >
          Skip to {next}
        </a>
        <div className="fr-actions">
          {paired && (
            <button className="fr-view-mode" type="button" onClick={() => pair()}>
              All outputs
            </button>
          )}
          <CopyButton prompt={prompts[step]} />
          <CopyButton path={path} key={path} />
        </div>
      </div>
      <div className="fr-featured" data-paired={paired}>
        <div className="fr-brief">
          <blockquote>{prompts[step]}</blockquote>
          <p>
            {
              [
                "We looked for a rendered page, upcoming rides and a working FAQ. We kept the same project open for both edits.",
                "The headline should change while the layout, ride list and FAQ stay in place.",
                "Equal intervals from 5 to 35 km give counts of 5, 4, 2, 3 and 2. The last bin includes the maximum. Other binning rules can also work.",
              ][step]
            }
          </p>
        </div>
        {featured.map(example)}
      </div>
      <div className="fr-grid">{tools.filter((id) => !featured.includes(id)).map(example)}</div>
      {viewer && (
        <Gallery
          initial={viewer}
          other={selection.other}
          step={step}
          all={viewer !== "club" && !(paired && featured.includes(viewer))}
          close={() => view(undefined)}
        />
      )}
    </section>
  );
}

export function Screenshots(props: Browse) {
  return (
    <>
      <p className="fr-kicker">North Loop cycling club</p>
      <h2>Compare the actual previews</h2>
      <p className="fr-intro">
        These are the original screenshots. Some capture part of the page. Open any image to zoom or use the
        arrow keys to switch tools. Choose “Compare with Fluid” for a closer look at two results.
      </p>
      <p className="fr-caption">* Claude and Gemini plans were checked the day after testing.</p>
      <div className="fr-jumps" role="group" aria-label="Jump to screenshots">
        {revisions.map((step) => (
          <button
            className="fr-ref"
            type="button"
            key={step}
            onClick={(event) => {
              const target = event.currentTarget
                .closest("#fr-screenshots")
                ?.querySelector<HTMLElement>('[data-revision="' + step + '"]');
              if (target) props.readFrom(target);
            }}
          >
            {step + 1}. {labels[step]}
          </button>
        ))}
      </div>
      {revisions.map((step) => (
        <Revision key={step} step={step} {...props} />
      ))}
      <h3>A separate Fluid example</h3>
      <p>
        We also saved a separate{" "}
        <a href="/fluid/demo/club" target="_blank" rel="noreferrer">
          North Loop demo
        </a>{" "}
        on {clubExample.date} with a built-in AI-generated cycling image. Its plan used 3,668 input and 578
        output tokens (about {clubExample.usage}). Both edits ran locally. This example has no browser timing.
      </p>
    </>
  );
}
