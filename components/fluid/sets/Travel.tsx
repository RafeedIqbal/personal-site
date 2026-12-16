import { useRowFields, useRowIndex, useRowKeys, useRowSet } from "../RowState";
import { useState } from "react";
import { ArrowRight, ArrowRightLeft, Check, MapPin, Plane, TrainFront, Wind } from "lucide-react";
import type { travel } from "@/lib/fluid/sets/travel";
import { packedBag } from "@/lib/fluid/packing";
import { formatPrice, ratePrice } from "@/lib/fluid/price";
import { Picture } from "../Collections";
import { Bar, Finder, Stepper, Switcher, limit, numeric, usePick } from "../extra/common";
import { Choices, collection, Metric, Select, Slider, type ViewProps } from "./common";
import { point, polar, spread, sweep } from "./geometry";
import "./Travel.css";

const values = (part: ViewProps["part"]) => part.items.map((p) => numeric(p.meta));
const stops = (part: ViewProps["part"]) => part.items.map((p) => p.title);
const sum = (values: number[]) => values.reduce((s, n) => s + n, 0);
const pad = (n: number) => String(n).padStart(2, "0");
const hrs = (n: number) => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
function Rail({ part, index }: ViewProps) {
  const [filter, set] = useState(0);
  const services = ["All", ...new Set(part.items.map((p) => p.text || "Local"))];
  const favorites = useRowSet();
  return (
    <div className={"fv-rail fv-rail-" + index + " fa-stack"}>
      <div className="fa-spread">
        <Choices name="Service" options={services} value={filter} choose={set} />
        <span>Sample board · Tap to pin</span>
      </div>
      <div className={index === 0 ? "fa-list" : "fa-columns"}>
        {part.items
          .map((p, i) => ({ p, i, active: favorites.values.includes(i) }))
          .filter(({ p }) => !filter || services[filter] === (p.text || "Local"))
          .sort((a, b) => Number(b.active) - Number(a.active))
          .map(({ p, i, active }) => {
            const [h, m] = (p.meta || "0:0").split(":").map((s) => numeric(s));
            return (
              <button key={i} aria-pressed={active} onClick={() => favorites.toggle(i)}>
                {index === 1 ? (
                  <svg viewBox="0 0 64 64" aria-hidden>
                    <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="3" />
                    <path
                      d={
                        "M" +
                        point(30 * h + (m ?? 0) / 2, 16, 32, 32) +
                        "L32 32 " +
                        point((m ?? 0) * 6, 25, 32, 32)
                      }
                      stroke="currentColor"
                      strokeWidth="3"
                      fill="none"
                    />
                  </svg>
                ) : (
                  <TrainFront size={20} />
                )}
                <b>{p.meta}</b>
                <strong>{p.title}</strong>
                <span>{p.text}</span>
                <span>Platform {p.tag || "–"}</span>
                {active && <Check size={16} />}
              </button>
            );
          })}
      </div>
    </div>
  );
}
function Metro({ part, index }: ViewProps) {
  const stations = stops(part);
  const [start, a] = useRowIndex(0),
    [finish, b] = useRowIndex(stations.length - 1);
  const x = Math.min(stations.length - 1, start),
    y = Math.min(stations.length - 1, finish);
  const left = Math.min(x, y),
    right = Math.max(x, y);
  const chosen = (i: number) => i >= left && i <= right;
  const minutes = sum(
    values(part)
      .slice(left + 1, right + 1)
      .map((v) => Math.max(0, v)),
  );
  const coords = stations.map((_, i) =>
    index === 1
      ? polar((360 * i) / stations.length, 102, 150, 134)
      : {
          x: 22 + spread(i, stations.length, 256),
          y: index === 2 ? 28 + spread(i, stations.length, 202) : 50,
        },
  );
  return (
    <div className={"fv-metro fv-metro-" + index + " fa-stack"}>
      <svg
        viewBox={"0 0 300 " + (index === 0 ? 83 : 268)}
        role="img"
        aria-label={stations.slice(left, right + 1).join(" to ")}
      >
        {coords.map(({ x, y }, i) =>
          i > 0 ? (
            <path
              key={i}
              d={
                "M" +
                coords[i - 1].x +
                " " +
                coords[i - 1].y +
                (index === 2 ? "H" + x + "V" + y : "L" + x + " " + y)
              }
              fill="none"
              stroke={chosen(i - 1) && chosen(i) ? "var(--strong)" : "var(--rule)"}
              strokeWidth="6"
            />
          ) : null,
        )}
        {coords.map((at, i) => (
          <g key={i}>
            <circle
              r={x === i || y === i ? 9 : 5}
              cx={at.x}
              cy={at.y}
              strokeWidth="3"
              fill="var(--paper)"
              stroke={chosen(i) ? "var(--strong)" : "var(--field)"}
            />
            {stations.length <= 11 && (
              <text x={at.x} y={at.y + (index === 1 && at.y > 135 ? 22 : -14)}>
                {i + 1}
              </text>
            )}
          </g>
        ))}
      </svg>
      <div className="fa-flex">
        <Select label="Origin" options={stations.map((s, i) => i + 1 + ". " + s)} value={x} set={a} />
        <button
          className="fa-key"
          aria-label="Reverse route"
          onClick={() => {
            a(y);
            b(x);
          }}
        >
          <ArrowRightLeft size={18} />
        </button>
        <Select label="Destination" options={stations.map((s, i) => i + 1 + ". " + s)} value={y} set={b} />
      </div>
      <div className="fa-spread">
        <b>
          {right - left} stops · {minutes} min
        </b>
        <span>Illustrative line</span>
      </div>
    </div>
  );
}
function Flight({ part, index }: ViewProps) {
  const { active, select, step } = usePick(part.items.length);
  return (
    <div className={"fa-stack fv-air fv-air-" + index}>
      {index === 0 && (
        <svg viewBox="0 0 500 144" aria-hidden>
          <path
            d="M15 121 Q250 -68 485 121"
            stroke="var(--field)"
            strokeWidth="2"
            strokeDasharray="4 6"
            fill="none"
          />
          {part.items.map((_, i) => {
            const t = spread(i, part.items.length, 1),
              x = 15 + 470 * t,
              y = 121 - 378 * t * (1 - t);
            return i === active ? (
              <Plane key={i} x={x - 15} y={y - 15} size={30} stroke="var(--strong)" fill="var(--wash)" />
            ) : (
              <circle cx={x} cy={y} key={i} r="6" fill="var(--strong)" />
            );
          })}
        </svg>
      )}
      <div className="fv-stations">
        {part.items.map((p, i) => (
          <button key={i} aria-pressed={active === i} onClick={() => select(i)}>
            {index === 2 && <Plane size={20} />}
            <b>{p.tag}</b>
            <span>{p.title}</span>
            <strong>{p.meta}</strong>
          </button>
        ))}
      </div>
      <div className="fa-spread">
        <span>Sample itinerary · {part.items[active].title}</span>
        <Switcher name="airport" active={active} size={part.items.length} step={step} />
      </div>
    </div>
  );
}
function Packing({ part, index }: ViewProps) {
  const [quantities, pack] = useRowFields<number>(part, "bag", { 0: 1, 1: 1 });
  const [max, set] = useState(5);
  const keys = useRowKeys();
  const { items, kg, packed, missing, weighed } = packedBag(part.items, quantities);
  const progress = weighed ? kg / max : packed / items.length;
  const weight = kg > 0 && kg < 0.001 ? "<0.001" : Number(kg.toFixed(3));
  return (
    <div className={"fv-bag fv-bag-" + index}>
      <div className="fa-stack fa-panel">
        <Metric name={weighed ? (missing ? "Known weight" : "Packed") : "Packed items"}>
          {weighed ? weight + " kg" : packed + " / " + items.length}
        </Metric>
        {index === 1 ? (
          <div className="fv-case">
            <div style={{ height: limit(progress * 100) + "%" }} />
          </div>
        ) : (
          <Bar percent={100 * progress} />
        )}
        <div role="status">
          {weighed && (
            <b>
              {Math.abs(kg - max).toFixed(2)} kg {kg > max ? "over" : "left"}
            </b>
          )}
          <p>
            {packed} of {items.length} packed
          </p>
          {weighed && missing > 0 && (
            <p>
              {missing} packed {missing === 1 ? "item has" : "items have"} no weight.
            </p>
          )}
        </div>
        {weighed && <Slider name="Allowance" min={1} max={30} value={max} unit=" kg" set={set} />}
      </div>
      <div className={index === 0 ? "fa-columns" : "fa-list"}>
        {part.items.map((p, i) => {
          const quantity = quantities[i] ?? 0;
          const change = (n: number) => pack({ ...quantities, [i]: n });
          return (
            <div key={keys[i]} className="fa-spread" data-source-row={i}>
              <label className="fv-check">
                <input
                  type="checkbox"
                  checked={quantity > 0}
                  onChange={(e) => change(e.target.checked ? 1 : 0)}
                />
                <strong data-edit-field="title">{p.title}</strong>
              </label>
              {items[i].label && <span data-edit-field="meta">{items[i].label}</span>}
              <Stepper name={p.title} value={quantity} onValue={change} />
              {p.text && <small data-edit-field="text">{p.text}</small>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
function Profile({ part, index }: ViewProps) {
  const { active, select } = usePick(part.items.length);
  const heights = values(part);
  const min = Math.min(...heights),
    max = Math.max(...heights);
  const rise = sum(heights.map((v, i) => (i > 0 && i <= active ? Math.max(0, v - heights[i - 1]) : 0)));
  const coords = heights.map((v, i) => ({
    x: 12 + spread(i, heights.length, 476),
    y: 165 - (140 * (v - min)) / Math.max(1, max - min),
  }));
  const line = coords.map(({ x, y }, i) => (i ? "L" : "M") + x + " " + y).join(" ");
  return (
    <div className={"fv-height fv-height-" + index + " fa-stack"}>
      <div className="fa-spread">
        <Metric name={part.items[active].title}>{heights[active]} m</Metric>
        <b>Ascent so far · {rise} m</b>
      </div>
      <svg viewBox="0 0 500 226" role="img" aria-label={"Elevation in meters " + heights.join(", ")}>
        {index === 0 && <path d={line + " L488 185 H12 Z"} fill="var(--wash)" />}
        {index === 1 &&
          Array.from({ length: 7 }, (_, i) => (
            <path
              d={line}
              key={i}
              transform={"translate(0 " + (i + 1) * 7 + ")"}
              stroke="var(--field)"
              opacity={1 - (i + 1) * 0.1}
              fill="none"
            />
          ))}
        {index === 2 ? (
          coords.map(({ x, y }, i) => (
            <path
              key={i}
              d={"M" + x + " 202V" + y}
              stroke={i === active ? "var(--strong)" : "var(--rule)"}
              strokeWidth={Math.min(20, 380 / coords.length)}
            />
          ))
        ) : (
          <path d={line} stroke="var(--strong)" strokeWidth="3" fill="none" />
        )}
        {coords.map(({ x, y }, i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i === active ? 9 : 4}
            stroke="var(--strong)"
            strokeWidth="3"
            fill={i === active ? "var(--strong)" : "var(--paper)"}
          />
        ))}
      </svg>
      <Choices name="Trail marker" options={stops(part)} value={active} choose={select} />
    </div>
  );
}
function Compass({ part, index }: ViewProps) {
  const { active, select } = usePick(part.items.length);
  const [heading, set] = useState(5);
  const target = ((values(part)[active] % 360) + 360) % 360;
  const gap = Math.round(((target - heading + 540) % 360) - 180);
  return (
    <div className={"fv-compass fv-compass-" + index + " fv-combo"}>
      {index === 1 ? (
        <div className="fv-ribbon">
          <div style={{ left: heading / 3.6 + "%" }} />
          <i style={{ left: target / 3.6 + "%" }} />
        </div>
      ) : (
        <svg viewBox="0 0 300 300" aria-hidden>
          <circle cx="150" cy="150" r="130" stroke="var(--field)" fill="var(--soft)" />
          {index === 0 &&
            Array.from({ length: 36 }, (_, n) => (
              <path
                key={n}
                d={"M" + point(n * 10, 128) + "L" + point(n * 10, n % 3 ? 121 : 115)}
                stroke="var(--field)"
                strokeWidth="2"
              />
            ))}
          {["N", "E", "S", "W"].map((s, i) => (
            <text key={s} {...polar(90 * i, 103)} dy="5">
              {s}
            </text>
          ))}
          <path
            d={"M150 150L" + point(target, 125)}
            stroke="var(--strong)"
            strokeDasharray="5 6"
            strokeWidth="4"
          />
          <path
            d={
              index === 0
                ? "M150 64 L167 171 150 153 133 171Z"
                : "M145 236V85L120 110 112 100 150 54 188 100 180 110 155 85V236Z"
            }
            transform={"rotate(" + heading + " 150 150)"}
            fill="var(--ink)"
          />
          <circle cx="150" cy="150" r="8" fill="var(--strong)" />
        </svg>
      )}
      <div className="fa-stack">
        <Select label="Landmark" value={active} options={stops(part)} set={select} />
        <Metric name={"Bearing " + target + "° · Model"}>
          {gap === 0 ? "Aligned" : Math.abs(gap) + "° " + (gap < 0 ? "left" : "right")}
        </Metric>
        <Slider name="Heading" max={359} value={heading} set={set} unit="°" />
        <button className="fa-key" onClick={() => set(Math.round(target) % 360)}>
          Line up
        </button>
      </div>
    </div>
  );
}
function Passport({ part, index }: ViewProps) {
  const { values, toggle, reset } = useRowSet();
  const count = part.items.filter((_, i) => values.includes(i)).length;
  return (
    <div className={"fv-stamps fv-stamps-" + index + " fa-stack"}>
      <div className="fa-spread">
        <b>
          {count} / {part.items.length} stamped
        </b>
        <button className="fa-key" onClick={reset}>
          Clear stamps
        </button>
      </div>
      <div className={index === 2 ? "fa-list" : "fa-columns"}>
        {part.items.map((p, i) => (
          <button key={i} aria-pressed={values.includes(i)} onClick={() => toggle(i)}>
            {index === 1 && p.image && <Picture image={p.image} />}
            <span>
              {values.includes(i) ? <Check size={21} /> : <MapPin size={21} />} {p.tag}
            </span>
            <b>{p.title}</b>
            <span>{p.meta}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
function Phrasebook({ part, index }: ViewProps) {
  const [q, set] = useState(""),
    [flip, change] = useState(false);
  const entries = part.items.filter((p) =>
    [p.title, p.text, p.tag].join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  const { active, step } = usePick(entries.length, entries);
  return (
    <div className={"fv-words fv-words-" + index + " fa-stack"}>
      <div className="fa-flex">
        <div className="fa-grow">
          <Finder label="phrases" value={q} set={set} />
        </div>
        <button className="fa-key" aria-pressed={flip} onClick={() => change(!flip)}>
          <ArrowRightLeft size={16} />
          Reverse
        </button>
      </div>
      <div className="fa-list">
        {entries.map((p, i) =>
          index === 1 && active !== i ? null : (
            <div key={i}>
              <small>{p.tag}</small>
              <b>{flip ? p.text : p.title}</b>
              <ArrowRight size={18} />
              <span>{flip ? p.title : p.text}</span>
            </div>
          ),
        )}
        {!entries.length && "No matching phrase."}
      </div>
      {index === 1 && <Switcher name="phrase" active={active} size={entries.length} step={step} />}
    </div>
  );
}

function Mileage({ part, index }: ViewProps) {
  const dist = values(part).map((v) => Math.max(0, v));
  const [to, choose] = useRowIndex(dist.length - 1),
    [speed, set] = useState(64),
    [fuel, adjust] = useState(7);
  const km = sum(dist.slice(0, to + 1)),
    minutes = Math.round((km * 60) / speed);
  return (
    <div className={"fv-road fv-road-" + index}>
      <div className="fv-destinations">
        {part.items.map((p, i) => (
          <button
            key={i}
            aria-pressed={Math.min(to, dist.length - 1) === i}
            data-route={i <= to}
            onClick={() => choose(i)}
          >
            <span className="fa-symbol">{i + 1}</span>
            {p.title}
            <b>+{dist[i]} km</b>
          </button>
        ))}
      </div>
      <div className="fa-stack">
        <Metric name={"Estimated drive · " + hrs(minutes)}>{km} km</Metric>
        <Slider name="Average speed" value={speed} min={12} max={105} unit=" km/h" set={set} />
        {index === 1 && (
          <>
            <Slider name="Liters per 100 km" value={fuel} min={1} max={30} set={adjust} />
            <strong>{((km * fuel) / 100).toFixed(1)} L for this route</strong>
          </>
        )}
      </div>
    </div>
  );
}
function Lodging({ part, index }: ViewProps) {
  const [rooms, select] = useRowIndex(null),
    [guests, set] = useState(2),
    [days, length] = useState(3);
  const results = part.items.map((p, i) => ({ p, i })).filter(({ p }) => numeric(p.tag, 2) >= guests);
  const selected = results.find((r) => r.i === rooms);
  return (
    <div className={"fv-lodge fa-stack fv-lodge-" + index}>
      <div className="fa-flex">
        <Slider name="Guests" min={1} max={12} value={guests} set={set} />
        <Slider name="Nights" min={1} max={21} value={days} set={length} />
      </div>
      <div className={index === 0 ? "fa-columns" : "fa-list"}>
        {results.map(({ p, i }) => (
          <button
            key={i}
            aria-pressed={selected?.i === i}
            onClick={() => select(selected?.i === i ? null : i)}
          >
            {p.image && <Picture image={p.image} />}
            <span className="fa-grow">
              <b>{p.title}</b>
              <span>{p.text}</span>
            </span>
            <span>
              <small>Sleeps {numeric(p.tag, 2)}</small>
              <strong>{formatPrice(ratePrice(p.meta, "night"), days, true)}</strong>
            </span>
          </button>
        ))}
        {!results.length && <p role="status">No room sleeps {guests}. Try fewer guests.</p>}
      </div>
      <span role="status">
        {selected ? selected.p.title + " selected" : "Choose a room"} · Sample stay for {days}{" "}
        {days === 1 ? "night" : "nights"}
      </span>
    </div>
  );
}
function Postbox({ part, index }: ViewProps) {
  const { active, select, step } = usePick(part.items.length);
  const [journal, write] = useRowFields<string>(part, "journal", {});
  const p = part.items[active];
  return (
    <div className={"fv-journal fv-journal-" + index + " fa-stack"}>
      <Choices name="Stops" options={stops(part)} value={active} choose={select} />
      <div className="fv-page">
        {p.image && <Picture image={p.image} />}
        <div className="fa-stack">
          <span>
            {p.tag} · {p.meta}
          </span>
          <h3>{p.title}</h3>
          <label>
            Private entry · This session
            <textarea
              rows={5}
              maxLength={4000}
              placeholder="What do you remember?"
              value={journal[active] || ""}
              onChange={(e) => write({ ...journal, [active]: e.currentTarget.value })}
            />
          </label>
          <Switcher name="stop" size={part.items.length} active={active} step={step} />
        </div>
      </div>
    </div>
  );
}
function Moon({ phase, x, y, r }: { phase: number; x: number; y: number; r: number }) {
  const mid = Math.abs(Math.cos(phase * 2 * Math.PI)) * r;
  const d =
    "M" +
    x +
    " " +
    (y - r) +
    "a" +
    r +
    " " +
    r +
    " 0 0 " +
    Number(phase < 0.5) +
    " 0 " +
    2 * r +
    "a" +
    mid +
    " " +
    r +
    " 0 0 " +
    Number((phase >= 0.25 && phase < 0.5) || phase >= 0.75) +
    " 0 " +
    -2 * r;
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="var(--ink)" stroke="var(--field)" />
      <path d={d} fill="var(--paper)" />
    </g>
  );
}
const phases = [
  "New",
  "Waxing crescent",
  "First quarter",
  "Waxing gibbous",
  "Full",
  "Waning gibbous",
  "Last quarter",
  "Waning crescent",
];
function Lunar({ index }: ViewProps) {
  const [day, set] = useState(11);
  const phase = day / 30;
  const name = Math.round(phase * 8) % 8;
  const lit = Math.round(50 - 50 * Math.cos(phase * 2 * Math.PI));
  return (
    <div className={"fv-lunar fv-lunar-" + index + " fv-combo"}>
      <svg viewBox="0 0 300 300" role="img" aria-label={phases[name]}>
        {index !== 2 && <Moon phase={phase} x={150} y={150} r={index === 1 ? 64 : 118} />}
        {index === 1 && <circle cx="150" cy="150" r="122" stroke="var(--field)" fill="none" />}
        {index !== 0 &&
          phases.map((_, i) => {
            const { x, y } =
              index === 1 ? polar(45 * i, 122) : { x: (i % 3) * 100 + 50, y: Math.floor(i / 3) * 100 + 50 };
            return (
              <g key={i}>
                {name === i && (
                  <circle
                    cx={x}
                    cy={y}
                    r={index === 1 ? 26 : 46}
                    fill="none"
                    stroke="var(--strong)"
                    strokeWidth="3"
                  />
                )}
                <Moon phase={i / 8} x={x} y={y} r={index === 1 ? 21 : 39} />
              </g>
            );
          })}
      </svg>
      <div className="fa-stack">
        <Metric name={phases[name]}>{lit}%</Metric>
        <Slider name="Days since new moon" value={day} max={29} set={set} />
        <span className="fa-quiet">Illustration · 30-day cycle</span>
      </div>
    </div>
  );
}
function SunPath({ index }: ViewProps) {
  const [sunrise, rise] = useState(390),
    [sunset, fall] = useState(1095);
  const [time, seek] = useState(860);
  const t = (time - sunrise) / (sunset - sunrise);
  const up = t >= 0 && t <= 1;
  const angle = 180 + time / 4;
  return (
    <div className={"fv-sun fv-sun-" + index + " fa-stack"}>
      <div className="fa-spread">
        <Metric name="Hours of daylight">{hrs(sunset - sunrise)}</Metric>
        <b>
          Model day · {hrs(time)} · {up ? "Day" : "Night"}
        </b>
      </div>
      {index === 1 ? (
        <svg viewBox="0 0 300 300" aria-hidden>
          <circle cx="150" cy="150" r="120" stroke="var(--rule)" strokeWidth="26" fill="none" />
          <path
            d={sweep(180 + sunrise / 4, 180 + sunset / 4, 120)}
            stroke="var(--accent)"
            strokeWidth="26"
            fill="none"
          />
          <path d={"M150 150 L" + point(angle, 130)} stroke="var(--ink)" strokeWidth="4" />
          <circle {...polar(angle, 120)} r="13" fill="var(--ink)" />
        </svg>
      ) : index === 0 ? (
        <svg viewBox="0 0 500 176" aria-hidden>
          <path
            d={
              "M" +
              (10 + sunrise / 3) +
              " 150 Q" +
              (10 + (sunset + sunrise) / 6) +
              " -100 " +
              (10 + sunset / 3) +
              " 150"
            }
            fill="var(--wash)"
            stroke="var(--field)"
            strokeDasharray="4 4"
            strokeWidth="2"
          />
          <path d="M0 150H500" stroke="var(--field)" />
          <circle
            cx={10 + time / 3}
            cy={up ? 150 - 500 * t * (1 - t) : 157}
            r="10"
            fill={up ? "var(--strong)" : "var(--ink)"}
          />
        </svg>
      ) : (
        <div className="fv-sunhours">
          {Array.from({ length: 24 }, (_, h) => (
            <i
              key={h}
              data-lit={(h + 0.5) * 60 >= sunrise && (h + 0.5) * 60 < sunset}
              data-here={Math.floor(time / 60) === h}
            />
          ))}
        </div>
      )}
      <div className="fa-flex">
        {[sunrise, sunset, time].map((value, i) => (
          <label className="fa-slider" key={i}>
            <span>
              {["Sunrise", "Sunset", "Time"][i]} <b>{hrs(value)}</b>
            </span>
            <input
              type="range"
              value={value}
              min={[120, 750, 0][i]}
              max={[690, 1350, 1425][i]}
              step={15}
              onChange={(e) => [rise, fall, seek][i](e.currentTarget.valueAsNumber)}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
function Tide({ index }: ViewProps) {
  const [hour, set] = useState(5),
    [range, change] = useState(2);
  const level = (h: number) => 2.5 + Math.sin((Math.PI * h) / 6.2) * range;
  const y = (h: number) => 145 - 24 * level(h);
  const heights = Array.from({ length: 97 }, (_, n) => 5 * n + "," + y(n / 4));
  return (
    <div className={"fv-tide fv-tide-" + index + " fa-stack"}>
      <div className="fa-spread">
        <Metric name={"Sample tide · " + hrs(hour * 60)}>{level(hour).toFixed(2)} m</Metric>
        <b>{level(hour + 0.01) > level(hour) ? "Rising" : "Falling"} · Illustration only</b>
      </div>
      {index === 2 ? (
        <svg viewBox="0 0 300 300" aria-hidden>
          <circle cx="150" cy="150" r="138" fill="var(--soft)" />
          {heights.slice(0, -1).map((_, i) => (
            <path
              key={i}
              d={"M" + point(i * 3.75, 50) + " L" + point(i * 3.75, 50 + level(i / 4) * 16)}
              stroke={i < 4 * hour ? "var(--strong)" : "var(--field)"}
              strokeWidth="3"
            />
          ))}
          <path d={"M150 150L" + point(hour * 15, 140)} stroke="var(--ink)" strokeWidth="3" />
        </svg>
      ) : (
        <svg viewBox="-8 0 496 158" aria-hidden>
          {index === 0 ? (
            <polygon
              points={"0,150 " + heights.join(" ") + " 480,150"}
              fill="var(--wash)"
              stroke="var(--strong)"
              strokeWidth="2"
            />
          ) : (
            heights.map((_, i) =>
              i % 4 === 0 ? (
                <path key={i} d={"M" + i * 5 + " 150V" + y(i / 4)} stroke="var(--field)" strokeWidth="13" />
              ) : null,
            )
          )}
          <path d={"M" + hour * 20 + " 0V155"} stroke="var(--ink)" strokeWidth="2" />
          <circle cx={hour * 20} cy={y(hour)} r="6" fill="var(--strong)" />
        </svg>
      )}
      <div className="fa-flex">
        <Slider name="Hour" max={24} value={hour} step={0.25} set={set} />
        <Slider name="Amplitude" value={range} min={0.5} max={2.5} step={0.25} set={change} unit=" m" />
      </div>
    </div>
  );
}
function WindRose({ part, index }: ViewProps) {
  const { active, select } = usePick(part.items.length);
  const data = values(part).map((v) => Math.max(0, v));
  const max = Math.max(1, ...data),
    angle = 360 / data.length;
  return (
    <div className={"fv-wind fv-wind-" + index + " fv-combo"}>
      {index === 1 ? (
        <div className="fa-stack">
          {data.map((v, i) => (
            <div key={i}>
              <b>{part.items[i].title}</b>
              <i data-active={i === active} style={{ width: (v * 100) / max + "%" }} />
            </div>
          ))}
        </div>
      ) : (
        <svg viewBox="0 0 300 300" aria-hidden>
          {[40, 80, 120].map((r) => (
            <circle key={r} cx="150" cy="150" r={r} fill="none" stroke="var(--rule)" />
          ))}
          {data.map((v, i) => (
            <g key={i}>
              {index === 0 && (
                <path
                  d={
                    sweep(
                      i * angle - Math.min(60, 0.42 * angle),
                      i * angle + Math.min(60, 0.42 * angle),
                      (120 * v) / max,
                    ) + " L150 150Z"
                  }
                  fill={active === i ? "var(--strong)" : "var(--field)"}
                />
              )}
              {data.length <= 12 && part.items[i].title.length <= 3 && (
                <text {...polar(i * angle, 133)} dy="4">
                  {part.items[i].title}
                </text>
              )}
            </g>
          ))}
          {index === 2 && (
            <path
              d={
                "M150 150L" +
                point(active * angle - 12, 20) +
                " L" +
                point(active * angle, 70 + (50 * data[active]) / max) +
                " L" +
                point(active * angle + 12, 20) +
                "Z"
              }
              fill="var(--strong)"
              stroke="var(--strong)"
              strokeWidth="4"
            />
          )}
        </svg>
      )}
      <div className="fa-stack">
        <Wind size={35} />
        <Metric name={part.items[active].title + " · Frequency"}>
          {sum(data) ? Math.round((100 * data[active]) / sum(data)) + "%" : "—"}
        </Metric>
        <Choices name="Directions" options={stops(part)} value={active} choose={select} />
      </div>
    </div>
  );
}
function Guide({ part, index }: ViewProps) {
  const keys = useRowKeys();
  const sightings = useRowSet(),
    { active, step } = usePick(part.items.length);
  return (
    <div className={"fv-guide fv-guide-" + index + " fa-stack"}>
      <div className="fa-spread">
        <b>
          {part.items.filter((_, i) => sightings.values.includes(i)).length} of {part.items.length} spotted
        </b>
        <Switcher name="specimen" active={active} size={index === 1 ? part.items.length : 1} step={step} />
      </div>
      <div className={index === 0 ? "fa-columns" : "fa-list"}>
        {part.items.map((p, i) =>
          index === 1 && active !== i ? null : (
            <div key={keys[i]}>
              {p.image && <Picture image={p.image} />}
              <details>
                <summary>
                  {p.title} · {p.tag}
                </summary>
                <p>{p.text}</p>
              </details>
              <button
                className="fa-key"
                aria-label={(sightings.values.includes(i) ? "Spotted" : "Mark seen") + " · " + p.title}
                aria-pressed={sightings.values.includes(i)}
                onClick={() => sightings.toggle(i)}
              >
                {sightings.values.includes(i) ? "✓ Spotted" : "Mark seen"}
              </button>
            </div>
          ),
        )}
      </div>
    </div>
  );
}

export default collection<keyof typeof travel>({
  railboard: Rail,
  transit: Metro,
  flightpass: Flight,
  packing: Packing,
  trailprofile: Profile,
  compassrose: Compass,
  postmarks: Passport,
  phrasebook: Phrasebook,
  mileage: Mileage,
  lodging: Lodging,
  postbox: Postbox,
  moonphase: Lunar,
  daylight: SunPath,
  tidepool: Tide,
  windfield: WindRose,
  fieldguide: Guide,
});
