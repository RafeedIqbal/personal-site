import { useRowFields, useRowIndex, useRowKeys, useRowOrder, useRowSet } from "../RowState";
import { usePulse } from "../usePulse";
import { useEffect, useState } from "react";
import {
  ArrowUp,
  Bookmark,
  Check,
  ChevronRight,
  PenLine,
  Play,
  RotateCcw,
  Shuffle,
  Star,
  Undo2,
} from "lucide-react";
import type { stories } from "@/lib/fluid/sets/stories";
import type { Item } from "@/lib/fluid/design";
import { Picture } from "../Collections";
import { Bar, CopyText, Finder, Switcher, limit, usePick } from "../extra/common";
import { Choices, collection, duration, Metric, Slider, useScratch, type ViewProps } from "./common";
import "./Stories.css";

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean);
const pageNo = (n: number) => String(n + 1).padStart(2, "0");
function Reader({ part, index }: ViewProps) {
  const { active, select, step } = usePick(part.items.length);
  const [saved, setMark] = useRowOrder(part, "bookmark");
  const mark = saved[0] ?? null;
  const [size, adjust] = useState(19);
  return (
    <div className={"fs-reader fs-reader-" + index + " fa-stack"}>
      <div className="fa-flex">
        <Slider name="Text size" min={16} max={36} value={size} set={adjust} unit="px" />
        <button
          className="fa-key"
          aria-pressed={mark === active}
          onClick={() => setMark(mark === active ? [] : [active])}
        >
          <Bookmark size={16} />
          Mark place
        </button>
        {mark !== null && part.items[mark] && (
          <button className="fa-key" onClick={() => select(mark)}>
            Go to {mark + 1}
          </button>
        )}
      </div>
      <div className="fs-pages">
        {part.items.map((p, i) => (
          <div key={i} data-active={i === active}>
            <button aria-pressed={i === active} onClick={() => select(i)}>
              <span>{pageNo(i)}</span> {p.title}
            </button>
            {(index !== 0 || i === active) && <p style={{ fontSize: size + "px" }}>{p.text}</p>}
          </div>
        ))}
      </div>
      <Switcher active={active} size={part.items.length} step={step} name="chapter" />
    </div>
  );
}
function Footnotes({ part, index }: ViewProps) {
  const { active, select } = usePick(part.items.length);
  return (
    <div className={"fs-footnotes fs-footnotes-" + index}>
      {part.items.map((item, i) => (
        <div key={i}>
          <button aria-pressed={i === active} onClick={() => select(i)}>
            {item.title}
            <sup>{i + 1}</sup>
          </button>
          {index !== 2 && active === i && (
            <div className="fs-note">
              <b>{pageNo(i)}</b> {item.text}
            </div>
          )}
        </div>
      ))}
      {index === 2 && (
        <ol className="fs-ends">
          {part.items.map((p, i) => (
            <li key={i} data-active={active === i}>
              <b>{i + 1}.</b> {p.text}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
function Quotes({ part, index }: ViewProps) {
  const favorites = useRowSet();
  const { active, select, step } = usePick(part.items.length);
  const [filter, choose] = useState(0);
  const visible = part.items
    .map((p, i) => ({ p, i }))
    .filter(({ i }) => !filter || favorites.values.includes(i));
  const featured = visible.find((q) => q.i === active) ?? visible[0];
  return (
    <div className={"fs-quotes fs-quotes-" + index + " fa-stack"}>
      <div className="fa-spread">
        <Choices name="Quotations" options={["All", "Saved"]} value={filter} choose={choose} />
        <button
          className="fa-key"
          disabled={visible.length < 2}
          onClick={() => {
            const others = visible.filter((q) => q !== featured);
            select(others[Math.floor(Math.random() * others.length)].i);
          }}
        >
          <Shuffle size={16} />
          Shuffle
        </button>
      </div>
      <div className={index === 0 ? "fa-columns" : "fa-list"}>
        {featured ? (
          [featured, ...(index === 2 ? [] : visible.filter((q) => q !== featured))].map(({ p, i }) => (
            <blockquote key={i}>
              <p>“{p.text}”</p>
              <div className="fa-spread">
                <cite>{p.title}</cite>
                <button
                  className="fa-key"
                  aria-label={"Save quote by " + p.title}
                  aria-pressed={favorites.values.includes(i)}
                  onClick={() => favorites.toggle(i)}
                >
                  <Star size={18} />
                </button>
              </div>
            </blockquote>
          ))
        ) : (
          <p>Save a quote to collect it here.</p>
        )}
      </div>
      {index === 2 && featured && (
        <Switcher
          name="quote"
          active={visible.indexOf(featured)}
          size={visible.length}
          step={(n) =>
            filter
              ? select(visible[(visible.indexOf(featured) + n + visible.length) % visible.length].i)
              : step(n)
          }
        />
      )}
    </div>
  );
}
function Bookmarks({ part, index }: ViewProps) {
  const keys = useRowKeys();
  const [order, set] = useRowOrder(part, "shelf", []);
  const read = useRowSet();
  const [filter, choose] = useState(0);
  const rows = [
    ...order.filter((i) => part.items[i]),
    ...part.items.flatMap((_, i) => (order.includes(i) ? [] : [i])),
  ].filter((i) => !filter || read.values.includes(i) === (filter === 2));
  return (
    <div className={"fs-bookmarks fs-bookmarks-" + index + " fa-stack"}>
      <Choices name="Reading list" options={["All", "Unread", "Finished"]} value={filter} choose={choose} />
      <div className={index === 1 ? "fa-columns" : "fa-list"}>
        {rows.map((i, n) => {
          const p = part.items[i];
          return (
            <div key={keys[i]}>
              {p.image && <Picture image={p.image} />}
              <details>
                <summary>{p.title}</summary>
                <p>{p.text}</p>
              </details>
              <div className="fa-flex">
                <button
                  className="fa-key"
                  aria-label={(read.values.includes(i) ? "Finished" : "Mark read") + " · " + p.title}
                  aria-pressed={read.values.includes(i)}
                  onClick={() => read.toggle(i)}
                >
                  <Check size={16} />
                  {read.values.includes(i) ? "Finished" : "Mark read"}
                </button>
                <button
                  className="fa-key"
                  disabled={!n}
                  aria-label={"Move " + p.title + " to top"}
                  onClick={() => set([i, ...order.filter((j) => j !== i)])}
                >
                  <ArrowUp size={16} />
                </button>
              </div>
            </div>
          );
        })}
        {!rows.length && "No matches on this shelf."}
      </div>
    </div>
  );
}
function Pace({ part, index }: ViewProps) {
  const all = words(part.items.map((p) => p.text || p.title).join(" "));
  const [wpm, set] = useState(215),
    [at, seek] = useState(0),
    [play, toggle] = useState(false);
  const pos = Math.min(all.length, at);
  const running = play && pos < all.length;
  usePulse(running, 60000 / wpm, () => seek((v) => v + 1));
  return (
    <div className={"fs-pace fs-pace-" + index}>
      <div className="fa-stack">
        <Metric name={all.length + " words · Time left"}>
          {duration(Math.ceil(((all.length - pos) * 60) / wpm))}
        </Metric>
        <Slider name="Words per minute" value={wpm} min={60} max={600} set={set} step={5} />
        <div className="fa-flex">
          <button
            className="fd-button"
            onClick={() => {
              if (pos >= all.length) seek(0);
              toggle(!running);
            }}
          >
            <Play size={15} />
            {running ? "Pause" : at && pos < all.length ? "Resume" : "Start"}
          </button>
          <button
            className="fa-key"
            onClick={() => {
              toggle(false);
              seek(0);
            }}
          >
            Restart
          </button>
        </div>
      </div>
      <div className="fa-stack">
        {index === 1 ? (
          <strong>{all[pos] || "Finished"}</strong>
        ) : (
          <p>
            {all.map((word, i) => (
              <span key={i} data-here={i === pos}>
                {word}{" "}
              </span>
            ))}
          </p>
        )}
        <Slider name="Position" value={pos} set={seek} max={all.length} />
      </div>
    </div>
  );
}
function Citations({ part, index }: ViewProps) {
  const [order, choose] = useState(0);
  const lines = part.items.map(
    (p, i) =>
      [
        i + 1 + ". " + p.title + ". " + (p.text || "") + (p.meta ? ", " + p.meta : ""),
        (p.text || "Unknown") + " (" + (p.meta || "n.d.") + "). " + p.title + ".",
        p.title + " — " + [p.text, p.meta].filter(Boolean).join(" · "),
      ][order],
  );
  return (
    <div className={"fs-cite fa-stack fs-cite-" + index}>
      <div className="fa-spread">
        <Choices
          name="Citation style"
          options={["Numbered", "Author first", "Title first"]}
          value={order}
          choose={choose}
        />
        <CopyText value={lines.join("\n")} />
      </div>
      <ol className={index === 2 ? "fa-columns" : "fa-list"}>
        {lines.map((line, i) => (
          <li className="fa-spread" key={i}>
            <span className="fa-grow">{line}</span>
            <CopyText value={line} />
          </li>
        ))}
      </ol>
    </div>
  );
}
function Redact({ part, index }: ViewProps) {
  const { active, step } = usePick(part.items.length);
  const [cuts, set] = useRowFields<number[]>(part, "cuts", {});
  const text = words(part.items[active].title);
  const hidden = cuts[active] ?? [2, 5, 6, 10];
  const output = text.filter((_, i) => !hidden.includes(i)).join(" ");
  const change = (words: number[]) => set({ ...cuts, [active]: words });
  return (
    <div className={"fs-cut fs-cut-" + index + " fa-stack"}>
      <div className="fs-words">
        {text.map((word, i) => (
          <button
            key={i}
            aria-label={(hidden.includes(i) ? "Restore " : "Omit ") + word}
            aria-pressed={hidden.includes(i)}
            onClick={() => change(hidden.includes(i) ? hidden.filter((n) => n !== i) : [...hidden, i])}
          >
            {word}
          </button>
        ))}
      </div>
      <div className="fa-panel">{output || "All words hidden."}</div>
      <div className="fa-spread">
        <div className="fa-flex">
          <button className="fa-key" onClick={() => change([])}>
            Restore all
          </button>
          <CopyText value={output} />
        </div>
        <Switcher name="passage" active={active} size={part.items.length} step={step} />
      </div>
      <span className="fa-quiet">Creative exercise · The source stays in the design.</span>
    </div>
  );
}
function Corrections({ part, index }: ViewProps) {
  const approved = useRowSet();
  const [review, toggle] = useState(false);
  return (
    <div className={"fs-proof fs-proof-" + index + " fa-stack"}>
      <div className="fa-spread">
        <b>{approved.values.filter((i) => part.items[i]).length} revisions accepted</b>
        <button className="fa-key" aria-pressed={review} onClick={() => toggle(!review)}>
          {review ? "Show changes" : "Read draft"}
        </button>
      </div>
      {!review ? (
        <div className="fa-list">
          {part.items.map((p, i) => (
            <div className="fs-change" key={i} data-approved={approved.values.includes(i)}>
              <div>
                <del>{p.title}</del> <ins>{p.text || p.title}</ins>
              </div>
              <button
                className="fa-key"
                aria-pressed={approved.values.includes(i)}
                onClick={() => approved.toggle(i)}
              >
                {approved.values.includes(i) ? "Accepted" : "Accept"}
                <Check size={16} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="fa-panel">
          {part.items.map((p, i) => (approved.values.includes(i) ? p.text || p.title : p.title)).join(" ")}
        </p>
      )}
    </div>
  );
}
function Interview({ part, index }: ViewProps) {
  const names = [...new Set(part.items.map((p) => p.tag || "Guest"))];
  const [filter, set] = useState(0);
  const { active, step } = usePick(part.items.length);
  const changed = useRowSet();
  const keys = useRowKeys();
  const [initial] = useState(keys);
  return (
    <div className={"fs-talk fs-talk-" + index + " fa-stack"}>
      {index === 2 ? (
        <Switcher active={active} size={part.items.length} step={step} name="question" />
      ) : (
        <Choices name="Voices" value={filter} choose={set} options={["All", ...names]} />
      )}
      <div className="fa-stack">
        {part.items.map((p, i) => {
          if (
            index === 2
              ? i !== active
              : filter && names[filter - 1] && (p.tag || "Guest") !== names[filter - 1]
          )
            return null;
          const expanded =
            (index === 2 || (index === 1 ? initial.includes(keys[i]) : keys[i] === initial[0])) !==
            changed.values.includes(i);
          return (
            <div key={i}>
              <button className="fs-question" aria-expanded={expanded} onClick={() => changed.toggle(i)}>
                {p.title}
                {index !== 1 && <ChevronRight size={16} />}
              </button>
              {expanded && (
                <div className="fs-answer">
                  <b>{p.tag || "Guest"}</b>
                  <p>{p.text}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Dispatch({ part, index }: ViewProps) {
  const groups = [...new Set(part.items.map((p) => p.tag || "Latest"))];
  const [group, choose] = useState(0);
  const [lead, place] = useRowIndex(0);
  const filtered = part.items
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => !group || !groups[group - 1] || groups[group - 1] === (p.tag || "Latest"));
  const current = filtered.find((row) => row.i === lead) ?? filtered[0];
  return (
    <div className={"fs-news fs-news-" + index + " fa-stack"}>
      <Choices name="Edition" options={["Front page", ...groups]} value={group} choose={choose} />
      <div className="fs-edition">
        <div className="fa-stack">
          {current.p.image && <Picture image={current.p.image} />}
          <small>
            {current.p.tag} · {current.p.meta}
          </small>
          <h3>{current.p.title}</h3>
          <p>{current.p.text}</p>
        </div>
        <div>
          {filtered.map(({ p, i }) => (
            <button key={i} aria-pressed={current.i === i} onClick={() => place(i)}>
              {index !== 1 && p.image && <Picture image={p.image} thumbnail />}
              <b>{p.title}</b>
              <span>{p.meta}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
function Serial({ part, index }: ViewProps) {
  const [path, set] = useRowOrder(part, "path", [0]);
  const choices = path.filter((n) => !!part.items[n]);
  const active = choices.at(-1) ?? 0;
  const options = [2 * active + 1, 2 * active + 2].filter((n) => !!part.items[n]);
  const scene = part.items[active];
  return (
    <div className={"fs-route fs-route-" + index + " fa-stack"}>
      <div className="fa-flex">
        {choices.map((n, i) => (
          <button
            className="fa-key"
            key={n}
            onClick={() => set(choices.slice(0, i + 1))}
            aria-pressed={active === n}
          >
            {index === 1 ? part.items[n].title : pageNo(n)}
          </button>
        ))}
      </div>
      <div className="fs-scene">
        {scene.image && <Picture image={scene.image} />}
        <small>{options.length ? "Choose a path" : "Fin"}</small>
        <h3>{scene.title}</h3>
        <p>{scene.text}</p>
        <div className="fa-columns">
          {options.map((n) => (
            <button className="fd-button" key={n} onClick={() => set([...choices, n])}>
              {part.items[n].title}
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      </div>
      <div className="fa-flex">
        <button className="fa-key" onClick={() => set(choices.slice(0, -1))} disabled={active === 0}>
          <Undo2 size={16} />
          Back
        </button>
        <button className="fa-key" onClick={() => set([0])}>
          <RotateCcw size={16} />
          Restart
        </button>
      </div>
    </div>
  );
}
function Archive({ part, index }: ViewProps) {
  const { active, select, step } = usePick(part.items.length);
  const item = part.items[active];
  return (
    <div className={"fs-issues fs-issues-" + index}>
      <div className="fs-magazines">
        {part.items.map((p, i) => (
          <button aria-pressed={active === i} key={i} onClick={() => select(i)}>
            {p.image && index !== 1 && <Picture image={p.image} thumbnail />}
            <span>
              <b>{p.title}</b>
              <small>№ {pageNo(i)}</small>
            </span>
          </button>
        ))}
      </div>
      <div className="fa-stack">
        {item.image && index === 1 && <Picture image={item.image} />}
        <div className="fa-spread">
          <h3>{item.title}</h3>
          <b>{item.meta}</b>
        </div>
        <p>{item.text}</p>
        <Switcher name="issue" active={active} size={part.items.length} step={step} />
      </div>
    </div>
  );
}
function Author({ part, index }: ViewProps) {
  const { active, step, select } = usePick(part.items.length);
  const [bio, show] = useState(false);
  const work = part.items[active];
  return (
    <div className={"fs-author fs-author-" + index}>
      <div className="fa-stack">
        <Picture image={part.image ?? "reading"} />
        <h3>{part.title}</h3>
        {part.text && (
          <>
            <button className="fa-key" aria-expanded={bio} onClick={() => show(!bio)}>
              {bio ? "Hide biography" : "About the author"}
            </button>
            {bio && <p>{part.text}</p>}
          </>
        )}
      </div>
      <div className="fa-stack">
        <b>Selected writing</b>
        {index === 2 && (
          <Choices name="Work" value={active} choose={select} options={part.items.map((p) => p.title)} />
        )}
        {work.image && <Picture image={work.image} />}
        <h3>{work.title}</h3>
        <p>{work.text}</p>
        <Switcher name="work" active={active} size={part.items.length} step={step} />
      </div>
    </div>
  );
}
function seconds(item: Item, n: number) {
  const match = /^(\d{1,3}):([0-5]\d)$/.exec(item.meta ?? "");
  return match ? Number(match[1]) * 60 + Number(match[2]) : n * 4;
}
function Transcript({ part, index }: ViewProps) {
  const rows = part.items.map((p, i) => ({ p, at: seconds(p, i) })).sort((a, b) => a.at - b.at);
  const end = rows.at(-1)!.at + 4;
  const [position, seek] = useState(0),
    [playing, play] = useState(false),
    [q, set] = useState("");
  const now = Math.min(position, end);
  const active = Math.max(
    0,
    rows.findLastIndex((r) => r.at <= now),
  );
  const results = rows.filter(({ p }) => p.title.toLowerCase().includes(q.toLowerCase()));
  const running = playing && now < end;
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => seek((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [running]);
  return (
    <div className={"fs-cue fs-cue-" + index}>
      <div className="fa-stack">
        <div className="fs-caption">{rows[active].p.title}</div>
        <div className="fa-spread">
          <button
            className="fd-button"
            onClick={() => {
              if (now >= end) seek(0);
              play(!running);
            }}
          >
            {running ? "Pause" : "Play captions"}
          </button>
          <span>
            {duration(now)} / {duration(end)}
          </span>
        </div>
        <input
          aria-label="Caption time"
          type="range"
          value={now}
          max={end}
          onChange={(e) => seek(e.currentTarget.valueAsNumber)}
        />
        <Switcher
          active={active}
          size={rows.length}
          step={(n) => seek(rows[(active + n + rows.length) % rows.length].at)}
          name="caption"
        />
      </div>
      <div className="fa-stack">
        <Finder label="captions" value={q} set={set} />
        <div className="fs-cues">
          {results.map(({ p, at }, i) => (
            <button key={i} aria-pressed={rows[active].p === p} onClick={() => seek(at)}>
              <span>{duration(at)}</span>
              {p.title}
            </button>
          ))}
          {!results.length && "No matching lines."}
        </div>
      </div>
    </div>
  );
}
function Margin({ part, index }: ViewProps) {
  const [marked, write] = useRowFields<string>(part, "notes", {});
  const [current, select] = useRowIndex(null);
  const [only, filter] = useState(false);
  const count = part.items.filter((_, i) => i in marked).length;
  return (
    <div className={"fs-margin fs-margin-" + index + " fa-stack"}>
      <div className="fa-spread">
        <b>{count} marked · Notes stay in this session</b>
        <button className="fa-key" aria-pressed={only} onClick={() => filter(!only)}>
          {only ? "Full text" : "Marked only"}
        </button>
      </div>
      {part.items.map((p, i) =>
        only && !(i in marked) ? null : (
          <div className="fs-passage" key={i}>
            <button
              aria-expanded={current === i}
              data-marked={i in marked}
              onClick={() => {
                if (!(i in marked)) write({ ...marked, [i]: "" });
                select(current === i ? null : i);
              }}
            >
              <PenLine size={16} />
              {p.title}
            </button>
            {current === i ? (
              <div className="fa-stack">
                <label>
                  Note {i + 1}
                  <textarea
                    value={marked[i] || ""}
                    rows={3}
                    maxLength={1500}
                    onChange={(e) => write({ ...marked, [i]: e.currentTarget.value })}
                  />
                </label>
                <button
                  className="fa-key"
                  onClick={() => {
                    const rest = { ...marked };
                    delete rest[i];
                    write(rest);
                    select(null);
                  }}
                >
                  Remove mark and note
                </button>
              </div>
            ) : (
              marked[i] && <div className="fs-note">{marked[i]}</div>
            )}
          </div>
        ),
      )}
    </div>
  );
}
function Writing({ part, index }: ViewProps) {
  const [text, write] = useScratch(part, "draft", "");
  const [selection, select] = useState("");
  const [reading, toggle] = useState(false),
    [target, set] = useState(500);
  const count = words(text).length;
  return (
    <div className={"fs-writing fs-writing-" + index + " fa-stack"}>
      <div className="fa-spread">
        <b>
          {count} words · {text.length} characters
        </b>
        <span>{selection ? words(selection).length + " selected" : "This session only"}</span>
        <button className="fa-key" aria-pressed={reading} onClick={() => toggle(!reading)}>
          {reading ? "Write" : "Read draft"}
        </button>
      </div>
      <div className="fs-paper">
        {reading ? (
          <div className="fs-preview">{text || "Your draft will appear here."}</div>
        ) : (
          <textarea
            aria-label="Private draft"
            rows={9}
            placeholder="Start writing…"
            value={text}
            maxLength={40000}
            onSelect={(e) => select(text.slice(e.currentTarget.selectionStart, e.currentTarget.selectionEnd))}
            onChange={(e) => write(e.currentTarget.value)}
          />
        )}
        <div className="fa-stack">
          {index === 1 && !reading && <div className="fs-preview">{text || "Reading preview"}</div>}
          <Slider name="Word target" value={target} set={set} min={50} step={50} max={5000} />
          <Bar percent={limit((100 * count) / target)} />
          <div className="fa-spread">
            <span>{count >= target ? "Goal reached" : target - count + " words to go"}</span>
            <CopyText value={text} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default collection<keyof typeof stories>({
  reader: Reader,
  footnotes: Footnotes,
  pullquotes: Quotes,
  bookmarks: Bookmarks,
  readmeter: Pace,
  citations: Citations,
  redactor: Redact,
  corrections: Corrections,
  interview: Interview,
  dispatch: Dispatch,
  serialized: Serial,
  publication: Archive,
  byline: Author,
  transcript: Transcript,
  marginalia: Margin,
  writing: Writing,
});
