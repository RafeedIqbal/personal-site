import { Braces, Database, MousePointer2, PanelsTopLeft, Route, ShieldCheck } from "lucide-react";
import Stock from "./Stock";

const stages = [
  {
    icon: MousePointer2,
    title: "Describe the change",
    body: "Type “Group deals by owner”. You can also select a section and use Visual Edits to apply several changes together.",
  },
  {
    icon: Route,
    title: "Choose a route",
    body: "The browser recognizes this command and skips the network. For creative work, Next.js passes the prompt, target and current design to a Cloudflare Worker. It sends the model a shortlist of relevant components, themes and images. API keys stay on the server.",
  },
  {
    icon: Braces,
    title: "Plan the edit",
    body: "This request changes two settings. Open the pipeline and group it by owner. Other plans can add, move or remove sections. The plan refers to the workspace by ID and leaves the deals in the browser.",
  },
  {
    icon: ShieldCheck,
    title: "Check the plan",
    body: "Fluid checks component versions, field types, limits, row mappings, colors and assets. The browser checks remote designs again. It can offer the closest available control or a local starter. An invalid edit leaves your last working design in place.",
  },
  {
    icon: PanelsTopLeft,
    title: "Draw the new view",
    body: "React renders the board from the same deal IDs. Each owner gets a column. The available width, device settings and theme determine how the columns fit.",
  },
  {
    icon: Database,
    title: "Keep the design",
    body: "IndexedDB stores each creation’s latest design, prompt history and available receipts in this browser. A new visit starts blank. History reopens a design, while up to 20 undo steps stay in memory during editing.",
  },
];

export default function Architecture() {
  return (
    <>
      <p className="fr-kicker">Architecture</p>
      <h2>From a sentence to a sales board</h2>
      <p className="fr-intro">
        Relay has seven views of 48 sample deals across 24 accounts. The dashboard and board share one set of
        records. Moving a deal to Won updates revenue in both.
      </p>
      <ol className="fr-route" aria-label="Architecture steps">
        {stages.map(({ icon: Icon, title, body }) => (
          <li key={title}>
            <span>
              <Icon aria-hidden size={20} />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          </li>
        ))}
      </ol>
      <h3>What you can change</h3>
      <dl className="fr-uses">
        <div>
          <dt>“Calculate MRR as deal value / 12”</dt>
          <dd>
            The table, chart and CSV use the same calculation. Results round to cents. Empty inputs and zero
            divisors stay out of totals.
          </dd>
        </div>
        <div>
          <dt>“Compare this quarter to last quarter”</dt>
          <dd>
            Choose a bar to filter the deals behind it. Pin the view to keep its layout and filters while
            values change.
          </dd>
        </div>
        <div>
          <dt>“What if Northstar closes?”</dt>
          <dd>
            Try a discount and review its effect on profit, commission and weighted pipeline before applying
            it. Cancel to keep the original price.
          </dd>
        </div>
      </dl>
      <div className="fr-pair">
        <div>
          <h3>Private to this tab</h3>
          <p>
            Deal values, selections, notes, pins and unfinished forms last until reload. Record commands stay
            out of design history. A warning flags conflicting changes to an open draft. Undo follows design
            and record edits in order.
          </p>
        </div>
        <div>
          <h3>Shared by link</h3>
          <p>
            Share freezes a design in Cloudflare D1. Visitors get fresh samples and their own remix. Links
            have no scheduled expiry. Save your deletion key before clearing browser data. Designs include
            field names, choices and formulas. Use fictional data in prompts.
          </p>
        </div>
      </div>
      <h3>Why the component library matters</h3>
      <p>
        Fluid builds a component tree with{" "}
        <a href="https://json-render.dev/docs" target="_blank" rel="noreferrer">
          Vercel’s json-render
        </a>
        . Only registered components and actions can run. That limits possible layouts and integrations and
        keeps generated scripts, imports and arbitrary URLs out of the preview.
      </p>
      <p>
        <a
          href="https://docs.tambo.co/concepts/generative-interfaces/interactable-components"
          target="_blank"
          rel="noreferrer"
        >
          Tambo interactables
        </a>{" "}
        also let a conversation change React component properties. Apps can{" "}
        <a
          href="https://docs.tambo.co/concepts/generative-interfaces/component-state"
          target="_blank"
          rel="noreferrer"
        >
          share component state
        </a>{" "}
        with a model. Fluid keeps that state local and uses its existing editor and Worker. Tambo’s{" "}
        <a
          href="https://github.com/tambo-ai/tambo/blob/main/SELF-HOSTING.md"
          target="_blank"
          rel="noreferrer"
        >
          self-hosting guide
        </a>{" "}
        describes a separate API, web service and PostgreSQL. We compared the frameworks by design and did not
        time them as builders.
      </p>
      <Stock />
      <h3>When a model is needed</h3>
      <p>
        The Worker reserves an estimated cost in D1 and reconciles it against reported tokens. A temporary
        error can trigger one alternative provider. A refusal stops generation. After a lost connection, the
        same request can recover an encrypted reply for five minutes, avoiding a second generation.
      </p>
    </>
  );
}
