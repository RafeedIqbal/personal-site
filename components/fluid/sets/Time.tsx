import { useRowFields, useRowIndex, useRowKeys, useRowOrder } from "../RowState";
import { useEffect, useState, type CSSProperties } from "react";
import { AlarmClock, ArrowDown, ArrowUp, Check, Clock3, Minus, Plus, RotateCcw } from "lucide-react";
import type { time } from "@/lib/fluid/sets/time";
import { Bar, Stepper, limit, numeric, usePick } from "../extra/common";
import { collection, duration, Metric, Slider, Select, swap, useScratch, type ViewProps } from "./common";
import Workspace from "./Workspace";
import { days } from "@/lib/fluid/workspace";
import "./Time.css";

const numberList = (part: ViewProps["part"], def = 1) =>
  part.items.map((p) => limit(numeric(p.meta, def), 0, 10000));
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const clock = (n: number) =>
  [Math.floor(n / 60) % 24, Math.floor(n % 60)].map((v) => String(v).padStart(2, "0")).join(":");
const variable = (value: number) => ({ "--value": limit(value) + "%" }) as CSSProperties;

function Dial({ percent, children }: { percent: number; children: React.ReactNode }) {
  return (
    <div className="ft-dial" style={variable(percent)}>
      <div>{children}</div>
    </div>
  );
}
function useElapsed(maximum: number) {
  const [start, setStart] = useState<number | null>(null);
  const [base, remember] = useState(0);
  const [elapsed, change] = useState(0);
  useEffect(() => {
    if (start === null) return;
    const tick = () => {
      const now = Math.floor(base + Math.max(0, (Date.now() - start) / 1000));
      change(Math.min(now, maximum));
      if (now >= maximum) {
        setStart(null);
        remember(maximum);
      }
    };
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [base, start, maximum]);
  return {
    elapsed,
    running: start !== null,
    toggle: () => {
      if (start === null) setStart(Date.now());
      else {
        const precise = Math.min(maximum, base + Math.max(0, (Date.now() - start) / 1000));
        remember(precise);
        change(Math.floor(precise));
        setStart(null);
      }
    },
    reset: (n = 0, run = false) => {
      setStart(run ? Date.now() : null);
      remember(n);
      change(n);
    },
  };
}
function TimerControls({
  timer,
  finished,
  skip,
}: {
  timer: ReturnType<typeof useElapsed>;
  finished: boolean;
  skip?: () => void;
}) {
  return (
    <div className="fa-choices">
      <button type="button" onClick={() => (finished ? timer.reset(0, true) : timer.toggle())}>
        {finished ? "Restart" : timer.running ? "Pause" : timer.elapsed ? "Resume" : "Start"}
      </button>
      {skip && (
        <button type="button" onClick={skip} disabled={finished}>
          Skip
        </button>
      )}
      <button type="button" onClick={() => timer.reset()}>
        <RotateCcw size={15} /> Reset
      </button>
    </div>
  );
}
function Agenda({ part, index }: ViewProps) {
  const spans = numberList(part, 5).map((n) => Math.max(1, Math.round(n * 60)));
  const stops = spans.map((_, i) => sum(spans.slice(0, i + 1)));
  const t = useElapsed(sum(spans));
  const active = stops.findIndex((s) => s > t.elapsed);
  const left = active < 0 ? 0 : stops[active] - t.elapsed;
  const content = <Metric name={part.items[active]?.title ?? "Meeting over"}>{duration(left)}</Metric>;
  const panel = (
    <div className="fa-stack fa-panel">
      {index === 2 ? <Dial percent={(100 * left) / (spans[active] || 1)}>{content}</Dial> : content}
      {index !== 2 && <Bar percent={active < 0 ? 100 : 100 * (1 - left / spans[active])} />}
      <TimerControls
        timer={t}
        finished={active < 0}
        skip={() => t.reset(stops[active], active < stops.length - 1 && t.running)}
      />
    </div>
  );
  return (
    <div className={index === 1 ? "fa-stack" : "fa-rail ft-agenda"}>
      {index !== 0 && panel}
      <ol className={index === 1 ? "fa-columns" : "fa-stack"}>
        {part.items.map((item, i) => (
          <li key={i} className="fa-spread fa-pad" aria-current={active === i ? "step" : undefined}>
            {i + 1}. {item.title}
            <b>{t.elapsed >= stops[i] ? "Done" : duration(spans[i])}</b>
          </li>
        ))}
      </ol>
      {index === 0 && panel}
    </div>
  );
}
function Priority({ part, index }: ViewProps) {
  const [order, reorder] = useRowOrder(
    part,
    "order",
    part.items.map((_, i) => i),
  );
  // Insert each challenger into the already ranked prefix. Comparing only
  // against the current winner would leave the rest of the list unsorted.
  const reset = { ranked: 1, from: 0, to: 1 };
  const [duel, round] = useState(reset);
  const ord = order
    .filter((i) => part.items[i])
    .concat(part.items.map((_, i) => i).filter((i) => !order.includes(i)));
  const mid = Math.floor((duel.from + duel.to) / 2);
  const [a, b] = [ord[mid], ord[duel.ranked]];
  function compare(challenger: boolean) {
    const from = challenger ? duel.from : mid + 1;
    const to = challenger ? mid : duel.to;
    if (from < to) return round({ ...duel, from, to });
    const ranked = duel.ranked + 1;
    reorder([...ord.slice(0, from), b, ...ord.slice(from, duel.ranked), ...ord.slice(ranked)]);
    round({ ranked, from: 0, to: ranked });
  }
  return (
    <div className="fa-stack">
      {index === 2 && (
        <div className="fa-panel fa-stack">
          {b !== undefined ? (
            <>
              <b>Which matters more?</b>
              <div className="fa-columns">
                {[a, b].map((n) => (
                  <button key={n} className="fd-button" type="button" onClick={() => compare(n === b)}>
                    {part.items[n].title}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="fa-spread">
              First priority · {part.items[ord[0]].title}
              <button className="fa-key" onClick={() => round(reset)}>
                Compare again
              </button>
            </div>
          )}
        </div>
      )}
      <ol className={index === 1 ? "fa-stack ft-ladder" : "fa-stack"}>
        {ord.map((i, k) => (
          <li
            key={i}
            className="fa-spread fa-pad"
            style={
              index === 1
                ? {
                    marginInlineStart: (k / ord.length) * 24 + "%",
                    borderLeft: "6px solid var(--strong)",
                  }
                : undefined
            }
          >
            <span className="fa-symbol">{k + 1}</span>
            <span className="fa-grow">{part.items[i].title}</span>
            <span className="fa-flex">
              {[-1, 1].map((dir) => (
                <button
                  className="fa-key"
                  key={dir}
                  disabled={ord[k + dir] === undefined}
                  aria-label={(dir < 0 ? "Raise " : "Lower ") + part.items[i].title}
                  onClick={() => {
                    reorder(swap(ord, k, k + dir));
                    round(reset);
                  }}
                >
                  {dir < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
function Weekly({ part, index }: ViewProps) {
  const [places, set] = useRowFields<number>(part, "week", {});
  const entries = days.map((day, i) => ({
    day,
    items: part.items
      .map((p, n) => ({ p, n }))
      .filter(
        ({ p, n }) =>
          (places[n] ??
            Math.max(
              0,
              days.findIndex((d) => p.tag?.startsWith(d)),
            )) === i,
      ),
  }));
  return (
    <div className={"ft-week ft-week-" + index}>
      {entries.map(({ day, items }, i) => (
        <div key={day} className="ft-day">
          <strong>{day}</strong>
          {items.length ? (
            items.map(({ p, n }) => (
              <div key={n} className="fa-stack fa-panel">
                <b>
                  {p.meta} {p.title}
                </b>
                <Select
                  options={days}
                  label={"Move " + p.title}
                  value={i}
                  set={(v) => set({ ...places, [n]: v })}
                />
              </div>
            ))
          ) : (
            <small>No events</small>
          )}
        </div>
      ))}
    </div>
  );
}
function Daybook({ part, index }: ViewProps) {
  const [start, begin] = useState(540);
  const [values, update] = useRowFields<number>(part, "spans", {});
  const times = numberList(part, 30).map((n, i) => values[i] ?? limit(n, 5, 240));
  const from = start + sum(times);
  const stops = times.map((n, i) => {
    const a = start + sum(times.slice(0, i));
    return { a, b: a + n, i, n };
  });
  const arc = times
    .map((n, i) => {
      const last = (sum(times.slice(0, i)) / sum(times)) * 100;
      const edge = last + (n / sum(times)) * 100;
      return (
        ["var(--strong)", "var(--wash)", "var(--accent)", "var(--soft)"][i % 4] +
        " " +
        last +
        "% " +
        edge +
        "%"
      );
    })
    .join(", ");
  return (
    <div className="fa-stack">
      <div className="fa-rail">
        <Slider
          name={"Start · " + clock(start)}
          value={start}
          set={begin}
          min={0}
          max={1425}
          step={15}
          unit=" min"
        />
        <b>
          Finish {clock(from)} {from >= 1440 ? "(+" + Math.floor(from / 1440) + "d)" : ""}
        </b>
      </div>
      <div className={index === 1 ? "fa-rail" : "fa-stack"}>
        {index === 1 ? (
          <div className="ft-dial" style={{ background: "conic-gradient(" + arc + ")" }}>
            <div>
              <Metric name="Total minutes">{sum(times)}</Metric>
            </div>
          </div>
        ) : null}
        <div className={index === 2 ? "fa-columns" : "fa-stack"}>
          {stops.map(({ a, b, i, n }) => (
            <div key={i} className={index === 2 ? "fa-panel" : "ft-slot"}>
              <span>
                {clock(a)} – {clock(b)}
              </span>
              <Slider
                name={part.items[i].title}
                min={5}
                max={240}
                step={5}
                unit=" min"
                value={n}
                set={(m) => update({ ...values, [i]: m })}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
function Timesheet({ part, index }: ViewProps) {
  const [hours, record] = useRowFields<number>(part, "hours", { 0: 3, 1: 5, 2: 2 });
  const values = part.items.map((_, i) => hours[i] ?? 0);
  const total = sum(values);
  const [project, set] = useRowIndex(0);
  return (
    <div className="fa-stack">
      <div className="fa-spread">
        <Metric name="Logged hours">{total}</Metric>
        {index === 1 && (
          <Select label="Project" options={part.items.map((p) => p.title)} value={project} set={set} />
        )}
      </div>
      <div className={index === 2 ? "fa-columns" : "fa-list"}>
        {part.items.map(({ title }, i) =>
          index === 1 && project % values.length !== i ? null : (
            <div className="fa-spread" key={i}>
              <b>{title}</b>
              {index === 2 ? (
                <Dial percent={(values[i] / (total || 1)) * 100}>{values[i]} h</Dial>
              ) : index === 1 ? (
                <Clock3 size={64} />
              ) : (
                <div className="fa-grow">
                  <Bar percent={(100 * values[i]) / Math.max(...values, 1)} />
                </div>
              )}
              <Stepper
                value={values[i]}
                name={title + " hours"}
                onValue={(h) => record({ ...hours, [i]: h })}
              />
            </div>
          ),
        )}
      </div>
    </div>
  );
}
function Meeting({ part, index }: ViewProps) {
  const options = ["10:00", "13:00", "16:00"];
  const keys = useRowKeys();
  const [votes, select] = useScratch<Record<string, boolean>>(part, "votes", () =>
    Object.fromEntries(keys.flatMap((key, i) => options.map((_, j) => [key + "-" + j, (i + j) % 3 !== 0]))),
  );
  const chosen = (i: number, j: number) => votes[keys[i] + "-" + j] ?? false;
  const totals = options.map((_, j) => part.items.filter((p, i) => chosen(i, j)).length);
  const best = Math.max(...totals);
  const choice = (i: number, j: number, caption: string) => (
    <button
      key={i + "-" + j}
      className="fa-key"
      aria-label={part.items[i].title + " at " + options[j]}
      aria-pressed={chosen(i, j)}
      onClick={() => select({ ...votes, [keys[i] + "-" + j]: !chosen(i, j) })}
    >
      {chosen(i, j) && <Check size={15} />}
      {caption}
    </button>
  );
  return (
    <div className="fa-stack">
      <b aria-live="polite">
        {best
          ? "Best time · " +
            options.filter((_, i) => totals[i] === best).join(" or ") +
            " · " +
            best +
            " available"
          : "No availability"}
      </b>
      {index === 2 ? (
        <div className="fa-columns">
          {options.map((v, j) => (
            <div className="fa-panel fa-stack" key={j}>
              <h3>{v}</h3>
              {part.items.map((p, i) => choice(i, j, p.title))}
            </div>
          ))}
        </div>
      ) : (
        <div className="fa-list">
          {part.items.map((p, i) => (
            <div className="fa-spread" key={i}>
              {p.title}
              <div className="fa-choices">{options.map((v, j) => choice(i, j, v))}</div>
            </div>
          ))}
        </div>
      )}
      {index !== 2 && (
        <div className={index === 1 ? "fa-columns" : "fa-flex"}>
          {options.map((v, j) => (
            <div key={v} className={index === 1 ? "fa-panel" : "fa-grow"}>
              {v} · {totals[j]}{" "}
              {index === 1 ? (
                <Dial percent={(100 * totals[j]) / part.items.length}>{totals[j]} votes</Dial>
              ) : (
                <Bar percent={(100 * totals[j]) / part.items.length} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
function Zones({ part, index }: ViewProps) {
  const [at, change] = useState(690);
  return (
    <div className="fa-stack">
      <Slider name={"UTC " + clock(at)} value={at} set={change} min={0} step={15} max={1425} unit=" min" />
      <div className={index === 1 ? "fa-columns" : "fa-list"}>
        {part.items.map((p, i) => {
          const t = at + Math.round(limit(numeric(p.meta), -12, 14) * 60);
          const minutes = (t + 1440) % 1440;
          const time = clock(minutes) + (t < 0 ? " −1d" : t >= 1440 ? " +1d" : "");
          return (
            <div key={i} className={index === 1 ? "fa-stack fa-panel" : "fa-spread"}>
              <b>{p.title}</b>
              {index === 1 ? (
                <div className="ft-face">
                  <i style={{ transform: "rotate(" + minutes / 2 + "deg)" }} />
                  <i style={{ transform: "rotate(" + minutes * 6 + "deg)" }} />
                </div>
              ) : (
                <div className="ft-zone" style={variable(minutes / 14.4)} data-ladder={index === 2}>
                  <i />
                </div>
              )}
              <span>{time}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function DateGap({ index }: ViewProps) {
  const [a, from] = useState("2027-06-01"),
    [b, to] = useState("2027-06-23");
  const x = Date.parse(a),
    y = Date.parse(b);
  const valid = Number.isFinite(x + y);
  const d = Math.abs(x - y) / 86400000;
  let weekdays = Math.floor(d / 7) * 5;
  for (let i = 0; i < d % 7; i++) if ((new Date(Math.min(x, y)).getUTCDay() + i + 6) % 7 < 5) weekdays++;
  return (
    <div className="fa-stack">
      <div className="fa-columns">
        <label>
          From
          <input type="date" value={a} onChange={(e) => from(e.currentTarget.value)} />
        </label>
        <label>
          To
          <input type="date" value={b} onChange={(e) => to(e.currentTarget.value)} />
        </label>
      </div>
      {valid ? (
        <div className={index === 0 ? "fa-rail" : "fa-panel fa-stack"}>
          {index === 0 ? (
            <div className="ft-squares" aria-hidden>
              {Array.from({ length: Math.min(d, 42) }, (_, n) => (
                <i key={n} data-day={(new Date(Math.min(x, y)).getUTCDay() + n + 6) % 7 < 5} />
              ))}
            </div>
          ) : index === 2 ? (
            <div className="ft-ruler" aria-hidden>
              <i style={{ width: (Math.min(d, 60) / 60) * 100 + "%" }} />
            </div>
          ) : null}
          <div className="fa-flex" aria-live="polite">
            <Metric name="Days apart">{d}</Metric>
            <Metric name="Weekdays">{weekdays}</Metric>
          </div>
        </div>
      ) : (
        <span>Enter two dates.</span>
      )}
      <small>Includes the earlier date and excludes the later one.</small>
    </div>
  );
}

function Intervals({ index }: ViewProps) {
  const [work, setWork] = useState(30),
    [rest, setRest] = useState(15),
    [sets, change] = useState(4);
  const length = work + rest;
  const t = useElapsed(sets * length - rest);
  const progress = t.elapsed % length;
  const current = Math.floor(t.elapsed / length);
  const finished = t.elapsed >= sets * length - rest;
  const active = progress < work;
  const remaining = finished ? 0 : (active ? work : length) - progress;
  const main = (
    <Metric
      name={finished ? "Finished" : (active ? "Work" : "Rest") + " · Round " + (current + 1) + " of " + sets}
    >
      {duration(remaining)}
    </Metric>
  );
  return (
    <div className="fa-rail">
      <div className="fa-panel fa-stack">
        {index === 0 ? (
          <Dial percent={(remaining / (active ? work : rest)) * 100}>{main}</Dial>
        ) : (
          <>
            {index === 2 && <AlarmClock size={68} />}
            {main}
            {index === 1 && (
              <div className="fa-flex">
                {Array.from({ length: sets }, (_, n) => (
                  <span key={n} className="fa-symbol">
                    {n < current || finished ? <Check size={17} /> : n + 1}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
        <TimerControls
          timer={t}
          finished={finished}
          skip={() =>
            t.reset(t.elapsed + remaining, t.running && t.elapsed + remaining < sets * length - rest)
          }
        />
      </div>
      <div className="fa-stack">
        <Slider
          name="Work"
          min={5}
          max={180}
          step={5}
          value={work}
          unit="s"
          set={(n) => {
            setWork(n);
            t.reset();
          }}
        />
        <Slider
          name="Rest"
          min={5}
          max={60}
          step={5}
          value={rest}
          unit="s"
          set={(n) => {
            setRest(n);
            t.reset();
          }}
        />
        <Slider
          name="Rounds"
          min={1}
          max={12}
          value={sets}
          set={(n) => {
            change(n);
            t.reset();
          }}
        />
      </div>
    </div>
  );
}
function Hourglass({ index }: ViewProps) {
  const [max, set] = useState(60),
    t = useElapsed(max);
  const remaining = Math.max(max - t.elapsed, 0);
  const share = remaining / max;
  const spiral = Array.from({ length: 251 }, (_, i) => {
    const a = i / 8.5;
    return [100 + Math.sin(a) * (i * 0.36 + 4), 100 - Math.cos(a) * (i * 0.36 + 4)].join(",");
  }).join(" ");
  return (
    <div className="fa-rail">
      {index === 2 ? (
        <svg viewBox="0 0 200 200" className="ft-glass" aria-hidden>
          <polyline points={spiral} stroke="var(--rule)" fill="none" strokeWidth="9" />
          <polyline
            points={spiral}
            stroke="var(--strong)"
            fill="none"
            strokeWidth="9"
            pathLength={1}
            strokeDasharray={share + " 1"}
          />
        </svg>
      ) : (
        <div className="ft-glass" data-sand={index === 0} aria-hidden>
          <i style={{ height: (index === 0 ? 50 : 100) * share + "%" }} />
          {index === 0 && <i style={{ height: 50 * (1 - share) + "%" }} />}
        </div>
      )}
      <div className="fa-stack">
        <Metric name={remaining ? "Time left" : "Time’s up"}>{duration(remaining)}</Metric>
        <TimerControls timer={t} finished={!remaining} />
        <Slider
          name="Duration"
          min={10}
          max={600}
          step={5}
          value={max}
          unit="s"
          set={(n) => {
            set(n);
            t.reset();
          }}
        />
      </div>
    </div>
  );
}
function Counters({ part, index }: ViewProps) {
  const [counts, set] = useRowFields<number>(part, "tallies", {});
  const total = sum(part.items.map((_, i) => counts[i] ?? 0));
  return (
    <div className="fa-stack">
      <div className={index === 0 ? "fa-columns" : index === 1 ? "fa-list" : "ft-race"}>
        {part.items
          .map(({ title }, i) => ({ title, i, n: counts[i] ?? 0 }))
          .sort((a, b) => (index === 2 ? b.n - a.n : a.i - b.i))
          .map(({ title, i, n }, rank) => {
            return (
              <div className={index === 0 ? "fa-panel fa-stack" : "fa-spread"} key={i}>
                {index === 2 && (
                  <span className="fa-symbol" aria-label={"Rank " + (rank + 1)}>
                    {rank + 1}
                  </span>
                )}
                <b>{title}</b>
                {index === 2 ? (
                  <div className="fa-grow">
                    <Bar percent={(100 * n) / Math.max(1, total)} />
                  </div>
                ) : null}
                <div className="fa-flex">
                  <button
                    className="fa-key"
                    aria-label={"Subtract from " + title}
                    disabled={n === 0}
                    onClick={() => set({ ...counts, [i]: n - 1 })}
                  >
                    <Minus size={17} />
                  </button>
                  <output className="fx-number">{n}</output>
                  <button
                    className="fa-key"
                    aria-label={"Add to " + title}
                    onClick={() => set({ ...counts, [i]: n + 1 })}
                  >
                    <Plus size={17} />
                  </button>
                </div>
              </div>
            );
          })}
      </div>
      <div className="fa-spread">
        <b>Total {total}</b>
        <button className="fa-key" disabled={!total} onClick={() => set({})}>
          Reset all
        </button>
      </div>
    </div>
  );
}
function Goals({ part, index }: ViewProps) {
  const [done, set] = useRowFields<number>(part, "progress", {});
  return (
    <div className={index === 1 ? "fa-columns" : "fa-stack"}>
      {part.items.map((p, i) => {
        const target = Math.round(limit(numeric(p.meta, 10), 1, 1000));
        const value = limit(done[i] ?? Math.round(target / (i + 2)), 0, target);
        const n = (value / target) * 100;
        return (
          <div key={i} className="fa-panel fa-stack">
            <div className="fa-spread">
              <b>{p.title}</b>
              <Stepper value={value} max={target} name={p.title} onValue={(x) => set({ ...done, [i]: x })} />
            </div>
            {index === 1 ? (
              <Dial percent={n}>
                {value} / {target}
              </Dial>
            ) : (
              <>
                {index === 0 ? (
                  <Bar percent={n} />
                ) : (
                  <div className="ft-scale">
                    {Array.from({ length: 10 }, (_, k) => (
                      <i data-filled={k * 10 < n} key={k} style={{ height: (k + 1) * 5 + "px" }} />
                    ))}
                  </div>
                )}
                <span>
                  {target - value || "None"} remaining of {target}
                </span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Routine({ part, index }: ViewProps) {
  const [completed, complete] = useRowOrder(part, "finished", []);
  const [order, reorder] = useRowOrder(
    part,
    "sequence",
    part.items.map((_, i) => i),
  );
  const list = [...new Set([...order, ...part.items.map((_, i) => i)])].filter((i) => part.items[i]);
  const next = list.find((i) => !completed.includes(i));
  return (
    <div className="fa-stack">
      <Bar percent={(100 * list.filter((i) => completed.includes(i)).length) / list.length} />
      <div className={index === 2 ? "fa-columns" : "fa-stack"}>
        {list.map((i, n) =>
          index === 1 && next !== i ? null : (
            <div className={next === i ? "fa-panel" : "fa-pad"} key={i}>
              <div className="fa-spread">
                <div className="fa-grow">
                  <strong>
                    {n + 1}. {part.items[i].title}
                  </strong>
                  <p>{part.items[i].text}</p>
                </div>
                <div className="fa-choices">
                  <button
                    disabled={n === 0}
                    aria-label={"Move earlier " + part.items[i].title}
                    onClick={() => reorder(swap(list, n, n - 1))}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    disabled={n === list.length - 1}
                    aria-label={"Move later " + part.items[i].title}
                    onClick={() => reorder(swap(list, n, n + 1))}
                  >
                    <ArrowDown size={16} />
                  </button>
                  <button
                    aria-pressed={completed.includes(i)}
                    onClick={() =>
                      complete(completed.includes(i) ? completed.filter((v) => v !== i) : [...completed, i])
                    }
                  >
                    {completed.includes(i) ? "Undo" : "Complete"}
                  </button>
                </div>
              </div>
            </div>
          ),
        )}
      </div>
      <div className="fa-spread">
        <b>
          {next === undefined
            ? "Routine complete"
            : list.filter((i) => !completed.includes(i)).length + " steps left"}
        </b>
        <button className="fa-key" onClick={() => complete([])}>
          Start over
        </button>
      </div>
    </div>
  );
}
function Rotation({ part, index }: ViewProps) {
  const pick = usePick(part.items.length);
  const [week, set] = useState(0);
  const offset = (week * 7 + pick.active) % part.items.length;
  return (
    <div className="fa-stack">
      <div className="fa-spread">
        <b>Week {week + 1}</b>
        <div className="fa-choices">
          <button disabled={!week} onClick={() => set(week - 1)}>
            Earlier
          </button>
          <button onClick={() => set(week + 1)}>Later</button>
          <button onClick={() => pick.step(1)}>Rotate names</button>
        </div>
      </div>
      <div className={"ft-roster ft-roster-" + index}>
        {days.map((day, i) => (
          <div key={day} className="fa-panel" style={{ "--spot": i } as CSSProperties}>
            <small>{day}</small>
            <b>{part.items[(offset + i) % part.items.length].title}</b>
          </div>
        ))}
      </div>
    </div>
  );
}
function TimeBudget({ part, index }: ViewProps) {
  const base = numberList(part, 1);
  const [edits, set] = useRowFields<number>(part, "allocations", {});
  const hours = base.map((n, i) => edits[i] ?? Math.floor((n * 24) / Math.max(sum(base), 24)));
  const used = sum(hours);
  return (
    <div className="fa-rail">
      <div className="fa-panel fa-stack">
        <Metric name={used > 24 ? "Over by" : "Hours left"}>{Math.abs(24 - used)}</Metric>
        <div className={"ft-hours ft-hours-" + index} aria-hidden>
          {Array.from({ length: Math.max(24, used) }, (_, i) => {
            const item = hours.findIndex((_, j) => sum(hours.slice(0, j + 1)) > i);
            return (
              <span data-color={item < 0 ? undefined : item % 4} key={i}>
                {item < 0 ? "" : item + 1}
              </span>
            );
          })}
        </div>
      </div>
      <div className="fa-stack">
        {part.items.map((p, i) => (
          <div key={i} className="fa-spread">
            <b>
              {i + 1}. {p.title}
            </b>
            <Stepper
              name={p.title + " hours"}
              value={hours[i]}
              max={Math.max(hours[i], 24 - used + hours[i])}
              onValue={(n) => set({ ...edits, [i]: n })}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export default collection<keyof typeof time>({
  workspace: Workspace,
  stoplist: Agenda,
  priority: Priority,
  weekly: Weekly,
  daybook: Daybook,
  timesheet: Timesheet,
  meeting: Meeting,
  timezones: Zones,
  dategap: DateGap,
  intervals: Intervals,
  hourglass: Hourglass,
  counters: Counters,
  goalboard: Goals,
  routine: Routine,
  rotation: Rotation,
  waterclock: TimeBudget,
});
