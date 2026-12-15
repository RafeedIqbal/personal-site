import { useRowFields, useRowIndex } from "../RowState";
import { cartTotals, couponCode, formatPrice, parsePrice } from "@/lib/fluid/price";
import { useLayoutEffect, useRef, useState } from "react";
import { jump } from "../fit";
import { useInteractions } from "../Interactions";
import { Check, ChevronRight, MapPin, ShoppingBag, Tickets } from "lucide-react";
import { Picture, Choices } from "../Collections";
import { type Props, useSet, Bar, Stepper, CopyText, numeric, money, Finder } from "./common";

function Quantity({ name, value, set }: { name: string; value: number; set: (n: number) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const restore = useRef(false);
  function change(next: number) {
    // Adding the first item and removing the last replace the focused button.
    restore.current = (!next || !value) && !!root.current?.contains(document.activeElement);
    set(next);
  }
  useLayoutEffect(() => {
    if (!restore.current) return;
    restore.current = false;
    root.current?.querySelector<HTMLButtonElement>("button:last-child")?.focus({ preventScroll: true });
  }, [value]);
  return (
    <div className="fx-quantity" ref={root}>
      {value ? (
        <Stepper name={name + " quantity"} value={value} onValue={change} />
      ) : (
        <button className="fd-button" onClick={() => change(1)} aria-label={"Add to bag · " + name}>
          <ShoppingBag size={17} /> Add to bag
        </button>
      )}
    </div>
  );
}
function Cart({ part }: Props) {
  const { kind, items, settings, title } = part;
  const [privateQty, update] = useRowFields<number>(part, "private bag");
  const [expanded, set] = useState(false);
  const { offer, bag, bagFor, design } = useInteractions();
  const checkouts = design?.parts.filter((p) => p.kind === "checkout");
  const destination = bag?.products.id === part.id && checkouts?.length === 1 ? checkouts[0] : undefined;
  const shared = kind === "products" ? bagFor?.(part) : undefined;
  const qty = shared?.quantities ?? privateQty;
  const count = items.reduce((n, _, i) => n + (qty[i] || 0), 0);
  const prices = items.map((r) => parsePrice(r.meta));
  const product = kind === "products";
  const applied = product && offer?.active ? offer : undefined;
  const total = cartTotals(prices, qty, applied?.percent);
  const [filter, choose] = useState("All");
  const [query, search] = useState("");
  const options = [...new Set(items.map((r) => r.tag).filter((s): s is string => !!s && s !== "All"))];
  const showFilter = product && settings.filter !== false && options.length > 1;
  const matches = items
    .map((r, i) => ({ r, i }))
    .filter(
      ({ r }) =>
        (!showFilter || !options.includes(filter) || r.tag === filter) &&
        (!settings.search ||
          [r.title, r.text, r.tag].join(" ").toLowerCase().includes(query.toLowerCase().trim())),
    );
  const active = showFilter && options.includes(filter) ? filter : "All";
  const custom = kind === "customizer";
  const cards = product && settings.variant !== "list";
  function change(i: number, v: number) {
    if (shared) shared.change(i, v);
    else update((q) => ({ ...q, [i]: v }));
  }
  return (
    <div className="fx-stack">
      {settings.search && <Finder label={title} value={query} set={search} />}
      {showFilter && (
        <Choices active={active} select={choose} label="Product categories" labels={["All", ...options]} />
      )}
      {!matches.length && (
        <div className="fx-actions">
          No matching items.
          <button
            onClick={() => {
              search("");
              choose("All");
            }}
          >
            Show all
          </button>
        </div>
      )}
      <div
        className={
          "fv-products " + (kind === "estimate" || settings.variant === "list" ? "fx-stack" : "fx-grid")
        }
      >
        {matches.map(({ r, i }) => (
          <div
            data-source-row={i}
            className={
              settings.variant === "list"
                ? "fx-product-row fx-row fx-ruled"
                : cards
                  ? "fx-stack fx-product-card"
                  : custom
                    ? "fx-stack"
                    : "fx-row fx-ruled"
            }
            key={i}
          >
            {!cards && r.image && <Picture image={r.image} />}
            {cards ? (
              <>
                {r.image && (
                  <div className="fx-product-photo">
                    <Picture image={r.image} />
                  </div>
                )}
                <h3 data-edit-field="title">{r.title}</h3>
                <span className="fx-price" data-edit-field="meta">
                  {formatPrice(prices[i], 1, true)}
                </span>
                {r.text && <p>{r.text}</p>}
              </>
            ) : (
              <div className="fx-stack">
                <div className="fx-row">
                  <h3 data-edit-field="title">{r.title}</h3>
                  <span data-edit-field="meta">{formatPrice(prices[i], 1, true)}</span>
                </div>
                {r.text && <p>{r.text}</p>}
              </div>
            )}
            {custom ? (
              <button
                className={qty[i] ? "fd-button" : "fd-secondary"}
                aria-label={(qty[i] ? "Included" : "Include") + " · " + r.title}
                aria-pressed={!!qty[i]}
                onClick={() => change(i, qty[i] ? 0 : 1)}
              >
                {qty[i] ? (
                  <>
                    <Check size={17} /> Included
                  </>
                ) : (
                  "Include"
                )}
              </button>
            ) : product ? (
              <Quantity name={r.title} value={qty[i] || 0} set={(v) => change(i, v)} />
            ) : (
              <Stepper name={r.title + " quantity"} value={qty[i] || 0} onValue={(v) => change(i, v)} />
            )}
          </div>
        ))}
      </div>
      <div className={destination ? "fx-linked-bag fx-stack" : "fx-panel fx-stack"}>
        <div className="fx-row">
          <span aria-live="polite">
            {product ? "Shopping bag" : custom ? "Selected" : "Estimate"} · {count}{" "}
            {count === 1 ? "item" : "items"}
          </span>
          <strong
            className={destination || (product && !count) ? "fx-subtotal" : "fx-number"}
            aria-live="polite"
          >
            {total}
          </strong>
          <div className="fx-actions">
            <button disabled={!count} onClick={() => (shared ? shared.clear() : update({}))}>
              Clear
            </button>
            {destination ? (
              <button onClick={() => jump(destination.id)}>
                View bag <ChevronRight size={16} />
              </button>
            ) : (
              <button aria-expanded={expanded} onClick={() => set(!expanded)}>
                {expanded ? "Hide details" : "Review"}
                <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>
        {applied && (
          <div className="fx-row">
            <span>
              {applied.code} · {applied.percent}% off
            </span>
            <button className="fd-secondary" onClick={applied.toggle}>
              Remove discount
            </button>
          </div>
        )}
        {expanded && !destination && (
          <div>
            {!count && <p>{product ? "Your bag is empty." : "Select items to see a breakdown."}</p>}
            {items.map(
              (r, i) =>
                qty[i] > 0 && (
                  <div key={i} className="fx-row fx-ruled">
                    <span>
                      {qty[i]} × {r.title}
                    </span>
                    <b>{formatPrice(prices[i], qty[i], true)}</b>
                  </div>
                ),
            )}
            {applied && (
              <div className="fx-row fx-ruled">
                <span>Before discount</span>
                <b>{cartTotals(prices, qty)}</b>
              </div>
            )}
          </div>
        )}
        {!destination && (
          <small>
            {product ? "Preview only. No orders or payments." : "Local preview only. No transactions."}
          </small>
        )}
      </div>
    </div>
  );
}
function Menu({ part: { items } }: Props) {
  const [filter, set] = useState("All");
  const cats = [...new Set(items.map((r) => r.tag).filter((s): s is string => !!s && s !== "All"))];
  const active = cats.includes(filter) ? filter : "All";
  return (
    <div className="fx-stack">
      {cats.length > 0 && (
        <Choices labels={["All", ...cats]} active={active} select={set} label="Menu sections" />
      )}
      <div className="fx-menu">
        {items.map(
          (r, i) =>
            (active === "All" || r.tag === active) && (
              <div key={i}>
                {r.image && <Picture image={r.image} />}
                <div>
                  <div className="fx-menu-head">
                    <h3>{r.title}</h3>
                    <span />
                    <b>{r.meta}</b>
                  </div>
                  <p>{r.text}</p>
                </div>
              </div>
            ),
        )}
      </div>
    </div>
  );
}

function Booking({ part: { items, settings } }: Props) {
  const [day, setDay] = useState(""),
    [slot, set] = useRowIndex(-1),
    [confirm, preview] = useState(false);
  const today = new Date();
  const dates = Array.from({ length: 7 }, (_, i) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + i).toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
    }),
  );
  const date = day || dates[0];
  return (
    <div className="fx-panel fx-stack">
      <Choices
        active={date}
        select={(d) => {
          setDay(d);
          preview(false);
          set(-1);
        }}
        labels={dates}
        label="Visit date"
      />
      <div className="fx-actions fx-times" data-list={settings.variant === "list"}>
        {items.map((r, i) => (
          <button
            key={i}
            aria-pressed={slot === i}
            onClick={() => {
              set(i);
              preview(false);
            }}
          >
            {r.title}
            {settings.variant === "list" && (
              <small>{[r.tag, r.meta, r.text].filter(Boolean).join(" · ")}</small>
            )}
          </button>
        ))}
      </div>
      <div className="fx-row">
        <button disabled={!items[slot]} className="fd-button" onClick={() => preview(true)}>
          Preview reservation
        </button>
        <output>
          {confirm && items[slot]
            ? date + " · " + items[slot].title + " · No reservation sent."
            : "Select a date and time. No reservation will be sent."}
        </output>
      </div>
    </div>
  );
}
function Seats({ part }: Props) {
  const local = useSet<string>();
  const seats = useInteractions().selectionFor?.(part) ?? local;
  return (
    <div className="fx-theater">
      <div>Screen</div>
      <div className="fx-seats">
        {Array.from({ length: 36 }, (_, i) => {
          const name = "ABCDEF"[Math.floor(i / 6)] + ((i % 6) + 1);
          return (
            <button
              key={name}
              className="fx-choice"
              aria-pressed={seats.values.includes(name)}
              aria-label={"Seat " + name}
              disabled={[3, 8, 11, 18, 19].includes(i)}
              onClick={() => seats.toggle(name)}
            >
              {name}
            </button>
          );
        })}
      </div>
      <output>{seats.values.length > 0 ? "Selected · " + seats.values.join(", ") : "Pick a seat"}</output>
      <small>Preview only. No seats are booked.</small>
    </div>
  );
}
function Pledge({
  part: {
    items,
    settings: { variant },
  },
}: Props) {
  const [gift, set] = useState(0);
  const goal = Math.max(1, numeric(items[1].meta, 5000)),
    current = Math.max(0, numeric(items[0].meta, 500)) + gift;
  return (
    <div className="fx-panel fx-stack">
      <div className="fx-row">
        <strong className="fx-number">{money(current)}</strong>
        <span>of {money(goal)}</span>
      </div>
      {variant === "dial" ? (
        <div className="fv-donation">
          <svg aria-hidden="true" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="43" fill="none" stroke="var(--paper)" strokeWidth="10" />
            <circle
              cx="50"
              cy="50"
              r="43"
              pathLength="100"
              fill="none"
              stroke="var(--strong)"
              strokeDasharray={Math.min((current / goal) * 100, 100) + " 100"}
              transform="rotate(-90 50 50)"
              strokeWidth="10"
            />
          </svg>
          <strong>{Math.round((current / goal) * 100)}%</strong>
        </div>
      ) : variant === "steps" ? (
        <div className="fv-steps" aria-label="Funding milestones" role="group">
          {[0.25, 0.5, 0.75, 1].map((level) => (
            <div key={level} data-met={current >= level * goal}>
              <strong>{level * 100}%</strong>
              <span>{money(level * goal)}</span>
              {current >= level * goal && <span>Reached</span>}
            </div>
          ))}
        </div>
      ) : (
        <Bar percent={(current / goal) * 100} />
      )}
      <div className="fx-actions">
        {[10, 25, 50].map((n) => (
          <button key={n} onClick={() => set((current) => current + n)}>
            Pledge {"$" + n}
          </button>
        ))}
        <button onClick={() => set(0)}>Reset</button>
      </div>
      <output>
        {gift ? "You pledged " + money(gift) + " in this preview. " : ""}No payment will be taken.
      </output>
    </div>
  );
}
function Locations({ part: { items, title } }: Props) {
  const [q, set] = useState("");
  const filtered = items.filter((r) =>
    [r.title, r.text, r.tag].join(" ").toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className="fx-stack">
      <Finder value={q} set={set} label={title} />
      {filtered.map((r, i) => (
        <div className="fx-row fx-ruled" key={i}>
          <div className="fx-actions">
            <MapPin size={22} />
            <div>
              <b>{r.title}</b>
              <p>{r.text}</p>
            </div>
          </div>
          <span>{r.meta}</span>
        </div>
      ))}
      {!filtered.length && (
        <div className="fx-actions">
          <span>No matches.</span>
          <button onClick={() => set("")}>All locations</button>
        </div>
      )}
    </div>
  );
}
export default function Shop(props: Props) {
  const [opened, set] = useState(false);
  const { items, title, text, kind } = props.part;
  const { offer, seats } = useInteractions();
  switch (kind) {
    case "products":
    case "customizer":
    case "estimate":
      return <Cart {...props} />;
    case "menu":
      return <Menu {...props} />;
    case "reservation":
      return <Booking {...props} />;
    case "ticket":
      return (
        <div className="fx-ticket">
          <div>
            <Tickets size={35} />
            <h3>{title}</h3>
            <p>{text}</p>
            <dl className="fx-row">
              {items
                .filter((r) => !seats || !/^seats?$/i.test(r.title))
                .map((r, i) => (
                  <div key={i}>
                    <dt>{r.title}</dt>
                    <dd>{r.meta || r.text}</dd>
                  </div>
                ))}
              {seats && (
                <div>
                  <dt>Seats</dt>
                  <dd aria-live="polite">{seats.values.join(", ") || "Select seats"}</dd>
                </div>
              )}
            </dl>
          </div>
          <div aria-hidden="true">
            <i />
          </div>
        </div>
      );
    case "seating":
      return <Seats {...props} />;
    case "specs":
      if (props.part.settings.variant === "options")
        return (
          <div className="fv-compare-list">
            {["Option A", "Option B"].map((label, n) => (
              <div key={label}>
                <h3>{label}</h3>
                <dl>
                  {items.map((r, i) => (
                    <div key={i}>
                      <dt>{r.title}</dt>
                      <dd>{n ? r.meta || r.text : r.tag}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        );
      return (
        <div className="fx-specs">
          <div>
            <b>Feature</b>
            <b>Option A</b>
            <b>Option B</b>
          </div>
          {items.map((r, i) => (
            <div key={i}>
              <strong>{r.title}</strong>
              <span>{r.tag}</span>
              <span>{r.meta || r.text}</span>
            </div>
          ))}
        </div>
      );
    case "coupon":
      return (
        <div className="fx-coupon fx-row">
          {props.part.settings.variant === "badge" && <Tickets aria-hidden size={44} />}
          {props.part.settings.variant === "strip" && <span>{title}</span>}
          {opened ? (
            <>
              <strong>{couponCode(text)}</strong>
              <CopyText value={couponCode(text)} />
              {offer && (
                <button className="fd-button" aria-pressed={offer.active} onClick={offer.toggle}>
                  {offer.active ? "Applied to bag" : "Apply to bag"}
                </button>
              )}
            </>
          ) : (
            <button onClick={() => set(true)} className="fd-button">
              Reveal code
            </button>
          )}
        </div>
      );
    case "fundraiser":
      return <Pledge {...props} />;
    case "hours":
      return (
        <dl className="fx-hours">
          {items.map((r, i) => (
            <div className="fx-row fx-ruled" key={i}>
              <dt>{r.title}</dt>
              <dd>{r.meta || r.text}</dd>
            </div>
          ))}
        </dl>
      );
    case "locations":
      return <Locations {...props} />;
  }
}
