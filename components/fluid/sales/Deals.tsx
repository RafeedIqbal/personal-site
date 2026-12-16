import { Columns } from "./Columns";
import { Columns3, Download, Plus, ArrowDownUp, MoveRight, X } from "lucide-react";
import { type ReactNode, type CSSProperties } from "react";
import { isFieldKey, type TaskColumn } from "@/lib/fluid/taskSchema";
import { stageOptions, moveTo } from "@/lib/fluid/sales/pipeline";
import { titleFor, type Deal } from "@/lib/fluid/sales/data";
import { formulaFor, formulaLabel } from "@/lib/fluid/sales/formulas";
import {
  marginLabel,
  currencyResult,
  dayLabel,
  money,
  rateLabel,
  summarize,
  value,
} from "@/lib/fluid/sales/metrics";
import { describe, visibleColumns } from "@/lib/fluid/sales/options";
import type { Sales, SalesColumn, SortKey } from "@/lib/fluid/sales/schema";
import {
  Avatar,
  Choice,
  DealName,
  Empty,
  FilterPill,
  Paginator,
  SortIcon,
  Stage as StageControl,
} from "./Parts";
import { useCrm } from "./controller";

export function CustomInput({
  field: f,
  deal: d,
  change,
}: {
  field: TaskColumn;
  deal: Deal;
  change: (next: string) => void;
}) {
  const label = f.label + " for " + titleFor(d);
  const val = d.values[f.key] ?? "";
  if (f.type === "choice")
    return (
      <select aria-label={label} value={val} onChange={(e) => change(e.currentTarget.value)}>
        <option value="">Unset</option>
        {f.options?.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  if (f.type === "checkbox")
    return (
      <input
        type="checkbox"
        aria-label={label}
        checked={val === "yes"}
        onChange={(e) => change(e.currentTarget.checked ? "yes" : "no")}
      />
    );
  return (
    <input
      key={d.id + f.key}
      aria-label={label}
      type={f.type}
      maxLength={160}
      max={f.type === "number" ? 1e9 : undefined}
      min={f.type === "number" ? -1e9 : undefined}
      step={f.type === "number" ? "any" : undefined}
      value={val}
      onChange={(e) => {
        if (f.type === "number" && e.currentTarget.value && Math.abs(Number(e.currentTarget.value)) > 1e9)
          return;
        change(e.currentTarget.value);
      }}
    />
  );
}
function Cell({ column, deal: d }: { column: SalesColumn; deal: Deal }) {
  const { config } = useCrm();
  switch (column) {
    case "amount":
      return <b>{money(d.amount)}</b>;
    case "stage":
      return <StageControl deal={d} />;
    case "owner":
      return <Avatar name={d.owner} />;
    case "close":
      return (
        <time dateTime={d.close} title={d.close}>
          {dayLabel(d.close)}
          {", " + d.close.slice(0, 4)}
        </time>
      );
    case "probability":
      return d.probability + "%";
    case "next":
      return d.next ? (d.completed ? "Done · " : "") + d.next : "—";
    case "margin":
      return marginLabel([d]);
    case "weighted":
    case "profit":
    case "commission":
      return money(value(d, column, config));
    case "cost":
      return money(d.cost);
    default:
      return d[column] || "—";
  }
}
function Batch({ rows }: { rows: Deal[] }) {
  const { selected, patch, commit, deals, exportRows, today, config, filters, updateFilters, team } =
    useCrm();
  const eligible = rows.filter((d) => selected.includes(d.id));
  if (!eligible.length) return null;
  const ids = eligible.map((d) => d.id);
  const apply = (fn: (d: Deal) => Deal) => {
    commit(
      deals.map((d) => (ids.includes(d.id) ? fn(d) : d)),
      "Updated " + ids.length + (ids.length === 1 ? " deal." : " deals."),
    );
    patch({ selected: selected.filter((k) => !ids.includes(k)) });
  };
  return (
    <div className="rs-batch">
      <b>
        {eligible.length} selected
        {eligible.length !== selected.length
          ? " · " + (selected.length - eligible.length) + " hidden by filters"
          : ""}
      </b>
      <button
        className="rs-btn"
        type="button"
        aria-label={filters.selectedOnly ? "Show others too" : "Show selected"}
        aria-pressed={!!filters.selectedOnly}
        onClick={() => updateFilters({ selectedOnly: !filters.selectedOnly })}
      >
        {filters.selectedOnly ? "Show others too" : "Show selected"}
      </button>
      <Choice
        name="Set stage for selected deals"
        value=""
        options={[["", "Set stage"], ...stageOptions(config).map((s): [string, string] => [s.id, s.label])]}
        onChange={(v) => {
          if (v) apply((d) => moveTo(d, v, config, today));
        }}
      />
      <Choice
        name="Assign selected deals"
        value=""
        options={[["", "Assign"], ...team]}
        onChange={(v) => {
          if (v) apply((d) => ({ ...d, owner: v }));
        }}
      />
      <button
        className="rs-btn rs-batch-export"
        aria-label="Export selected"
        title="Export selected"
        onClick={() => exportRows(eligible)}
      >
        <Download size={15} /> <span>Export selected</span>
      </button>
      <button className="rs-icon" aria-label="Clear selection" onClick={() => patch({ selected: [] })}>
        <X size={16} />
      </button>
    </div>
  );
}
function header(s: Sales, key: SortKey) {
  if (key === "commission") return "Commission (" + rateLabel(s) + ")";
  if (key === "company") return "Deal";
  return describe(s, key);
}
export function Records({ overview = false }: { overview?: boolean }) {
  const {
    records,
    config: s,
    selected,
    patch,
    pagination,
    replace,
    go,
    sort,
    dialog,
    update,
    subject,
  } = useCrm();
  const visible = visibleColumns(s);
  const fields = s.fields ?? [];
  const keys: SortKey[] = ["company", ...visible, ...fields.map((f) => f.key)];
  const detailed = keys.length > 5;
  const columnWidth = fields.some((f) => f.type === "date" || f.type === "time") ? 172 : detailed ? 132 : 116;
  const step = overview ? 5 : (s.pageSize ?? 10);
  const pager = pagination(records.length, step, s.order ? s.order.by + "/" + s.order.desc : "original");
  const { index } = pager;
  const rows = records.slice(step * index, step * (index + 1));
  const pageIds = rows.map((d) => d.id);
  const selectedAll = rows.length > 0 && pageIds.every((id) => selected.includes(id));
  const toggle = (ids: string[], active: boolean) =>
    patch({
      selected: active ? selected.filter((k) => !ids.includes(k)) : [...new Set([...selected, ...ids])],
    });
  const heading = (key: SortKey) => (
    <button type="button" onClick={() => sort(key)}>
      {header(s, key)}
      {s.order?.by === key ? (
        <SortIcon desc={s.order.desc} />
      ) : (
        <ArrowDownUp size={12} className="rs-sort-fade" />
      )}
    </button>
  );
  const field = (d: Deal, key: SortKey): ReactNode => {
    if (key === "company") return <DealName deal={d} />;
    if (isFieldKey(key)) {
      const formula = formulaFor(s, key);
      if (formula)
        return (
          <span className="rs-computed" title={formulaLabel(s, formula)}>
            {currencyResult(d, s, key)}
          </span>
        );
      const custom = fields.find((f) => f.key === key)!;
      return (
        <CustomInput
          field={custom}
          deal={d}
          change={(val) =>
            replace(
              { ...d, values: { ...d.values, [key]: val } },
              "Edited " + custom.label + ".",
              ["number", "text"].includes(custom.type) ? d.id + ":" + key : undefined,
            )
          }
        />
      );
    }
    return <Cell column={key} deal={d} />;
  };
  const totals = summarize(records);
  return (
    <section className="rs-records rs-panel" data-detailed={detailed}>
      <div className="rs-panel-head">
        <div className="rs-inline">
          <h3>{overview ? "Deals" : "Deal list"}</h3>
          <span className="rs-count">{records.length}</span>
          <FilterPill />
        </div>
        <div className="rs-actions">
          <button className="rs-btn" onClick={() => dialog("display")}>
            <Columns3 size={15} /> Columns
          </button>
          {overview ? (
            <button className="rs-link" onClick={() => go("table")}>
              View all
              <MoveRight size={15} />
            </button>
          ) : (
            <button className="rs-btn" onClick={() => dialog("fields")}>
              <Plus size={15} />
              Add field
            </button>
          )}
        </div>
      </div>
      {!overview && (
        <div className="rs-subtotal">
          <span>{money(totals.amount)} in deal value</span>
          {s.formulas?.map((rule) => (
            <span key={rule.key}>
              {money(records.reduce((total, row) => total + value(row, rule.key, s), 0))}{" "}
              {describe(s, rule.key)}
            </span>
          ))}
          {s.rate != null && (
            <span>
              {money(records.reduce((sum, d) => sum + value(d, "commission", s), 0))} commission at{" "}
              {rateLabel(s)}
            </span>
          )}
          {visible.includes("margin") && (
            <span title="Profit divided by deal value, excluding zero-value deals">
              {marginLabel(records)} margin
            </span>
          )}
          {s.costs && (
            <span>
              {money(records.reduce((sum, d) => sum + value(d, "profit", s), 0))} profit before commission
            </span>
          )}
        </div>
      )}
      <Batch rows={records} />
      {!rows.length ? (
        <Empty />
      ) : (
        <>
          <div className="rs-table-actions">
            <label>
              <input type="checkbox" checked={selectedAll} onChange={() => toggle(pageIds, selectedAll)} />{" "}
              Page
            </label>
            <Choice
              name="Sort by"
              options={[
                ["", s.order ? "Original order" : "Sort by"],
                ...keys.map((k) => [k, header(s, k)] as [string, string]),
              ]}
              value={s.order?.by ?? ""}
              onChange={(by) => {
                if (by) sort(by as SortKey);
                else update({ order: undefined });
              }}
            />
            {s.order && (
              <button className="rs-btn" onClick={() => sort(s.order!.by)}>
                <SortIcon desc={s.order.desc} />
                {s.order.desc ? "Descending" : "Ascending"}
              </button>
            )}
          </div>
          <Columns keys={keys}>
            <table
              aria-label="Deals"
              className="rs-table"
              data-cols={keys.length}
              data-min-column={columnWidth}
              style={
                { "--rs-minwidth": 256 + Math.max(0, keys.length - 1) * columnWidth + "px" } as CSSProperties
              }
            >
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Select all deals on this page"
                      checked={selectedAll}
                      onChange={() => toggle(pageIds, selectedAll)}
                    />
                  </th>
                  {keys.map((key) => (
                    <th
                      key={key}
                      scope="col"
                      aria-sort={
                        s.order?.by === key ? (s.order.desc ? "descending" : "ascending") : undefined
                      }
                    >
                      {heading(key)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => {
                  const active = selected.includes(d.id);
                  return (
                    <tr
                      key={d.id}
                      data-active={active}
                      data-tour-record={d.id === subject?.id ? "" : undefined}
                    >
                      <td>
                        <input
                          type="checkbox"
                          aria-label={"Select " + titleFor(d)}
                          checked={active}
                          onChange={() => toggle([d.id], active)}
                        />
                      </td>
                      {keys.map((key) => (
                        <td key={key} data-col={key}>
                          {key !== "company" && (
                            <span className="rs-cell-caption" aria-hidden>
                              {header(s, key)}
                            </span>
                          )}
                          {field(d, key)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Columns>
          <Paginator {...pager} />
        </>
      )}
    </section>
  );
}
