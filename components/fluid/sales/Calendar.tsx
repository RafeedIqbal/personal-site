import { inPeriod } from "@/lib/fluid/sales/period";
import { stageLabel, stageId } from "@/lib/fluid/sales/pipeline";
import { useRef, type KeyboardEvent } from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { dateInMonth, offsetDay, type Deal } from "@/lib/fluid/sales/data";
import { money } from "@/lib/fluid/sales/metrics";
import type { Sales } from "@/lib/fluid/sales/schema";
import { useCrm } from "./controller";
import { Choice, CompanyMark } from "./Parts";
import "./calendar.css";

const title = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const dateLabel = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const date = (iso: string) => new Date(iso + "T12:00:00Z");
const name = (day: string) => dateLabel.format(date(day));
type Activity = { record: Deal; task: boolean };

export function SalesCalendar() {
  const { state, patch, today, records, config, edit, update, replace, filters } = useCrm();
  const selected = state.calendarDay ?? today;
  const first = dateInMonth(selected, 0);
  const month = first.slice(0, 7);
  const grid = useRef<HTMLDivElement>(null);
  const mode = config.calendar ?? "all";
  const activities = new Map<string, Activity[]>();
  function add(day: string, record: Deal, task: boolean) {
    if (!day || (filters.eventPeriod && !inPeriod(day, filters.eventPeriod, today))) return;
    const rows = activities.get(day) ?? [];
    rows.push({ record, task });
    activities.set(day, rows);
  }
  for (const row of records) {
    if (mode !== "due") add(row.close, row, false);
    if (mode !== "close" && row.next) add(row.due, row, true);
  }
  const start = (date(first).getUTCDay() + 6) % 7;
  const last = Number(offsetDay(dateInMonth(selected, 1), -1).slice(8));
  const days = Array.from({ length: Math.ceil((start + last) / 7) * 7 }, (_, i) =>
    offsetDay(first, i - start),
  );
  const daily = activities.get(selected) ?? [];
  const upcoming = Array.from(activities.keys())
    .filter((k) => k > selected)
    .sort()[0];
  const current = Array.from(activities)
    .filter(([d]) => d.startsWith(month))
    .flatMap((pair) => pair[1]);
  const close = current.filter((v) => !v.task),
    tasks = current.filter((v) => v.task && !v.record.completed);
  const valid = (day: string) => day >= "1900-01-01" && day <= "9999-12-31";
  function go(day: string, focus = false) {
    if (!valid(day)) return;
    patch({ calendarDay: day });
    if (focus)
      requestAnimationFrame(() =>
        grid.current?.querySelector<HTMLButtonElement>('[data-day="' + day + '"]')?.focus(),
      );
  }
  function onKey(e: KeyboardEvent<HTMLButtonElement>, day: string) {
    const key = e.key;
    let next: string;
    if (key === "ArrowUp" || key === "ArrowDown") next = offsetDay(day, key === "ArrowUp" ? -7 : 7);
    else if (key === "ArrowLeft" || key === "ArrowRight") next = offsetDay(day, key === "ArrowLeft" ? -1 : 1);
    else if (key === "PageDown" || key === "PageUp") next = dateInMonth(day, key === "PageUp" ? -1 : 1);
    else if (key === "Home" || key === "End") next = dateInMonth(day, 0, key === "Home" ? 1 : last);
    else return;
    e.preventDefault();
    go(next, true);
  }
  return (
    <div className="rs-calendar">
      <section className="rs-panel rs-month">
        <div className="rs-panel-head">
          <div className="rs-inline">
            <button
              type="button"
              className="rs-icon"
              aria-label="Previous month"
              disabled={month === "1900-01"}
              onClick={() => go(dateInMonth(selected, -1))}
            >
              <ChevronLeft size={17} />
            </button>
            <h3 aria-live="polite">{title.format(date(first))}</h3>
            <button
              type="button"
              className="rs-icon"
              aria-label="Next month"
              disabled={month === "9999-12"}
              onClick={() => go(dateInMonth(selected, 1))}
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <div className="rs-inline">
            <button type="button" className="rs-btn" onClick={() => go(today)}>
              Today
            </button>
            <Choice
              name="Calendar events"
              options={[
                ["all", "All events"],
                ["close", "Close dates"],
                ["due", "Follow-ups"],
              ]}
              value={mode}
              onChange={(v) => update({ calendar: v as Sales["calendar"] })}
            />
          </div>
        </div>
        <div className="rs-legend">
          {mode !== "due" && (
            <span>
              <i />
              {close.length} close dates · {money(close.reduce((sum, row) => sum + row.record.amount, 0))}
            </span>
          )}
          {mode !== "close" && (
            <span>
              <i data-task />
              {tasks.length} follow-ups left
            </span>
          )}
        </div>
        <div
          ref={grid}
          className="rs-days"
          role="group"
          aria-label="Calendar dates. Use arrow keys to choose a day."
        >
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <span aria-hidden key={d}>
              {d}
            </span>
          ))}
          {days.map((day) => {
            const entries = activities.get(day) ?? [];
            const count = entries.length;
            return (
              <button
                type="button"
                key={day}
                data-day={day}
                disabled={!valid(day)}
                aria-pressed={selected === day}
                aria-current={day === today ? "date" : undefined}
                tabIndex={selected === day ? 0 : -1}
                data-outside={!day.startsWith(month)}
                onKeyDown={(e) => onKey(e, day)}
                onClick={() => go(day)}
              >
                <span className="sr-only">{name(day).replace(/\d+$/, "")}</span>
                <b>{Number(day.slice(-2))}</b>{" "}
                <span className="rs-day-notes">
                  {entries.slice(0, 2).map(({ task, record }) => (
                    <span
                      key={String(task) + record.id}
                      data-task={task}
                      data-complete={task && record.completed}
                    >
                      <i />
                      {record.company}{" "}
                    </span>
                  ))}
                  {count > 2 && <small>+{count - 2}</small>}
                </span>
                <span className="sr-only">{", " + count + (count === 1 ? " event" : " events")}</span>
                <span className="rs-day-dots" aria-hidden>
                  {entries.some((e) => !e.task) && <i />}
                  {entries.some((e) => e.task) && <i data-task />}
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="rs-panel rs-agenda">
        <div className="rs-panel-head">
          <h3 aria-live="polite">
            <CalendarDays size={17} />
            {name(selected)}
          </h3>
          <button
            type="button"
            className="rs-icon"
            aria-label="Add a deal on this date"
            onClick={() =>
              edit(undefined, mode === "due" ? { next: "Follow up", due: selected } : { close: selected })
            }
          >
            <Plus size={17} />
          </button>
        </div>
        {!daily.length && <p>No events on this date.</p>}
        {daily.map(({ record: d, task }) => (
          <div className="rs-event" key={String(task) + d.id}>
            <button type="button" className="rs-name" onClick={() => edit(d)}>
              <CompanyMark name={d.company} />
              <span>
                <b>{d.company}</b>
                <span>
                  {task ? d.next : stageLabel(stageId(d, config), config) + " · " + money(d.amount)}
                </span>
              </span>
            </button>
            {task ? (
              <button
                type="button"
                className="rs-btn"
                aria-pressed={d.completed}
                onClick={() =>
                  replace(
                    { ...d, completed: !d.completed },
                    d.completed ? "Follow-up reopened." : "Follow-up completed.",
                  )
                }
              >
                <Check size={14} />
                {d.completed ? "Completed" : "Mark done"}
              </button>
            ) : (
              <span>Close date</span>
            )}
          </div>
        ))}
        {upcoming && (
          <button className="rs-link" type="button" onClick={() => go(upcoming)}>
            Next event · {name(upcoming)}
            <ChevronRight size={15} />
          </button>
        )}
      </section>
    </div>
  );
}
