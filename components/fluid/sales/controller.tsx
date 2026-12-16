import { createContext, useContext, useCallback, useRef, useState, useSyncExternalStore } from "react";
import { FluidError, type Part } from "@/lib/fluid/design";
import { isFieldKey, fieldName } from "@/lib/fluid/taskSchema";
import { stageId, stageFor, moveTo, newOpportunity } from "@/lib/fluid/sales/pipeline";
import {
  localDay,
  dateInMonth,
  owners,
  live,
  offsetDay,
  starterDeals,
  titleFor,
  type RecordBook,
  type Deal,
} from "@/lib/fluid/sales/data";
import {
  csv,
  money,
  matches,
  filterDeals,
  type Filters,
  type Slice,
  type SliceSource,
} from "@/lib/fluid/sales/metrics";
import { dashboard, highlightChange } from "@/lib/fluid/sales/dashboard";
import { type ScenarioRequest, simulationRequest } from "@/lib/fluid/sales/simulation";
import { applyRecordField } from "@/lib/fluid/sales/recordFields";
import { salesAction, type SalesAction } from "@/lib/fluid/sales/actions";
import { addMember, removeMember } from "@/lib/fluid/sales/team";
import { pinView, layoutForPin, findPin, type Pin } from "@/lib/fluid/sales/pins";
import { makeDraft, updateDraft, type Draft } from "@/lib/fluid/sales/drafts";
import { inPeriod, requestedCloseDay } from "@/lib/fluid/sales/period";
import { ownerFor, queryFor, type SalesQuery } from "@/lib/fluid/sales/query";
import { adjustedPrice, cents, numberFromWords } from "@/lib/fluid/sales/pricing";
import { chartFor, type Sales, type SalesMode, type SortKey } from "@/lib/fluid/sales/schema";
import { AppFilters, useInteractions, useScratch } from "../Interactions";
import { SalesChanges, useSalesActions } from "./Actions";

type Checkpoint = { book: RecordBook; stamp: string; editing?: string; time: number };
type ChoiceNeeded = { action: SalesAction; candidates: Deal[]; newAmount?: number; fromScenario?: boolean };
type Book = {
  role?: Sales["role"];
  affected?: string;
  current: RecordBook;
  past: Checkpoint[];
  future: Checkpoint[];
  note: string;
};
type Panel =
  | "outcome"
  | "assignGroup"
  | "resolve"
  | "team"
  | "pins"
  | "stages"
  | "roles"
  | "metric"
  | "confirm"
  | "dashboard"
  | "ideas"
  | "filters"
  | "display"
  | "deal"
  | "fields"
  | "account";

type State = {
  pins?: Pin[];
  calendarDay?: string;
  metric?: "open" | "forecast" | "won" | "rate";
  lane?: { key: Sales["group"]; name: string };
  filterVersion?: number;
  draft?: Draft;
  account?: string;
  selected?: string[];
  filters: Filters;
  pages?: Partial<Record<SalesMode, { index: number; key: string }>>;
};
export const SalesDay = createContext<string | undefined>(undefined);
function clockSubscription(onChange: () => void) {
  let timer: number;
  const update = () => {
    window.clearTimeout(timer);
    const now = new Date(),
      midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    timer = window.setTimeout(update, Math.max(100, midnight.getTime() - now.getTime() + 50));
    onChange();
  };
  update();
  document.addEventListener("visibilitychange", update);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", update);
  };
}
const prerenderDay = (): string | null => null;
const empty: Filters = { query: "" };
const starter: Sales = {};

function targets(deals: Deal[], company: string, reopen = false) {
  const name = fieldName(company.replace(/^["“]|["”]$/g, ""));
  const found = deals.filter((d) =>
    [titleFor(d), d.company + " " + d.title, d.title, d.company, d.contact, d.email].some(
      (value) => fieldName(value) === name,
    ),
  );
  if (reopen) {
    const closed = found.filter((d) => !live(d));
    if (closed.length) return closed;
    throw new FluidError(
      found.length
        ? "That deal is still open."
        : "No closed deal matches. Try the company name or deal title.",
    );
  }
  if (!found.length) throw new FluidError("No matching deal. Try the company name or deal title.");
  const open = found.filter(live);
  return open.length === 1 ? open : found;
}

export function useSales(part: Part, mode: SalesMode, scrollToView: () => void) {
  const { showMode, suggest } = useInteractions();
  const history = useContext(SalesChanges);
  const prerender = useContext(SalesDay);
  const cal = useSyncExternalStore(clockSubscription, localDay, prerenderDay);
  const today = cal ?? prerender ?? localDay();
  const [memory, save] = useScratch<Book | null>(part, "sales.data", null);
  // Translate the example to local dates only once during hydration. Across
  // midnight the calendar advances, while existing rows keep all their dates.
  const [initial, setInitial] = useState(() => ({ ready: !!cal, day: today, data: starterDeals(today) }));
  if (cal && !initial.ready)
    setInitial({ ready: true, day: cal, data: cal === initial.day ? initial.data : starterDeals(cal) });
  const book = memory?.current ?? initial.data;
  const { deals } = book;
  const team = book.team ?? owners;
  const [saved, remember] = useScratch<State>(part, "sales.session", () => ({ filters: empty }));
  // Tables remount when crossing views. Track the last rendered columns
  // outside the table so the first newly added column is still revealed.
  const visibleKeys = useRef<{ board?: string[]; table?: string[] }>({});
  const rememberColumns = useCallback((key: "board" | "table", current: string[]) => {
    const previous = visibleKeys.current[key];
    visibleKeys.current[key] = current;
    return previous ?? current;
  }, []);
  const [panel, showPanel] = useState<Panel | null>(null);
  const [choice, setChoice] = useState<ChoiceNeeded>();
  const [warning, warn] = useState("");
  // Following an id is a session affordance. No fields are copied into
  // the editor, the gallery preview, history, or a shared design.
  const [following, follow] = useState<string | null>(null);
  const [tourPaused, pauseTour] = useState(false);
  function endTour() {
    pauseTour(false);
    follow(null);
    history?.closeLinkedTour?.();
  }
  const guided = history?.tourEnabled && (following ?? (history.closeLinkedTour ? "deal-1" : null));
  const subject = guided ? deals.find((d) => d.id === guided) : undefined;
  // Override the visible page or lane only while guiding. Pausing or
  // leaving reveals the visitor's own navigation and selection again.
  const focusDeal = tourPaused ? undefined : subject;
  function startTour() {
    const options = records.filter(live);
    const chosen =
      options.find((d) => selected.includes(d.id)) ??
      options.find((d) => d.id === "deal-1") ??
      options[0] ??
      records[0] ??
      deals[0];
    if (!chosen || !history?.tourEnabled) return;
    pauseTour(false);
    follow(chosen.id);
    close();
    if (
      ["accounts", "calendar", "followups"].includes(mode) ||
      (mode === "overview" && !dashboard(config).includes("deals"))
    )
      go("table");
    else scrollToView();
  }

  const config = part.settings.sales ?? starter;
  const filterVersion = useContext(AppFilters)[part.id] ?? 0;
  const sync = (v: State) =>
    filterVersion === (v.filterVersion ?? 0) ? v : { ...v, filterVersion, filters: empty, pages: {} };
  const state = sync(saved);
  const patch = (changes: Partial<State>) =>
    remember((v) => {
      const next = { ...sync(v), ...changes };
      if (next.filters.selectedOnly && !next.selected?.length)
        next.filters = { ...next.filters, selectedOnly: undefined };
      return next;
    });
  const { draft } = state;
  const latest = draft?.base && deals.find((d) => d.id === draft.base?.id);
  const outdated = !!draft?.base && JSON.stringify(draft.base) !== JSON.stringify(latest);
  function recoverDraft() {
    if (!draft || !outdated) return;
    if (!latest) {
      patch({ draft: { ...draft, base: undefined, dirty: true } });
      warn("The original deal was removed. Review the draft before creating a new deal.");
      return;
    }
    const result = updateDraft(draft, latest);
    patch({ draft: result.draft });
    warn(
      result.conflicts.length
        ? "Review before saving. Your draft takes precedence for " + result.conflicts.join(", ") + "."
        : "Draft combined with the latest record. Review before saving.",
    );
  }
  const rawFilter =
    state.filters.status && !stageFor(state.filters.status, config)
      ? { ...state.filters, status: undefined }
      : state.filters;
  const filter =
    rawFilter.owner && !team.includes(rawFilter.owner) ? { ...rawFilter, owner: undefined } : rawFilter;
  const slice = filter.slice;
  const sliceField = slice?.key === "range" ? slice.metric : slice?.key;
  const orphaned =
    (slice?.key === "owner" && !team.includes(slice.name)) ||
    ((slice?.key === "stage" || slice?.key === "pipelineStep") && !stageFor(slice.name, config)) ||
    [sliceField, slice && "measure" in slice ? slice.measure : null].some(
      (key) => isFieldKey(key) && !config.fields?.some((f) => f.key === key),
    );
  const chart = chartFor(config, slice?.source === "home");
  const changedRange =
    slice?.key === "range" && (chart.plot !== "histogram" || slice.metric !== (chart.metric ?? "amount"));
  const filters = orphaned || changedRange ? { ...filter, slice: undefined } : filter;
  const selected = state.selected ?? [];
  const { data, records, highlights } = filterDeals(deals, config, filters, selected, today);
  const setFilters = (next: Filters) => patch({ filters: next, pages: {} });
  function updateFilters(next: Partial<Filters>) {
    setFilters({ ...filters, ...next });
  }
  const update = (fields: Partial<Sales>, goto: SalesMode = mode) =>
    showMode?.(part.id, goto, { sales: fields });

  function applyQuery(fields: Partial<Sales> = {}, goto: SalesMode = mode) {
    showMode?.(part.id, goto, { sales: fields, filterChange: true });
    scrollToView();
  }
  const pins = state.pins ?? [];
  function pin(name: string) {
    patch({ pins: pinView(pins, name, mode, config, filters) });
  }
  function getPin(name: string) {
    const item = findPin(pins, name);
    if (!item) throw new FluidError("No pinned view with that name in this session.");
    return item;
  }
  function unpin(name: string) {
    const item = getPin(name);
    patch({ pins: pins.filter((v) => v !== item) });
    warn("");
  }
  function recall(name: string) {
    const item = getPin(name);
    const settings = layoutForPin(item, config);
    if (
      (item.filters.owner && !team.includes(item.filters.owner)) ||
      (item.filters.slice?.key === "owner" && !team.includes(item.filters.slice.name))
    )
      throw new FluidError("Restore this owner before opening their view.");
    if (item.filters.selectedOnly && !selected.length)
      throw new FluidError("Select one or more deals to use this view.");
    applyQuery(settings, item.mode);
    setFilters(structuredClone(item.filters));
    scrollToView();
  }

  function go(next: SalesMode) {
    if (next !== mode) showMode?.(part.id, next);
    scrollToView();
  }
  function reset() {
    setFilters(empty);
    applyQuery({ scope: config.role === "rep" ? "mine-open" : undefined });
  }
  const defaultSource = mode === "forecast" ? "chart" : "home";
  function selectSlice(next: Slice, source: SliceSource = defaultSource) {
    const current = filters.slice;
    const same =
      current &&
      current.source === source &&
      current.key === next.key &&
      current.name === next.name &&
      !!current.won === !!next.won;
    updateFilters({ slice: same ? undefined : { ...next, source } });
  }
  // A page number belongs to a specific ordering. A prompt and a header
  // click must both reveal the start of the newly ranked list.
  function pagination(total: number, step: number, order: string) {
    const key = order + "/" + step;
    const prior = state.pages?.[mode];
    const row = focusDeal && mode !== "accounts" ? records.findIndex((d) => d.id === focusDeal.id) : -1;
    const initial = prior?.key === key ? Math.min(prior.index, Math.max(0, Math.ceil(total / step) - 1)) : 0;
    const index = row < 0 ? initial : Math.floor(row / step);
    return {
      total,
      step,
      index,
      onChange: (n: number) => patch({ pages: { ...state.pages, [mode]: { index: n, key } } }),
    };
  }
  function sort(by: SortKey) {
    const prior = config.order;
    const desc =
      prior?.by === by
        ? !prior.desc
        : ["amount", "weighted", "probability", "commission", "profit", "cost", "margin"].includes(by);
    update({ order: { by, desc } });
  }
  function commit(
    next: Deal[],
    note: string,
    nextId = book.nextId,
    editing?: string,
    members = team,
    affected?: string,
  ) {
    const time = Date.now();
    const past = memory?.past ?? [];
    const point = past.at(-1);
    // Successive keystrokes in an inline field form one edit. Never cross
    // a later design change, a different record or an undo/redo boundary.
    const extend =
      editing &&
      point &&
      history?.last === point.stamp &&
      point.editing === editing &&
      time - point.time < 1200 &&
      !memory?.future.length;
    const checkpoint = extend ? { ...point, time } : { book, stamp: crypto.randomUUID(), editing, time };
    save({
      current: { deals: next, nextId, team: members },
      past: [...(extend ? past.slice(0, -1) : past.slice(-19)), checkpoint],
      future: [],
      affected,
      role: config.role,
      note,
    });
    if (!extend) history?.notify(part.id, checkpoint.stamp, "commit");
    warn("");
  }
  function changeTeam(name: string, remove = false) {
    const members = remove ? removeMember(team, name, deals, draft?.value) : addMember(team, name);
    commit(
      deals,
      remove ? "Removed a sample team member." : "Added " + members.at(-1) + " to the sales team.",
      book.nextId,
      undefined,
      members,
    );
  }
  function restore(direction: "undo" | "redo", stamp?: string) {
    const redo = direction === "redo";
    const point = (redo ? memory?.future : memory?.past)?.at(-1);
    if (!memory || !point || (stamp && point.stamp !== stamp))
      throw new FluidError("There’s no matching record change to " + direction + ".");
    // Undo cannot lower the monotonically increasing identity counter.
    const current = { ...point.book, nextId: book.nextId };
    const back = { stamp: point.stamp, book, time: 0 };
    save({
      current,
      past: redo ? [...memory.past.slice(-19), back] : memory.past.slice(0, -1),
      future: redo ? memory.future.slice(0, -1) : [...memory.future.slice(-19), back],
      role: config.role,
      note: redo ? "Record change redone." : "Record change undone.",
    });
    const visible = new Set(current.deals.map((d) => d.id));
    patch({ selected: selected.filter((id) => visible.has(id)), pages: {} });
    history?.notify(part.id, point.stamp, direction);
    warn("");
  }
  const undo = () => restore("undo");
  function replace(next: Deal, note: string, editing?: string) {
    commit(
      deals.map((d) => (d.id === next.id ? next : d)),
      note,
      book.nextId,
      editing,
      team,
      next.id,
    );
  }
  function append(next: Deal) {
    commit([next, ...deals], "Added " + next.company + ".", book.nextId + 1, undefined, team, next.id);
    patch({ pages: {} });
  }
  function move(d: Deal, key: NonNullable<Sales["group"]>, name: string) {
    patch({ lane: { key, name } });
    if (key === "stage") {
      const stage = stageFor(name, config);
      if (stage && stage.id !== stageId(d, config))
        replace(moveTo(d, stage.id, config, today), d.company + " moved to " + stage.label + ".");
      return;
    }
    const next = isFieldKey(key)
      ? {
          ...d,
          values: {
            ...d.values,
            [key]:
              config.fields?.find((f) => f.key === key)?.type === "checkbox"
                ? name.toLowerCase()
                : name === "Unset"
                  ? ""
                  : name,
          },
        }
      : { ...d, [key]: name };
    replace(next, d.company + " moved to " + name + ".");
  }
  function dialog(value: Panel | null) {
    showPanel(value);
    warn("");
  }
  function edit(deal?: Deal, values: Partial<Deal> = {}) {
    if (draft?.dirty && deal?.id !== draft.base?.id) {
      warn("Save or discard your draft before opening another deal.");
      showPanel("deal");
      return;
    }
    if (!draft?.dirty) {
      const id = "deal-" + book.nextId;
      const next = deal ?? { ...newOpportunity(id, today, config), ...values, id };
      patch({ draft: makeDraft(next, !deal) });
    }
    dialog("deal");
  }
  function removeDraft() {
    const base = draft?.base;
    if (
      !base ||
      draft.dirty ||
      JSON.stringify(deals.find((d) => d.id === base.id)) !== JSON.stringify(base)
    ) {
      warn("The deal changed. Reopen it before removing it.");
      return;
    }
    commit(
      deals.filter((d) => d.id !== base.id),
      "Removed " + base.company + " · " + base.title + ".",
    );
    patch({ draft: undefined, selected: selected.filter((id) => id !== base.id) });
    dialog(null);
  }
  function saveDraft() {
    if (!draft) return;
    const { value, base } = draft;
    if (!value.company.trim() || !value.title.trim()) {
      warn("Enter a company and a deal name.");
      return;
    }
    if (outdated) {
      warn(
        "This record changed while the draft was open. Review the draft against the latest record before saving.",
      );
      return;
    }
    try {
      const next = {
        ...value,
        company: value.company.trim(),
        title: value.title.trim(),
        amount: cents(draft.amount),
        cost: cents(draft.cost || "0"),
      };
      if (!team.includes(next.owner)) {
        warn("This person is no longer on the team. Choose an owner before saving.");
        return;
      }
      if (!live(next) && next.close > today) {
        warn("Use today or an earlier date to book a closed deal.");
        return;
      }
      if (!next.next.trim()) {
        next.next = "";
        next.completed = false;
        next.due = "";
      }
      if (base) replace(next, "Saved " + next.company + ".");
      else append({ ...next, id: "deal-" + book.nextId });
      patch({ draft: undefined });
      dialog(null);
    } catch (e) {
      warn(e instanceof FluidError ? e.message : "Check the amount and costs.");
    }
  }
  function account(company: string) {
    patch({ account: company });
    dialog("account");
  }
  function close() {
    setChoice(undefined);
    if ((panel === "deal" || panel === "confirm" || panel === "outcome") && !draft?.dirty)
      patch({ draft: undefined });
    dialog(null);
  }
  function exportRows(rows: Deal[]) {
    if (!rows.length) return;
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv(rows, config)], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "relay-deals-" + today + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function query(action: SalesQuery) {
    const goal = action.goal ? numberFromWords(action.goal) : undefined;
    if (goal != null && (!Number.isInteger(goal) || goal < 1 || goal > 1e9))
      throw new FluidError("Set a sales goal between $1 and $1 billion.");
    setFilters(action.filters);
    const range =
      action.filters.eventPeriod ?? (action.mode === "calendar" ? action.filters.range : undefined);
    if (range) {
      const events = deals
        .filter((d) => matches(d, { ...config, scope: action.scope }, action.filters, today))
        .flatMap((d) => (d.next && !action.filters.range ? [d.close, d.due] : [d.close]))
        .filter((day) => inPeriod(day, range, today))
        .sort();
      const direction = range.startsWith("next") ? 1 : range.startsWith("last") ? -1 : 0;
      const fallback = !direction
        ? today
        : range.endsWith("week")
          ? offsetDay(today, direction * 7)
          : dateInMonth(today, direction);
      patch({ calendarDay: events.find((day) => day >= today) ?? events[0] ?? fallback });
    }
    applyQuery(
      {
        ...(action.scope ? { scope: action.scope } : {}),
        ...(goal ? { goal } : {}),
        ...(range ? { calendar: action.filters.range ? "close" : "all" } : {}),
        ...(action.accountOrder ? { accountOrder: action.accountOrder } : {}),
        ...(action.calendar ? { calendar: action.calendar } : {}),
        ...action.chart,
        ...(action.measure ? { metric: action.measure, dimension: "month", plot: "bars" } : {}),
      },
      action.mode,
    );
  }
  function simulate({ chance, discount }: ScenarioRequest, target?: Deal) {
    if (discount > 100 || (chance != null && chance > 100))
      throw new FluidError("Enter a probability and discount from 0% to 100%.");
    if (target && !records.some((d) => d.id === target.id))
      throw new FluidError("That deal is outside this view. Clear filters before trying it.");
    close();
    updateFilters({ question: undefined, scenario: { target: target?.id, chance, discount } });
    applyQuery({}, "table");
  }
  function reviewDiscount(d: Deal, discount: number) {
    const action = { type: "reprice", company: d.company, lower: true, amount: discount + "%" } as const;
    setChoice({ action, candidates: [d], newAmount: adjustedPrice(d.amount, action), fromScenario: true });
    dialog("resolve");
  }
  function ask(prompt: string) {
    const scenario = simulationRequest(prompt);
    if (scenario) return simulate(scenario);
    const request = queryFor(prompt.trim().replace(/[.?!]+$/, ""), config, team);
    if (!request) return;
    close();
    query(request);
  }
  function run(action: SalesAction, match?: Deal) {
    // Choose the deal locally. Keep subsequent confirmation, record undo and
    // draft checks on the same paths as a fully specified request.
    if (!match && "company" in action && action.type !== "add" && action.company) {
      const found = targets(
        action.type === "simulate" ? deals.filter(live) : deals,
        action.company,
        action.type === "update" && action.reopen,
      );
      if (found.length > 1) {
        setChoice({ action, candidates: found });
        dialog("resolve");
        return;
      }
      match = found[0];
    }
    function target() {
      if (!match) throw new FluidError("Choose a deal first.");
      return match;
    }
    const fail = (message: string): never => {
      throw new FluidError(message);
    };
    switch (action.type) {
      case "unsupported":
        return fail(action.message);
      case "simulate":
        return simulate(action, match);
      case "reprice": {
        const d = target();
        setChoice({ action, candidates: [d], newAmount: adjustedPrice(d.amount, action) });
        dialog("resolve");
        return;
      }
      case "quantity":
        setChoice({ action, candidates: [target()] });
        dialog("resolve");
        return;
      case "flagged": {
        const draftConfig = { ...config };
        if (action.rule && !highlightChange(draftConfig, action.rule, numberFromWords))
          return fail("Try “Flag deals over $40k and show only flagged”.");
        if (!draftConfig.highlight && action.only)
          return fail("Set a highlight first. Try “Flag stale deals”.");
        updateFilters({ flagged: action.only, slice: undefined });
        applyQuery(action.rule ? { highlight: draftConfig.highlight } : {}, "table");
        return;
      }
      case "month": {
        const first = requestedCloseDay(
          action.month + " 1" + (action.year ? " " + action.year : ""),
          today.slice(0, 8) + "01",
        );
        if (!first) return fail("Choose a valid month and year.");
        patch({ calendarDay: first });
        if (filters.eventPeriod || filters.range) updateFilters({ eventPeriod: undefined, range: undefined });
        applyQuery({}, "calendar");
        return;
      }
      case "selectAll":
        if (!records.length) return fail("No matching deals. Clear your filters to see more.");
        patch({ selected: [...new Set([...selected, ...records.map((d) => d.id)])] });
        go("table");
        return;
      case "stages":
      case "dashboard":
      case "roles":
      case "team":
        dialog(action.type);
        return;
      case "outcome": {
        const record = target();
        if (draft?.dirty) return fail("Save or discard your draft before closing a deal.");
        edit(record);
        dialog("outcome");
        return;
      }
      case "assignGroup": {
        const scope = { ...config, scope: action.scope };
        const source =
          action.group === "visible"
            ? records
            : action.group === "selected"
              ? deals.filter((d) => selected.includes(d.id))
              : deals;
        const candidates = source.filter((d) => matches(d, scope, action.filters, today));
        const limit = action.filters.top;
        if (limit && candidates.length > limit) {
          candidates.sort((a, b) => b.amount - a.amount);
          if (candidates[limit - 1].amount === candidates[limit].amount)
            return fail("Several deals have the same value. Select the ones to reassign in the deals table.");
          candidates.length = limit;
        }
        if (!candidates.length)
          return fail(
            action.group === "selected"
              ? "Select deals before reassigning them."
              : "No deals match that assignment.",
          );
        setChoice({ action, candidates });
        dialog("assignGroup");
        return;
      }
      case "addMember":
        changeTeam(action.name);
        return;
      case "removeMember":
        changeTeam(action.name, true);
        return;
      case "pins":
        dialog("pins");
        return;
      case "pin":
        pin(action.name);
        return;
      case "unpin":
        unpin(action.name);
        return;
      case "recall":
        recall(action.name);
        return;
      case "new":
        edit();
        return;
      case "filters":
        dialog("filters");
        return;
      case "duplicate": {
        const original = target();
        if (draft?.dirty) return fail("Save or discard the current draft before making a copy.");
        edit(undefined, { ...original, title: (original.title + " copy").slice(0, 88) });
        return;
      }
      case "complete": {
        const row = target();
        if (!row.next || row.completed) return fail("This deal has no pending follow-up.");
        replace({ ...row, completed: true }, "Completed the follow-up for " + row.company + ".");
        return;
      }
      case "tour":
        if (!history?.tourEnabled) return fail("Open the standalone CRM to take a tour.");
        if (!deals.length) return fail("Add a deal first.");
        startTour();
        return;
      case "endTour":
        endTour();
        return;
      case "help":
        dialog("ideas");
        return;
      case "export":
        if (!records.length)
          return fail("There are no deals to export. Clear filters or choose another view.");
        exportRows(records);
        return;
      case "resume":
        if (!draft?.dirty) return fail("There’s no unfinished draft.");
        dialog("deal");
        return;
      case "open": {
        const record = target();
        if (action.remove && draft?.dirty) return fail("Save or discard your draft before removing a deal.");
        edit(record);
        if (action.remove) dialog("confirm");
        return;
      }
      case "note": {
        const record = target();
        const notes = [record.notes, action.text].filter(Boolean).join("\n");
        if (notes.length > 5000) return fail("Keep notes under 5,000 characters.");
        replace({ ...record, notes }, "Added a note to " + record.company + ".");
        return;
      }
      case "followup": {
        if (action.offset > 3650 || (action.text?.length ?? 0) > 140)
          return fail("Use a follow-up of up to 140 characters within ten years.");
        const record = target();
        const next = action.text || record.next || "Follow up with " + record.company;
        replace(
          { ...record, next, due: offsetDay(today, action.offset), completed: false },
          "Scheduled a follow-up for " + record.company + ".",
        );
        go("followups");
        return;
      }
      case "query":
        query(action);
        return;
      case "undo":
      case "redo":
        restore(action.type, action.stamp);
        return;
      case "selected":
        if (!selected.length) return fail("Select deals using the checkboxes in the list first.");
        updateFilters({ selectedOnly: true });
        applyQuery({}, "table");
        return;
      case "deselect":
        patch({ selected: [] });
        return;
      case "clear":
        reset();
        return;
      case "find":
        setFilters({ query: action.value });
        applyQuery({}, "table");
        return;
      case "amount": {
        const bound = cents(action.value);
        const end = action.end ? cents(action.end) : undefined;
        if (end != null && end < bound) return fail("The minimum cannot exceed the maximum.");
        setFilters({
          query: "",
          ...action.filters,
          ...(action.maximum
            ? { max: bound, maxExclusive: action.exclusive }
            : { min: bound, minExclusive: action.exclusive, max: end }),
        });
        if (action.scope || action.filters?.owner) {
          applyQuery({ scope: action.scope ?? "all" }, "table");
          scrollToView();
        } else applyQuery({}, "table");
        return;
      }
      case "invalid":
        return fail("Open the deal to make this change privately.");
      case "add": {
        const company = action.company.trim().replace(/^["“]|["”]$/g, "");
        if (company.length > 64 || !company) return fail("Use a company name up to 64 characters.");
        const amount = action.amount ? cents(action.amount) : 0;
        const stage = action.stage ? stageFor(action.stage, config) : undefined;
        if (action.stage && !stage) return fail("Choose a stage from this pipeline.");
        const fresh = {
          ...newOpportunity("deal-" + book.nextId, today, config, stage),
          title: "New business",
          company,
          amount,
        };
        const owner = action.owner ? ownerFor(action.owner, team) : fresh.owner;
        if (!owner) return fail("Choose an owner from the sales team.");
        const row = { ...fresh, owner };
        if (action.review) {
          if (draft?.dirty) return fail("Save or discard the current draft before adding a deal.");
          edit(undefined, row);
        } else append(row);
        return;
      }
      case "recordField": {
        const d = target();
        const { record, label, summary } = applyRecordField(d, config, action, today, numberFromWords);
        replace(
          record,
          d.company +
            " · " +
            label +
            (action.key === "cost"
              ? " " + money(d.cost) + " → " + money(record.cost)
              : summary
                ? " → " + summary
                : " updated."),
        );
        return;
      }
      case "update": {
        const d = target();
        const name = fieldName(action.value);
        if (action.field === "company") {
          if (!name || name.length > 64) return fail("Use a company name up to 64 characters.");
          replace(
            { ...d, company: action.value.trim() },
            "Company · " + d.company + " → " + action.value.trim(),
          );
        } else if (action.field === "date") {
          const close = requestedCloseDay(name, today);
          if (!close || (!live(d) && close > today))
            return fail(
              "Use a valid close date such as Jan 15 or YYYY-MM-DD. A closed deal needs an actual booking date.",
            );
          replace({ ...d, close }, d.company + " · Close date " + d.close + " → " + close);
        } else if (action.field === "stage") {
          const stage = stageFor(name, config);
          if (!stage) return fail("Choose a stage from this pipeline.");
          move(d, "stage", stage.id);
        } else if (action.field === "owner") {
          const owner = ownerFor(name, team);
          if (!owner) return fail("Choose an owner from the sales team.");
          move(d, "owner", owner);
        } else if (action.field === "probability") {
          const probability = Number(name.replace(/%$/, ""));
          if (!live(d) || !Number.isInteger(probability) || probability < 0 || probability > 100)
            return fail("Set probability on an open deal to a whole number from 0 to 100.");
          replace(
            { ...d, probability },
            d.company + " · Win probability " + d.probability + "% → " + probability + "%",
          );
        } else {
          const amount = cents(action.value);
          replace({ ...d, amount }, d.company + " · Deal value " + money(d.amount) + " → " + money(amount));
        }
        return;
      }
    }
  }
  function choose(record: Deal, field?: "probability" | "amount", value?: string) {
    if (!choice) return;
    if (!deals.includes(record)) return warn("This deal has changed. Please try again.");
    const { action } = choice;
    try {
      close();
      if (action.type === "reprice" && choice.newAmount !== undefined) {
        const amount = choice.newAmount;
        // The discounted price becomes the actual value. End this simulation
        // so the forecast cannot silently apply the same discount a second time.
        if (choice.fromScenario) updateFilters({ scenario: undefined });
        replace(
          { ...record, amount },
          record.company + " · Deal value " + money(record.amount) + " → " + money(amount),
        );
        return;
      }
      run(
        action.type === "quantity" && field && value
          ? { type: "update", company: record.company, field, value }
          : action,
        record,
      );
    } catch (error) {
      warn(error instanceof FluidError ? error.message : "Try a different deal.");
    }
  }
  useSalesActions(
    part.id,
    run,
    (text) => {
      const words = " " + fieldName(text).replace(/[^\p{L}\d]+/gu, " ") + " ";
      // This only checks unrecognized commands locally. Don't move the names
      // or draft contents into the editor, storage, or the generation request.
      const named = (name: string) => {
        const value = fieldName(name)
          .replace(/[^\p{L}\d]+/gu, " ")
          .trim();
        return value.length > 1 && words.includes(" " + value + " ");
      };
      return (
        pins.some((item) => named(item.name)) ||
        team.some((o) => named(o) || named(o.split(" ")[0])) ||
        (draft &&
          [draft.value.company, draft.value.title, draft.value.contact, draft.value.email].some(named)) ||
        deals.some((row) =>
          [row.company, row.title, row.contact, row.contact.split(" ")[0], row.email].some(named),
        )
      );
    },
    (text, named) => {
      if (
        named &&
        deals.some((d) =>
          [d.company, d.title, d.contact, d.email].some((v) => fieldName(v) === fieldName(text)),
        )
      )
        return { type: "open", company: text };
      return salesAction(text, config, named, team);
    },
    {
      read: (version) => ({
        filters: version === (saved.filterVersion ?? 0) ? saved.filters : empty,
        calendarDay: saved.calendarDay,
      }),
      restore: (restored) => patch({ ...restored, pages: {} }),
    },
  );
  return {
    team,
    changeTeam,
    startTour: history?.tourEnabled && deals.length ? startTour : undefined,
    subject,
    focusDeal,
    tourPaused,
    pauseTour,
    endTour,
    runExample: history?.request,
    applyQuery,
    rememberColumns,
    choice,
    choose,
    ask,
    reviewDiscount,
    part,
    mode,
    today,
    config,
    book,
    deals,
    records,
    data,
    highlights,
    filters,
    slice: filters.slice,
    selected,
    state,
    draft,
    panel,
    warning,
    memory,
    showMode,
    pin,
    pins,
    recall,
    unpin,
    suggest,
    go,
    reset,
    update,
    patch,
    updateFilters,
    selectSlice,
    sort,
    pagination,
    edit,
    account,
    commit,
    replace,
    move,
    saveDraft,
    removeDraft,
    recoverDraft,
    outdated,
    latest,
    undo,
    dialog,
    close,
    warn,
    exportRows,
    dismiss: () => {
      if (memory) save({ ...memory, note: "" });
      warn("");
    },
    discard: () => {
      patch({ draft: undefined });
      dialog(null);
    },
    setDraft: (changes: Partial<Draft>) => {
      if (draft) patch({ draft: { ...draft, ...changes, dirty: true } });
    },
  };
}
export type Controller = ReturnType<typeof useSales>;
export const SalesContext = createContext<Controller | null>(null);
export const useCrm = () => {
  const state = useContext(SalesContext);
  if (!state) throw new Error("A sales view must be inside its workspace.");
  return state;
};
