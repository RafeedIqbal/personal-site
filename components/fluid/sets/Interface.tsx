import { useRowFields, useRowIndex, useRowOrder, useRowSet } from "../RowState";
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowRight,
  Camera,
  Check,
  ChevronRight,
  Command,
  Compass,
  FileText,
  Folder,
  Inbox,
  Mail,
  Maximize,
  Menu,
  Minus,
  Music2,
  NotebookPen,
  Plus,
  Search,
  X,
} from "lucide-react";
import type { controls } from "@/lib/fluid/sets/interface";
import { labelFor } from "@/lib/fluid/suggestions";
import { useInteractions } from "../Interactions";
import Dialog from "../Dialog";
import { Picture } from "../Collections";
import { Bar, Finder, limit, numeric, usePick } from "../extra/common";
import { Choices, collection, Slider, useScratch, type ViewProps } from "./common";
import "./Interface.css";

function Crumbs({ part, index }: ViewProps) {
  const [current, set] = useRowIndex(part.items.length - 1);
  const depth = Math.min(current, part.items.length - 1);
  return (
    <div className="fa-stack">
      <nav className={"fi-crumb fi-crumb-" + index} aria-label={part.title}>
        {part.items.map((p, i) => (
          <button key={i} aria-current={i === depth ? "page" : undefined} onClick={() => set(i)}>
            {index === 1 ? (
              <Folder size={17} />
            ) : index === 2 ? (
              <span className="fa-symbol">{i + 1}</span>
            ) : i > 0 ? (
              <ChevronRight size={15} />
            ) : null}
            {p.title}
          </button>
        ))}
      </nav>
      <div className="fa-panel">
        <h3>{part.items[depth].title}</h3>
        <p>{part.items[depth].text}</p>
      </div>
    </div>
  );
}
const apps = [NotebookPen, Camera, Music2, Mail];
function Dock({ part, index }: ViewProps) {
  const { select, active } = usePick(part.items.length);
  const Icon = apps[active % apps.length];
  const [open, show] = useState(true);
  const item = part.items[active];
  return (
    <div className={"fi-dock fi-dock-" + index}>
      <div className="fi-launch" role="group" aria-label="Applications">
        {part.items.map((p, i) => {
          const Shape = apps[i % apps.length];
          return (
            <button
              key={i}
              title={p.title}
              aria-label={p.title}
              aria-pressed={open && active === i}
              onClick={() => {
                select(i);
                show(true);
              }}
            >
              <Shape size={26} />
              {index !== 0 && <span>{p.title}</span>}
            </button>
          );
        })}
      </div>
      {open ? (
        <div className="fi-window fa-stack">
          <div className="fa-spread">
            <Icon size={24} />
            <button className="fa-key" aria-label="Close app" onClick={() => show(false)}>
              <X size={15} />
            </button>
          </div>
          <h3>{item.title}</h3>
          <p>{item.text}</p>
        </div>
      ) : (
        <div className="fi-window">Choose an app.</div>
      )}
    </div>
  );
}

type Destination = { id: string; label: string; desc: string; category: string; terms: string };
function useSections(part: ViewProps["part"]) {
  const { design } = useInteractions();
  const pages = (design?.parts ?? []).filter(
    (p) => p.id !== part.id && !["navbar", "sidebar", "divider"].includes(p.kind),
  );
  return [
    {
      id: "top",
      label: "Home",
      desc: design?.name ?? "Top of page",
      category: "Page",
      terms: "home start top " + design?.name,
    },
    ...pages.map((p) => ({
      id: p.id,
      label: p.label || p.title,
      desc: p.text?.slice(0, 100) || labelFor(p.kind),
      category: ["form", "guestbook", "button", "poll", "footer"].includes(p.kind)
        ? "Connect"
        : ["hero", "article", "gallery", "image", "cards", "quote"].includes(p.kind)
          ? "Discover"
          : "Explore",
      terms: [
        p.title,
        p.text,
        p.label,
        labelFor(p.kind),
        ...p.items.flatMap((row) => [row.title, row.text, row.tag]),
      ].join(" "),
    })),
  ];
}
function jump(id: string) {
  requestAnimationFrame(() => {
    const node = document.getElementById("fd-" + id);
    node?.focus({ preventScroll: true });
    node?.scrollIntoView({ block: "start", behavior: "instant" });
  });
}
function Link({ to, close, children }: { to: Destination; close?: () => void; children: ReactNode }) {
  return (
    <a
      className="fi-link"
      href={"#fd-" + to.id}
      onClick={(e) => {
        e.preventDefault();
        close?.();
        jump(to.id);
      }}
    >
      {children}
    </a>
  );
}
function Commands({ part, index }: ViewProps) {
  const page = useSections(part);
  const [opened, set] = useState(false),
    [query, search] = useState(""),
    [cursor, point] = useState(0);
  const results = page.filter((p) => p.label.toLowerCase().includes(query.toLowerCase()));
  const active = cursor % (results.length || 1);
  const close = () => {
    set(false);
    search("");
    point(0);
  };
  const list = (
    <div className="fi-command fa-stack fa-panel">
      <input
        data-initial-focus
        aria-label="Filter commands"
        placeholder="Go to…"
        value={query}
        onChange={(e) => {
          point(0);
          search(e.currentTarget.value);
        }}
        onKeyDown={(e) => {
          if (!results.length) return;
          if (e.key === "Enter") {
            e.preventDefault();
            close();
            jump(results[active].id);
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            point((active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
          }
        }}
      />
      <span className="sr-only" role="status">
        {results[active]?.label ?? "No commands"}
      </span>
      <div>
        {results.map((d, i) => (
          <button
            key={d.id}
            className="fa-spread"
            data-current={i === active}
            onClick={() => {
              close();
              jump(d.id);
            }}
          >
            <span>{d.label}</span>
            <ArrowRight size={16} />
          </button>
        ))}
        {!results.length && "No matching section"}
      </div>
    </div>
  );
  if (index === 1) return list;
  return (
    <div className="fa-stack">
      <button
        className={index === 0 ? "fd-button" : "fi-prompt fa-pad fa-spread"}
        type="button"
        onClick={() => set(true)}
      >
        <Command size={21} aria-hidden />
        {index === 0 ? "Open command palette" : "Find an action"}
        {index === 2 && <kbd>↵</kbd>}
      </button>
      {index === 2 && (
        <div className="fa-choices">
          {page.slice(0, 6).map((d, i) => (
            <button key={d.id} onClick={() => jump(d.id)}>
              <kbd>{i + 1}</kbd>
              {d.label}
            </button>
          ))}
        </div>
      )}
      {opened && (
        <Dialog name="Page commands" onClose={close}>
          {list}
        </Dialog>
      )}
    </div>
  );
}
function MiniMap({ part, index }: ViewProps) {
  const sections = useSections(part);
  const [position, watch] = useState<number[]>([]);
  const [fraction, set] = useState(0);
  const keys = sections.map((v) => v.id).join(",");
  useEffect(() => {
    const nodes = keys.split(",").map((id) => document.getElementById("fd-" + id));
    const measure = () =>
      watch(
        nodes.map((el) =>
          el
            ? (scrollY + el.getBoundingClientRect().top) / Math.max(1, document.documentElement.scrollHeight)
            : 0,
        ),
      );
    const update = () => set(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
    let pending = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        measure();
        update();
      });
    });
    observer.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    const first = requestAnimationFrame(() => {
      measure();
      update();
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(pending);
      observer.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, [keys]);
  return (
    <div className={"fi-map fi-map-" + index}>
      <div className="fi-map-key" aria-hidden>
        {index === 2 ? (
          <Compass size={94} style={{ transform: "rotate(" + fraction * 360 + "deg)" }} />
        ) : (
          <div className="fi-ruler">
            <i style={{ "--p": limit(100 * fraction) + "%" } as CSSProperties} />
          </div>
        )}
        <b>{Math.round(100 * fraction)}%</b>
      </div>
      <div>
        {sections.map((d, i) => (
          <Link to={d} key={d.id}>
            <span>{d.label}</span>
            <b>{Math.round((position[i] || 0) * 100)}%</b>
          </Link>
        ))}
      </div>
    </div>
  );
}
function SiteMap({ part, index }: ViewProps) {
  const all = useSections(part);
  return (
    <nav aria-label="Site map" className={"fi-site fi-site-" + index}>
      {[...new Set(all.map((d) => d.category))].map((key) => (
        <div key={key}>
          <h3>{key}</h3>
          {all
            .filter((d) => d.category === key)
            .map((d) => (
              <Link key={d.id} to={d}>
                {d.label}
              </Link>
            ))}
        </div>
      ))}
    </nav>
  );
}
function Contents({ part, index }: ViewProps) {
  const all = useSections(part);
  const [read, set] = useState("top");
  return (
    <nav className={"fi-toc fi-toc-" + index} aria-label="Contents">
      {all.map((d, i) => (
        <div key={d.id} onClickCapture={() => set(d.id)}>
          <Link to={d}>
            <span>{String(i + 1).padStart(2, "0")}</span>
            <b>{d.label}</b>
            {index !== 0 && <span className="fa-quiet">{d.desc}</span>}
            {d.id === read ? <Check size={16} aria-label="Last visited" /> : <ArrowRight size={16} />}
          </Link>
        </div>
      ))}
    </nav>
  );
}
function QuickFind({ part, index }: ViewProps) {
  const parts = useSections(part);
  const [value, set] = useState("");
  const terms = value.trim().toLowerCase().split(/\s+/);
  const results = parts.filter((p) => terms.every((w) => p.terms.toLowerCase().includes(w)));
  return (
    <div className={"fi-find fa-stack fi-find-" + index}>
      <div className="fa-stack">
        <Finder label="page" value={value} set={set} />
        <small role="status">
          {results.length} {results.length === 1 ? "result" : "results"}
        </small>
      </div>
      <div>
        {results.map((d) => (
          <Link to={d} key={d.id}>
            <span>
              <b>{d.label}</b>
              {index !== 0 && <p>{d.desc}</p>}
            </span>
            <Search size={18} />
          </Link>
        ))}
      </div>
    </div>
  );
}
function Mega({ part, index }: ViewProps) {
  const sections = useSections(part);
  const [open, set] = useState(false);
  const close = () => set(false);
  const content = (
    <div className={"fi-mega fi-mega-" + index}>
      <div className="fa-columns">
        {sections.map((d, i) => (
          <Link key={d.id} to={d} close={close}>
            <small>{index === 2 ? "0" + (i + 1) : d.category}</small>
            <b>{d.label}</b>
            <span>{d.desc}</span>
          </Link>
        ))}
      </div>
    </div>
  );
  const Icon = index === 0 ? ChevronRight : index === 1 ? Menu : Maximize;
  return (
    <div className="fa-stack">
      <button className={"fi-open fi-open-" + index} aria-expanded={open} onClick={() => set(!open)}>
        <Icon size={22} />{" "}
        {index === 0 ? "Explore sections" : index === 1 ? "Open directory" : "Full screen menu"}
      </button>
      {open &&
        (index === 0 ? (
          content
        ) : (
          <Dialog className={"fi-modal-" + index} name="All sections" onClose={close}>
            {content}
          </Dialog>
        ))}
    </div>
  );
}
function Splitter({ part, index }: ViewProps) {
  const [ratio, set] = useState(45);
  const items = part.items.slice(0, 2);
  if (items.length === 1) items.push({ title: part.title, text: part.text, image: part.image ?? "shore" });
  return (
    <div className="fa-stack">
      <div className={"fi-split fi-split-" + index} style={{ "--pct": ratio + "%" } as CSSProperties}>
        {items.map((p, i) => (
          <div key={i}>
            <Picture image={p.image ?? (i ? "shore" : "cove")} />
            <strong>{p.title}</strong>
          </div>
        ))}
      </div>
      {items.some((row) => row.text) && (
        <div className="fa-columns">
          {items.map((row, i) => (
            <div key={i}>
              <strong>{row.title}</strong>
              {row.text && <p>{row.text}</p>}
            </div>
          ))}
        </div>
      )}
      <Slider name="First pane" value={ratio} min={24} max={76} set={set} unit="%" />
    </div>
  );
}
function Tree({ part, index }: ViewProps) {
  const [folder, open] = useState(""),
    [current, choose] = useRowIndex(0);
  const groups = [...new Set(part.items.map((p) => p.tag || "Studio"))];
  const active = groups.includes(folder) ? folder : groups[0];
  const item = part.items[current] ?? part.items[0];
  const files = (g: string) => (
    <div>
      {part.items.map((p, i) =>
        (p.tag || "Studio") === g ? (
          <button
            type="button"
            className="fi-link"
            key={i}
            aria-pressed={item === p}
            onClick={() => choose(i)}
          >
            <FileText size={16} />
            {p.title}
          </button>
        ) : null,
      )}
    </div>
  );
  return (
    <div className={"fi-tree fi-tree-" + index}>
      <div>
        {groups.map((g) => (
          <div key={g}>
            <button
              className="fi-link"
              aria-expanded={active === g}
              onClick={() => {
                open(g);
                choose(part.items.findIndex((p) => (p.tag || "Studio") === g));
              }}
            >
              <Folder size={18} />
              {g}
            </button>
            {active === g && index === 0 && files(g)}
          </div>
        ))}
      </div>
      {index !== 0 && files(active)}
      <div className="fa-panel fa-stack">
        {item.image && <Picture image={item.image} />}
        <b>{item.title}</b>
        <span>{item.text}</span>
      </div>
    </div>
  );
}
function Transfer({ part, index }: ViewProps) {
  const set = useRowSet();
  const [q, search] = useState("");
  return (
    <div className="fa-stack">
      <div className="fa-spread">
        <b>{set.values.filter((i) => part.items[i]).length} selected</b>
        <div className="fa-choices">
          <button
            onClick={() =>
              part.items.forEach((_, i) => {
                if (!set.values.includes(i)) set.toggle(i);
              })
            }
          >
            Move all
          </button>
          <button onClick={set.reset}>Clear</button>
        </div>
      </div>
      {index === 1 && <Finder label="entries" value={q} set={search} />}
      <div className={"fi-dual fi-dual-" + index}>
        {[false, true].map((dest, i) => (
          <div className="fa-panel" key={i}>
            <b>{dest ? "Included" : "Available"}</b>
            {part.items.map(({ title }, n) =>
              set.values.includes(n) === dest &&
              (index !== 1 || title.toLowerCase().includes(q.toLowerCase())) ? (
                <button
                  className="fi-link"
                  key={n}
                  aria-label={(dest ? "Remove " : "Include ") + title}
                  onClick={() => set.toggle(n)}
                >
                  {title}
                  {dest ? <Minus size={16} /> : <Plus size={16} />}
                </button>
              ) : null,
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
function Tags({ part, index }: ViewProps) {
  const [tags, change] = useScratch<string[]>(
    part,
    "tags",
    part.items.slice(0, 2).map((p) => p.title),
  );
  const [text, type] = useScratch(part, "draft", "");
  const add = (s: string) => {
    if (!s.trim()) return;
    change([...new Set([...tags, s.trim()])]);
    type("");
  };
  return (
    <div className="fa-stack">
      <div className={"fi-tags fi-tags-" + index}>
        {tags.map((tag, i) => (
          <button
            key={i}
            className="fa-key"
            aria-label={"Remove " + tag}
            onClick={() => change(tags.filter((_, n) => n !== i))}
          >
            {index === 2 ? "#" : ""}
            {tag}
            <X size={14} />
          </button>
        ))}
        <form
          className="fa-flex"
          onSubmit={(e) => {
            e.preventDefault();
            add(text);
          }}
        >
          <input
            value={text}
            aria-label="New tag"
            maxLength={50}
            onChange={(e) => type(e.currentTarget.value)}
            placeholder="Type a tag"
          />
          <button className="fd-button" disabled={!text.trim()}>
            Add
          </button>
        </form>
      </div>
      <div className="fa-choices">
        {part.items
          .filter((p) => !tags.includes(p.title))
          .map(({ title }, i) => (
            <button key={i} onClick={() => add(title)}>
              <Plus size={15} />
              {title}
            </button>
          ))}
      </div>
    </div>
  );
}

function RangeField({ part, index }: ViewProps) {
  const rows = part.items
    .map((p, i) => ({ ...p, n: Math.max(0, numeric(p.meta, i + 1)) }))
    .sort((a, b) => a.n - b.n);
  const max = Math.max(1, Math.ceil(rows.at(-1)!.n));
  const [low, from] = useState(0),
    [high, to] = useState<number | null>(null);
  const ceiling = Math.min(max, high ?? max),
    floor = Math.min(low, ceiling);
  const hits = rows.filter((p) => p.n >= floor && p.n <= ceiling);
  return (
    <div className={"fa-stack fi-range fi-range-" + index}>
      {index === 0 && (
        <div className="fi-hist" aria-hidden>
          {rows.map((p, i) => (
            <i key={i} data-hit={hits.includes(p)} style={{ height: Math.max(3, (100 * p.n) / max) + "%" }} />
          ))}
        </div>
      )}
      <div className="fa-flex">
        <Slider name="From" value={floor} max={max} set={(n) => from(Math.min(n, ceiling))} />
        <Slider name="To" value={ceiling} max={max} set={(n) => to(Math.max(n, floor))} />
      </div>
      <div className="fa-spread">
        <span role="status">
          {hits.length} of {rows.length} in range
        </span>
        <button
          className="fa-key"
          onClick={() => {
            from(0);
            to(null);
          }}
        >
          Reset
        </button>
      </div>
      <div className={index === 0 ? "fa-columns" : "fa-list"}>
        {hits.map((p, i) => (
          <div key={i} className={index === 0 ? "fa-panel" : "fa-spread"}>
            <b>{p.title}</b>
            {index === 1 && (
              <div className="fa-grow">
                <Bar percent={(100 * p.n) / max} />
              </div>
            )}
            <span>{p.meta || p.n}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProgressForm({ part, index }: ViewProps) {
  const [answers, answer] = useRowFields<string>(part, "answers");
  const [step, go] = useRowIndex(0);
  const n = part.items.length;
  const at = Math.min(step, n);
  const item = part.items[at];
  const id = useId();
  return (
    <div className={"fi-form fi-form-" + index}>
      <div className="fi-progress">
        {part.items.map((q, i) => (
          <button
            key={i}
            aria-label={"Question " + (i + 1) + ", " + q.title}
            aria-current={at === i ? "step" : undefined}
            onClick={() => go(i)}
          >
            <span>{answers[i] ? <Check size={18} /> : i + 1}</span>
            {index === 1 && q.title}
          </button>
        ))}
      </div>
      <div className="fa-stack">
        {item ? (
          <form
            className="fa-stack"
            onSubmit={(e) => {
              e.preventDefault();
              go(at + 1);
            }}
          >
            <span className="fa-quiet" role="status">
              Step {at + 1} of {n} · This session only
            </span>
            <h3>
              <label htmlFor={id}>{item.title}</label>
            </h3>
            {item.text && <p>{item.text}</p>}
            <input
              id={id}
              value={answers[at] || ""}
              maxLength={160}
              onChange={(e) => {
                answer({ ...answers, [at]: e.currentTarget.value });
              }}
              placeholder="Your answer"
            />
            <div className="fa-spread">
              <button type="button" className="fa-key" disabled={!at} onClick={() => go(at - 1)}>
                Back
              </button>
              <button className="fd-button">
                {at === n - 1 ? "Review" : "Next"}
                <ArrowRight size={16} />
              </button>
            </div>
          </form>
        ) : (
          <>
            <h3 role="status">Review your answers</h3>
            {part.items.map((q, i) => (
              <div key={i} className="fa-spread">
                <div>
                  <b>{q.title}</b>
                  <p>{answers[i] || "Skipped"}</p>
                </div>
                <button className="fa-key" onClick={() => go(i)}>
                  Edit
                </button>
              </div>
            ))}
            <button
              className="fa-key"
              onClick={() => {
                answer({});
                go(0);
              }}
            >
              Clear answers
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Preferences({ part, index }: ViewProps) {
  const [enabled, set] = useRowOrder(part, "prefs", [0]);
  const count = part.items.filter((_, i) => enabled.includes(i)).length;
  const all = count === part.items.length;
  return (
    <div className={"fa-stack fi-prefs fi-prefs-" + index}>
      <div className="fa-spread">
        <span role="status">{count} enabled · This session only</span>
        <button className="fa-key" onClick={() => set(all ? [] : part.items.map((_, i) => i))}>
          {all ? "Turn all off" : "Enable all"}
        </button>
      </div>
      <div className={index === 1 ? "fa-columns" : "fa-list"}>
        {part.items.map((p, i) => {
          const on = enabled.includes(i);
          const toggle = () => set(on ? enabled.filter((id) => id !== i) : [...enabled, i]);
          if (index === 2)
            return (
              <div className="fi-setting" key={i}>
                <div>
                  <b>{p.title}</b>
                  <span className="fa-quiet">{p.text}</span>
                </div>
                <div role="group" aria-label={p.title}>
                  {[true, false].map((value) => (
                    <button
                      className="fa-key"
                      type="button"
                      key={String(value)}
                      aria-pressed={value === on}
                      onClick={() => {
                        if (on !== value) toggle();
                      }}
                    >
                      {value ? "On" : "Off"}
                    </button>
                  ))}
                </div>
              </div>
            );
          return (
            <button key={i} role="switch" aria-checked={on} aria-label={p.title} onClick={toggle}>
              <span className="fa-grow">
                <b>{p.title}</b>
                <span className="fa-quiet">{p.text}</span>
              </span>
              <i aria-hidden />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function AlertCenter({ part, index }: ViewProps) {
  const read = useRowSet(),
    dismissed = useRowSet();
  const [filter, set] = useState(0);
  const visible = part.items
    .map((p, i) => ({ p, i }))
    .filter(
      ({ i }) =>
        dismissed.values.includes(i) === (filter === 2) && (filter !== 1 || !read.values.includes(i)),
    );
  return (
    <div className={"fa-stack fi-alerts fi-alerts-" + index}>
      <div className="fa-spread">
        <Inbox size={26} />
        <Choices name="Notifications" options={["All", "Unread", "Dismissed"]} value={filter} choose={set} />
      </div>
      <div className={index === 2 ? "fa-columns" : "fa-list"}>
        {visible.map(({ p, i }) => (
          <div key={i} className="fa-spread">
            <button
              className="fa-grow"
              aria-pressed={read.values.includes(i)}
              aria-label={"Read " + p.title}
              onClick={() => read.toggle(i)}
            >
              <span className="fa-quiet">
                {p.tag} {p.meta}
              </span>
              <b>
                {!read.values.includes(i) && <i />}
                {p.title}
              </b>
              <span>{p.text}</span>
            </button>
            <button
              className="fa-key"
              onClick={() => dismissed.toggle(i)}
              aria-label={(filter === 2 ? "Recover " : "Dismiss ") + p.title}
            >
              {filter === 2 ? "Recover" : <X size={15} />}
            </button>
          </div>
        ))}
        {!visible.length && <p role="status">Nothing here.</p>}
      </div>
    </div>
  );
}

export default collection<keyof typeof controls>({
  breadcrumbs: Crumbs,
  dock: Dock,
  commands: Commands,
  minimap: MiniMap,
  sitemap: SiteMap,
  toc: Contents,
  quickfind: QuickFind,
  megapanel: Mega,
  splitter: Splitter,
  treepicker: Tree,
  dualpick: Transfer,
  tagsinput: Tags,
  rangefield: RangeField,
  progressform: ProgressForm,
  preferences: Preferences,
  alertcenter: AlertCenter,
});
