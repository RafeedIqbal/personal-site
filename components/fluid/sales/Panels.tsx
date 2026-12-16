import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { FluidError } from "@/lib/fluid/design";
import { addField } from "@/lib/fluid/taskFields";
import type { TaskColumn } from "@/lib/fluid/taskSchema";
import { salesColumns, salesLabelReserved, type Sales, type SalesColumn } from "@/lib/fluid/sales/schema";
import { stageId, stageLabel, stageOptions, moveTo } from "@/lib/fluid/sales/pipeline";
import { PinnedViews } from "./Pins";
import { PipelineEditor } from "./PipelineEditor";
import { SalesTeam } from "./SalesTeam";
import { live, regions, sources, type Deal } from "@/lib/fluid/sales/data";
import { formulaFor, formulaLabel, setFormula } from "@/lib/fluid/sales/formulas";
import {
  commission,
  currencyResult,
  money,
  rateLabel,
  marginLabel,
  scopes,
  summarize,
  value,
  weighted,
  type Filters,
} from "@/lib/fluid/sales/metrics";
import { periods } from "@/lib/fluid/sales/period";
import { columnEnabled, defaultColumns, describe, visibleColumns } from "@/lib/fluid/sales/options";
import Dialog from "../Dialog";
import { useCrm } from "./controller";
import { ConfigureDashboard, Ideas, Perspectives } from "./Dashboard";
import { MetricDetail, metricNames } from "./Charts";
import { CustomInput } from "./Deals";
import { CompanyMark, DealName, Stage as StageControl, Toggle } from "./Parts";

function DealForm() {
  const {
    draft,
    team,
    setDraft,
    saveDraft,
    config,
    discard,
    close,
    dialog,
    today,
    outdated,
    recoverDraft,
    latest,
  } = useCrm();
  if (!draft) return null;
  const d = draft.value;
  const patch = (changes: Partial<Deal>) => setDraft({ value: { ...d, ...changes } });
  const moneyDraft = {
    ...d,
    amount: Math.round(Number(draft.amount) * 100) || 0,
    cost: Math.round(Number(draft.cost) * 100) || 0,
  };
  return (
    <form
      className="rs-deal-form rs-edit-form"
      onSubmit={(e) => {
        e.preventDefault();
        saveDraft();
      }}
    >
      <div className="rs-deal-scroll rs-edit-scroll">
        {outdated && (
          <div className="rs-warning">
            <p>
              {latest
                ? "The record has changed. Keep the fields you edited and bring in other changes. You can review the result before saving."
                : "The deal is no longer in this session. Keep your work as a new draft."}
            </p>
            <button className="rs-link" type="button" onClick={recoverDraft}>
              {latest ? "Review merged draft" : "Copy into new deal"}
            </button>
          </div>
        )}
        <fieldset className="rs-form-grid">
          <legend>Account</legend>
          <label>
            Company
            <input
              data-initial-focus
              required
              maxLength={64}
              value={d.company}
              onChange={(e) => patch({ company: e.target.value })}
              placeholder="Company name"
            />
          </label>
          <label>
            Deal name
            <input
              required
              maxLength={88}
              value={d.title}
              onChange={(e) => patch({ title: e.target.value })}
              placeholder="Annual contract"
            />
          </label>
          <label>
            Contact
            <input
              maxLength={80}
              value={d.contact}
              onChange={(e) => patch({ contact: e.target.value })}
              placeholder="Name"
            />
          </label>
          <label>
            Email
            <input
              type="email"
              maxLength={150}
              value={d.email}
              onChange={(e) => patch({ email: e.target.value })}
              placeholder="name@example.org"
            />
          </label>
        </fieldset>
        <fieldset className="rs-form-grid">
          <legend>Opportunity</legend>
          <label>
            Deal value (USD)
            <input
              type="number"
              min={0}
              max={1e9}
              step="0.01"
              required
              value={draft.amount}
              onChange={(e) => setDraft({ amount: e.target.value })}
            />
          </label>
          <label>
            Close date
            <input
              type="date"
              min="1900-01-01"
              max="9999-12-31"
              required
              value={d.close}
              onChange={(e) => patch({ close: e.target.value })}
            />
          </label>
          <label>
            Stage
            <select
              value={stageId(d, config)}
              onChange={(e) => patch(moveTo(d, e.target.value, config, today))}
            >
              {stageOptions(config).map((stage) => (
                <option value={stage.id} key={stage.id}>
                  {stage.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Probability (%)
            <input
              type="number"
              disabled={!live(d)}
              min={0}
              max={100}
              step={1}
              required
              value={d.probability}
              onChange={(e) => patch({ probability: Number(e.target.value) })}
            />
          </label>
          <label>
            Owner
            <select value={d.owner} onChange={(e) => patch({ owner: e.target.value })}>
              {!team.includes(d.owner) && (
                <option disabled value={d.owner}>
                  Choose owner
                </option>
              )}
              {team.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          <label>
            Region
            <select value={d.region} onChange={(e) => patch({ region: e.target.value })}>
              {regions.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          <label>
            Source
            <select value={d.source} onChange={(e) => patch({ source: e.target.value })}>
              {sources.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          {config.costs && (
            <label>
              Cost (USD)
              <input
                type="number"
                min={0}
                max={1e9}
                step="0.01"
                value={draft.cost}
                onChange={(e) => setDraft({ cost: e.target.value })}
              />
            </label>
          )}
          {config.fields
            ?.filter((f) => !formulaFor(config, f.key))
            .map((f) => (
              <label key={f.key}>
                {f.label}
                <CustomInput
                  field={f}
                  deal={d}
                  change={(v) => patch({ values: { ...d.values, [f.key]: v } })}
                />
              </label>
            ))}
        </fieldset>
        <div className="rs-derived">
          <span>
            Weighted value <b>{money(weighted(moneyDraft))}</b>
          </span>
          {config.rate != null && (
            <span>
              Commission at {rateLabel(config)} <b>{money(value(moneyDraft, "commission", config))}</b>
            </span>
          )}
          {config.formulas?.map((rule) => (
            <span key={rule.key}>
              {describe(config, rule.key)} <b>{currencyResult(moneyDraft, config, rule.key)}</b>
              <small>{formulaLabel(config, rule)}</small>
            </span>
          ))}
          {config.costs && (
            <span>
              Profit <b>{money(value(moneyDraft, "profit", config))}</b> · Margin{" "}
              <b>{marginLabel([moneyDraft])}</b>
            </span>
          )}
        </div>
        <fieldset className="rs-form-grid">
          <legend>Follow-up</legend>
          <label>
            Next step
            <input
              maxLength={140}
              value={d.next}
              placeholder="Schedule a call"
              onChange={(e) => patch({ next: e.target.value, completed: false })}
            />
          </label>
          <label>
            Follow-up date
            <input
              type="date"
              min="1900-01-01"
              max="9999-12-31"
              value={d.due}
              disabled={!d.next.trim()}
              onChange={(e) => patch({ due: e.target.value })}
            />
          </label>
        </fieldset>
        <label>
          Notes
          <textarea
            value={d.notes}
            rows={2}
            maxLength={5000}
            placeholder="What should the team know?"
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </label>
        <p className="rs-privacy">Deal edits stay in this session. Shared designs start with sample data.</p>
      </div>
      <div className="rs-form-actions">
        <button type="button" className="rs-link" onClick={discard}>
          {draft.dirty ? "Discard draft" : "Cancel"}
        </button>
        {draft.base && !draft.dirty && (
          <button type="button" className="rs-btn" onClick={() => dialog("confirm")}>
            Remove deal
          </button>
        )}
        {draft.dirty && (
          <button type="button" className="rs-btn" onClick={close}>
            Keep draft
          </button>
        )}
        <button className="rs-primary" type="submit">
          <Check size={16} />
          {draft.base ? "Save changes" : "Create deal"}
        </button>
      </div>
    </form>
  );
}

function AccountsPanel() {
  const { state, deals, records, edit } = useCrm();
  const list = deals.filter((d) => d.company === state.account);
  const visible = records.filter((d) => d.company === state.account).length;
  const totals = summarize(list);
  const first = list[0];
  return (
    first && (
      <>
        <div className="rs-inline">
          <CompanyMark name={first.company} />
          <div>
            <b>{first.contact || "No contact"}</b>
            <p>{first.email}</p>
          </div>
        </div>
        <div className="rs-derived">
          <span>
            Open <b>{money(totals.pipeline)}</b>
          </span>
          <span>
            Won <b>{money(totals.revenue)}</b>
          </span>
          <span>
            All deals <b>{money(totals.amount)}</b>
          </span>
        </div>
        {visible < list.length && (
          <p>
            {visible} of {list.length} deals match your current view. The account includes all stages and
            owners.
          </p>
        )}
        <div className="rs-account-list">
          {list.map((d) => (
            <div className="rs-inline" key={d.id}>
              <DealName deal={d} />
              <b>{money(d.amount)}</b>
              <StageControl deal={d} />
            </div>
          ))}
        </div>
        <button
          type="button"
          className="rs-primary"
          onClick={() =>
            edit(undefined, {
              company: first.company,
              contact: first.contact,
              email: first.email,
              region: first.region,
              owner: first.owner,
            })
          }
        >
          <Plus size={16} />
          New deal for {first.company}
        </button>
      </>
    )
  );
}
function FiltersPanel() {
  const { filters, config, applyQuery, patch, reset, close, warn, team } = useCrm();
  const periodOptions = Object.entries(periods).map(([id, name]) => (
    <option value={id} key={id}>
      {name}
    </option>
  ));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const get = (key: string) => String(data.get(key) || "");
        const range = (get("range") || undefined) as Filters["range"];
        const scope = get("scope") as Sales["scope"];
        const due = (get("due") || undefined) as Filters["due"];
        const min = get("min") ? Math.round(Number(get("min")) * 100) : undefined;
        const max = get("max") ? Math.round(Number(get("max")) * 100) : undefined;
        if (min != null && max != null && min > max) {
          warn("The minimum cannot exceed the maximum.");
          return;
        }
        patch({
          filters: {
            ...filters,
            owner: get("owner"),
            status: get("stage"),
            region: get("region"),
            source: get("source"),
            due,
            range,
            min,
            max,
            minExclusive: filters.min === min && filters.minExclusive,
            maxExclusive: filters.max === max && filters.maxExclusive,
          },
          pages: {},
        });
        applyQuery({ scope });
        close();
      }}
    >
      <div className="rs-form-grid">
        <label>
          Scope
          <select name="scope" defaultValue={config.scope ?? "all"}>
            {Object.entries(scopes).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Owner
          <select name="owner" defaultValue={filters.owner}>
            <option value="">Everyone</option>
            {team.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Stage
          <select name="stage" defaultValue={filters.status}>
            <option value="">All stages</option>
            {stageOptions(config).map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Region
          <select name="region" defaultValue={filters.region}>
            <option value="">All regions</option>
            {regions.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Source
          <select name="source" defaultValue={filters.source}>
            <option value="">All sources</option>
            {sources.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Close date
          <select name="range" defaultValue={filters.range}>
            <option value="">All dates</option>
            {periodOptions}
          </select>
        </label>
        <label>
          Follow-up date
          <select name="due" defaultValue={filters.due}>
            <option value="">All dates</option>
            {periodOptions}
          </select>
        </label>
        <label>
          Maximum value (USD)
          <input
            name="max"
            type="number"
            min={0}
            max={1e9}
            step=".01"
            defaultValue={filters.max != null ? filters.max / 100 : ""}
          />
        </label>
        <label>
          Minimum value (USD)
          <input
            name="min"
            type="number"
            min={0}
            max={1e9}
            step=".01"
            defaultValue={filters.min != null ? filters.min / 100 : ""}
          />
        </label>
      </div>
      <div className="rs-form-actions">
        <button
          className="rs-link"
          type="button"
          onClick={() => {
            reset();
            close();
          }}
        >
          Clear filters
        </button>
        <button className="rs-primary">Apply filters</button>
      </div>
    </form>
  );
}
function DisplayPanel() {
  const { config: s, update, close } = useCrm();
  const [columns, set] = useState(visibleColumns(s));
  const toggle = (key: SalesColumn) =>
    set((v) => (v.includes(key) ? v.filter((k) => k !== key) : [...v, key]));
  return (
    <>
      <p>Select columns in the order you’d like them to appear. Deal names and custom fields stay visible.</p>
      <div className="rs-checks">
        {salesColumns
          .filter((key) => columnEnabled(s, key))
          .map((key) => (
            <Toggle
              key={key}
              label={describe(s, key)}
              pressed={columns.includes(key)}
              change={() => toggle(key)}
            />
          ))}
      </div>
      <div className="rs-form-actions">
        <button type="button" className="rs-link" onClick={() => set(defaultColumns(s))}>
          Reset columns
        </button>
        <button
          className="rs-primary"
          type="button"
          onClick={() => {
            const hidesSort = salesColumns.some((key) => s.order?.by === key && !columns.includes(key));
            update({ columns, ...(hidesSort ? { order: undefined } : {}) });
            close();
          }}
        >
          Apply columns
        </button>
      </div>
    </>
  );
}

function FieldPanel() {
  const { config, update, warn, close } = useCrm();
  const [kind, setType] = useState<TaskColumn["type"] | "calculation">("choice");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const label = String(form.get("label") || "").trim();
        const options =
          kind === "choice"
            ? String(form.get("options") || "")
                .split(",")
                .map((v) => v.trim())
                .filter(Boolean)
            : undefined;
        try {
          if (salesLabelReserved(label)) throw new FluidError("This is already a built-in sales field.");
          const next = { ...config };
          if (kind === "calculation") {
            setFormula(next, label, String(form.get("expression")));
            update({ fields: next.fields, formulas: next.formulas, costs: next.costs }, "table");
          } else {
            if (
              next.fields?.some(
                (f) => f.label.toLowerCase() === label.toLowerCase() && formulaFor(next, f.key),
              )
            )
              throw new FluidError("That calculation already exists.");
            addField(next, { label, type: kind, options });
            update({ fields: next.fields }, "table");
          }
          close();
        } catch (e) {
          warn(e instanceof FluidError ? e.message : "Choose another name.");
        }
      }}
    >
      <label>
        Field name
        <input data-initial-focus name="label" maxLength={36} placeholder="Priority" required />
      </label>
      <label>
        Field type
        <select value={kind} onChange={(e) => setType(e.target.value as typeof kind)}>
          <option value="choice">Dropdown</option>
          <option value="checkbox">Checkbox</option>
          <option value="number">Number</option>
          <option value="calculation">Calculated amount</option>
          <option value="date">Date</option>
          <option value="time">Time</option>
          <option value="text">Text</option>
        </select>
      </label>
      {kind === "calculation" && (
        <>
          <label>
            Calculation
            <input required name="expression" maxLength={100} placeholder="Deal value / 12" />
          </label>
          <p>
            Start with a money field. Add, subtract, multiply or divide once. For example, use “Deal value /
            12” for monthly revenue or “Profit × 10%” for a bonus. Blank inputs and zero divisors leave the
            result empty.
          </p>
        </>
      )}
      {kind === "choice" && (
        <label>
          Options, separated by commas
          <input required name="options" placeholder="High, Medium, Low" maxLength={320} />
        </label>
      )}
      <p>
        Field names, choices and calculations become part of the design. Values you enter on deals stay in
        your browser session.
      </p>
      <div className="rs-form-actions">
        <button className="rs-link" type="button" onClick={close}>
          Cancel
        </button>
        <button className="rs-primary">
          <Plus size={16} />
          Add field
        </button>
      </div>
    </form>
  );
}

function ReviewAssignment() {
  const { choice, config, deals, records, commit, close } = useCrm();
  if (choice?.action.type !== "assignGroup") return null;
  const { owner } = choice.action;
  const rows = choice.candidates.filter((d) => d.owner !== owner);
  const ids = new Set(rows.map((d) => d.id));
  const hidden = rows.filter((d) => !records.some((item) => item.id === d.id)).length;
  const count = rows.length + " " + (rows.length === 1 ? "deal" : "deals");
  const closed = rows.filter((d) => !live(d)).length;
  return (
    <>
      {choice.action.filters.top && (
        <p>Highest by deal value across the matching records. Check the owner and stage before applying.</p>
      )}
      <p>
        <b>{choice.candidates.length} matched</b> · {choice.candidates.length - rows.length} already with{" "}
        {owner}
      </p>
      {rows.length > 0 && (
        <>
          <p>
            Move <strong>{count}</strong> to <strong>{owner}</strong> in this session? Total value of the
            change is {money(summarize(rows).amount)}.
          </p>
          {(hidden > 0 || closed > 0) && (
            <p className="rs-warning">
              {[hidden ? hidden + " outside the current view" : "", closed ? closed + " already closed" : ""]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          <div role="region" aria-label="Deals changing owners" tabIndex={0} className="rs-reassign">
            {rows.map((d) => (
              <div key={d.id}>
                <div>
                  <b>{d.company}</b> · {d.title}
                  <p>
                    {stageLabel(stageId(d, config), config)} · {d.owner} → {owner}
                  </p>
                </div>
                <b>{money(d.amount)}</b>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="rs-form-actions">
        <button className="rs-btn" type="button" data-initial-focus onClick={close}>
          {rows.length ? "Cancel" : "Done"}
        </button>
        {rows.length > 0 && (
          <button
            className="rs-primary"
            type="button"
            onClick={() => {
              commit(
                deals.map((d) => (ids.has(d.id) ? { ...d, owner } : d)),
                "Assigned " + count + " to " + owner + ".",
              );
              close();
            }}
          >
            Assign {count}
          </button>
        )}
      </div>
    </>
  );
}

function ReviewValue({ row, amount }: { row: Deal; amount: number }) {
  const { config, close, choose, choice } = useCrm();
  const next = { ...row, amount };
  const items = [
    { label: "Deal value", read: (d: Deal) => money(d.amount) },
    ...(live(row) ? [{ label: "Weighted value", read: (d: Deal) => money(weighted(d)) }] : []),
    { label: "Profit", read: (d: Deal) => money(d.amount - d.cost) },
    ...(config.rate != null && row.stage !== "Lost"
      ? [{ label: "Commission · " + rateLabel(config), read: (d: Deal) => money(commission(d, config)) }]
      : []),
  ];
  return (
    <>
      <p>
        <strong>
          {row.company} · {row.title}
        </strong>
      </p>
      <p>
        {amount < row.amount ? "Decrease" : "Increase"} this deal by {money(Math.abs(amount - row.amount))}.{" "}
        {choice?.fromScenario
          ? "Applying the price ends the scenario. The recorded win probability stays at " +
            row.probability +
            "%."
          : "Cost and win probability stay the same."}
      </p>
      <table className="rs-change" aria-label="Effect on this deal">
        <thead>
          <tr>
            <th scope="col">Measure</th>
            <th scope="col">Current</th>
            <th scope="col">Proposed</th>
          </tr>
        </thead>
        <tbody>
          {items.map(({ label, read }) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{read(row)}</td>
              <td>{read(next)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {amount < row.cost && (
        <p className="rs-warning" role="status">
          This puts the deal below its cost of {money(row.cost)}.
        </p>
      )}
      <div className="rs-form-actions">
        <button type="button" className="rs-btn" data-initial-focus onClick={close}>
          Cancel
        </button>
        <button type="button" className="rs-primary" onClick={() => choose(row)}>
          Apply new value
        </button>
      </div>
    </>
  );
}

function ResolveDeal() {
  const { choice, choose, config, close } = useCrm();
  if (!choice) return null;
  const { action, candidates } = choice;
  const row = candidates[0];
  if (choice.newAmount !== undefined) return <ReviewValue row={row} amount={choice.newAmount} />;
  const n = action.type === "quantity" && candidates.length === 1 ? Number(action.value) : undefined;
  const stage = (d: Deal) => stageLabel(stageId(d, config), config);
  const caption = (d: Deal) => [stage(d), money(d.amount), d.owner, d.close].join(" · ");
  return (
    <>
      {n != null ? (
        <>
          <p>
            <strong>
              {row.company} · {row.title}
            </strong>
          </p>
          <p>
            Current value {money(row.amount)} · {row.probability}% win probability
          </p>
          <div className="rs-idea-set rs-roles">
            {n <= 100 && live(row) && (
              <button type="button" onClick={() => choose(row, "probability", String(n))}>
                Set probability to {n}%
              </button>
            )}
            {n > 0 && (
              <button type="button" onClick={() => choose(row, "amount", String(n * 1000))}>
                Set deal value to {money(n * 100000)}
              </button>
            )}
            <button type="button" onClick={() => choose(row, "amount", String(n))}>
              Set deal value to {money(n * 100)}
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            {action.type === "update" && action.reopen
              ? "More than one closed deal matches. Choose one to reopen."
              : "Several deals match. Choose the one you meant."}
          </p>
          <div className="rs-idea-set rs-roles">
            {candidates.map((d) => (
              <button key={d.id} type="button" onClick={() => choose(d)}>
                <span>
                  <b>
                    {d.company} · {d.title}
                  </b>
                  <small>{caption(d)}</small>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="rs-form-actions">
        <button data-initial-focus type="button" className="rs-btn" onClick={close}>
          Cancel
        </button>
      </div>
    </>
  );
}
export function SalesPanel() {
  const { choice, panel, warning, close, draft, state, dialog, removeDraft, move, outdated } = useCrm();
  if (!panel) return null;
  const name = {
    assignGroup: "Review assignment",
    resolve:
      choice?.newAmount !== undefined
        ? "Review deal value"
        : choice?.action.type === "quantity" && choice.candidates.length === 1
          ? "Which value did you mean?"
          : "Which deal did you mean?",
    outcome: "How did this deal close?",
    team: "Manage team",
    pins: "Pinned views",
    stages: "Edit stages",
    roles: "Switch role",
    metric: metricNames[state.metric ?? "open"],
    confirm: "Remove this deal?",
    dashboard: "Customize dashboard",
    ideas: "Adapt your CRM",
    deal: draft?.base ? "Edit deal" : "New deal",
    fields: "Add a deal field",
    filters: "Filter deals",
    display: "Visible columns",
    account: state.account ?? "Account",
  }[panel];
  return (
    <Dialog key={panel} name={name} className="rs-dialog" onClose={close}>
      <h2>{name}</h2>
      {warning && (
        <p role="alert" className="rs-warning">
          {warning}
        </p>
      )}
      {panel === "assignGroup" ? (
        <ReviewAssignment />
      ) : panel === "resolve" ? (
        <ResolveDeal />
      ) : panel === "outcome" && draft?.base ? (
        <>
          <p>
            <strong>
              {draft.base.company} · {draft.base.title}
            </strong>
          </p>
          <p>
            {outdated
              ? "The record has changed. Open it again before closing."
              : "Choose the outcome to update the deal and the forecast."}
          </p>
          <div className="rs-form-actions">
            <button className="rs-btn" type="button" data-initial-focus onClick={close}>
              Cancel
            </button>
            {(["Lost", "Won"] as const).map((stage) => (
              <button
                key={stage}
                type="button"
                disabled={outdated}
                className={stage === "Won" ? "rs-primary" : "rs-btn"}
                onClick={() => {
                  move(draft.base!, "stage", stage);
                  close();
                }}
              >
                Mark as {stage.toLowerCase()}
              </button>
            ))}
          </div>
        </>
      ) : panel === "confirm" && draft?.base ? (
        <>
          <p>
            Remove{" "}
            <strong>
              {draft.base.company} · {draft.base.title}
            </strong>{" "}
            and its notes and follow-up from this session?
          </p>
          <div className="rs-form-actions">
            <button type="button" data-initial-focus className="rs-btn" onClick={() => dialog("deal")}>
              Keep deal
            </button>
            <button type="button" className="rs-primary" onClick={removeDraft}>
              Remove deal
            </button>
          </div>
        </>
      ) : panel === "stages" ? (
        <PipelineEditor />
      ) : panel === "team" ? (
        <SalesTeam />
      ) : panel === "pins" ? (
        <PinnedViews />
      ) : panel === "roles" ? (
        <Perspectives />
      ) : panel === "metric" ? (
        <MetricDetail />
      ) : panel === "dashboard" ? (
        <ConfigureDashboard />
      ) : panel === "ideas" ? (
        <Ideas />
      ) : panel === "deal" ? (
        <DealForm />
      ) : panel === "filters" ? (
        <FiltersPanel />
      ) : panel === "fields" ? (
        <FieldPanel />
      ) : panel === "account" ? (
        <AccountsPanel />
      ) : (
        <DisplayPanel />
      )}
    </Dialog>
  );
}
