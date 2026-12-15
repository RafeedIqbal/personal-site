import { useState, type PointerEvent } from "react";
import { ArrowUpRight, Check, Mail, RotateCw } from "lucide-react";
import { type Props, limit, numeric, usePick, Switcher } from "./common";
import { Picture } from "../Collections";
import { useTitleFit } from "../fit";

function Masthead({ part, primary, theme }: Props) {
  const heading = useTitleFit(part, theme);
  const Heading = primary ? "h1" : "h2";
  return (
    <div className="fx-masthead">
      <Heading ref={heading}>{part.title}</Heading>
      {part.text && <p>{part.text}</p>}
    </div>
  );
}

function Terminal({ part: { items } }: Props) {
  const [value, write] = useState("");
  const [log, show] = useState<{ question: string; answer: string }[]>([]);
  function run(command: string) {
    const question = command.trim();
    if (!question) return;
    const key = question.toLowerCase();
    const answer = items.find((row) => row.title.toLowerCase() === key);
    if (key === "clear") show([]);
    else
      show((current) => [
        ...current.slice(-5),
        {
          question,
          answer:
            key === "help"
              ? [...items.map((r) => r.title), "clear"].join(" · ")
              : answer
                ? answer.text || answer.meta || answer.title
                : "Unrecognized command. Type help to list the options.",
        },
      ]);
    write("");
  }
  return (
    <div className="fx-terminal fx-stack">
      <div>
        <i />
        <i />
        <i />
      </div>
      <p>Local console · Select a command or type help.</p>
      <div className="fx-actions">
        {items.map((r, i) => (
          <button key={i} onClick={() => run(r.title)}>
            {r.title}
          </button>
        ))}
      </div>
      <div role="log">
        {log.map((r, i) => (
          <div key={i}>
            <b>❯ {r.question}</b>
            <p>{r.answer}</p>
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(value);
        }}
      >
        <span aria-hidden>❯</span>
        <input
          autoComplete="off"
          spellCheck={false}
          aria-label="Console command"
          maxLength={100}
          value={value}
          onChange={(e) => write(e.target.value)}
        />
        <button aria-label="Run command" disabled={!value.trim()}>
          <ArrowUpRight size={18} />
        </button>
      </form>
    </div>
  );
}

function Letter({ part: { kind, title, text, image } }: Props) {
  const [open, flip] = useState(false);
  return (
    <button
      className={kind === "envelope" ? "fx-envelope" : "fx-postcard"}
      aria-expanded={open}
      onClick={() => flip(!open)}
    >
      {kind === "envelope" ? (
        <>
          <Mail size={30} />
          <strong>{title}</strong>
          {open && <span>{text}</span>}
          <small>{open ? "Fold invitation" : "Open invitation"}</small>
        </>
      ) : (
        <>
          {!open && <Picture image={image ?? "cove"} />}
          <strong>{title}</strong>
          {open && <span>{text}</span>}
          <small>
            <RotateCw size={16} /> Flip postcard
          </small>
        </>
      )}
    </button>
  );
}

const squares = Array.from({ length: 72 }, (_, i) => i);
function Scratch({ part }: Props) {
  const [removed, erase] = useState<number[]>([]);
  const shown = removed.length >= 42;
  function scratch(e: PointerEvent<HTMLDivElement>) {
    if (shown || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - box.left) * 12) / box.width);
    const y = Math.floor(((e.clientY - box.top) * 6) / box.height);
    if (x < 0 || x >= 12 || y < 0 || y >= 6) return;
    erase((current) => [
      ...new Set([
        ...current,
        ...squares.filter((i) => Math.abs((i % 12) - x) + Math.abs(Math.floor(i / 12) - y) <= 1),
      ]),
    ]);
  }
  return (
    <div className="fx-stack">
      <div
        className="fx-scratch"
        onPointerDown={(e) => {
          if (!shown) {
            e.currentTarget.setPointerCapture(e.pointerId);
            scratch(e);
          }
        }}
        onPointerMove={scratch}
      >
        <strong aria-hidden={!shown}>{part.text}</strong>
        {!shown && (
          <div aria-hidden>
            {squares.map((n) => (
              <i key={n} data-empty={removed.includes(n)}>
                {n % 3 === 0 ? "✳" : n % 3 === 1 ? "✧" : "✸"}
              </i>
            ))}
          </div>
        )}
      </div>
      <div className="fx-actions">
        <span role="status">
          {shown ? (
            <>
              <Check size={16} /> Revealed
            </>
          ) : (
            "Drag across the card to reveal the message."
          )}
        </span>
        <button onClick={() => erase(shown ? [] : squares)}>
          {shown ? "Cover again" : "Reveal message"}
        </button>
      </div>
    </div>
  );
}

function Explore({
  part: {
    kind,
    items,
    settings: { variant },
  },
}: Props) {
  const { active, select, step } = usePick(items.length);
  const picked = items[active];
  const max = Math.max(...items.map((r) => numeric(r.meta, 1)), 1);
  const readout = (
    <div className="fx-stack">
      <div aria-live="polite">
        <h3>{picked.title}</h3>
        {kind === "bookshelf" && <small>{picked.meta}</small>}
        <p>{picked.text}</p>
      </div>
      <Switcher
        active={active}
        size={items.length}
        step={step}
        name={kind === "orbit" ? "planet" : kind === "bookshelf" ? "book" : "term"}
      />
    </div>
  );
  if (kind === "orbit" && variant === "axis")
    return (
      <div className="fx-stack">
        <div className="fv-planets">
          {items.map((r, i) => (
            <button key={i} aria-pressed={active === i} onClick={() => select(i)}>
              <i style={{ width: 28 + ((i * 23) % 54) + "px" }} />
              {r.title}
            </button>
          ))}
        </div>
        {readout}
      </div>
    );
  if (kind === "orbit") {
    const count = Math.min(8, items.length);
    return (
      <div className="fx-graph">
        <div className="fx-orbit">
          {items.slice(Math.floor(active / 8) * 8, Math.floor(active / 8) * 8 + 8).map((r, i) => {
            const size = 26 + i * (58 / (count - 1 || 1));
            const angle = ((i * 137 + 44) * Math.PI) / 180;
            return (
              <div key={i} style={{ width: size + "%" }}>
                <button
                  onClick={() => select(Math.floor(active / 8) * 8 + i)}
                  style={{ left: 50 + 50 * Math.cos(angle) + "%", top: 50 + 50 * Math.sin(angle) + "%" }}
                  aria-label={i + 1 + Math.floor(active / 8) * 8 + " · " + r.title}
                  aria-pressed={active % 8 === i}
                >
                  {i + 1 + Math.floor(active / 8) * 8}
                </button>
              </div>
            );
          })}
        </div>
        {readout}
      </div>
    );
  }
  return (
    <div className="fx-stack">
      <div className={kind === "bookshelf" ? "fx-shelf" : "fx-cloud"}>
        {items.map((r, i) => (
          <button
            key={i}
            aria-pressed={active === i}
            onClick={() => select(i)}
            style={
              kind === "bookshelf"
                ? !variant || variant === "spines"
                  ? { height: 202 + ((i * 53) % 102) + "px" }
                  : undefined
                : !variant || variant === "cloud"
                  ? { fontSize: 1 + limit(numeric(r.meta, 1) / max, 0, 1) * 2.2 + "em" }
                  : undefined
            }
          >
            {kind === "bookshelf" && variant === "covers" && <i aria-hidden />}
            <span>{r.title}</span>
            {(variant === "index" || variant === "library") && <small>{r.meta}</small>}
          </button>
        ))}
      </div>
      {readout}
    </div>
  );
}

export default function Print(props: Props) {
  const { kind, title } = props.part;
  switch (kind) {
    case "terminal":
      return <Terminal {...props} />;
    case "envelope":
    case "postcard":
      return <Letter {...props} />;
    case "scratch":
      return <Scratch {...props} />;
    case "divider":
      return (
        <div className="fx-divider" aria-hidden>
          {title}
        </div>
      );
    case "masthead":
      return <Masthead {...props} />;
    default:
      return <Explore {...props} />;
  }
}
