import { useRowFields, useRowIndex, useRowKeys, useRowSet } from "../RowState";
import { useLayoutEffect, useRef, useState } from "react";
import { jump } from "../fit";
import { Check, Coffee, Gift, Heart, Package, ShoppingBag, Star, Truck } from "lucide-react";
import type { Item } from "@/lib/fluid/design";
import type { retail } from "@/lib/fluid/sets/retail";
import { parsePrice, ratePrice, formatPrice, cartTotals } from "@/lib/fluid/price";
import { Picture } from "../Collections";
import { useInteractions } from "../Interactions";
import { Bar, limit, money, numeric, Stepper, Switcher, usePick } from "../extra/common";
import { Choices, collection, Metric, Select, Slider, useScratch, type ViewProps } from "./common";
import "./Retail.css";

const prices = (items: Item[]) => items.map((p) => parsePrice(p.meta));
const total = (items: Item[], selected: number[], off = 0) =>
  cartTotals(prices(items), Object.fromEntries(selected.map((n) => [n, 1])), off);
const titles = (items: Item[]) => items.map((p) => p.title);
const units = (item: Item) => limit(numeric(item.meta), 0, 1000000);
const tones = ["var(--accent)", "var(--ink)", "var(--field)", "var(--rule)"];

function Wishlist({ part, index }: ViewProps) {
  const { values, toggle } = useRowSet();
  const [only, filter] = useState(false);
  const rows = part.items.map((item, i) => ({ item, i, liked: values.includes(i) }));
  const count = rows.filter((r) => r.liked).length;
  return (
    <div className={"fa-stack fr-wish fr-wish-" + index}>
      <div className="fa-spread">
        <Choices
          name="Selection"
          options={["Collection", "Saved · " + count]}
          value={Number(only)}
          choose={(n) => filter(!!n)}
        />
        <span role="status">{total(part.items, values)} saved</span>
      </div>
      <div className={index === 1 ? "fa-list" : "fa-columns"}>
        {rows
          .filter((r) => !only || r.liked)
          .map(({ item: p, i, liked }) => (
            <div key={i}>
              {p.image && <Picture image={p.image} />}
              <div>
                <strong>{p.title}</strong>
                <p>{p.meta}</p>
              </div>
              <button
                className="fa-key"
                aria-label={"Save " + p.title}
                aria-pressed={liked}
                onClick={() => toggle(i)}
              >
                <Heart size={17} fill={liked ? "currentColor" : "none"} />
                {index !== 0 && "Save"}
              </button>
            </div>
          ))}
        {only && !count && <p>Choose a heart to save a favorite.</p>}
      </div>
    </div>
  );
}
function SizeGuide({ part, index }: ViewProps) {
  const sizes = part.items.map((p) => ({ name: p.title, width: units(p) })).sort((a, b) => a.width - b.width);
  const max = Math.max(1, Math.ceil(sizes.at(-1)!.width) + 8);
  const [value, set] = useState(sizes[Math.floor(sizes.length / 2)].width);
  const [inch, display] = useState(0);
  const closest = sizes.reduce((a, b) => (Math.abs(value - a.width) < Math.abs(value - b.width) ? a : b));
  const show = (n: number) => Number((n / (inch ? 2.54 : 1)).toFixed(1));
  const unit = inch ? " in" : " cm";
  return (
    <div className={"fa-stack fr-size fr-size-" + index}>
      <div className="fa-spread">
        <Metric name="Closest size">{closest.name}</Metric>
        <Choices name="Unit" options={["cm", "in"]} value={inch} choose={display} />
      </div>
      <Slider
        name="Garment width"
        value={show(Math.min(value, max))}
        unit={unit}
        step={0.1}
        max={show(max)}
        set={(n) => set(n * (inch ? 2.54 : 1))}
      />
      <div className={index === 0 ? "fa-list" : "fr-ruler"}>
        {sizes.map((p, i) => (
          <button key={i} className="fa-spread" aria-pressed={p === closest} onClick={() => set(p.width)}>
            <b>{p.name}</b>
            {index === 2 && (
              <div className="fa-grow">
                <Bar percent={(p.width * 100) / max} />
              </div>
            )}
            <span>{show(p.width) + unit}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
function Bundle({ part, index }: ViewProps) {
  const { values, toggle, reset } = useRowSet();
  const saved = values.filter((i) => part.items[i]);
  const discount = saved.length >= 3 ? 20 : saved.length >= 2 ? 10 : 0;
  return (
    <div className={"fr-kit fr-kit-" + index}>
      <div className={index === 0 ? "fa-columns" : "fa-list"}>
        {part.items.map((p, i) => (
          <button key={i} aria-pressed={values.includes(i)} onClick={() => toggle(i)}>
            {p.image && <Picture image={p.image} />}
            <span className="fa-grow">
              <b>{p.title}</b>
              <span>{p.meta}</span>
            </span>
            <span className="fa-symbol">{values.includes(i) ? <Check size={20} /> : "+"}</span>
          </button>
        ))}
      </div>
      <div className="fa-panel fa-stack">
        <span>Save 10% on two or 20% on three or more</span>
        {index === 2 && (
          <div className="fr-slots">
            {Array.from({ length: Math.max(3, saved.length) }, (_, i) => {
              const p = part.items[saved[i]];
              return <span key={i}>{p?.image ? <Picture image={p.image} /> : p?.title || i + 1}</span>;
            })}
          </div>
        )}
        <Metric name={saved.length + " items · " + discount + "% off"}>
          {total(part.items, saved, discount)}
        </Metric>
        <button className="fa-key" onClick={reset} disabled={!saved.length}>
          Start over
        </button>
      </div>
    </div>
  );
}
function Tracking({ part, index }: ViewProps) {
  const { active, step, select } = usePick(part.items.length);
  const current = part.items[active];
  return (
    <div className={"fr-delivery fa-stack fr-delivery-" + index}>
      <div className="fa-spread">
        <strong>Sample order</strong>
        <Switcher active={active} size={part.items.length} step={step} name="checkpoint" />
      </div>
      <div className="fr-stops">
        {part.items.map((p, i) => (
          <button key={i} aria-pressed={i === active} data-past={i < active} onClick={() => select(i)}>
            <i className="fa-symbol">
              {i < active ? <Check size={16} /> : i === active ? <Truck size={21} /> : <Package size={17} />}
            </i>
            <span>{p.title}</span>
            <small>{p.meta}</small>
          </button>
        ))}
      </div>
      {index === 0 && <Bar percent={(100 * (active + 1)) / part.items.length} />}
      <div className="fa-panel">
        <h3>{current.title}</h3>
        <p>{current.text}</p>
      </div>
    </div>
  );
}
function Shipping({ part, index }: ViewProps) {
  const { active, select } = usePick(part.items.length);
  const [weight, set] = useState(2);
  const item = part.items[active];
  return (
    <div className={"fr-post fr-post-" + index}>
      <div className="fa-stack">
        {index === 1 ? (
          <Select label="Destination" options={titles(part.items)} value={active} set={select} />
        ) : (
          <div className={index === 2 ? "fa-list" : "fa-columns"}>
            {part.items.map((p, i) => (
              <button className="fa-key" key={i} aria-pressed={i === active} onClick={() => select(i)}>
                <Truck size={18} />
                {p.title}
                <span>{formatPrice(ratePrice(p.meta, "kg"))} / kg</span>
              </button>
            ))}
          </div>
        )}
        <Slider name="Weight" min={0.25} max={30} step={0.25} value={weight} set={set} unit=" kg" />
      </div>
      <div className="fa-panel fa-stack">
        <Metric name={"Estimate · " + item.title}>
          {formatPrice(ratePrice(item.meta, "kg"), weight, true)}
        </Metric>
        {index === 1 && (
          <span>
            {weight} kg × {formatPrice(ratePrice(item.meta, "kg"))}
          </span>
        )}
        {item.text && <p>{item.text}</p>}
      </div>
    </div>
  );
}
function Swatch({ part, index }: ViewProps) {
  const { active, step, select } = usePick(part.items.length);
  const item = part.items[active];
  return (
    <div className={"fr-style fr-style-" + index}>
      <Picture image={item.image ?? "waves"} />
      <div className="fa-stack">
        <h3>{item.title}</h3>
        <b>{item.meta}</b>
        <p>{item.text}</p>
        <div className="fr-swatches">
          {part.items.map((p, i) => (
            <button aria-label={p.title} key={i} aria-pressed={i === active} onClick={() => select(i)}>
              {p.image && <Picture image={p.image} thumbnail />}
              {(index !== 0 || !p.image) && <span>{p.title}</span>}
            </button>
          ))}
        </div>
        <Switcher name="edition" active={active} size={part.items.length} step={step} />
      </div>
    </div>
  );
}
function GiftCard({ part, index }: ViewProps) {
  const [gift, write] = useScratch(part, "gift", "For your next adventure");
  const [amount, pick] = useScratch(part, "amount", 1);
  const amounts = [15, 25, 50, 100];
  return (
    <div className={"fr-gift fr-gift-" + index}>
      <div className="fr-voucher">
        <div className="fa-spread">
          <Gift size={32} />
          <b>Sample voucher</b>
        </div>
        <p>{gift}</p>
        <strong>{money(amounts[amount])}</strong>
      </div>
      <div className="fa-stack">
        <Choices name="Value" options={amounts.map((v) => "$" + v)} value={amount} choose={pick} />
        <label>
          Short message
          <textarea maxLength={120} rows={3} value={gift} onChange={(e) => write(e.currentTarget.value)} />
        </label>
        <small>Preview only · No cash value</small>
      </div>
    </div>
  );
}
function CostBreak({ part, index }: ViewProps) {
  const [count, set] = useState(1);
  const costs = prices(part.items);
  const sum = costs.reduce((n, p) => n + (p?.amount || 0), 0);
  const sameCurrency = costs.every(
    (p) => p && p.prefix === costs[0]?.prefix && p.suffix === costs[0]?.suffix,
  );
  const share = (i: number) => (sameCurrency && sum ? (100 * (costs[i]?.amount || 0)) / sum : 0);
  const each = Object.fromEntries(part.items.map((_, i) => [i, count]));
  return (
    <div className={"fr-cost fa-stack fr-cost-" + index}>
      <div className="fa-spread">
        <Metric name="Total">{cartTotals(costs, each)}</Metric>
        <Stepper name="units" value={count} min={1} onValue={set} />
      </div>
      {index === 0 && sameCurrency && (
        <div className="fr-proportions">
          {part.items.map((_, i) => (
            <i key={i} style={{ width: share(i) + "%", background: tones[i % 4] }} />
          ))}
        </div>
      )}
      <div className={index === 2 ? "fa-columns" : "fa-list"}>
        {part.items.map((p, i) => (
          <div key={i} className="fa-spread">
            {index === 0 && <span className="fr-dot" style={{ background: tones[i % 4] }} />}
            <b className="fa-grow">{p.title}</b>
            {index === 1 && (
              <span>
                {count} × {formatPrice(costs[i])}
              </span>
            )}
            <span>{formatPrice(costs[i], count, true)}</span>
            {index === 2 && sameCurrency && (
              <>
                <span>{Math.round(share(i))}%</span>
                <Bar percent={share(i)} />
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Loyalty({ part, index }: ViewProps) {
  const [stamps, collect] = useScratch(part, "stamps", 3);
  const [claimed, redeem] = useScratch(part, "claimed", 0);
  const [Icon, total] = [index === 0 ? Star : index === 1 ? Check : Coffee, 8] as const;
  return (
    <div className={"fr-loyal fr-loyal-" + index}>
      <div className="fr-card">
        <div className="fa-spread">
          <b>Rewards</b>
          <span>
            {stamps} / {total}
          </span>
        </div>
        <div>
          {Array.from({ length: total }, (_, n) => (
            <span key={n} data-full={n < stamps}>
              {n < stamps ? <Icon size={29} /> : n + 1}
            </span>
          ))}
        </div>
      </div>
      <div className="fa-stack">
        <span role="status">{claimed} rewards redeemed in this demo</span>
        <button
          className="fd-button"
          onClick={() => (stamps < total ? collect(stamps + 1) : (redeem(claimed + 1), collect(0)))}
        >
          {stamps < total ? "Collect a stamp" : "Redeem reward"}
        </button>
        <button className="fa-key" disabled={!stamps} onClick={() => collect(stamps - 1)}>
          Undo stamp
        </button>
      </div>
    </div>
  );
}
function Stock({ part, index }: ViewProps) {
  const [counts, update] = useRowFields<number>(part, "stock", {});
  const levels = part.items.map((p, i) => counts[i] ?? Math.round(units(p)));
  const max = Math.max(...levels, 20);
  return (
    <div className={"fr-stock fa-stack fr-stock-" + index}>
      <div className="fa-spread">
        <b>{levels.reduce((a, b) => a + b, 0)} in stock</b>
        <button className="fa-key" onClick={() => update({})}>
          Reset inventory
        </button>
      </div>
      <div className={index === 0 ? "fa-columns" : "fa-list"}>
        {part.items.map((p, i) => (
          <div key={i}>
            {index !== 2 && p.image && <Picture image={p.image} />}
            <div className="fa-grow">
              <b>{p.title}</b>
              <p>{!levels[i] ? "Empty" : levels[i] < 5 ? "Low stock" : "Available"}</p>
              {index === 2 && <Bar percent={(100 * levels[i]) / max} />}
            </div>
            <Stepper
              name={p.title + " stock"}
              value={levels[i]}
              onValue={(v) => update({ ...counts, [i]: v })}
              max={1e6}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
function Returns({ part, index }: ViewProps) {
  const { values, toggle } = useRowSet();
  const [reason, set] = useState(0),
    [review, show] = useState(false);
  const reasons = ["Changed my mind", "Damaged item", "Wrong edition"];
  const selected = values.filter((n) => part.items[n]);
  const editing = !review || !selected.length;
  const slip = (
    <div className="fr-slip fa-stack">
      <strong>Return slip · Preview only</strong>
      {selected.map((i) => (
        <span key={i}>{part.items[i].title}</span>
      ))}
      <span>{reasons[reason]}</span>
      <b>{total(part.items, selected)}</b>
    </div>
  );
  return (
    <div className={"fr-return fr-return-" + index}>
      {editing ? (
        <div className="fa-stack">
          <div className={index === 1 ? "fa-columns" : "fa-list"}>
            {part.items.map((p, i) => (
              <button
                className="fa-key"
                aria-pressed={selected.includes(i)}
                key={i}
                onClick={() => toggle(i)}
              >
                {p.image && <Picture image={p.image} thumbnail />}
                {p.title}
                {selected.includes(i) && <Check size={17} />}
              </button>
            ))}
          </div>
          <Select label="Reason" options={reasons} value={reason} set={set} />
          {index !== 2 && (
            <button className="fd-button" disabled={!selected.length} onClick={() => show(true)}>
              Preview return
            </button>
          )}
        </div>
      ) : (
        <button className="fa-key" onClick={() => show(false)}>
          Edit request
        </button>
      )}
      {(!editing || index === 2) && slip}
    </div>
  );
}
function Auction({ part, index }: ViewProps) {
  const [bids, offer] = useScratch(part, "bids", [60, 55, 50]);
  const [amount, up] = useState(5);
  return (
    <div className={"fr-bid fr-bid-" + index}>
      <Picture image={part.image ?? "vessels"} />
      <div className="fa-stack">
        <Metric name="Current bid · Demo">{money(bids[0])}</Metric>
        {index !== 0 && (
          <div className="fr-bids">
            {bids.slice(0, 5).map((v, n) => (
              <span key={n}>
                #{bids.length - n} · {money(v)}
              </span>
            ))}
          </div>
        )}
        <Slider name="Raise by" value={amount} set={up} min={1} unit=" USD" />
        <button className="fd-button" onClick={() => offer([bids[0] + amount, ...bids])}>
          Try a {money(bids[0] + amount)} bid
        </button>
        <button className="fa-key" disabled={bids.length <= 3} onClick={() => offer(bids.slice(1))}>
          Undo bid
        </button>
      </div>
    </div>
  );
}
function Rental({ part, index }: ViewProps) {
  const { active, select } = usePick(part.items.length);
  const [days, set] = useState(3),
    [extra, add] = useState(false);
  const p = part.items[active],
    price = ratePrice(p.meta, "day");
  return (
    <div className={"fr-hire fr-hire-" + index}>
      {p.image && <Picture image={p.image} />}
      <div className="fa-stack">
        <Choices name="Equipment" options={titles(part.items)} value={active} choose={select} />
        <strong>{p.text}</strong>
        <span>{formatPrice(price)} per day</span>
        {index === 0 ? (
          <div className="fr-week">
            {Array.from({ length: 14 }, (_, i) => (
              <button
                key={i}
                aria-label={"Rent for " + (i + 1) + " days"}
                aria-pressed={i < days}
                onClick={() => set(i + 1)}
              >
                {i + 1}
              </button>
            ))}
          </div>
        ) : (
          <Stepper name="days" min={1} max={14} value={days} onValue={set} />
        )}
        <button className="fa-key" aria-pressed={extra} onClick={() => add(!extra)}>
          {extra && <Check size={16} />}Add cover · 10%
        </button>
        <Metric name={"Estimate · " + days + (days === 1 ? " day" : " days")}>
          {formatPrice(price, days * (extra ? 1.1 : 1), true)}
        </Metric>
      </div>
    </div>
  );
}
function Services({ part, index }: ViewProps) {
  const { values, toggle, reset } = useRowSet();
  const [start, choose] = useScratch(part, "appointment", 9 * 60);
  const segments = values.filter((i) => part.items[i]).map((i) => part.items[i]);
  const mins = segments.reduce((sum, p) => sum + Math.round(units(p)), 0);
  const clock = (n: number) =>
    [Math.floor(n / 60) % 24, n % 60].map((v) => String(v).padStart(2, "0")).join(":") +
    (n >= 1440 ? " +" + Math.floor(n / 1440) + "d" : "");
  return (
    <div className={"fr-services fr-services-" + index}>
      <div className={index === 0 ? "fa-columns" : "fa-list"}>
        {part.items.map((p, i) => (
          <button key={i} className="fa-spread" aria-pressed={values.includes(i)} onClick={() => toggle(i)}>
            <div className="fa-grow">
              <b>{p.title}</b>
              <p>{p.text}</p>
            </div>
            <span>
              {units(p)} min {values.includes(i) && "✓"}
            </span>
          </button>
        ))}
      </div>
      <div className="fa-panel fa-stack">
        {index === 2 && (
          <>
            <label>
              Start time
              <select value={start} onChange={(e) => choose(Number(e.currentTarget.value))}>
                {[540, 570, 600, 660, 780, 840, 900, 960].map((n) => (
                  <option key={n} value={n}>
                    {clock(n)}
                  </option>
                ))}
              </select>
            </label>
            <ol className="fr-appointment">
              {segments.map((item, i) => (
                <li key={i}>
                  <b>
                    {clock(start + segments.slice(0, i).reduce((sum, p) => sum + Math.round(units(p)), 0))}
                  </b>
                  <span>{item.title}</span>
                </li>
              ))}
            </ol>
            <p>
              {segments.length ? "Finish by " + clock(start + mins) : "Choose services to plan the visit."}
            </p>
          </>
        )}
        <Metric name="Selected duration">
          {Math.floor(mins / 60)}h {mins % 60}m
        </Metric>
        <button className="fa-key" onClick={reset}>
          Clear selection
        </button>
      </div>
    </div>
  );
}
const week = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function Availability({ part, index }: ViewProps) {
  const [current, select] = useRowIndex(null);
  const [date, choose] = useState(0);
  const [filter, set] = useState(0);
  const room = current === null ? undefined : part.items[current];
  const keys = useRowKeys();
  const [schedule] = useState(() => new Map(keys.map((key, i) => [key, i])));
  return (
    <div className={"fr-open fa-stack fr-open-" + index}>
      {index === 1 && (
        <Choices name="Days" options={["All", "Weekdays", "Weekend"]} value={filter} choose={set} />
      )}
      <div className={index === 2 ? "fa-columns" : "fa-list"}>
        {part.items.map((p, i) => (
          <div key={i}>
            <div>
              <b>{p.title}</b>
              <p>{p.text}</p>
            </div>
            <div>
              {week.map((day, n) => {
                const free = ((schedule.get(keys[i]) ?? 0) * 13 + n) % 4 !== 2;
                if (index === 1 && ((filter === 1 && n >= 5) || (filter === 2 && n < 5))) return null;
                return (
                  <button
                    key={n}
                    aria-label={day + (free ? " · Open" : " · Full") + " · " + p.title}
                    aria-pressed={current === i && date === n}
                    disabled={!free}
                    onClick={() => {
                      select(current === i && date === n ? null : i);
                      choose(n);
                    }}
                  >
                    {day}
                    {index === 2 && (free ? " · Open" : " · Full")}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="fa-spread">
        <span role="status">
          {room && current !== null ? room.title + " · " + week[date] : "Select an opening"} · Sample week
        </span>
        <button className="fa-key" onClick={() => select(null)}>
          Clear
        </button>
      </div>
    </div>
  );
}
function Checkout({ part, index }: ViewProps) {
  const { bag, offer, keysFor } = useInteractions();
  const fallback = useRowKeys();
  const rowKeys = bag ? keysFor?.(bag.products) : fallback;
  const root = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<number | null>(null);
  const [example, set] = useRowFields<number>(part, "quantity", { 0: 1, 1: 1 });
  const [method, choose] = useScratch(part, "delivery", 0);
  const [review, show] = useState(false);
  const items = bag?.products.items ?? part.items;
  const qty = bag?.quantities ?? example;
  const count = items.reduce((n, _, i) => n + (qty[i] || 0), 0);
  const discount = offer?.active ? offer.percent : 0;
  const total = cartTotals(prices(items), qty, discount);
  const sealed = review && !!count;
  const methods = ["In store", "Curbside", "Locker"];
  useLayoutEffect(() => {
    if (returnFocus.current === null) return;
    const rows = root.current?.querySelectorAll<HTMLButtonElement>("[data-source-row] button:first-child");
    const button =
      rows?.[Math.min(rows.length - 1, returnFocus.current)] ??
      root.current?.querySelector<HTMLButtonElement>(".fr-continue");
    returnFocus.current = null;
    button?.focus({ preventScroll: true });
  }, [count]);
  function change(i: number, n: number) {
    if (!bag) return set({ ...example, [i]: n });
    if (n === 0 && root.current?.contains(document.activeElement)) {
      returnFocus.current = items.slice(0, i).filter((_, j) => qty[j]).length;
    }
    bag.change(i, n);
  }
  return (
    <div
      className={"fr-checkout fr-checkout-" + index}
      data-empty={(!!bag && !count) || undefined}
      ref={root}
    >
      <div className="fa-stack">
        {bag && !count && (
          <p role="status">Your bag is empty. Add something from the collection to see it here.</p>
        )}
        {(count > 0 || !bag) && (
          <div className={index === 2 ? "fa-columns" : "fa-list"}>
            {items.map((p, i) =>
              (sealed || bag) && !qty[i] ? null : (
                <div
                  className="fa-spread"
                  key={rowKeys?.[i] ?? i}
                  data-source-id={bag?.products.id}
                  data-source-row={i}
                >
                  {p.image && <Picture image={p.image} thumbnail />}
                  <div className="fa-grow">
                    <strong>{p.title}</strong>
                    <p>{formatPrice(parsePrice(p.meta), sealed ? qty[i] : 1, true)}</p>
                  </div>
                  {sealed ? (
                    <b>× {qty[i]}</b>
                  ) : (
                    <Stepper name={"checkout " + p.title} value={qty[i] || 0} onValue={(n) => change(i, n)} />
                  )}
                </div>
              ),
            )}
          </div>
        )}
        {bag && (
          <button className="fr-continue fd-secondary" onClick={() => jump(bag.products.id)}>
            {count ? "Continue shopping" : "Browse products"}
          </button>
        )}
      </div>
      <div className="fa-panel fa-stack">
        <div className="fa-flex" aria-live="polite">
          <ShoppingBag size={20} />
          {count} {count === 1 ? "item" : "items"}
          {bag ? " in your bag" : ""}
        </div>
        {sealed ? (
          <strong>Collect · {methods[method]}</strong>
        ) : (
          (count > 0 || !bag) && <Select label="Collection" options={methods} value={method} set={choose} />
        )}
        {(count > 0 || !bag) && (
          <Metric name={discount ? "Total · " + discount + "% off" : "Total"}>{total}</Metric>
        )}
        <button className="fd-button" disabled={!count} onClick={() => show(!sealed)}>
          {sealed ? "Edit items" : "Preview order"}
        </button>
        <small>Local preview · No order is placed</small>
      </div>
    </div>
  );
}

export default collection<keyof typeof retail>({
  wishlist: Wishlist,
  fitguide: SizeGuide,
  bundle: Bundle,
  ordersteps: Tracking,
  shipping: Shipping,
  variantswatch: Swatch,
  giftcard: GiftCard,
  costbreak: CostBreak,
  loyalty: Loyalty,
  stockroom: Stock,
  returns: Returns,
  auctions: Auction,
  lease: Rental,
  servicepick: Services,
  availability: Availability,
  checkout: Checkout,
});
