import { useScratch } from "./Interactions";
import { useRowIndex, useRowKeys, useBookmarks } from "./RowState";
import { useRef, useState, type CSSProperties } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Expand,
  Search,
  X,
} from "lucide-react";
import { eventDate } from "@/lib/fluid/programme";
import { focusFor } from "@/lib/fluid/focal";
import type { Part } from "@/lib/fluid/design";
import { images, photoWidths, rendition, type ImageId } from "@/lib/fluid/images";
import Dialog from "./Dialog";
import Swipe from "./Swipe";

export function Picture({
  image,
  priority = false,
  thumbnail = false,
  className = "",
}: {
  image: ImageId;
  priority?: boolean;
  thumbnail?: boolean;
  className?: string;
}) {
  const photo = images[image];
  const [x, y] = focusFor(image);
  const scalable = photo.src.endsWith(".svg");
  const small = thumbnail && !scalable;
  // These files are pre-sized and local. No generated value ever becomes a URL.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={small ? rendition(image, 240) : photo.src}
      srcSet={
        !small && !scalable
          ? photoWidths.map((w) => rendition(image, w) + " " + Math.min(w, photo.width) + "w").join(", ")
          : undefined
      }
      sizes={
        !small && !scalable
          ? priority
            ? "100vw"
            : "auto, (max-width: 680px) 100vw, (max-width: 1150px) 50vw, 33vw"
          : undefined
      }
      decoding="async"
      data-top-subject={y <= 25 || undefined}
      style={
        {
          "--image-ratio": photo.width + " / " + photo.height,
          "--lead-ratio": photo.width / photo.height,
          "--photo-x": x + "%",
          "--photo-y": y + "%",
        } as CSSProperties
      }
      width={photo.width}
      height={photo.height}
      alt={photo.alt}
      className={"fd-picture " + className}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
    />
  );
}

function SearchBox({ query, set, label }: { query: string; set: (q: string) => void; label: string }) {
  return (
    <label className="fd-search">
      <Search size={18} />
      <input
        type="search"
        value={query}
        onChange={(e) => set(e.target.value)}
        aria-label={"Search " + label}
        placeholder="Search"
      />
      {query && (
        <button type="button" aria-label="Clear search" onClick={() => set("")}>
          <X size={17} />
        </button>
      )}
    </label>
  );
}
export function Choices({
  labels,
  active,
  select,
  label,
}: {
  labels: string[];
  active: string;
  select: (key: string) => void;
  label: string;
}) {
  return (
    <div className="fd-choices" role="group" aria-label={label}>
      {labels.map((item) => (
        <button type="button" key={item} aria-pressed={active === item} onClick={() => select(item)}>
          {item}
        </button>
      ))}
    </div>
  );
}
function Steps({ index, total, onStep }: { index: number; total: number; onStep: (step: number) => void }) {
  if (total < 2) return null;
  return (
    <div className="fd-steps">
      <button type="button" aria-label="Previous item" onClick={() => onStep(-1)}>
        <ChevronLeft size={22} />
      </button>
      <span aria-live="polite">
        {index + 1} / {total}
      </span>
      <button type="button" aria-label="Next item" onClick={() => onStep(1)}>
        <ChevronRight size={22} />
      </button>
    </div>
  );
}
export function Collection({ part }: { part: Part }) {
  const { items, settings: s, kind } = part;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const tags = [...new Set(["All", ...items.map((item) => item.tag).filter((t): t is string => !!t)])];
  const tag = s.filter && tags.includes(filter) ? filter : "All";
  const visible = items.filter(
    (item) =>
      (tag === "All" || item.tag === tag) &&
      (!s.search ||
        [item.title, item.text, item.tag, item.meta]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase())),
  );
  const [index, setIndex, resetIndex] = useRowIndex(0, visible);
  const [zoom, setZoom] = useRowIndex(null, visible);
  const slide = s.variant === "slider";
  const active = Math.min(index, visible.length - 1);
  const current = zoom !== null ? visible[zoom] : null;
  const cards = visible.map((item, i) => (
    <button
      key={item.title + ":" + i}
      className="fd-tile"
      data-source-row={items.indexOf(item)}
      type="button"
      aria-haspopup="dialog"
      onClick={() => setZoom(i)}
    >
      {item.image && (
        <span className="fd-art" aria-hidden="true">
          <Picture image={item.image} />
          <Expand size={17} />
        </span>
      )}
      <span className="fd-tile-info">
        {(item.tag || item.meta) && (
          <span className="fd-meta">
            <span data-edit-field="tag">{item.tag}</span>
            <span data-edit-field="meta">{item.meta}</span>
          </span>
        )}
        <strong data-edit-field="title">{item.title}</strong>
        {(kind === "cards" || slide) && item.text && (
          <span className="fd-description" data-edit-field="text">
            {item.text}
          </span>
        )}
      </span>
    </button>
  ));
  const step = (n: number) => setZoom((v) => (v === null ? null : (v + n + visible.length) % visible.length));
  const reset = () => {
    setQuery("");
    setFilter("All");
    resetIndex();
  };
  return (
    <>
      {(s.search || (s.filter && tags.length > 1)) && (
        <div className="fd-tools">
          {s.search && (
            <SearchBox
              query={query}
              set={(q) => {
                setQuery(q);
                resetIndex();
              }}
              label={part.title}
            />
          )}
          {s.filter && tags.length > 1 && (
            <Choices
              labels={tags}
              active={tag}
              label={"Filter " + part.title}
              select={(f) => {
                setFilter(f);
                resetIndex();
              }}
            />
          )}
        </div>
      )}
      {!visible.length && (
        <div role="status" className="fd-empty">
          <p>No matches found.</p>
          <button className="fd-button" onClick={reset}>
            Show all
          </button>
        </div>
      )}
      <div className="fd-collection" data-layout={s.variant ?? "grid"}>
        {slide ? (
          <Swipe label={part.title} active={active} select={setIndex}>
            {cards}
          </Swipe>
        ) : (
          cards
        )}
      </div>
      {slide && (
        <Steps
          total={visible.length}
          index={active}
          onStep={(n) => setIndex((active + n + visible.length) % visible.length)}
        />
      )}
      {current && (
        <Dialog name={current.title} className="fd-lightbox" onClose={() => setZoom(null)} onArrow={step}>
          {current.image && <Picture image={current.image} priority />}
          <div className="fd-caption">
            <div aria-live="polite">
              <h3>{current.title}</h3>
              {(current.tag || current.meta) && (
                <small>{[current.tag, current.meta].filter(Boolean).join(" · ")}</small>
              )}
              {current.text && <p>{current.text}</p>}
            </div>
            <Steps total={visible.length} index={zoom!} onStep={step} />
          </div>
        </Dialog>
      )}
    </>
  );
}

export function DataTable({ part }: { part: Part }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"title" | "tag" | "meta">("title");
  const [ascending, setAscending] = useState(true);
  const rows = part.items
    .filter((row) =>
      [row.title, row.tag, row.meta, row.text].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        (a[sort] ?? "").localeCompare(b[sort] ?? "", undefined, { numeric: true }) * (ascending ? 1 : -1),
    );
  const columns = { title: "Name", tag: "Category", meta: "Value" };
  function sortBy(key: keyof typeof columns) {
    setSort(key);
    setAscending(sort !== key || !ascending);
  }
  if (part.settings.variant === "cards")
    return (
      <>
        <SearchBox label={part.title} query={query} set={setQuery} />
        <div className="fd-choices" role="group" aria-label="Sort by">
          {(["title", "tag", "meta"] as const).map((k) => (
            <button type="button" key={k} aria-pressed={sort === k} onClick={() => sortBy(k)}>
              {columns[k]}
              {sort === k &&
                (ascending ? (
                  <ArrowUp size={15} aria-label="Ascending" />
                ) : (
                  <ArrowDown size={15} aria-label="Descending" />
                ))}
            </button>
          ))}
        </div>
        <ul className="fd-row-cards">
          {rows.map((r, i) => (
            <li key={i} data-source-row={part.items.indexOf(r)}>
              <small>{r.tag}</small>
              <h3>{r.title}</h3>
              {r.text && <p>{r.text}</p>}
              <strong>{r.meta}</strong>
            </li>
          ))}
        </ul>
        {!rows.length && <p role="status">No matching rows.</p>}
      </>
    );
  return (
    <>
      <SearchBox label={part.title} query={query} set={setQuery} />
      <div className="fd-table" role="region" aria-label={part.title} tabIndex={0}>
        <table role="table" aria-label={part.title}>
          <thead role="rowgroup">
            <tr role="row">
              {(["title", "tag", "meta"] as const).map((k) => (
                <th
                  key={k}
                  scope="col"
                  role="columnheader"
                  aria-sort={k === sort ? (ascending ? "ascending" : "descending") : undefined}
                >
                  <button onClick={() => sortBy(k)}>
                    {columns[k]}
                    {k === sort && (ascending ? <ArrowUp size={15} /> : <ArrowDown size={15} />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((row, i) => (
              <tr key={i} role="row" data-source-row={part.items.indexOf(row)}>
                <td role="cell">
                  <span data-edit-field="title">{row.title}</span>
                  {row.text && <small data-edit-field="text">{row.text}</small>}
                </td>
                <td role="cell" data-edit-field="tag">
                  {row.tag}
                </td>
                <td role="cell" data-edit-field="meta">
                  {row.meta}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p role="status">No matching rows.</p>}
      </div>
    </>
  );
}

function EventStamp({ label }: { label: string }) {
  const { value, time, weekday, month, day, year } = eventDate(label);
  if (!day)
    return (
      <>
        <b>{value}</b>
        {time && <span>{time}</span>}
      </>
    );
  return (
    <span className="fd-date-stamp">
      <span className="fd-date-leaf" aria-hidden="true">
        <small>{month}</small>
        <b>{day}</b>
      </span>
      <span className="fd-date-legend" aria-hidden="true">
        <b>{[weekday, year].filter(Boolean).join(" · ")}</b>
        {time && <span>{time}</span>}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

// Keep the whole programme visible when each event has its own tag.
// Repeated dates still make navigable day tabs, and repeated categories
// can be filtered without losing the unfiltered schedule.
function Schedule({ part }: { part: Part }) {
  const [filter, choose] = useScratch(part, "schedule-filter", "");
  const keys = useRowKeys();
  const saved = useBookmarks(part);
  const [savedOnly, showSaved] = useScratch(part, "saved-only", false);
  const filterButton = useRef<HTMLButtonElement>(null);
  const tags = [...new Set(part.items.flatMap((row) => (row.tag ? [row.tag] : [])))];
  const grouped = tags.length > 1 && tags.length < part.items.length;
  const daily =
    grouped &&
    part.items.every(
      (item) =>
        item.tag &&
        /\b(?:(?:mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|urday)?|day\s*\d+|today|tomorrow|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(
          item.tag,
        ),
    );
  const choices = daily ? tags : ["All", ...tags.filter((t) => t !== "All")];
  const active = choices.includes(filter) ? filter : choices[0];
  return (
    <>
      {grouped && (
        <Choices
          label={daily ? "Choose a day" : "Filter events"}
          labels={choices}
          active={savedOnly ? "" : active}
          select={(tag) => {
            showSaved(false);
            choose(tag);
          }}
        />
      )}
      {(saved.values.length > 0 || savedOnly) && (
        <div className="fd-schedule-filter">
          <button
            ref={filterButton}
            type="button"
            aria-pressed={savedOnly}
            onClick={() => showSaved(!savedOnly)}
          >
            <Bookmark size={16} aria-hidden /> Saved only ({saved.values.length})
          </button>
          {savedOnly && !saved.values.length && (
            <span>No saved events. Switch off this filter to see the full schedule.</span>
          )}
        </div>
      )}
      <ol className="fd-programme" aria-live="polite">
        {part.items.map((item, i) => {
          const marked = saved.values.includes(i);
          if (savedOnly ? !marked : grouped && active !== "All" && item.tag !== active) return null;
          const label = item.meta || (!daily && item.tag) || String(i + 1).padStart(2, "0");
          return (
            <li key={keys[i]} data-source-row={i}>
              <div
                className="fd-when"
                data-edit-field={item.meta ? "meta" : item.tag && !daily ? "tag" : undefined}
              >
                <EventStamp label={label} />
              </div>
              <div className="fd-event">
                <h3 data-edit-field="title">{item.title}</h3>
                {item.text && <p data-edit-field="text">{item.text}</p>}
              </div>
              {item.tag && !daily && item.tag !== label && <span className="fd-ticket-tag">{item.tag}</span>}
              <button
                type="button"
                className="fd-save-event"
                title={marked ? "Remove from my schedule" : "Save in this tab"}
                aria-label={"Save " + item.title}
                aria-pressed={marked}
                onClick={() => {
                  // This row disappears as soon as a bookmark is cleared.
                  if (savedOnly && marked) filterButton.current?.focus();
                  saved.toggle(i);
                }}
              >
                {marked ? <Check size={19} aria-hidden /> : <Bookmark size={18} aria-hidden />}
                <span aria-hidden>Save</span>
              </button>
            </li>
          );
        })}
      </ol>
      {saved.values.length > 0 && (
        <p className="fd-muted fd-saved-summary" role="status">
          {saved.values.length} saved in this tab · {saved.values.map((i) => part.items[i].title).join(", ")}
        </p>
      )}
    </>
  );
}

export function Panels({ part }: { part: Part }) {
  const [index, setIndex] = useRowIndex(0);
  const { items } = part;
  if (part.kind === "schedule") return <Schedule part={part} />;
  const selected = items[index] ?? items[0];
  return (
    <>
      <Choices
        label={part.title}
        labels={items.map((i) => i.title)}
        active={selected.title}
        select={(v) => setIndex(items.findIndex((i) => i.title === v))}
      />
      <div className="fd-panel" aria-live="polite">
        {selected.image && <Picture image={selected.image} />}
        <div>
          <h3>{selected.title}</h3>
          <p>{selected.text}</p>
          {selected.meta && <small>{selected.meta}</small>}
        </div>
      </div>
    </>
  );
}
