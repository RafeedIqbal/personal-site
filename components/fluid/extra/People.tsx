import { useRowKeys, useRowSet } from "../RowState";
import { useState } from "react";
import { ArrowUpRight, Bookmark, Check, Plus, Quote, Star } from "lucide-react";
import Swipe from "../Swipe";
import { Picture, Choices } from "../Collections";
import { type Props, usePick, Switcher, numeric, limit, Finder } from "./common";

function Directory({
  part: {
    items,
    kind,
    title,
    settings: { variant },
  },
}: Props) {
  const [query, change] = useState(""),
    [filter, choose] = useState("All"),
    [savedOnly, only] = useState(false);
  const saved = useRowSet();
  const group = (i: number) =>
    kind === "glossary" ? items[i].title.slice(0, 1).toUpperCase() : items[i].tag;
  const categories = [
    ...new Set(items.map((_, i) => group(i)).filter((s): s is string => !!s && s !== "All")),
  ].sort();
  const active = categories.includes(filter) ? filter : "All";
  const list = items
    .map((item, i) => ({ item, i }))
    .filter(
      ({ item, i }) =>
        (active === "All" || active === group(i)) &&
        (!savedOnly || saved.values.includes(i)) &&
        [item.title, item.text, item.tag, item.meta]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    );
  return (
    <div className="fx-stack">
      <div className="fx-row">
        <Finder value={query} set={change} label={title} />
        {kind !== "glossary" && (
          <button className="fx-choice" aria-pressed={savedOnly} onClick={() => only(!savedOnly)}>
            <Bookmark size={15} /> Saved ({saved.values.length})
          </button>
        )}
      </div>
      {categories.length > 0 && (
        <Choices label={"Filter " + title} labels={["All", ...categories]} active={active} select={choose} />
      )}
      <div className="fv-results">
        {list.map(({ item: r, i }) => (
          <div className="fx-row fx-ruled" key={i}>
            {(variant === "alphabet" || variant === "rolodex") && (
              <span className="fv-initial" aria-hidden>
                {Array.from(r.title)[0]?.toUpperCase()}
              </span>
            )}
            <div>
              <small>
                {r.tag} {r.meta}
              </small>
              <h3>{r.title}</h3>
              <p>{r.text}</p>
            </div>
            {kind !== "glossary" && (
              <button
                aria-label={"Save " + r.title}
                aria-pressed={saved.values.includes(i)}
                className="fx-choice"
                onClick={() => saved.toggle(i)}
              >
                {saved.values.includes(i) ? <Check size={17} /> : <Bookmark size={17} />}
              </button>
            )}
          </div>
        ))}
      </div>
      {!list.length && (
        <div className="fx-actions">
          Nothing here yet.
          <button
            onClick={() => {
              only(false);
              change("");
              choose("All");
            }}
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
function Reviews({ part: { items } }: Props) {
  const [stars, choose] = useState(0);
  const score = (i: number) => limit(Math.round(numeric(items[i].meta, 5)), 1, 5);
  const avg = items.reduce((v, _, i) => v + score(i), 0) / items.length;
  const groups = [...new Set(items.map((_, i) => score(i)))].sort().reverse();
  return (
    <div className="fx-stack">
      <div className="fx-row">
        <div>
          <strong className="fx-number">{avg.toFixed(1)}</strong> / 5
        </div>
        <div className="fx-actions">
          {[0, ...groups].map((n) => (
            <button key={n} aria-pressed={n === stars} onClick={() => choose(n)}>
              {n ? (
                <>
                  {n}
                  <Star size={15} />
                </>
              ) : (
                "All"
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="fx-grid">
        {items.map((r, i) =>
          !stars || score(i) === stars ? (
            <blockquote className="fx-panel fx-stack" key={i}>
              <span aria-label={score(i) + " out of five"}>{"★".repeat(score(i))}</span>
              <p>{r.text}</p>
              <cite>{r.title}</cite>
            </blockquote>
          ) : null,
        )}
      </div>
    </div>
  );
}
export default function People(props: Props) {
  const {
    items,
    kind,
    settings: { variant },
  } = props.part;
  const pick = usePick(items.length);
  const keys = useRowKeys();
  const item = items[pick.active];
  switch (kind) {
    case "testimonials":
      return (
        <div className="fx-testimonial">
          {variant === "column" && (
            <div className="fv-authors">
              {items.map((r, i) => (
                <button key={i} type="button" onClick={() => pick.select(i)} aria-pressed={i === pick.active}>
                  {r.title}
                </button>
              ))}
            </div>
          )}
          <Quote aria-hidden size={36} />
          <Swipe label={props.part.title} active={pick.active} select={pick.select}>
            {items.map((r, i) => (
              <blockquote key={i}>{r.text}</blockquote>
            ))}
          </Swipe>
          <div className="fx-row">
            <div>
              <strong>{item.title}</strong>
              <p>{item.meta || item.tag}</p>
            </div>
            <Switcher {...pick} name="quote" size={items.length} />
          </div>
        </div>
      );
    case "team":
      return (
        <div className="fx-grid">
          {items.map((r, i) => (
            <details key={keys[i]} className="fx-member">
              <summary>
                {r.image ? (
                  <Picture image={r.image} />
                ) : (
                  <span aria-hidden="true">
                    {r.title
                      .split(" ")
                      .slice(0, 2)
                      .map((word) => word[0])
                      .join("")}
                  </span>
                )}
                <div className="fx-row">
                  <strong>{r.title}</strong>
                  <Plus size={17} />
                </div>
                <small>{r.meta || r.tag}</small>
              </summary>
              <p>{r.text}</p>
            </details>
          ))}
        </div>
      );
    case "logos":
      return (
        <div className="fx-partners">
          {items.map((r, i) => (
            <span key={i}>{r.title}</span>
          ))}
        </div>
      );
    case "features":
      return (
        <div className="fx-feature">
          {item.image ? (
            <Picture image={item.image} />
          ) : (
            <div className="fx-symbol" aria-hidden>
              {["✦", "◎", "✶", "◒", "✳", "⟁"][pick.active % 6]}
            </div>
          )}
          <div>
            {items.map((r, i) => (
              <button key={i} onClick={() => pick.select(i)} aria-pressed={i === pick.active}>
                <span className="fx-row">
                  <strong>{r.title}</strong>
                  <ArrowUpRight size={19} />
                </span>
                {i === pick.active && <span>{r.text}</span>}
              </button>
            ))}
          </div>
        </div>
      );
    case "process":
      return (
        <div className="fx-panel fx-stack">
          <div className="fx-actions">
            {items.map((r, i) => (
              <button
                key={i}
                aria-label={r.title}
                aria-pressed={i === pick.active}
                onClick={() => pick.select(i)}
              >
                {i + 1}
                {variant === "outline" && <span>{r.title}</span>}
              </button>
            ))}
          </div>
          {variant === "ribbon" && <progress aria-label="Steps" max={items.length} value={pick.active + 1} />}
          <div className="fx-row">
            <div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </div>
            <Switcher {...pick} size={items.length} name="step" />
          </div>
        </div>
      );
    case "press":
      return (
        <div className="fx-press">
          {items.map((r, i) => (
            <details className="fx-ruled" key={keys[i]}>
              <summary className="fx-row">
                <small>
                  {r.tag} · {r.meta}
                </small>
                <strong>{r.title}</strong>
                <ArrowUpRight size={20} />
              </summary>
              <p>{r.text}</p>
            </details>
          ))}
        </div>
      );
    case "changelog":
    case "resume":
      return (
        <ol className={"fx-log fx-" + kind}>
          {items.map((r, i) => (
            <li key={i}>
              <div>{r.meta}</div>
              <div>
                <small>{r.tag}</small>
                <h3>{r.title}</h3>
                <p>{r.text}</p>
              </div>
            </li>
          ))}
        </ol>
      );
    case "jobs":
    case "directory":
    case "glossary":
      return <Directory {...props} />;
    case "reviews":
      return <Reviews {...props} />;
  }
}
