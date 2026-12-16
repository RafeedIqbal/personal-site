import { useRef } from "react";
import {
  BookmarkPlus,
  CirclePlay,
  CalendarDays,
  ArrowUpRight,
  ArrowRight,
  ChartNoAxesCombined,
  ChevronDown,
  Columns3,
  Download,
  LayoutGrid,
  ListChecks,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Undo2,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { darkMode } from "@/lib/fluid/colors";
import { roleChanges } from "@/lib/fluid/sales/roles";
import { ScenarioCard } from "./Scenario";
import { suggestionsForCrm, views } from "@/lib/fluid/sales/options";
import { me, overdue, initials } from "@/lib/fluid/sales/data";
import { stageLabel } from "@/lib/fluid/sales/pipeline";
import { scopes, money, sliceLabel } from "@/lib/fluid/sales/metrics";
import { periods } from "@/lib/fluid/sales/period";
import { salesModes, type SalesMode } from "@/lib/fluid/sales/schema";
import { collection, type ViewProps } from "../sets/common";
import { useInteractions } from "../Interactions";
import { BrandMark, Choice } from "./Parts";
import { SalesContext, useCrm, useSales } from "./controller";
import { Walkthrough } from "./Walkthrough";
import { Reports } from "./Charts";
import { Dashboard, HighlightBanner } from "./Dashboard";
import { Settings2 } from "lucide-react";
import { Records } from "./Deals";
import { SalesCalendar } from "./Calendar";
import { Accounts, Board, Followups } from "./Views";
import { PinBar } from "./Pins";
import { Answer } from "./Answer";
import { SalesPanel } from "./Panels";
import "./sales.css";
import "./charts.css";
import "./records.css";
import "./panels.css";

const icons: Record<SalesMode, LucideIcon> = {
  overview: LayoutGrid,
  pipeline: Columns3,
  table: Table2,
  forecast: ChartNoAxesCombined,
  accounts: UsersRound,
  followups: ListChecks,
  calendar: CalendarDays,
};

function Experiment() {
  const { suggest, config, mode, dialog, startTour, subject } = useCrm();
  const { design } = useInteractions();
  const commands = suggestionsForCrm(config, mode);
  const dark = !!design && darkMode(design.theme);
  const suggestedRole =
    config.scope === "mine-open"
      ? roleChanges[1]
      : config.panels?.includes("owners")
        ? roleChanges[2]
        : roleChanges[0];
  const selected = [
    ...commands.slice(0, 3),
    suggestedRole.phrase,
    dark ? "Switch to light mode" : "Switch to dark mode",
  ];
  return (
    <div className="rs-experiment">
      <div className="rs-try">
        <Sparkles size={15} /> Adapt your CRM
      </div>
      <div className="rs-prompts">
        {selected.map((text) => (
          <button key={text} type="button" onClick={() => suggest?.(text)} disabled={!suggest}>
            {text}
            <ArrowUpRight size={13} />
          </button>
        ))}
      </div>
      <div className="rs-discover">
        <button
          className="rs-more"
          onClick={() => dialog("ideas")}
          aria-label="More ideas"
          aria-haspopup="dialog"
        >
          <Sparkles size={14} /> <span>More ideas</span>
          <ChevronDown size={13} />
        </button>
        {startTour && !subject && (
          <button className="rs-link rs-start-tour" type="button" onClick={startTour} aria-label="Start tour">
            <CirclePlay size={14} />
            Tour
          </button>
        )}
      </div>
    </div>
  );
}

function Navigation() {
  const { config, part, mode, go, update, deals, today, dialog } = useCrm();
  const due = deals.filter((d) => overdue(d, today)).length;
  const open = config.sidebar !== false || config.navigation === "top";
  const Toggle = open ? PanelLeftClose : PanelLeftOpen;
  return (
    <aside className="rs-aside">
      <div className="rs-brand">
        <BrandMark />
        <span data-edit-field="title">{part.title}</span>
        <button
          className="rs-icon rs-fold"
          aria-label={open ? "Collapse sidebar" : "Expand sidebar"}
          title={open ? "Collapse sidebar" : "Expand sidebar"}
          onClick={() => update({ sidebar: !open })}
        >
          <Toggle size={17} />
        </button>
      </div>
      <nav aria-label="Sales views">
        {salesModes.map((view) => {
          const Icon = icons[view];
          return (
            <button
              key={view}
              aria-current={view === mode ? "page" : undefined}
              aria-label={open ? undefined : views[view]}
              onClick={() => go(view)}
              title={views[view]}
            >
              <Icon size={17} />
              <span>{views[view]}</span>{" "}
              {view === "followups" && due > 0 && (
                <small>
                  {due}
                  <span className="sr-only"> overdue</span>
                </small>
              )}
            </button>
          );
        })}
      </nav>
      <div className="rs-mobilenav">
        <button
          type="button"
          className="rs-icon rs-mobile-ideas"
          aria-label="More ideas"
          aria-haspopup="dialog"
          onClick={() => dialog("ideas")}
        >
          <Sparkles size={16} />
        </button>
        <Choice
          value={mode}
          name="Sales view"
          options={salesModes.map((v) => [v, views[v]])}
          onChange={(v) => go(v as SalesMode)}
        />
      </div>
      <Experiment />
      <div className="rs-profile">
        <span className="rs-avatar" data-owner="0">
          {initials(me)}
        </span>
        <div>
          <b>{me}</b>
          <p>{roleChanges.find((r) => r.id === config.role)?.title ?? "Sales lead"}</p>
        </div>
      </div>
    </aside>
  );
}

function Header() {
  const {
    config,
    mode,
    applyQuery,
    filters,
    records,
    updateFilters,
    edit,
    dialog,
    exportRows,
    draft,
    reset,
    memory,
    undo,
  } = useCrm();
  const tags = [
    config.scope && config.scope !== "all" && scopes[config.scope],
    filters.owner,
    filters.region,
    filters.status && stageLabel(filters.status, config),
    filters.source,
    filters.range && "Closing · " + periods[filters.range],
    filters.due && "Follow-up · " + periods[filters.due],
    filters.selectedOnly && "Selected deals",
    filters.top && "Top " + filters.top + " by value",
    filters.noNext && "No next step",
    filters.excludeWon && "Excluding won deals",
    filters.flagged && config.highlight && "Only flagged",
    filters.stalled && "Overdue or missing a next step",
    filters.eventPeriod && "Events · " + periods[filters.eventPeriod],
    filters.closing != null && "Closing within " + filters.closing + " days",
    filters.max != null && (filters.maxExclusive ? "Under " : "At most ") + money(filters.max),
    filters.min != null && (filters.minExclusive ? "Over " : "At least ") + money(filters.min),
  ].filter(Boolean);
  const active = tags.length > 0 || !!filters.slice || !!filters.query;
  const baseScope =
    config.role === "rep" &&
    config.scope === "mine-open" &&
    tags.length === 1 &&
    !filters.slice &&
    !filters.query &&
    !filters.scenario &&
    !filters.question;
  const title = {
    overview: "Sales overview",
    table: "Deals",
    pipeline: "Sales pipeline",
    accounts: "Accounts",
    forecast: "Revenue forecast",
    followups: "Follow-ups",
    calendar: "Sales calendar",
  }[mode];
  return (
    <>
      <div className="rs-head">
        <div className="rs-heading">
          <div className="rs-caption">
            <h2>{title}</h2>
            <button
              type="button"
              className="rs-icon"
              aria-label="Pin or manage views"
              title="Pin or manage views"
              aria-haspopup="dialog"
              onClick={() => dialog("pins")}
            >
              <BookmarkPlus size={18} />
            </button>
          </div>
          <div className="rs-sample">
            <span />
            Sample data · Session only
            <button
              type="button"
              aria-label={
                config.role
                  ? "Switch role · " + roleChanges.find((r) => r.id === config.role)?.title
                  : "Switch role"
              }
              aria-haspopup="dialog"
              onClick={() => dialog("roles")}
            >
              {roleChanges.find((r) => r.id === config.role)?.title ?? "Switch role"}
              <ChevronDown size={13} />
            </button>
          </div>
        </div>
        <div className="rs-toolbar">
          <label className="rs-search">
            <Search size={16} aria-hidden />
            <input
              type="search"
              placeholder="Search deals"
              aria-label="Search deals"
              value={filters.query}
              maxLength={140}
              onChange={(e) => updateFilters({ query: e.currentTarget.value })}
            />
          </label>
          <button
            className="rs-btn"
            title="Filters"
            aria-label={
              active
                ? "Filters (" + (tags.length + Number(!!filters.slice) + Number(!!filters.query)) + ")"
                : "Filters"
            }
            onClick={() => dialog("filters")}
            aria-pressed={active}
          >
            <SlidersHorizontal size={16} />
            <span>
              Filters
              {active ? " (" + (tags.length + Number(!!filters.slice) + Number(!!filters.query)) + ")" : ""}
            </span>
          </button>
          {mode === "overview" && (
            <button
              className="rs-btn rs-customize"
              title="Customize dashboard"
              aria-label="Customize dashboard"
              onClick={() => dialog("dashboard")}
            >
              <Settings2 size={17} />
            </button>
          )}
          <button
            className="rs-btn rs-export"
            title="Export filtered deals to CSV"
            aria-label="Export CSV"
            onClick={() => exportRows(records)}
            disabled={!records.length}
          >
            <Download size={16} />
          </button>
          <button className="rs-primary" title="New deal" aria-label="New deal" onClick={() => edit()}>
            <Plus size={17} />
            <span>New deal</span>
          </button>
        </div>
      </div>
      <PinBar />
      {!!memory?.past.length && !memory.note && (
        <button className="rs-link rs-undo" type="button" onClick={undo}>
          <Undo2 size={14} />
          Undo record change
        </button>
      )}
      {config.highlight && <HighlightBanner />}
      {draft?.dirty && (
        <button className="rs-draft" onClick={() => dialog("deal")}>
          Resume draft · {draft.value.company || "New deal"} <ArrowRight size={14} />
        </button>
      )}
      {active && (
        <div className="rs-tags">
          {filters.slice && (
            <button
              className="rs-link rs-slice"
              aria-label={"Clear selection · " + sliceLabel(filters.slice, config)}
              onClick={() => updateFilters({ slice: undefined })}
            >
              {sliceLabel(filters.slice, config)}
              <X size={13} />
            </button>
          )}
          {tags.map((v, i) => (
            <span key={i}>{v}</span>
          ))}
          {baseScope ? (
            <button className="rs-link" type="button" onClick={() => applyQuery({ scope: "all" })}>
              Show entire team
            </button>
          ) : (
            <button className="rs-link" type="button" onClick={reset}>
              Clear filters
              <X size={13} />
            </button>
          )}
        </div>
      )}
    </>
  );
}
function Notice() {
  const { memory, warning, undo, panel, dismiss, edit, deals, records, config } = useCrm();
  const hidden =
    !warning && memory?.affected && !records.some((d) => d.id === memory.affected)
      ? deals.find((d) => d.id === memory.affected)
      : undefined;
  const note = warning || (memory?.role === config.role && memory?.note);
  return !panel && note ? (
    <div className="rs-notice rs-record-notice">
      <span role="status">
        {note}
        {hidden && " Outside the current filters."}
      </span>
      {hidden && (
        <button className="rs-link" type="button" onClick={() => edit(hidden)}>
          View deal
        </button>
      )}
      {!!memory?.past.length && (
        <button
          type="button"
          className="rs-link rs-record-undo"
          aria-label="Undo record change"
          title="Undo record change"
          onClick={undo}
        >
          <Undo2 size={16} />
          <span>Undo record change</span>
        </button>
      )}
      <button className="rs-icon" aria-label="Dismiss record notice" onClick={dismiss}>
        <X size={15} />
      </button>
    </div>
  ) : null;
}
function Workspace({ part, mode, theme }: ViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const crm = useSales(part, mode as SalesMode, () => {
    const el = root.current;
    if (el && el.getBoundingClientRect().top < -24)
      el.scrollIntoView({ block: "start", behavior: "instant" });
  });
  const dark = darkMode({ ...theme, ...part.settings });
  return (
    <SalesContext.Provider value={crm}>
      <div
        ref={root}
        className="rs"
        data-view={mode}
        data-guided={mode === "overview" && !crm.config.role && !crm.subject}
        data-dark={dark}
        data-nav={crm.config.navigation ?? "left"}
        data-surface={crm.config.surface}
        data-rail={crm.config.rail}
        data-fold={crm.config.sidebar === false && crm.config.navigation !== "top"}
        data-density={part.settings.density}
      >
        <Navigation />
        <div className="rs-main">
          <Header />
          {crm.subject && <Walkthrough key={crm.subject.id} deal={crm.subject} />}
          <Notice />
          {crm.filters.scenario && <ScenarioCard scenario={crm.filters.scenario} />}
          {crm.filters.question && <Answer question={crm.filters.question} />}
          {mode === "overview" && <Dashboard />}
          {mode === "table" && <Records />}
          {mode === "pipeline" && <Board />}
          {mode === "forecast" && (
            <>
              <Reports full />
              <Records />
            </>
          )}
          {mode === "accounts" && <Accounts />}
          {mode === "followups" && <Followups />}
          {mode === "calendar" && <SalesCalendar />}
          <div className="rs-bottom-ideas">
            <Experiment />
          </div>
        </div>
        <SalesPanel />
      </div>
    </SalesContext.Provider>
  );
}
export default collection({ crm: Workspace });
