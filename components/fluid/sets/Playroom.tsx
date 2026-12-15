import { useRowIndex, useRowOrder } from "../RowState";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Undo2,
} from "lucide-react";
import type { playroom } from "@/lib/fluid/sets/playroom";
import {
  boardFrom,
  conflict,
  feedback,
  flow,
  latin,
  paths,
  pictureGrid,
  pipeGoal,
  runs,
  sequence,
  switchLights,
  turnPipe,
  walk,
} from "@/lib/fluid/puzzles";
import { Switcher, usePick, useSet } from "../extra/common";
import { Choices, collection, Metric, shuffle, useScratch, type ViewProps } from "./common";
import "./Playroom.css";

function Game({
  mode,
  status,
  help,
  children,
  reset,
  actions,
}: {
  mode: string;
  status: string;
  help: string;
  children: ReactNode;
  reset: () => void;
  actions?: ReactNode;
}) {
  const layout = [
    "wedges",
    "ring",
    "tickets",
    "notebook",
    "conduit",
    "ruled",
    "print",
    "flags",
    "letterbox",
    "pulse",
  ].includes(mode)
    ? "panel"
    : ["ribbons", "line", "tracks", "beads", "circles", "stitches", "keys", "orbit", "lock"].includes(mode)
      ? "wide"
      : "split";
  return (
    <div className={"fp-play fp-" + mode} data-layout={layout}>
      <div className="fp-stage">{children}</div>
      <div className="fa-stack">
        <strong role="status">{status}</strong>
        <p>{help}</p>
        {actions}
        <button className="fa-key" onClick={reset}>
          <RotateCcw size={16} />
          Restart
        </button>
      </div>
    </div>
  );
}
function Lights({ mode }: ViewProps) {
  const [solution, set] = useState([1, 3, 5, 8, 10]);
  const [steps, move] = useState<number[]>([]);
  const cells = steps.reduce((grid, n) => switchLights(grid, n), boardFrom(solution));
  const done = !cells.some(Boolean);
  const [hint, show] = useState(false);
  const remaining = sequence(16).filter(
    (i) => [...solution, ...steps].filter((v) => v === i).length % 2 === 1,
  );
  return (
    <Game
      mode={mode}
      help="Tap a light to flip it and its neighbors. Switch off every light."
      status={(done ? "Clear! · " : "") + steps.length + (steps.length === 1 ? " move" : " moves")}
      reset={() => {
        move([]);
        show(false);
      }}
      actions={
        <div className="fa-flex">
          <button className="fa-key" aria-pressed={hint} disabled={done} onClick={() => show(!hint)}>
            <Lightbulb size={16} />
            Hint
          </button>
          <button
            className="fa-key"
            onClick={() => {
              set(shuffle(sequence(16)).slice(0, 5));
              move([]);
              show(false);
            }}
          >
            New board
          </button>
        </div>
      }
    >
      <div className="fp-cells fp-lights">
        {cells.map((on, i) => (
          <button
            key={i}
            aria-label={"Light " + (i + 1) + (hint && remaining[0] === i ? ", hint" : "")}
            aria-pressed={on}
            disabled={done}
            data-hint={hint && remaining[0] === i}
            onClick={() => {
              move([...steps, i]);
              show(false);
            }}
          >
            {hint && remaining[0] === i ? "?" : on ? "✦" : "·"}
          </button>
        ))}
      </div>
    </Game>
  );
}
const keys = ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"];
function Maze({ mode }: ViewProps) {
  const [layout, choose] = useState(0);
  const [path, set] = useState([0]);
  const active = path.at(-1)!;
  const done = active === 48;
  const map = paths[layout];
  const move = (n: number) => {
    const next = walk(active, [-7, -1, 7, 1][n], map);
    if (!done && next !== active) set([...path, next]);
  };
  return (
    <Game
      mode={mode}
      help="Use the direction pad or arrow keys to reach the flag."
      status={
        done
          ? "You made it!"
          : "Row " +
            (Math.floor(active / 7) + 1) +
            ", column " +
            ((active % 7) + 1) +
            " · " +
            (path.length - 1) +
            " moves"
      }
      reset={() => set([0])}
      actions={
        <>
          <div
            className="fp-pad"
            onKeyDown={(e) => {
              if (keys.includes(e.key)) {
                e.preventDefault();
                move(keys.indexOf(e.key));
              }
            }}
          >
            {[ArrowUp, ArrowLeft, ArrowDown, ArrowRight].map((Icon, i) => (
              <button
                key={i}
                className="fa-key"
                aria-label={"Move " + keys[i].slice(5)}
                onClick={() => move(i)}
              >
                <Icon size={18} />
              </button>
            ))}
          </div>
          <button
            className="fa-key"
            onClick={() => {
              choose((layout + 1) % paths.length);
              set([0]);
            }}
          >
            Next maze
          </button>
        </>
      }
    >
      <div className="fp-maze" aria-hidden>
        {map
          .join("")
          .split("")
          .map((cell, i) => (
            <i key={i} data-wall={cell === "1"} data-walked={path.includes(i)}>
              {active === i ? "●" : i === 48 ? "⚑" : path.includes(i) ? "·" : ""}
            </i>
          ))}
      </div>
    </Game>
  );
}
const shapes = ["●", "▲", "◆", "■", "✦", "♥"];
const meanings = ["Circle", "Triangle", "Diamond", "Square", "Star", "Heart"];
function Code({ mode }: ViewProps) {
  const [answer, set] = useState([2, 0, 3]);
  const [guess, choose] = useState<number[]>([]),
    [past, store] = useState<number[][]>([]);
  const solved = past.some((g) => feedback(g, answer).exact === 3);
  const reset = () => {
    choose([]);
    store([]);
  };
  return (
    <Game
      mode={mode}
      help="Choose three shapes. Exact means the right slot. A misplaced shape belongs elsewhere."
      status={solved ? "Unlocked in " + past.length + " guesses" : "Guess " + (past.length + 1)}
      reset={reset}
      actions={
        <>
          <div className="fa-choices">
            {shapes.map((s, i) => (
              <button
                aria-label={meanings[i]}
                disabled={solved || guess.length >= 3}
                key={i}
                onClick={() => choose([...guess, i])}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="fa-flex">
            <button
              className="fd-button"
              disabled={guess.length !== 3 || solved}
              onClick={() => {
                store([...past, guess]);
                choose([]);
              }}
            >
              Check
            </button>
            <button className="fa-key" disabled={!guess.length} onClick={() => choose(guess.slice(0, -1))}>
              Undo
            </button>
            <button
              className="fa-key"
              onClick={() => {
                set(shuffle(sequence(shapes.length)).slice(0, 3));
                reset();
              }}
            >
              New code
            </button>
          </div>
        </>
      }
    >
      <div className="fa-stack">
        <div className="fp-code">
          {sequence(3).map((i) => (
            <b key={i}>{shapes[(solved ? answer : guess)[i]] ?? "?"}</b>
          ))}
        </div>
        <div className="fa-list">
          {past
            .slice(-5)
            .reverse()
            .map((row, i) => {
              const { exact, elsewhere } = feedback(row, answer);
              return (
                <div key={i} className="fa-spread">
                  <span>{row.map((n) => shapes[n]).join(" ")}</span>
                  <small>
                    {exact} exact · {elsewhere} misplaced
                  </small>
                </div>
              );
            })}
        </div>
      </div>
    </Game>
  );
}
function SumGrid({ mode }: ViewProps) {
  const [digits, arrange] = useState([5, 9, 4, 8, 1, 2, 3, 7, 6]);
  const goal = [0, 2, 4, 5, 6, 7];
  const set = useSet<number>();
  const total = (ids: number[], row: number, col: boolean) =>
    ids.reduce((n, i) => n + ((col ? i % 3 : Math.floor(i / 3)) === row ? digits[i] : 0), 0);
  const ok = (n: number, col: boolean) => total(set.values, n, col) === total(goal, n, col);
  const done = sequence(3).every((n) => ok(n, false) && ok(n, true));
  const clue = (i: number, col: boolean) => (
    <span key={i} data-ok={ok(i, col)}>
      {total(set.values, i, col)} / {total(goal, i, col)}
    </span>
  );
  return (
    <Game
      mode={mode}
      status={done ? "All sums match" : "Make the totals"}
      help="Choose numbers so each row and column adds up to its target. Each clue shows your sum, then the target."
      reset={set.reset}
      actions={
        <button
          className="fa-key"
          onClick={() => {
            arrange(shuffle(digits));
            set.reset();
          }}
        >
          Shuffle digits
        </button>
      }
    >
      <div className="fp-sum">
        {digits.map((n, i) => (
          <div key={i}>
            <button aria-pressed={set.values.includes(i)} onClick={() => set.toggle(i)}>
              {n}
            </button>
            {i % 3 === 2 && clue(Math.floor(i / 3), false)}
          </div>
        ))}
        {sequence(3).map((i) => clue(i, true))}
      </div>
    </Game>
  );
}
const alphabet = (value: string) =>
  Array.from(
    new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(
      value.toUpperCase().replace(/\s/g, ""),
    ),
    (s) => s.segment,
  );
function Scramble({ part, mode }: ViewProps) {
  const { active, step } = usePick(part.items.length);
  const [picked, take] = useState<number[]>([]);
  const item = part.items[active];
  const goal = alphabet(item.title);
  const [order, set] = useState<number[]>([]);
  const chars = order.length === goal.length ? order.map((i) => goal[i]) : [...goal.slice(1), goal[0]];
  const built = picked.map((i) => chars[i]).join("");
  const done = goal.join("") === built;
  return (
    <Game
      mode={mode}
      status={done ? "Solved!" : item.text || "Rebuild the word"}
      help="Tap letters in order. Use each tile once."
      reset={() => take([])}
      actions={
        <>
          <div className="fa-flex">
            <button className="fa-key" disabled={!picked.length} onClick={() => take(picked.slice(0, -1))}>
              <Undo2 size={16} />
              Undo
            </button>
            <button
              className="fa-key"
              onClick={() => {
                set(shuffle(sequence(goal.length)));
                take([]);
              }}
            >
              <Shuffle size={16} />
              Mix
            </button>
          </div>
          <Switcher
            name="word"
            active={active}
            size={part.items.length}
            step={(n) => {
              step(n);
              take([]);
              set([]);
            }}
          />
        </>
      }
    >
      <div className="fa-stack">
        <div className="fp-solution">{built || "…"}</div>
        <div className="fp-letters">
          {chars.map((c, i) => (
            <button key={i} disabled={picked.includes(i)} onClick={() => take([...picked, i])}>
              {c}
            </button>
          ))}
        </div>
      </div>
    </Game>
  );
}
function Wheel({ part, mode }: ViewProps) {
  const targets = [...new Set(part.items.map((p) => alphabet(p.title).join("")))];
  const bank = Array.from(new Set(targets.flatMap(alphabet)));
  const [line, set] = useState(""),
    [found, store] = useState<string[]>([]);
  const known = targets.filter((t) => found.includes(t));
  const complete = known.length === targets.length;
  const valid = targets.includes(line) && !found.includes(line);
  return (
    <Game
      mode={mode}
      status={complete ? "All words found" : known.length + " of " + targets.length + " found"}
      help="Tap letters to build the hidden words. Reuse letters as often as needed."
      reset={() => {
        set("");
        store([]);
      }}
      actions={
        <>
          <div className="fp-goals">
            {targets.map((t) => (
              <span key={t}>{known.includes(t) ? t : "·".repeat(alphabet(t).length)}</span>
            ))}
          </div>
          <div className="fa-flex">
            <button
              className="fd-button"
              disabled={!valid}
              onClick={() => {
                store([...found, line]);
                set("");
              }}
            >
              Keep word
            </button>
            <button
              className="fa-key"
              disabled={!line}
              onClick={() => set(alphabet(line).slice(0, -1).join(""))}
            >
              Undo
            </button>
          </div>
        </>
      }
    >
      <div className="fa-stack">
        <div className="fp-solution">{line || "…"}</div>
        <div className="fp-letters">
          {bank.map((c) => (
            <button key={c} disabled={complete || line.length >= 400} onClick={() => set(line + c)}>
              {c}
            </button>
          ))}
        </div>
      </div>
    </Game>
  );
}
function Reaction({ mode }: ViewProps) {
  const [stage, set] = useState<"idle" | "wait" | "go" | "early" | "done">("idle");
  const [score, record] = useState(0),
    [best, save] = useState<number | null>(null);
  const start = useRef(0),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cleanup = () => {
    if (timer.current !== null) clearTimeout(timer.current);
  };
  useEffect(() => cleanup, []);
  function tap() {
    if (stage === "wait") {
      cleanup();
      set("early");
    } else if (stage === "go") {
      const result = Math.round(performance.now() - start.current);
      record(result);
      save(best === null ? result : Math.min(best, result));
      set("done");
    } else {
      set("wait");
      timer.current = setTimeout(
        () => {
          start.current = performance.now();
          set("go");
        },
        1000 + Math.random() * 2600,
      );
    }
  }
  const label = {
    idle: "Begin",
    wait: "Wait…",
    go: "Now!",
    early: "Too soon · Retry",
    done: "Try again",
  }[stage];
  return (
    <Game
      mode={mode}
      status={
        stage === "done" ? score + " ms" : best === null ? "Ready when you are" : "Best · " + best + " ms"
      }
      help="Press Begin. Wait until the signal reads Now, then press again."
      reset={() => {
        cleanup();
        set("idle");
        save(null);
      }}
    >
      <button className="fp-react" data-state={stage} onClick={tap}>
        <i />
        <span role="status">{label}</span>
      </button>
    </Game>
  );
}
function Race({ part, mode }: ViewProps) {
  const { active, step } = usePick(part.items.length);
  const [result, type] = useScratch(part, "typed", "");
  const [timer, set] = useState({ started: 0, took: 0 });
  const line = part.items[active].title;
  const score = result.split("").filter((c, i) => c === line[i]).length;
  const accuracy = result ? Math.round((score * 100) / result.length) : 100;
  const speed = timer.took >= 1000 ? Math.round((score * 12000) / timer.took) : 0;
  const reset = () => {
    type("");
    set({ started: 0, took: 0 });
  };
  return (
    <Game
      mode={mode}
      status={(result === line ? "Complete · " : "") + accuracy + "% accuracy · " + speed + " wpm"}
      help="Type the sample exactly. Speed is estimated from the first key to the most recent."
      reset={reset}
      actions={
        <Switcher
          active={active}
          size={part.items.length}
          name="phrase"
          step={(n) => {
            step(n);
            reset();
          }}
        />
      }
    >
      <div className="fa-stack">
        <div className="fp-type">
          {line.split("").map((c, i) => (
            <span
              key={i}
              data-match={
                i === result.length
                  ? "cursor"
                  : result[i] === c
                    ? "right"
                    : result.length > i
                      ? "wrong"
                      : "next"
              }
            >
              {c}
            </span>
          ))}
        </div>
        <textarea
          rows={3}
          aria-label="Type the passage"
          value={result}
          maxLength={line.length}
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => {
            const value = e.currentTarget.value;
            const current = performance.now();
            const started = timer.started || current;
            set(value ? { started, took: current - started } : { started: 0, took: 0 });
            type(value);
          }}
        />
      </div>
    </Game>
  );
}

function Recall({ mode }: ViewProps) {
  const [pattern, set] = useState([2, 0, 3]);
  const [progress, advance] = useState(0),
    [show, flash] = useState(-1);
  const [state, change] = useState<"idle" | "watch" | "copy" | "miss" | "win">("idle");
  useEffect(() => {
    if (state !== "watch") return;
    const timer = setTimeout(
      () => {
        if (show + 1 === pattern.length * 2) {
          flash(-1);
          change("copy");
        } else flash(show + 1);
      },
      show % 2 === 0 ? 600 : 225,
    );
    return () => clearTimeout(timer);
  }, [state, pattern, show]);
  const start = (list: number[]) => {
    set(list);
    advance(0);
    flash(0);
    change("watch");
  };
  const caption = {
    idle: "Watch the sequence",
    watch: "Watch",
    copy: "Your turn",
    miss: "Try that again",
    win: "Round complete",
  }[state];
  return (
    <Game
      mode={mode}
      help="Watch the numbered keys, then play them back in order."
      status={caption + " · " + pattern.length + " notes"}
      reset={() => {
        set([2, 0, 3]);
        flash(-1);
        change("idle");
        advance(0);
      }}
      actions={
        <button
          className="fd-button"
          disabled={state === "watch"}
          onClick={() => start(state === "win" ? [...pattern, Math.floor(Math.random() * 4)] : pattern)}
        >
          {state === "idle" ? "Start" : state === "win" ? "Next round" : "Replay"}
        </button>
      }
    >
      <div className="fa-stack">
        <div className="fp-memory">
          {sequence(4).map((i) => (
            <button
              key={i}
              data-lit={show >= 0 && show % 2 === 0 && pattern[show / 2] === i}
              aria-disabled={state !== "copy"}
              onClick={() => {
                if (state !== "copy") return;
                if (pattern[progress] !== i) {
                  change("miss");
                  return;
                }
                if (progress + 1 === pattern.length) change("win");
                advance(progress + 1);
              }}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <span role="status">
          {state === "watch"
            ? show % 2 === 0
              ? pattern[show / 2] + 1
              : "…"
            : progress + " / " + pattern.length}
        </span>
      </div>
    </Game>
  );
}
function Nonogram({ mode }: ViewProps) {
  const [board, set] = useState(sequence(25).map(() => 0));
  const rows = sequence(5);
  const grid = rows.map((i) =>
    board
      .slice(5 * i, 5 * i + 5)
      .map((v) => (v === 1 ? "1" : "0"))
      .join(""),
  );
  const lines = (list: string[], i: number) => [list[i], list.map((row) => row[i]).join("")].map(runs);
  const done = rows.every((i) => lines(grid, i).join("/") === lines(pictureGrid, i).join("/"));
  return (
    <Game
      mode={mode}
      status={done ? "Picture found" : "Find the picture"}
      help="Numbers count consecutive filled squares. Tap a square to fill, mark empty, then clear."
      reset={() => set(board.map(() => 0))}
    >
      <div className="fp-logic">
        <i />
        {rows.map((i) => (
          <span key={i}>{lines(pictureGrid, i)[1]}</span>
        ))}
        {rows.map((r) => (
          <div key={r}>
            <span>{lines(pictureGrid, r)[0]}</span>
            {rows.map((c) => {
              const pos = r * 5 + c;
              return (
                <button
                  key={c}
                  aria-label={
                    "Row " +
                    (r + 1) +
                    ", column " +
                    (c + 1) +
                    ", " +
                    ["blank", "filled", "marked empty"][board[pos]]
                  }
                  aria-pressed={board[pos] === 1}
                  onClick={() => set(board.map((v, i) => (i === pos ? (v + 1) % 3 : v)))}
                >
                  {["", "●", "×"][board[pos]]}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </Game>
  );
}
function Sudoku({ mode }: ViewProps) {
  const [values, set] = useState(latin);
  const done = values.every((n, i) => n && !conflict(values, i));
  const [selected, pick] = useState(1);
  const wrong = values.some((_, i) => conflict(values, i));
  function enter(n: number) {
    if (latin[selected]) return;
    const next = values.map((v, i) => (i === selected ? n : v));
    set(next);
    if (n && !conflict(next, selected)) {
      const open = sequence(16)
        .map((i) => (i + selected + 1) % 16)
        .find((i) => !next[i]);
      if (open !== undefined) pick(open);
    }
  }
  return (
    <Game
      mode={mode}
      status={done ? "All correct!" : wrong ? "A digit repeats" : "Fill the blanks"}
      help="Use each number from 1 to 4 once per row, column and two-by-two block."
      reset={() => {
        set(latin);
        pick(1);
      }}
      actions={
        <div className="fa-choices">
          {[1, 2, 3, 4, 0].map((n) => (
            <button key={n} onClick={() => enter(n)}>
              {n || "Erase"}
            </button>
          ))}
        </div>
      }
    >
      <div
        className="fp-cells fp-grid"
        onKeyDown={(e) => {
          if (/^[1-4]$/.test(e.key)) enter(Number(e.key));
          else if (e.key === "Backspace") enter(0);
        }}
      >
        {values.map((n, i) => (
          <button
            key={i}
            aria-pressed={i === selected}
            data-wrong={conflict(values, i)}
            aria-label={
              "Row " + (Math.floor(i / 4) + 1) + ", column " + ((i % 4) + 1) + ", " + (n || "empty")
            }
            disabled={!!latin[i]}
            onClick={() => pick(i)}
          >
            {n || ""}
          </button>
        ))}
      </div>
    </Game>
  );
}
function Balance({ mode }: ViewProps) {
  const weights = [1, 3, 4, 6, 8, 9];
  const [goal, set] = useState(14);
  const active = useSet<number>();
  const sum = active.values.reduce((s, i) => s + weights[i], 0);
  const tilt = Math.max(-16, Math.min(16, (sum - goal) * 1.5));
  return (
    <Game
      mode={mode}
      status={goal === sum ? "Balanced" : sum + " of " + goal + " units"}
      help="Pick weights to match the left side."
      reset={active.reset}
      actions={
        <>
          <div className="fa-choices">
            {weights.map((n, i) => (
              <button key={i} aria-pressed={active.values.includes(i)} onClick={() => active.toggle(i)}>
                {n}
              </button>
            ))}
          </div>
          <button
            className="fa-key"
            onClick={() => {
              set(
                shuffle(weights)
                  .slice(0, 3)
                  .reduce((a, b) => a + b),
              );
              active.reset();
            }}
          >
            New target
          </button>
        </>
      }
    >
      <div className="fp-scale">
        <div style={{ transform: "rotate(" + tilt + "deg)" }}>
          <b>{goal}</b>
          <b>{sum}</b>
        </div>
        <i />
      </div>
    </Game>
  );
}
function Pipes({ mode }: ViewProps) {
  const [turns, rotate] = useState(() => pipeGoal.map((p, i) => turnPipe(p, (i * 7 + 1) % 4)));
  const result = flow(turns);
  const labels = ["north east", "east south", "south west", "west north", "north south", "east west"];
  return (
    <Game
      mode={mode}
      status={result.done ? "Flow restored" : result.filled.length + " tiles connected"}
      help="Tap tiles to turn them. Connect the upper left inlet to the lower right outlet."
      reset={() => rotate(pipeGoal.map((p) => turnPipe(p, Math.floor(Math.random() * 4))))}
    >
      <div className="fp-cells fp-pipes">
        {turns.map((v, i) => (
          <button
            key={i}
            aria-label={"Rotate pipe " + (i + 1) + ", " + labels[v]}
            data-filled={result.filled.includes(i)}
            onClick={() => rotate(turns.map((t, n) => (i === n ? turnPipe(t) : t)))}
          >
            <svg viewBox="0 0 60 60" aria-hidden>
              <path
                transform={"rotate(" + (v < 4 ? v : v - 4) * 90 + " 30 30)"}
                d={v < 4 ? "M30 0 Q30 30 60 30" : "M30 0V60"}
                stroke="currentColor"
                strokeWidth="14"
                fill="none"
              />
            </svg>
          </button>
        ))}
      </div>
    </Game>
  );
}
function Mosaic({ mode, index }: ViewProps) {
  const goal = [0, 1, 0, 1, 3, 2, 3, 2, 0, 1, 0, 1, 3, 2, 3, 2];
  const [angles, set] = useState(() => goal.map((n, i) => (n + (i % 3)) % 4));
  const tile = (a: number) => (
    <svg viewBox="0 0 60 60" aria-hidden>
      <g transform={"rotate(" + a * 90 + " 30 30)"}>
        <path
          d={index === 1 ? "M0 0Q60 0 60 60H0Z" : index === 2 ? "M0 0L60 30 0 60Z" : "M0 0H60L0 60Z"}
          fill="var(--strong)"
        />
        {index === 0 ? (
          <circle cx="14" cy="14" r="6" fill="var(--paper)" />
        ) : (
          <path d="M0 0L16 16 0 35Z" fill="var(--ink)" />
        )}
      </g>
    </svg>
  );
  const correct = angles.filter((n, i) => n === goal[i]).length;
  return (
    <Game
      mode={mode}
      status={correct === 16 ? "Pattern complete" : correct + " of 16 in place"}
      help="Rotate each tile to match the small reference."
      reset={() => set(goal.map(() => Math.floor(Math.random() * 4)))}
      actions={
        <div className="fp-cells fp-sample">
          {goal.map((a, i) => (
            <div key={i}>{tile(a)}</div>
          ))}
        </div>
      }
    >
      <div className="fp-cells fp-mosaic">
        {angles.map((a, i) => (
          <button
            key={i}
            aria-label={"Rotate tile " + (i + 1) + ", " + (a === goal[i] ? "matched" : "unmatched")}
            onClick={() => set(angles.map((v, j) => (i === j ? (v + 1) % 4 : v)))}
          >
            {tile(a)}
          </button>
        ))}
      </div>
    </Game>
  );
}
function Matching({ part, mode }: ViewProps) {
  const { items } = part;
  const [selected, set] = useRowIndex(null);
  const [matched, add] = useRowOrder(part, "matched");
  const [wrong, miss] = useState(false);
  const [order, sort] = useState<number[]>([]);
  const ids = order.length === items.length ? order : sequence(items.length).reverse();
  return (
    <Game
      mode={mode}
      status={
        matched.length === items.length
          ? "Matched all pairs"
          : wrong
            ? "Try another pair"
            : matched.length + " of " + items.length + " pairs"
      }
      help="Select a term on the left, then its partner on the right."
      reset={() => {
        sort(shuffle(sequence(items.length)));
        add([]);
        set(null);
        miss(false);
      }}
    >
      <div className="fp-match">
        <div>
          {items.map((p, i) => (
            <button
              key={i}
              aria-pressed={selected === i}
              disabled={matched.includes(i)}
              onClick={() => {
                set(i);
                miss(false);
              }}
            >
              {p.title}
              {matched.includes(i) && <Check size={15} />}
            </button>
          ))}
        </div>
        <div>
          {ids.map((i) => (
            <button
              key={i}
              disabled={matched.includes(i) || selected === null}
              onClick={() => {
                if (selected === i) {
                  add([...matched, i]);
                  set(null);
                  miss(false);
                } else miss(true);
              }}
            >
              {items[i].text || items[i].title}
            </button>
          ))}
        </div>
      </div>
    </Game>
  );
}
function Arithmetic({ mode, index }: ViewProps) {
  const [level, set] = useState(0);
  const [round, make] = useState({ x: 7, y: 5, sign: 0 });
  const [score, win] = useState(0),
    [wrong, miss] = useState(false);
  const [value, type] = useState("");
  const { x, y, sign } = round;
  const answer = [x + y, x - y, x * y][sign];
  function next(tier = level) {
    const rand = () => 1 + Math.floor(Math.random() * [12, 40, 12][tier]);
    const a = rand(),
      b = rand();
    make({ x: Math.max(a, b), y: Math.min(a, b), sign: tier === 2 ? 2 : Math.floor(Math.random() * 2) });
    type("");
    miss(false);
  }
  return (
    <Game
      mode={mode}
      status={wrong ? "Try again" : score + " solved"}
      help="Enter your answer to keep going."
      reset={() => {
        next();
        win(0);
      }}
      actions={
        <Choices
          name="Difficulty"
          value={level}
          choose={(n) => {
            set(n);
            next(n);
            win(0);
          }}
          options={["Small", "Large", "Multiply"]}
        />
      }
    >
      <form
        className="fa-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!value.trim()) return;
          if (Number(value) === answer) {
            win(score + 1);
            next();
          } else miss(true);
        }}
      >
        <Metric name={"Round " + (score + 1)}>
          <span>{x}</span>
          <span>
            {["+", "−", "×"][sign]} {y}
          </span>
          {index === 2 && " = ?"}
        </Metric>
        <div className="fa-flex">
          <input
            type="number"
            required
            inputMode="numeric"
            value={value}
            onChange={(e) => type(e.currentTarget.value)}
            aria-label="Your answer"
          />
          <button className="fd-button">Check</button>
        </div>
      </form>
    </Game>
  );
}

export default collection<keyof typeof playroom>({
  lights: Lights,
  pathfinder: Maze,
  codebreaker: Code,
  crosssum: SumGrid,
  matchmakerword: Scramble,
  hangtiles: Wheel,
  reactiontest: Reaction,
  typingrace: Race,
  recall: Recall,
  nonogram: Nonogram,
  sudoku: Sudoku,
  balance: Balance,
  pipes: Pipes,
  tangram: Mosaic,
  pairwords: Matching,
  arithmetix: Arithmetic,
});
