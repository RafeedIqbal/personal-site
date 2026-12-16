import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, X, Check } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { stageOptions, stageId, stageLabel } from "@/lib/fluid/sales/pipeline";
import type { Sales } from "@/lib/fluid/sales/schema";
import { companyIndex, initials, type Deal } from "@/lib/fluid/sales/data";
import { sliceLabel } from "@/lib/fluid/sales/metrics";
import { highlighted } from "@/lib/fluid/sales/dashboard";
import { Flag } from "lucide-react";
import { useCrm } from "./controller";

export const brandColors = [
  "#5352df",
  "#157247",
  "#d0593a",
  "#202e4d",
  "#2762c8",
  "#ae3b64",
  "#7751a6",
  "#096976",
  "#80502c",
  "#32884d",
  "#262632",
  "#b53f21",
];
const marks = [
  "M12 1 14.5 8.5 23 12 15 14.7 12 23 9 15 1 12 9 9Z",
  "M1 8 12 2 23 8 12 14Z M1 12 4 10.6 12 15 20 10.6 23 12 12 18Z M1 16 4 14.6 12 19 20 14.6 23 16 12 22Z",
  "M12 1A11 11 0 1 0 23 12H17A5 5 0 1 1 12 7ZM14 1A10 10 0 0 1 23 10H14Z",
  "M4 21V3H22L18 8H10V10H18L14 15H10V21Z",
  "M1 16C3 9 5 6 12 6H22C20 12 16 16 11 16Z M5 4H14L10 1H1Z M10 18H19L23 21H14Z",
  "M3 3H9V10H15V3H21V21H15V14H9V21H3Z",
  "M2 20 4 4H8L12 13 16 4H20L22 20H17L16 13 13 20H11L8 13 7 20Z",
  "M1 12A11 11 0 0 1 22 8L16 10A5 5 0 0 0 7 12 5 5 0 0 0 16 14L22 16A11 11 0 0 1 1 12Z",
  "M2 12A10 10 0 0 1 22 12Z M2 14H22V17H2Z M5 19H19V22H5Z",
  "M1 3H6L9 15 12 3H16L18 14 20 3H24L20 21H15L14 11 11 21H6Z",
  "M2 21V11A10 10 0 0 1 22 11V21H15V12A3 3 0 0 0 9 12V21Z",
  "M1 21 9 3H15L23 21H16L12 10 8 21Z",
];
export function BrandMark() {
  return (
    <svg className="rs-symbol" viewBox="0 0 34 34" aria-hidden>
      <path fill="currentColor" d="M3 13 14 2H31L20 13zM3 25l10-10h17L20 25z" />
      <path fill="currentColor" opacity=".56" d="M14 27h9l-5.5 5.5h-9z" />
    </svg>
  );
}
export function CompanyMark({ name }: { name: string }) {
  const index = companyIndex(name);
  return (
    <span className="rs-logo" aria-hidden style={{ "--company": brandColors[index % 12] } as CSSProperties}>
      <svg viewBox="0 0 24 24">
        <path fill="currentColor" d={marks[(index + (index > 11 ? 3 : 0)) % 12]} />
      </svg>
    </span>
  );
}
export function Avatar({ name, full = false }: { name: string; full?: boolean }) {
  const { team } = useCrm();
  const disambiguate =
    team.filter((person) => person.split(" ")[0].toLowerCase() === name.split(" ")[0].toLowerCase()).length >
    1;
  return (
    <span className="rs-person">
      <span className="rs-avatar" aria-hidden data-owner={team.indexOf(name) % 4}>
        {initials(name)}
      </span>
      {full || disambiguate ? name : name.split(" ")[0]}
    </span>
  );
}
export function DealName({ deal }: { deal: Deal }) {
  const { edit, today, config } = useCrm();
  const signal = highlighted(deal, config.highlight, today, config);
  return (
    <button type="button" className="rs-name" onClick={() => edit(deal)}>
      <CompanyMark name={deal.company} />
      <span>
        <b>
          {deal.company}
          {signal && (
            <span className="rs-flag">
              <Flag size={13} fill="currentColor" />
              <span className="sr-only"> Flagged</span>
            </span>
          )}
        </b>
        <span>{deal.title}</span>
      </span>
    </button>
  );
}
const fixed: Record<string, string> = {
  Discovery: "sky",
  Qualified: "violet",
  Proposal: "gold",
  Won: "mint",
  Lost: "rose",
};
const extra = ["dark", "plum", "brown", "cyan", "apricot"];
export function stageTone(id: string, s: Sales) {
  const index = s.workflow?.filter((v) => v.id.startsWith("step_")).findIndex((v) => v.id === id) ?? -1;
  return "var(--rs-" + (fixed[id] ?? extra[index] ?? "violet") + ")";
}
export function stageStyle(id: string, s: Sales) {
  return { "--status": stageTone(id, s) } as CSSProperties;
}

export function Stage({ deal: d }: { deal: Deal }) {
  const { move, config } = useCrm();
  const key = stageId(d, config);
  return (
    <label
      className="rs-stage"
      title={stageLabel(key, config)}
      data-stage={key}
      style={stageStyle(key, config)}
    >
      <span aria-hidden>
        <i />
        <b>{stageLabel(key, config)}</b>
        <ChevronDown size={12} />
      </span>
      <select
        aria-label={"Stage for " + d.company + " · " + d.title}
        value={key}
        onChange={(e) => move(d, "stage", e.target.value)}
      >
        {stageOptions(config).map((stage) => (
          <option value={stage.id} key={stage.id}>
            {stage.label}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Choice({
  name,
  value,
  onChange,
  options,
  children,
  action,
  className = "",
}: {
  name: string;
  value: string;
  onChange: (next: string) => void;
  options: readonly (string | [string, string])[];
  children?: ReactNode;
  action?: string;
  className?: string;
}) {
  const label = options.find((o) => (typeof o === "string" ? o : o[0]) === value);
  return (
    <label className={"rs-choice " + className}>
      <span aria-hidden>
        {children}
        {action ?? (Array.isArray(label) ? label[1] : label)}
        <ChevronDown size={14} />
      </span>
      <select aria-label={name} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) =>
          Array.isArray(o) ? (
            <option key={o[0]} value={o[0]}>
              {o[1]}
            </option>
          ) : (
            <option key={o}>{o}</option>
          ),
        )}
      </select>
    </label>
  );
}
export function Paginator({
  index,
  total,
  step,
  onChange,
  unit = "deals",
}: {
  index: number;
  total: number;
  step: number;
  onChange: (page: number) => void;
  unit?: string;
}) {
  if (!total || total <= step) return null;
  const first = index * step;
  return (
    <div className="rs-pager">
      <span>
        {first + 1}–{Math.min(first + step, total)} of {total} {unit}
      </span>
      <button
        className="rs-btn"
        disabled={!index}
        onClick={() => onChange(index - 1)}
        aria-label={"Previous " + unit}
      >
        <ChevronLeft size={16} />
      </button>
      <button
        className="rs-btn"
        disabled={first + step >= total}
        onClick={() => onChange(index + 1)}
        aria-label={"Next " + unit}
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
export function Toggle({ label, pressed, change }: { label: string; pressed: boolean; change: () => void }) {
  return (
    <button className="rs-toggle" type="button" aria-pressed={pressed} onClick={change}>
      <span>{pressed && <Check size={13} />}</span>
      {label}
    </button>
  );
}
export function Empty({ message = "No deals match this view." }: { message?: string }) {
  const { reset } = useCrm();
  return (
    <div className="rs-empty">
      <p>{message}</p>
      <button className="rs-link" onClick={reset}>
        Clear filters
      </button>
    </div>
  );
}
export function SortIcon({ desc }: { desc: boolean }) {
  const Icon = desc ? ArrowDown : ArrowUp;
  return <Icon size={13} aria-hidden />;
}
export function FilterPill() {
  const { slice, updateFilters, config } = useCrm();
  return (
    slice && (
      <button className="rs-tag" type="button" onClick={() => updateFilters({ slice: undefined })}>
        {sliceLabel(slice, config)}
        <X size={13} />
      </button>
    )
  );
}
