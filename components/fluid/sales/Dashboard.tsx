import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  Flag,
  Pencil,
  MoveRight,
  SlidersHorizontal,
  UsersRound,
} from "lucide-react";
import {
  flagMetrics,
  flagUnits,
  highValueThreshold,
  dashboard,
  defaultPanels,
  panelTitles,
  comparisons,
} from "@/lib/fluid/sales/dashboard";
import { type Sales, type Highlight, type PanelKey, panels } from "@/lib/fluid/sales/schema";
import { dayLabel, money, summarize } from "@/lib/fluid/sales/metrics";
import { stageId, openStages } from "@/lib/fluid/sales/pipeline";
import { overdue, live } from "@/lib/fluid/sales/data";
import { roleChanges } from "@/lib/fluid/sales/roles";
import { starterScenario } from "@/lib/fluid/sales/simulation";
import { describe, suggestionsForCrm } from "@/lib/fluid/sales/options";
import { useCrm } from "./controller";
import { Avatar, Toggle } from "./Parts";
import { Kpis, Reports } from "./Charts";
import { Records } from "./Deals";
import "./dashboard.css";

function Team() {
  const { data: all, records, selectSlice, slice, team } = useCrm();
  const data = slice?.source === "team" ? all : records;
  const byOwner = team
    .map((name) => ({ name, ...summarize(data.filter((d) => d.owner === name)) }))
    .sort((a, b) => b.revenue - a.revenue || b.pipeline - a.pipeline);
  const max = Math.max(1, ...byOwner.map((row) => row.revenue));
  return (
    <section className="rs-panel rs-team">
      <div className="rs-panel-head">
        <div>
          <h3>
            <UsersRound size={18} /> Team leaderboard
          </h3>
          <p>Select an owner to see their deals</p>
        </div>
        <div className="rs-inline">
          <span>Open pipeline</span>
          <b>Revenue won</b>
        </div>
      </div>
      {byOwner.map((row) => (
        <button
          key={row.name}
          type="button"
          onClick={() => selectSlice({ key: "owner", name: row.name }, "team")}
          aria-pressed={slice?.source === "team" && slice.key === "owner" && slice.name === row.name}
        >
          <Avatar name={row.name} full />
          <i aria-hidden>
            <i style={{ width: (100 * row.revenue) / max + "%" }} />
          </i>
          <span>
            <span className="sr-only">Open pipeline </span>
            {money(row.pipeline)}
          </span>
          <b>
            <span className="sr-only">Revenue won </span>
            {money(row.revenue)}
          </b>
        </button>
      ))}
    </section>
  );
}

function NextSteps() {
  const { records, today, go, edit, replace } = useCrm();
  const next = records
    .filter((d) => d.next && !d.completed)
    .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
  return (
    <section className="rs-panel rs-next">
      <div className="rs-panel-head">
        <div className="rs-inline">
          <h3>Next follow-ups</h3>
          <span className="rs-count">{next.length}</span>
        </div>
        <button className="rs-link" onClick={() => go("followups")}>
          All follow-ups <MoveRight size={14} />
        </button>
      </div>
      {!next.length ? (
        <p>No pending follow-ups in this view.</p>
      ) : (
        next.slice(0, 4).map((d) => (
          <div key={d.id} className="rs-next-item">
            <input
              type="checkbox"
              checked={false}
              aria-label={"Complete " + d.next + " for " + d.company}
              onChange={() => replace({ ...d, completed: true }, "Follow-up completed.")}
            />
            <button className="rs-task" onClick={() => edit(d)}>
              <b>{d.next}</b>
              <span>
                {d.company} · {d.title}
              </span>
            </button>
            <span data-late={overdue(d, today)}>
              {overdue(d, today) && "Late · "}
              {dayLabel(d.due)}
            </span>
            <Avatar name={d.owner} />
          </div>
        ))
      )}
    </section>
  );
}

function Funnel() {
  const { data, records, selectSlice, slice, config } = useCrm();
  const stages = openStages(config);
  const open = (slice?.source === "funnel" ? data : records).filter(live);
  return (
    <section className="rs-panel rs-funnel">
      <div className="rs-panel-head">
        <div>
          <h3>Pipeline funnel</h3>
          <p>Open deals at each stage or further along. Select a stage to inspect the deals.</p>
        </div>
        <span className="rs-count">{open.length} open</span>
      </div>
      {stages.map(({ id, label }, from) => {
        const rows = open.filter((d) => stages.findIndex((stage) => stage.id === stageId(d, config)) >= from);
        return (
          <button
            className="rs-funnel-step"
            key={id}
            type="button"
            aria-pressed={slice?.key === "pipelineStep" && slice.name === id}
            onClick={() => selectSlice({ key: "pipelineStep", name: id }, "funnel")}
          >
            <span>
              {label}
              <span className="rs-count">{rows.length}</span>
            </span>
            <i aria-hidden>
              <i style={{ width: (100 * rows.length) / Math.max(1, open.length) + "%" }} />
            </i>
            <b>{money(summarize(rows).pipeline)}</b>
          </button>
        );
      })}
    </section>
  );
}

const sections = {
  funnel: Funnel,
  kpis: Kpis,
  charts: Reports,
  deals: () => <Records overview />,
  owners: Team,
  tasks: NextSteps,
};
export function Dashboard() {
  const { config } = useCrm();
  return dashboard(config).map((id) => {
    const Section = sections[id];
    return <Section key={id} />;
  });
}

function ruleLabel(rule: Highlight, config: Sales) {
  if (rule.type === "metric") {
    const unit = flagUnits(config, rule.key);
    const label = unit === "USD" ? money(Math.round(rule.limit * 100)) : rule.limit + unit;
    return (
      (rule.open ? "Open · " : "") +
      describe(config, rule.key) +
      " " +
      comparisons[rule.comparison] +
      " " +
      label
    );
  }
  if (rule.type === "closing")
    return rule.days ? "Closing within " + rule.days + (rule.days === 1 ? " day" : " days") : "Closing today";
  if (rule.type === "overdue") return "Overdue follow-ups";
  if (rule.type === "stalled") return "Open deals overdue or missing a next step";
  if (rule.type === "probability")
    return "Win probability " + comparisons[rule.comparison] + " " + rule.limit + "%";
  return (rule.open ? "Open deals" : "Deals") + " " + comparisons[rule.comparison] + " " + money(rule.limit);
}
export function HighlightBanner() {
  const { config, highlights, filters, updateFilters, dialog } = useCrm();
  if (!config.highlight) return null;
  return (
    <div className="rs-watch">
      <Flag size={16} fill="currentColor" />
      <div>
        <b>{ruleLabel(config.highlight, config)}</b>
        <p>
          {highlights.length} {highlights.length === 1 ? "match" : "matches"}
          {highlights.length > 0 && " · " + money(summarize(highlights).amount)}
        </p>
      </div>
      <button
        type="button"
        className="rs-btn"
        aria-label={filters.flagged ? "Show unflagged too" : "Only flagged"}
        aria-pressed={!!filters.flagged}
        onClick={() => updateFilters({ flagged: !filters.flagged, slice: undefined })}
      >
        {filters.flagged ? "Show unflagged too" : "Only flagged"}
      </button>
      <button
        type="button"
        className="rs-icon"
        title="Edit highlight rule"
        aria-label="Edit highlight rule"
        onClick={() => dialog("dashboard")}
      >
        <Pencil size={15} />
      </button>
    </div>
  );
}

type FlagKey = Extract<Highlight, { type: "metric" }>["key"];
type Criteria = "none" | Exclude<Highlight["type"], "metric"> | FlagKey;
function customFlag(config: Sales, type: Criteria): type is FlagKey {
  return flagMetrics(config).some((k) => k === type);
}
type Comparison = keyof typeof comparisons;
function Rule({ initial }: { initial?: Highlight }) {
  const { config } = useCrm();
  const [type, change] = useState<Criteria>(
    initial?.type === "metric" ? initial.key : (initial?.type ?? "none"),
  );
  const measured = initial && "comparison" in initial ? initial : null;
  const metric = customFlag(config, type);
  const units = metric ? flagUnits(config, type) : type === "amount" ? "USD" : "%";
  return (
    <fieldset className="rs-rule">
      <legend>Highlight deals</legend>
      <label>
        Rule
        <select name="rule" value={type} onChange={(e) => change(e.target.value as Criteria)}>
          <option value="none">No highlights</option>
          <option value="amount">Deal value</option>
          <option value="probability">Win probability</option>
          {flagMetrics(config).map((k) => (
            <option value={k} key={k}>
              {describe(config, k)}
            </option>
          ))}
          <option value="closing">Closing soon</option>
          <option value="overdue">Overdue follow-ups</option>
          <option value="stalled">Overdue or missing a next step</option>
        </select>
      </label>
      {metric || type === "amount" || type === "probability" ? (
        <div key={type} className="rs-form-grid">
          <label>
            Comparison
            <select name="comparison" defaultValue={measured?.comparison ?? "above"}>
              {Object.entries(comparisons).map(([key, label]) => (
                <option key={key} value={key}>
                  {label[0].toUpperCase() + label.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {units ? "Threshold (" + units + ")" : "Threshold"}
            <input
              type="number"
              name="limit"
              min={metric ? -1e9 : 0}
              step={type === "amount" ? 0.01 : metric ? "any" : 1}
              max={type === "probability" ? 100 : 1e9}
              required
              defaultValue={
                metric
                  ? measured?.type === "metric" && measured.key === type
                    ? measured.limit
                    : 0
                  : type === "amount"
                    ? measured?.type === "amount"
                      ? measured.limit / 100
                      : highValueThreshold
                    : measured?.type === "probability"
                      ? measured.limit
                      : 50
              }
            />
          </label>
        </div>
      ) : type === "closing" ? (
        <label>
          Days from today
          <input
            type="number"
            required
            name="days"
            min={0}
            max={365}
            step={1}
            defaultValue={initial?.type === "closing" ? initial.days : 7}
          />
        </label>
      ) : null}
      {(metric || type === "amount") && (
        <label className="rs-inline">
          <input
            type="checkbox"
            name="open"
            defaultChecked={!(initial && "open" in initial) || initial.open}
          />
          Open deals only
        </label>
      )}
      {type !== "none" && (
        <p>
          Flags update as you edit deals.{" "}
          {type === "probability" || type === "closing" ? "Only open deals qualify. " : ""}The rule becomes
          part of your design.
        </p>
      )}
    </fieldset>
  );
}

export function ConfigureDashboard() {
  const { config, update, close, warn, mode } = useCrm();
  const [order, setOrder] = useState(dashboard(config));
  const rows = [...order, ...panels.filter((k) => !order.includes(k))];
  const move = (key: PanelKey, index: number) => {
    const rest = order.filter((p) => p !== key);
    rest.splice(index, 0, key);
    setOrder(rest);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!order.length) {
          warn("Keep one or more sections on the dashboard.");
          return;
        }
        const form = new FormData(e.currentTarget);
        const type = form.get("rule") as Criteria;
        const n = Number(form.get("limit"));
        const comparison = form.get("comparison") as Comparison;
        const highlight: Highlight | undefined = customFlag(config, type)
          ? { type: "metric", key: type, limit: n, comparison, open: form.has("open") }
          : type === "amount"
            ? { type, limit: Math.round(n * 100), comparison, open: form.has("open") }
            : type === "probability"
              ? { type, limit: n, comparison }
              : type === "closing"
                ? { type, days: Number(form.get("days")) }
                : type === "overdue" || type === "stalled"
                  ? { type }
                  : undefined;
        update(
          { panels: order, highlight },
          mode === "overview" || order.join() !== dashboard(config).join() ? "overview" : mode,
        );
        close();
      }}
    >
      <div className="rs-customize-list">
        <p>Choose what appears on your overview, in the order you use it.</p>
        {rows.map((key, index) => {
          const label = panelTitles[key],
            included = order.includes(key);
          return (
            <div className="rs-inline" key={key}>
              <Toggle
                label={label}
                pressed={included}
                change={() => setOrder(included ? order.filter((k) => key !== k) : [...order, key])}
              />
              {included && (
                <>
                  <button
                    className="rs-icon"
                    type="button"
                    onClick={() => move(key, index - 1)}
                    aria-label={"Move " + label + " up"}
                    disabled={index === 0}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    className="rs-icon"
                    type="button"
                    onClick={() => move(key, index + 1)}
                    aria-label={"Move " + label + " down"}
                    disabled={index === order.length - 1}
                  >
                    <ArrowDown size={16} />
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>
      <Rule initial={config.highlight} />
      <div className="rs-form-actions">
        <button className="rs-link" type="button" onClick={() => setOrder(defaultPanels)}>
          Reset layout
        </button>
        <button className="rs-primary" type="submit">
          <Check size={15} />
          Apply changes
        </button>
      </div>
    </form>
  );
}

export function Perspectives() {
  const { config, close, suggest, deals, selected, draft, dialog } = useCrm();
  return (
    <>
      <p>
        Change the workspace for a different job. All {deals.length} deals stay here
        {selected.length ? ", including your selection" : ""}
        {draft?.dirty ? ", along with your unfinished draft" : ""}. Preview a layout before you apply it.
      </p>
      <section className="rs-idea-set rs-roles">
        {roleChanges.map((r) => (
          <button
            type="button"
            key={r.id}
            disabled={!suggest}
            onClick={() => {
              close();
              suggest?.(r.phrase);
            }}
          >
            <span>
              <b>
                {r.title}
                {config.role === r.id ? " · Current" : ""}
              </b>
              <small>{r.detail}</small>
            </span>
            <ArrowUpRight size={16} aria-hidden />
          </button>
        ))}
      </section>
      <button className="rs-btn" type="button" onClick={() => dialog("team")}>
        Manage team
      </button>
      <p>These layouts change what you see. All roles have the same access to this sample workspace.</p>
    </>
  );
}
export function Ideas() {
  const { config, suggest, mode, close, dialog, ask, startTour, subject } = useCrm();
  const commands = suggestionsForCrm(config, mode);
  const blocks = [
    [
      "Rearrange the dashboard",
      [
        "Pin follow-ups to the dashboard",
        "Show the team leaderboard",
        "Pin the sales funnel",
        "Put deals before charts",
        "Reset the dashboard",
      ],
    ],
    [
      "Move between views",
      [
        "Show the deals calendar",
        "Rank accounts by deal count",
        "Make this easier to scan",
        "Move the sidebar to the right",
        "Put navigation on top",
        "Use the Grove workspace style",
      ],
    ],
    [
      "Spot opportunities",
      [
        "Flag open deals over $40k",
        "Highlight overdue follow-ups",
        "Flag deals closing in 10 days",
        "Highlight deals below 40% probability",
      ],
    ],
    ["Change what you track", commands.slice(0, 4)],
    [
      "Explore the numbers",
      [
        "Calculate MRR as deal value / 12",
        "Add a histogram of deal values",
        "Chart weighted value by region",
        "Chart revenue by owner",
        "Set the sales goal to $1.5m",
        "Show my open deals",
      ],
    ],
  ] as const;
  return (
    <>
      <p>
        Try a change with your current deals. You can preview it before applying it, or write your own request
        in Fluid.
      </p>
      <div className="rs-inline">
        {startTour && !subject && (
          <button type="button" className="rs-primary" onClick={startTour}>
            Start walkthrough
            <ArrowUpRight size={15} />
          </button>
        )}
        <button className="rs-btn" type="button" onClick={() => dialog("dashboard")}>
          <SlidersHorizontal size={16} />
          Customize dashboard
        </button>
        <button className="rs-btn" type="button" onClick={() => dialog("stages")}>
          Edit stages
        </button>
        <button className="rs-btn" type="button" onClick={() => dialog("team")}>
          Manage team
        </button>
      </div>
      <section className="rs-idea-set rs-roles">
        <h3>Same deals, different jobs</h3>
        {roleChanges.map((r) => (
          <button
            type="button"
            key={r.id}
            disabled={!suggest}
            onClick={() => {
              close();
              suggest?.(r.phrase);
            }}
          >
            <span>
              <b>{r.title}</b>
              <small>{r.detail}</small>
            </span>
            <ArrowUpRight size={16} aria-hidden />
          </button>
        ))}
      </section>
      <section className="rs-idea-set">
        <h3>Ask about the sample deals</h3>
        {[
          starterScenario,
          "Compare this quarter to last quarter",
          "What’s our win rate?",
          "What's my pipeline worth?",
          "Which region is performing best?",
          "Which companies have the most revenue?",
          "How many deals have we won?",
        ].map((q) => (
          <button type="button" key={q} onClick={() => ask(q)}>
            {q}
            <ArrowUpRight size={16} aria-hidden />
          </button>
        ))}
      </section>
      {blocks.map(([group, entries]) => (
        <section key={group} className="rs-idea-set">
          <h3>{group}</h3>
          {entries.map((phrase) => (
            <button
              type="button"
              key={phrase}
              disabled={!suggest}
              onClick={() => {
                close();
                suggest?.(phrase);
              }}
            >
              {phrase}
              <ArrowUpRight size={15} />
            </button>
          ))}
        </section>
      ))}
      <p>
        Use the deal form to enter private values. Sample data and record changes stay in this session. Design
        prompts can go to an AI provider.
      </p>
    </>
  );
}
