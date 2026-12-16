import { useState } from "react";
import { Braces, Database, MousePointer2, PanelsTopLeft, Route, ShieldCheck } from "lucide-react";

const stages = [
  {
    icon: MousePointer2,
    step: "Request",
    where: "Browser",
    title: "Choose what should change",
    body: "The composer suggests local commands. Picking a section narrows the target. Visual edits stage a draft against the live canvas and can apply a group of changes as one undo step. A view switch keeps the current records mounted.",
    sample: "Group deals by owner",
  },
  {
    icon: Route,
    step: "Route",
    where: "Browser → Next.js → Cloudflare Worker",
    title: "Take a short path when possible",
    body: "Explicit changes, templates and supported CRM and task commands can run entirely in the browser. For creative requests the same-origin relay forwards the prompt, target and current design to a Worker. Keys stay server-side. A short list of relevant sections, themes and images limits the model’s input.",
    sample: "One local command   /   0 model calls",
  },
  {
    icon: Braces,
    step: "Plan",
    where: "Local command or model",
    title: "Describe the smallest edit",
    body: "A planner can add, move, edit or remove named sections. This command changes two settings on the existing CRM. It opens the pipeline and groups it by owner. The deal records never need to travel with the plan.",
    sample: '{"op":"edit","target":"crm","set":["adapt=Group deals by owner"],"rows":[]}',
  },
  {
    icon: ShieldCheck,
    step: "Check",
    where: "Before the page changes",
    title: "Keep the page valid",
    body: "The interpreter checks types, limits, component versions, row mappings, colors and allowed assets. The browser checks the returned design again. Unsupported ideas use the closest available control. A rejected initial plan can fall back to a local starter. Invalid edits leave the last valid page in place.",
    sample: "Known section   →   allowed setting   →   checked design",
  },
  {
    icon: PanelsTopLeft,
    step: "Render",
    where: "React + json-render",
    title: "Reuse a working component",
    body: "Fluid compiles a tree of navigation, frame, body and versioned section IDs. A registry resolves each ID to a React component. Stable section and row IDs keep edits attached to the right records. Container widths, device settings and theme variables control the layout.",
    sample: "Relay CRM   →   Pipeline   →   the same deals grouped by owner",
  },
  {
    icon: Database,
    step: "Save",
    where: "IndexedDB + optional D1 snapshot",
    title: "Keep a design or share a starting point",
    body: "A successful change saves the latest draft in this browser. Share freezes a copy in Cloudflare D1. Edits to the original leave the copy intact. A visitor’s first edit makes an independent remix. The creator can remove the shared link with its private deletion key.",
    sample: "Your draft   →   fixed seed   →   independent remix",
  },
];

export default function Architecture() {
  const [index, select] = useState(0);
  const stage = stages[index];
  return (
    <>
      <p className="fr-kicker">Inside one change</p>
      <h2>From prompt to pixels</h2>
      <p className="fr-intro">
        Follow a dashboard as it turns into a sales pipeline. An ordinary request can skip the network.
        Creative changes can use AI.
      </p>
      <div className="fr-route" role="group" aria-label="Architecture steps">
        {stages.map(({ icon: Icon, step }, i) => (
          <button key={step} aria-pressed={i === index} onClick={() => select(i)}>
            <Icon aria-hidden size={20} />
            {step}
          </button>
        ))}
      </div>
      <section className="fr-panel" aria-live="polite">
        <p className="fr-kicker">
          {index + 1} / {stages.length} · {stage.where}
        </p>
        <h3>{stage.title}</h3>
        <p>{stage.body}</p>
        <code>{stage.sample}</code>
      </section>
      <div className="fr-pair">
        <article>
          <h3>What stays private</h3>
          <p>
            Deal values, notes, searches, selection and unfinished forms live in this tab. Supported record
            commands run here and stay out of design history. A reload ends that session. Use fictional data.
            Design prompts can reach a provider, and shared designs include field names, choices and
            calculations.
          </p>
        </article>
        <article>
          <h3>What survives a reload</h3>
          <p>
            History stores each creation’s latest design, prompt log and available receipts in this browser.
            Up to 20 undo steps live in memory. A new visit starts blank. Shared seeds have no scheduled
            expiry. Back up the delete key before clearing site data.
          </p>
        </article>
      </div>
      <details>
        <summary>How does Relay stay functional when the interface changes?</summary>
        <p>
          Seven views share 48 fictional deals across 24 accounts. The dashboard, pipeline, list, forecast,
          account directory, follow-ups and calendar read the same records. Mark a deal won and its amount
          moves from open pipeline to won revenue. Rename a stage or reorder the funnel and the underlying
          deals stay put.
        </p>
        <p>
          Ask for “Calculate MRR as deal value / 12” and then “Chart MRR by owner”. A validated calculation
          runs per row, rounds to cents and updates the chart, table and CSV. Empty inputs and zero divisors
          are left out. The editor never executes generated JavaScript.
        </p>
        <p>
          Ask “Compare this quarter to last quarter”. Each bar filters the deal list to one period and group.
          The chart and CSV use the same filters. Pin a view to keep the layout and filters while the
          underlying values change. Pins and sales team changes stay in the open tab until reload.
        </p>
        <p>
          Ask “What if Northstar closes?” and move the discount slider. Relay recomputes the weighted pipeline
          for the visible open deals. You can change the assumptions, pin the scenario and reopen it after an
          actual sale. To use a discount on one deal, choose Review discount. Compare profit, commission and
          weighted value before applying the new price. This closes the simulation and keeps the recorded
          probability. Cancel leaves the deal and the scenario untouched.
        </p>
        <p>
          A draft keeps a copy of the original deal. If that deal changes before you save, the app warns you.
          A single undo history follows edits to the design and the records in time order. Only the design
          goes into a shared snapshot. Each visitor starts with fresh samples.
        </p>
      </details>
      <details>
        <summary>How retries and spending work</summary>
        <p>
          Cloudflare D1 tracks usage by task and model. The Worker reserves an estimated ceiling before a call
          and reconciles it against reported tokens. A temporary provider error can trigger one alternative. A
          refusal stops generation.
        </p>
        <p>
          If the network drops, the same request can recover an encrypted reply for up to five minutes in the
          open editor. Recovering a reply avoids paying for a second generation. The shared snapshot and its
          deletion credential are separate from this temporary reply.
        </p>
      </details>
      <details>
        <summary>Why json-render? How does Tambo compare?</summary>
        <p>
          Fluid uses{" "}
          <a href="https://json-render.dev/docs" target="_blank" rel="noreferrer">
            Vercel’s json-render
          </a>{" "}
          with a fixed registry. The application constructs the component tree. No model-supplied script,
          import or arbitrary URL runs inside the preview. This limits the layouts and integrations Fluid can
          express.
        </p>
        <p>
          <a
            href="https://docs.tambo.co/concepts/generative-interfaces/interactable-components"
            target="_blank"
            rel="noreferrer"
          >
            Tambo interactables
          </a>{" "}
          let a conversation change props on existing React components. Apps can also{" "}
          <a
            href="https://docs.tambo.co/concepts/generative-interfaces/component-state"
            target="_blank"
            rel="noreferrer"
          >
            opt into sharing component state
          </a>{" "}
          with the model. That’s useful when the assistant needs to reason about the current contents of a
          widget.
        </p>
        <p>
          Fluid keeps that state local. Tambo’s{" "}
          <a
            href="https://github.com/tambo-ai/tambo/blob/main/SELF-HOSTING.md"
            target="_blank"
            rel="noreferrer"
          >
            self-hosting guide
          </a>{" "}
          calls for an API, web service and PostgreSQL after its hosted API closed. Adding those would
          duplicate the existing Worker and editor. This is an architecture comparison. We did not time Tambo
          as a site builder.
        </p>
      </details>
    </>
  );
}
