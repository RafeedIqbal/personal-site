import { useState } from "react";
import { UsersRound, PencilLine, ChevronRight, ListFilter, Plus, CalendarDays } from "lucide-react";
import { canGroup, isFieldKey } from "@/lib/fluid/taskSchema";
import { newOpportunity, stageFor, stageLabel } from "@/lib/fluid/sales/pipeline";
import { live, overdue, titleFor, type Deal } from "@/lib/fluid/sales/data";
import { dayLabel, groupValue, groups, money, summarize } from "@/lib/fluid/sales/metrics";
import { describe } from "@/lib/fluid/sales/options";
import { salesGroups, type Group } from "@/lib/fluid/sales/schema";
import {
  stageStyle,
  Avatar,
  Choice,
  CompanyMark,
  DealName,
  Empty,
  Paginator,
  Stage as StageControl,
} from "./Parts";
import { Columns } from "./Columns";
import { useCrm } from "./controller";

function Lane({
  name,
  values,
  chosen,
  drag,
  start,
  over,
  hover,
}: {
  chosen: boolean;
  name: string;
  values: string[];
  drag: string;
  start: (id: string) => void;
  over: string;
  hover: (name: string) => void;
}) {
  const { config: s, records, move, edit, today, focusDeal } = useCrm();
  const key = s.group ?? "stage";
  const [limit, show] = useState(4);
  const label = key === "stage" ? stageLabel(name, s) : name;
  const rows = records.filter((d) => groupValue(d, key, s) === name);
  // Include the followed record even in a lane that initially shows only four cards.
  const shown = focusDeal ? Math.max(limit, rows.findIndex((row) => row.id === focusDeal.id) + 1) : limit;
  function create() {
    if (key === "stage") edit(undefined, newOpportunity("new", today, s, stageFor(name, s)));
    else if (isFieldKey(key)) {
      const binary = s.fields?.find((f) => f.key === key)?.type === "checkbox";
      edit(undefined, { values: { [key]: binary ? name.toLowerCase() : name === "Unset" ? "" : name } });
    } else edit(undefined, { [key]: name });
  }
  function moveChoice(d: Deal) {
    return (
      <Choice
        name={"Move " + titleFor(d)}
        value={name}
        options={values}
        onChange={(v) => move(d, key, v)}
        className="rs-move"
        action={key === "owner" ? "Reassign" : "Move"}
      />
    );
  }
  return (
    <section
      className="rs-lane"
      data-lane={name}
      data-chosen={chosen}
      data-over={!!drag && over === name}
      onDragOver={(event) => {
        if (drag) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          if (over !== name) hover(name);
        }
      }}
      onDrop={(event) => {
        const d = records.find((r) => r.id === drag);
        if (!d) return;
        event.preventDefault();
        if (groupValue(d, key, s) !== name) move(d, key, name);
        start("");
        hover("");
      }}
    >
      <div className="rs-lane-head">
        <div className="rs-inline">
          {key === "stage" && <span className="rs-stage-dot" style={stageStyle(name, s)} data-stage={name} />}
          <h3>{key === "owner" ? <Avatar name={label} full /> : label}</h3>
          <span className="rs-count">{rows.length}</span>
        </div>
        <span>{money(summarize(rows).amount)}</span>
        <button type="button" className="rs-icon" aria-label={"New deal in " + label} onClick={create}>
          <Plus size={17} />
        </button>
      </div>
      {!rows.length && (
        <button className="rs-drop" onClick={create}>
          Add a deal
        </button>
      )}
      {rows.slice(0, shown).map((d) => (
        <article
          className="rs-card"
          data-tour-record={d.id === focusDeal?.id ? "" : undefined}
          draggable
          key={d.id}
          data-drag={d.id === drag}
          onDragStart={(e) => {
            e.dataTransfer.setData("text/plain", d.id);
            e.dataTransfer.effectAllowed = "move";
            start(d.id);
          }}
          onDragEnd={() => {
            start("");
            hover("");
          }}
        >
          <DealName deal={d} />
          <strong>{money(d.amount)}</strong>
          <div className="rs-card-info">
            <span>
              <CalendarDays size={13} />
              {dayLabel(d.close)}
            </span>
            {key === "owner" ? moveChoice(d) : <Avatar name={d.owner} />}
          </div>
          <div className="rs-card-actions">
            <StageControl deal={d} />
            {key !== "stage" && key !== "owner"
              ? moveChoice(d)
              : live(d) && <span>{d.probability}% chance</span>}
          </div>
        </article>
      ))}
      {rows.length > shown && (
        <button className="rs-link" onClick={() => show(shown + 6)}>
          Show {Math.min(6, rows.length - shown)} more
        </button>
      )}
    </section>
  );
}
export function Board() {
  const { config: s, records, update, state, patch, dialog, team, focusDeal } = useCrm();
  const [drag, start] = useState("");
  const [over, hover] = useState("");
  const key = s.group ?? "stage";
  const options: Group[] = [...salesGroups, ...(s.fields ?? []).filter(canGroup).map((f) => f.key)];
  const values = key === "owner" ? team : groups(records, key, s, true);
  if (isFieldKey(key) && s.fields?.find((f) => f.key === key)?.type === "choice" && !values.includes("Unset"))
    values.push("Unset");
  const focusedLane = focusDeal && groupValue(focusDeal, key, s);
  const active =
    focusedLane && values.includes(focusedLane)
      ? focusedLane
      : state.lane?.key === key && values.includes(state.lane.name)
        ? state.lane.name
        : (values.find((v) => records.some((d) => groupValue(d, key, s) === v)) ?? values[0]);
  // Keep every column reachable in the single-lane mobile layout. Long
  // names or many stages would push the active deals below the fold.
  const columns = values.map((name) => ({
    name,
    label: key === "stage" ? stageLabel(name, s) : name,
    count: records.filter((d) => groupValue(d, key, s) === name).length,
  }));
  const choose = (name: string) => patch({ lane: { key, name } });
  const compact = columns.length > 6 || columns.some(({ label }) => label.length > 15);
  return (
    <div className="rs-board">
      <div className="rs-panel-head">
        <div className="rs-inline">
          <h3>
            {records.length} {records.length === 1 ? "deal" : "deals"}
          </h3>
          <span>{money(summarize(records).amount)}</span>
        </div>
        <div className="rs-inline">
          {key === "owner" && (
            <button
              type="button"
              className="rs-btn"
              aria-label="Manage team"
              title="Manage team"
              onClick={() => dialog("team")}
            >
              <UsersRound size={16} />
              <span>Manage team</span>
            </button>
          )}
          <button
            type="button"
            className="rs-btn"
            aria-label="Edit stages"
            title="Edit stages"
            onClick={() => dialog("stages")}
          >
            <PencilLine size={15} />
            <span>Edit stages</span>
          </button>
          <Choice
            name="Group deals by"
            options={options.map((k) => [k, describe(s, k)])}
            value={key}
            onChange={(v) => update({ group: v as Group })}
          >
            <ListFilter size={15} />
            <span>Group by</span>
          </Choice>
        </div>
      </div>
      {!records.length && <Empty />}
      <div className="rs-switch-lane" role="group" aria-label="Pipeline columns">
        {compact ? (
          <Choice
            name="Visible pipeline column"
            options={columns.map(({ name, label, count }) => [name, label + " (" + count + ")"])}
            value={active}
            onChange={choose}
          />
        ) : (
          columns.map(({ name, label, count }) => (
            <button type="button" key={name} aria-pressed={active === name} onClick={() => choose(name)}>
              {label} <span>{count}</span>
            </button>
          ))
        )}
      </div>
      <Columns keys={values} board label={"Deals by " + describe(s, key)}>
        {values.map((name) => (
          <Lane
            key={key + ":" + name}
            chosen={active === name}
            name={name}
            values={values}
            drag={drag}
            start={start}
            over={over}
            hover={hover}
          />
        ))}
      </Columns>
    </div>
  );
}

export function Accounts() {
  const { records, account, pagination, config, update } = useCrm();
  const order = config.accountOrder ?? "name";
  const groups = new Map<string, { company: string; contact: string; amount: number; count: number }>();
  for (const d of records) {
    const row = groups.get(d.company) ?? { company: d.company, contact: d.contact, amount: 0, count: 0 };
    row.amount += d.amount;
    row.count++;
    groups.set(d.company, row);
  }
  const companies = [...groups.values()].sort(
    (a, b) => (order === "name" ? 0 : b[order] - a[order]) || a.company.localeCompare(b.company, "en"),
  );
  const step = 12;
  const pager = pagination(companies.length, step, order);
  const { index } = pager;
  if (!companies.length) return <Empty />;
  const first = companies[0];
  const ties = order === "name" ? 0 : companies.filter((row) => row[order] === first[order]).length;
  const leader =
    order === "count" ? first.count + (first.count === 1 ? " deal" : " deals") : money(first.amount);
  return (
    <div>
      <div className="rs-panel-head">
        <div className="rs-inline">
          <h3>
            {companies.length} {companies.length === 1 ? "company" : "companies"}
          </h3>
          <span>
            {records.length} {records.length === 1 ? "deal" : "deals"}
          </span>
        </div>
        <Choice
          name="Sort accounts by"
          value={order}
          options={[
            ["name", "Company name"],
            ["amount", "Highest value"],
            ["count", "Most deals"],
          ]}
          onChange={(next) => {
            update({ accountOrder: next === "amount" || next === "count" ? next : "name" });
          }}
        >
          <ListFilter size={15} />
        </Choice>
      </div>
      {order !== "name" && companies.length > 1 && (
        <p className="rs-ranking" role="status">
          {ties === companies.length
            ? "All " + ties + " companies have " + leader + " each."
            : ties > 1
              ? ties + " companies share the lead with " + leader + " each."
              : first.company + " leads with " + leader + "."}
        </p>
      )}
      <div className="rs-accounts">
        {companies.slice(index * step, (index + 1) * step).map(({ company, count, contact, amount }) => {
          return (
            <button type="button" className="rs-account" key={company} onClick={() => account(company)}>
              <CompanyMark name={company} />
              <span>
                <b>{company}</b>
                <span>{contact || "No contact"}</span>
              </span>
              <ChevronRight size={18} />
              <span className="rs-account-detail">
                <span>
                  {count} {count === 1 ? "deal" : "deals"}
                </span>
                <b>{money(amount)}</b>
              </span>
            </button>
          );
        })}
      </div>
      <Paginator {...pager} unit="accounts" />
    </div>
  );
}
export function Followups() {
  const { records, replace, today, edit } = useCrm();
  const due = records.filter((d) => d.next).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
  const types = ["Overdue", "Today", "Upcoming", "Unscheduled", "Completed"];
  if (!due.length) return <Empty message="No follow-ups here yet. Add a next step to a deal." />;
  return (
    <section className="rs-followups">
      <div className="rs-inline">
        <h3>{due.filter((d) => !d.completed).length} to do</h3>
      </div>
      {types.map((name) => {
        const rows = due.filter(
          (d) =>
            (d.completed
              ? "Completed"
              : !d.due
                ? "Unscheduled"
                : overdue(d, today)
                  ? "Overdue"
                  : d.due === today
                    ? "Today"
                    : "Upcoming") === name,
        );
        return (
          rows.length > 0 && (
            <section key={name} className="rs-follow">
              <div className="rs-inline">
                <h3 data-late={name === "Overdue"}>{name}</h3>
                <span className="rs-count">{rows.length}</span>
              </div>
              {rows.map((d) => (
                <div key={d.id} className="rs-activity">
                  <label>
                    <input
                      type="checkbox"
                      checked={d.completed}
                      onChange={() =>
                        replace(
                          { ...d, completed: !d.completed },
                          d.completed ? "Reopened follow-up." : "Follow-up completed.",
                        )
                      }
                    />
                    <span className="sr-only">
                      Complete {d.next} for {d.company}
                    </span>
                  </label>
                  <button className="rs-task" onClick={() => edit(d)}>
                    <b>{d.next}</b>
                    <span>
                      {d.company} · {d.title}
                    </span>
                  </button>
                  <span>{dayLabel(d.due)}</span>
                  <Avatar name={d.owner} />
                  <StageControl deal={d} />
                </div>
              ))}
            </section>
          )
        );
      })}
    </section>
  );
}
