import { useRowFields, useRowIndex, useRowKeys, useRowOrder, useRowSet } from "../RowState";
import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Award,
  Check,
  ChevronRight,
  Heart,
  MessageCircle,
  Shuffle,
  X,
} from "lucide-react";
import type { community } from "@/lib/fluid/sets/community";
import { Picture } from "../Collections";
import { Bar, Finder, limit, numeric, Stepper, Switcher, usePick } from "../extra/common";
import { Choices, collection, Metric, Select, shuffle, swap, useScratch, type ViewProps } from "./common";
import "./Community.css";

const names = (p: ViewProps["part"]) => p.items.map((q) => q.title);
const first = (s: string) => Array.from(s)[0]?.toLocaleUpperCase();
function Compose({
  label,
  text,
  write,
  send,
  action = "Add here",
}: {
  label: string;
  text: string;
  write: (s: string) => void;
  send: (s: string) => void;
  action?: string;
}) {
  return (
    <form
      className="fa-flex fc-compose"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) {
          send(text.trim());
          write("");
        }
      }}
    >
      <input
        value={text}
        aria-label={label}
        placeholder={label}
        maxLength={360}
        onChange={(e) => write(e.currentTarget.value)}
      />
      <button className="fd-button" disabled={!text.trim()}>
        {action}
      </button>
    </form>
  );
}
function TownHall({ part, index }: ViewProps) {
  const [local, post] = useScratch<string[]>(part, "questions", []);
  const [q, write] = useScratch(part, "question", "");
  const votes = useRowSet();
  const entries = [...names(part), ...local]
    .map((s, i) => ({ s, i, n: Number(votes.values.includes(i)) }))
    .sort((a, b) => b.n - a.n || b.i - a.i);
  return (
    <div className={"fc-questions fc-questions-" + index + " fa-stack"}>
      <small>Audience preview · Only you can see new questions and votes</small>
      <Compose label="Ask a question" text={q} write={write} send={(s) => post([...local, s])} />
      <div className={index === 0 ? "fa-list" : "fa-columns"}>
        {entries.map(({ s, n, i }) => (
          <div className="fa-spread" key={i}>
            <button
              className="fa-key"
              aria-label={"Upvote " + s + " · " + n + (n === 1 ? " vote" : " votes")}
              aria-pressed={!!n}
              onClick={() => votes.toggle(i)}
            >
              <ArrowUp size={17} />
              {n}
            </button>
            <strong className="fa-grow">{s}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
function Forum({ part, index }: ViewProps) {
  const [posts, post] = useRowFields<string[]>(part, "replies", {});
  const [drafts, write] = useRowFields<string>(part, "pending", {});
  const { active, select } = usePick(part.items.length);
  const topic = part.items[active];
  const body = (
    <div className="fc-thread fa-stack">
      <p>{topic.text}</p>
      {(posts[active] ?? []).map((s, i) => (
        <div key={i} className="fc-reply">
          <b>You</b>
          <p>{s}</p>
        </div>
      ))}
      <Compose
        label="Local reply"
        action="Reply here"
        text={drafts[active] ?? ""}
        write={(s) => write({ ...drafts, [active]: s })}
        send={(s) => post({ ...posts, [active]: [...(posts[active] ?? []), s] })}
      />
    </div>
  );
  return (
    <div className={"fc-forum fc-forum-" + index}>
      <div>
        {part.items.map((p, i) => (
          <div key={i}>
            <button className="fa-spread" aria-pressed={i === active} onClick={() => select(i)}>
              <b>{p.title}</b>
              <span className="fa-flex">
                <MessageCircle size={16} />
                {posts[i]?.length ?? 0}
              </span>
            </button>
            {i === active && index === 0 && body}
          </div>
        ))}
      </div>
      {index !== 0 && body}
    </div>
  );
}
function Bulletin({ part, index }: ViewProps) {
  const [local, post] = useScratch<string[]>(part, "notices", []);
  const [text, set] = useScratch(part, "draft", "");
  const [filter, choose] = useState(0);
  const items = [...local.map((s) => ({ title: "Your notice", tag: "Local", text: s })), ...part.items];
  const topics = ["All", ...new Set(items.map((p) => p.tag || "News"))];
  return (
    <div className={"fc-notices fa-stack fc-notices-" + index}>
      <Choices name="Notices" value={filter} choose={choose} options={topics} />
      <div className={index === 0 ? "fa-columns" : "fa-list"}>
        {items.map((p, i) =>
          !filter || topics[filter] === (p.tag || "News") ? (
            <div key={i}>
              <small>{p.tag}</small>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
              {i < local.length && (
                <button
                  className="fa-key"
                  onClick={() => {
                    post(local.filter((_, j) => i !== j));
                    choose(0);
                  }}
                  aria-label={"Remove notice " + (i + 1)}
                >
                  <X size={15} />
                </button>
              )}
            </div>
          ) : null,
        )}
      </div>
      <Compose
        text={text}
        label="New notice · this session"
        write={set}
        send={(s) => {
          post([s, ...local]);
          choose(0);
        }}
      />
    </div>
  );
}
function Pets({ part, index }: ViewProps) {
  const saved = useRowSet(),
    [group, set] = useState(0);
  const filters = ["All", "Saved", ...new Set(part.items.map((p) => p.tag || "Other"))];
  const list = part.items
    .map((p, i) => ({ p, i }))
    .filter(
      ({ p, i }) =>
        !group || (group === 1 ? saved.values.includes(i) : (p.tag || "Other") === filters[group]),
    );
  const { active, step } = usePick(
    list.length,
    list.map(({ p }) => p),
  );
  return (
    <div className={"fc-pets fa-stack fc-pets-" + index}>
      <Choices name="Animals" value={group} choose={set} options={filters} />
      <div className={index === 0 ? "fa-columns" : "fa-list"}>
        {list.map(({ p, i }, n) =>
          index === 2 && active !== n ? null : (
            <div key={i}>
              {p.image && <Picture image={p.image} />}
              <div>
                <div className="fa-spread">
                  <h3>{p.title}</h3>
                  <button
                    className="fa-key"
                    aria-pressed={saved.values.includes(i)}
                    aria-label={"Save " + p.title}
                    onClick={() => saved.toggle(i)}
                  >
                    <Heart size={18} fill={saved.values.includes(i) ? "currentColor" : "none"} />
                  </button>
                </div>
                <p>{p.text}</p>
              </div>
            </div>
          ),
        )}
        {!list.length && "Use the hearts to make a shortlist."}
      </div>
      {index === 2 && <Switcher name="animal" active={active} size={list.length} step={step} />}
    </div>
  );
}
function Mentors({ part, index }: ViewProps) {
  const topics = [...new Set(part.items.map((p) => p.tag || "General"))];
  const [topic, set] = useState(0);
  const [q, write] = useState("");
  const [shortlist, save] = useRowIndex(null);
  const rows = part.items
    .map((p, i) => ({ p, i }))
    .filter(({ p }) =>
      index === 1
        ? (p.title + " " + p.tag + " " + p.text).toLowerCase().includes(q.toLowerCase())
        : index === 2 || (p.tag || "General") === (topics[topic] ?? topics[0]),
    );
  return (
    <div className={"fc-mentor fc-mentor-" + index + " fa-stack"}>
      {index === 0 ? (
        <>
          <h3>What do you want to learn?</h3>
          <Choices name="Skills" options={topics} value={topic} choose={set} />
        </>
      ) : index === 1 ? (
        <Finder label="mentors" value={q} set={write} />
      ) : null}
      <div className={index === 2 ? "fa-columns" : "fa-list"}>
        {rows.map(({ p, i }) => (
          <div key={i} className="fa-spread">
            <span className="fc-avatar">{first(p.title)}</span>
            <div className="fa-grow">
              <strong>
                {p.title} · {p.tag || "General"}
              </strong>
              <p>{p.text}</p>
            </div>
            <button
              className="fa-key"
              aria-pressed={shortlist === i}
              onClick={() => save(shortlist === i ? null : i)}
            >
              {shortlist === i ? "Chosen" : "Choose"}
            </button>
          </div>
        ))}
        {!rows.length && "No matching mentor."}
      </div>
      {shortlist !== null && part.items[shortlist] && (
        <span role="status">Your match · {part.items[shortlist].title}</span>
      )}
    </div>
  );
}
function Volunteer({ part, index }: ViewProps) {
  const { values, toggle, reset } = useRowSet();
  const selected = values.filter((i) => part.items[i]);
  return (
    <div className={"fc-shifts fc-shifts-" + index + " fa-stack"}>
      <div className="fa-spread">
        <b>{selected.length} shifts · Local signup</b>
        <button className="fa-key" disabled={!selected.length} onClick={reset}>
          Clear
        </button>
      </div>
      <div className={index === 1 ? "fa-list" : "fa-columns"}>
        {part.items.map((p, i) => {
          const max = limit(Math.round(numeric(p.meta, 1)), 0, 500);
          const active = values.includes(i);
          return (
            <div className={index === 1 ? "fa-spread" : "fa-stack"} key={i}>
              <b>{p.tag}</b>
              <h3>{p.title}</h3>
              {index === 0 && <Bar percent={active ? 100 / Math.max(1, max) : 0} />}
              {index === 2 && (
                <div className="fa-flex">
                  {Array.from({ length: Math.min(max, 20) }, (_, n) => (
                    <span key={n} className="fa-symbol">
                      {n === 0 && active ? <Check size={18} /> : n + 1}
                    </span>
                  ))}
                </div>
              )}
              <span>{Math.max(0, max - Number(active))} open</span>
              <button
                className="fa-key"
                disabled={!max}
                aria-pressed={active}
                aria-label={(active ? "Leave shift" : max ? "Join shift" : "Full") + " · " + p.title}
                onClick={() => toggle(i)}
              >
                {active ? "Leave shift" : max ? "Join shift" : "Full"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function Attendance({ part, index }: ViewProps) {
  const checked = useRowSet();
  const [filter, set] = useState(0);
  const rows = part.items.map((p, i) => ({ p, i, inRoom: checked.values.includes(i) }));
  const count = rows.filter((r) => r.inRoom).length;
  const entries = rows.filter((r) => !filter || r.inRoom === (filter === 1));
  return (
    <div className={"fc-present fc-present-" + index + " fa-stack"}>
      <div className="fa-spread">
        <Metric name="Checked in">
          {count} / {rows.length}
        </Metric>
        <Choices name="Attendance" options={["All", "Here", "Absent"]} value={filter} choose={set} />
      </div>
      <div className={index === 1 ? "fa-columns" : "fa-list"}>
        {entries.map(({ p, i, inRoom }) => (
          <button key={i} aria-pressed={inRoom} onClick={() => checked.toggle(i)}>
            {index === 2 ? (
              <span>{String(i + 1).padStart(2, "0")}</span>
            ) : (
              <span className="fc-avatar">{first(p.title)}</span>
            )}
            <b>
              {p.title} {p.tag}
            </b>
            <span>{inRoom ? "✓ Here" : "Absent"}</span>
          </button>
        ))}
        {!entries.length && "No guests in that group."}
      </div>
      <button className="fa-key" disabled={!count} onClick={checked.reset}>
        Reset attendance
      </button>
    </div>
  );
}
function Guests({ part, index }: ViewProps) {
  const [guests, set] = useRowFields<number>(part, "guests", {});
  const { active, step } = usePick(part.items.length);
  const count = part.items.reduce((s, _, i) => s + (guests[i] ?? 0), 0);
  return (
    <div className={"fc-guests fc-guests-" + index + " fa-stack"}>
      <div className="fa-spread">
        <Metric name="Total attending">{count}</Metric>
        {index === 1 && <Switcher name="invitation" size={part.items.length} active={active} step={step} />}
      </div>
      <div className={index === 0 ? "fa-columns" : "fa-list"}>
        {part.items.map((p, i) =>
          index === 1 && active !== i ? null : (
            <div key={i} className={index === 2 ? "fa-spread" : "fa-stack"}>
              <h3>{p.title}</h3>
              <div>
                {index === 0 && Array.from({ length: guests[i] ?? 0 }, (_, j) => <i key={j} />)}
                {guests[i] === undefined ? "Awaiting reply" : guests[i] ? "Attending" : "Declined"}
              </div>
              <div className="fa-flex">
                {guests[i] ? (
                  <Stepper
                    name={"Guests for " + p.title}
                    min={1}
                    max={8}
                    value={guests[i]}
                    onValue={(n) => set({ ...guests, [i]: n })}
                  />
                ) : (
                  <button className="fa-key" onClick={() => set({ ...guests, [i]: 1 })}>
                    Going
                  </button>
                )}
                <button
                  className="fa-key"
                  aria-pressed={guests[i] === 0}
                  onClick={() => set({ ...guests, [i]: 0 })}
                >
                  Decline
                </button>
              </div>
            </div>
          ),
        )}
      </div>
      <small>Demo invitations · No messages are sent</small>
    </div>
  );
}

function Kudos({ part, index }: ViewProps) {
  const { active, select } = usePick(part.items.length);
  const [line, write] = useScratch(part, "message", "");
  const [list, set] = useScratch<{ to: string; text: string }[]>(part, "thanks", []);
  return (
    <div className={"fa-stack fc-thanks fc-thanks-" + index}>
      <div className={index === 1 ? "fa-list" : "fa-columns"}>
        {part.items.map((p, i) => (
          <button className="fa-pad" key={i} aria-pressed={i === active} onClick={() => select(i)}>
            {index === 2 ? <Award size={44} /> : <span className="fc-avatar">{first(p.title)}</span>}
            <b>{p.title}</b>
            <span>{list.filter((l) => l.to === p.title).length} notes</span>
          </button>
        ))}
      </div>
      <Compose
        text={line}
        write={write}
        label={"Thank " + part.items[active].title + " in this session"}
        send={(s) => set([{ to: part.items[active].title, text: s }, ...list])}
      />
      <div className="fa-columns">
        {list.map(({ to, text }, n) => (
          <div className="fa-panel" key={n}>
            <Heart size={19} />
            <b> {to}</b>
            <p>{text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
const fields = ["Finished", "Next", "Blocked by"];
function Standup({ part, index }: ViewProps) {
  const { active, step, select } = usePick(part.items.length);
  const keys = useRowKeys();
  const [reports, set] = useScratch<Record<string, string>>(part, "updates", {});
  const rows = (n: number) =>
    fields.map((label, i) => {
      const key = keys[n] + "-" + i;
      return (
        <label key={i}>
          {label}
          <textarea
            rows={2}
            maxLength={280}
            value={reports[key] || ""}
            onChange={(e) => set({ ...reports, [key]: e.currentTarget.value })}
          />
        </label>
      );
    });
  return (
    <div className={"fc-stand fa-stack fc-stand-" + index}>
      <small>Private notes for this meeting</small>
      {index === 1 ? (
        <div className="fa-list">
          {part.items.map((p, i) => (
            <details
              key={i}
              open={i === active}
              onToggle={(e) => {
                if (e.currentTarget.open && active !== i) select(i);
              }}
            >
              <summary>
                {p.title}
                <ChevronRight size={16} />
              </summary>
              <div className="fa-columns">{rows(i)}</div>
            </details>
          ))}
        </div>
      ) : (
        <>
          {index === 0 ? (
            <div className="fa-spread">
              <h3>{part.items[active].title}</h3>
              <Switcher name="person" size={part.items.length} active={active} step={step} />
            </div>
          ) : (
            <Choices name="Member" value={active} choose={select} options={names(part)} />
          )}
          <div className={index === 0 ? "fa-stack" : "fa-columns"}>{rows(active)}</div>
        </>
      )}
    </div>
  );
}
function Teams({ part, index }: ViewProps) {
  const [count, set] = useState(2);
  const [mixed, sort] = useRowOrder(part, "order", []);
  const ids = [
    ...mixed.filter((i) => part.items[i]),
    ...part.items.flatMap((_, i) => (mixed.includes(i) ? [] : [i])),
  ];
  const groups = Math.min(count, ids.length);
  return (
    <div className={"fc-teams fa-stack fc-teams-" + index}>
      <div className="fa-spread">
        <div className="fa-flex">
          <b>Teams</b>
          <Stepper name="teams" value={groups} min={1} max={ids.length} onValue={set} />
        </div>
        <button className="fd-button" onClick={() => sort(shuffle(ids))}>
          <Shuffle size={17} />
          Shuffle
        </button>
      </div>
      <div className={index === 2 ? "fa-list" : "fa-columns"}>
        {Array.from({ length: groups }, (_, n) => (
          <div key={n}>
            <strong>Team {n + 1}</strong>
            <div>
              {ids
                .filter((_, i) => i % groups === n)
                .map((i) => (
                  <span key={i}>
                    {index !== 0 && <i className="fc-avatar">{first(part.items[i].title)}</i>}
                    {part.items[i].title}
                  </span>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
function Ballot({ part, index }: ViewProps) {
  const [order, change] = useRowOrder(part, "rank", []);
  const [locked, review] = useState(false);
  const ids = [
    ...order.filter((i) => part.items[i]),
    ...part.items.flatMap((_, i) => (order.includes(i) ? [] : [i])),
  ];
  return (
    <div className={"fc-ballot fa-stack fc-ballot-" + index}>
      <div className="fa-spread">
        <b>{locked ? "Your choices · Private preview" : "Rank your preferences"}</b>
        <button className="fa-key" onClick={() => review(!locked)}>
          {locked ? "Edit" : "Review ballot"}
        </button>
      </div>
      <ol>
        {ids.map((n, i) => (
          <li key={n}>
            <span className="fa-symbol">{i + 1}</span>
            <b className="fa-grow">{part.items[n].title}</b>
            {!locked && (
              <div className="fa-flex">
                <button
                  className="fa-key"
                  disabled={i === 0}
                  onClick={() => change(swap(ids, i, i - 1))}
                  aria-label={"Move " + part.items[n].title + " up"}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  className="fa-key"
                  disabled={i === ids.length - 1}
                  onClick={() => change(swap(ids, i, i + 1))}
                  aria-label={"Move " + part.items[n].title + " down"}
                >
                  <ArrowDown size={16} />
                </button>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
function Tables({ part, index }: ViewProps) {
  const [count, set] = useState(3);
  const [seats, assign] = useRowFields<number>(part, "tables", {});
  const [person, pick] = useRowIndex(null);
  const selected = person !== null && part.items[person] ? person : null;
  return (
    <div className={"fc-tables fa-stack fc-tables-" + index}>
      <div className="fa-spread">
        <span role="status">
          {selected !== null
            ? "Move " + part.items[selected].title + " to a table"
            : "Select a guest to move them"}
        </span>
        <Stepper name="tables" min={1} max={8} value={count} onValue={set} />
      </div>
      <div className={index === 1 ? "fa-list" : "fa-columns"}>
        {Array.from({ length: count }, (_, n) => (
          <div key={n}>
            <div className="fa-flex">
              {part.items.map((p, i) =>
                (seats[i] ?? i) % count === n ? (
                  <button
                    className="fa-key"
                    aria-pressed={selected === i}
                    key={i}
                    onClick={() => pick(selected === i ? null : i)}
                  >
                    {p.title}
                  </button>
                ) : null,
              )}
            </div>
            <button
              className="fd-button"
              disabled={selected === null}
              onClick={() => {
                if (selected !== null) assign({ ...seats, [selected]: n });
                pick(null);
              }}
            >
              {selected !== null ? "Move to " : ""}Table {n + 1}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
function Rules({ part, index }: ViewProps) {
  const { active, step } = usePick(part.items.length);
  const { values, toggle, reset } = useRowSet();
  const [open, only] = useState(false);
  const left = part.items.filter((_, i) => !values.includes(i)).length;
  return (
    <div className={"fc-rules fc-rules-" + index + " fa-stack"}>
      <div className="fa-spread">
        <b>{left ? left + " to review" : "All reviewed locally"}</b>
        {index === 1 ? (
          <Switcher name="rule" active={active} size={part.items.length} step={step} />
        ) : (
          <button className="fa-key" aria-pressed={open} onClick={() => only(!open)}>
            Outstanding only
          </button>
        )}
      </div>
      <Bar percent={100 * (1 - left / part.items.length)} />
      <div className={index === 2 ? "fa-columns" : "fa-list"}>
        {part.items.map((p, i) =>
          (index === 1 ? i !== active : open && values.includes(i)) ? null : (
            <div className="fa-stack" key={i}>
              <strong>
                {i + 1} · {p.title}
              </strong>
              <p>{p.text}</p>
              <button className="fa-key" aria-pressed={values.includes(i)} onClick={() => toggle(i)}>
                {values.includes(i) ? "✓ Reviewed" : "Acknowledge"}
              </button>
            </div>
          ),
        )}
      </div>
      <button className="fa-key" onClick={reset}>
        Reset
      </button>
    </div>
  );
}
function Ideas({ part, index }: ViewProps) {
  const { active, select } = usePick(part.items.length);
  const [idea, write] = useScratch(part, "idea", "");
  const [list, store] = useScratch<{ name: string; idea: string }[]>(part, "ideas", []);
  const [review, preview] = useState(false);
  return (
    <div className={"fc-ideas fc-ideas-" + index}>
      <div className="fa-stack">
        <b>Suggestion preview · Only on this page</b>
        {!review ? (
          <>
            <Select label="Topic" options={names(part)} value={active} set={select} />
            <label>
              Your idea
              <textarea
                rows={3}
                value={idea}
                onChange={(e) => write(e.currentTarget.value)}
                maxLength={650}
              />
            </label>
            <button className="fd-button" disabled={!idea.trim()} onClick={() => preview(true)}>
              Review
            </button>
          </>
        ) : (
          <div className="fa-stack">
            <strong>{part.items[active].title}</strong>
            <p>{idea}</p>
            <div className="fa-flex">
              <button className="fa-key" onClick={() => preview(false)}>
                Edit
              </button>
              <button
                className="fd-button"
                onClick={() => {
                  store([{ name: part.items[active].title, idea }, ...list]);
                  write("");
                  preview(false);
                }}
              >
                Keep here
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="fa-stack">
        {!list.length && (
          <div className="fc-empty">
            <MessageCircle size={32} />
            Your suggestions appear here.
          </div>
        )}
        {list.map((p, i) => (
          <div className="fa-panel" key={i}>
            <b>{p.name}</b>
            <p>{p.idea}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
function Org({ part, index }: ViewProps) {
  const { active, select } = usePick(part.items.length);
  const employee = part.items[active];
  // A supplied hierarchy can contain cycles and duplicate names. Render bounded
  // paths with a visited set so editing titles can never create infinite nesting.
  const chain = [active];
  for (let j = 0; j < part.items.length; j++) {
    const manager = part.items[chain[0]].tag;
    const n = part.items.findIndex((p) => p.title === manager);
    if (n < 0 || chain.includes(n)) break;
    chain.unshift(n);
  }
  const levels = Array.from(new Set(part.items.map((p) => p.tag || "Leadership")));
  const node = (i: number) => (
    <button key={i} aria-pressed={active === i} onClick={() => select(i)}>
      <span className="fc-avatar">{first(part.items[i].title)}</span>
      <span>
        <b>{part.items[i].title}</b>
        <small>{part.items[i].text}</small>
      </span>
    </button>
  );
  return (
    <div className={"fc-org fc-org-" + index + " fa-stack"}>
      {index === 0 ? (
        <div className="fc-departments">
          {levels.map((key) => (
            <div key={key}>
              <strong>{key === "Leadership" ? key : "Reports to " + key}</strong>
              <div>{part.items.map((p, i) => ((p.tag || "Leadership") === key ? node(i) : null))}</div>
            </div>
          ))}
        </div>
      ) : index === 1 ? (
        <div className="fa-columns">{part.items.map((_, i) => node(i))}</div>
      ) : (
        <>
          <Select label="Team member" options={names(part)} value={active} set={select} />
          <div className="fc-lineage">{chain.map((n) => node(n))}</div>
        </>
      )}
      <div className="fa-panel fa-stack">
        <h3>{employee.title}</h3>
        <p>
          {employee.text}
          {employee.tag && " · Reports to " + employee.tag}
        </p>
        <div className="fa-flex">
          {part.items.map((p, i) => (p.tag === employee.title && i !== active ? node(i) : null))}
        </div>
      </div>
    </div>
  );
}

export default collection<keyof typeof community>({
  townhall: TownHall,
  forum: Forum,
  bulletin: Bulletin,
  petboard: Pets,
  matchmaker: Mentors,
  volunteer: Volunteer,
  attendance: Attendance,
  rsvps: Guests,
  shoutouts: Kudos,
  standup: Standup,
  pairings: Teams,
  ballot: Ballot,
  crowdmap: Tables,
  handbook: Rules,
  suggestions: Ideas,
  orgchart: Org,
});
