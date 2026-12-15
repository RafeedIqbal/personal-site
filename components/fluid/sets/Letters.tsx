import { useRowFields } from "../RowState";
import { useEffect, useId, useState, type CSSProperties } from "react";
import { ArrowDownLeft, Pause, Play, RotateCcw, Undo2 } from "lucide-react";
import { images } from "@/lib/fluid/images";
import type { letters } from "@/lib/fluid/sets/letters";
import { CopyText, Switcher, usePick } from "../extra/common";
import { Choices, collection, Slider, useScratch, type ViewProps } from "./common";
import "./Letters.css";

const glyphs = (text: string) =>
  Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment);
const styleVars = (vars: Record<string, string | number>) => vars as CSSProperties;
function useReveal(max: number, speed: number, initial: number) {
  const [cursor, set] = useState(initial),
    [running, toggle] = useState(false);
  const progress = Math.min(cursor, max);
  const busy = running && progress < max;
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => {
      set(progress + 1);
      if (progress + 1 === max) toggle(false);
    }, speed);
    return () => clearTimeout(timer);
  }, [progress, busy, max, speed]);
  return {
    progress,
    begin: (n = 0) => {
      set(n);
      toggle(true);
    },
    stop: (n: number) => {
      set(n);
      toggle(false);
    },
    control: (
      <button
        className="fd-button"
        onClick={() => {
          if (busy) toggle(false);
          else {
            if (progress === max) set(0);
            toggle(true);
          }
        }}
      >
        {busy ? <Pause size={16} /> : <Play size={16} />}
        {busy ? "Pause" : progress === max ? "Replay" : progress ? "Continue" : "Play"}
      </button>
    ),
  };
}
function Typewriter({ part, index }: ViewProps) {
  const [speed, set] = useState(14);
  const source = glyphs(part.items.map((p) => p.title).join("\n"));
  const { progress, control, stop } = useReveal(source.length, 1000 / speed, source.length);
  return (
    <div className={"fa-stack fl-writer fl-writer-" + index}>
      <div className="fl-typed">
        <span>{source.slice(0, progress).join("")}</span>
        <i aria-hidden />
      </div>
      <div className="fa-stack">
        <div className="fa-flex">
          {control}
          <button className="fa-key" onClick={() => stop(source.length)}>
            Show all
          </button>
        </div>
        <Slider name="Letters per second" min={2} max={40} value={speed} set={set} />
        <Slider name="Position" value={progress} max={source.length} set={stop} />
      </div>
    </div>
  );
}
function Kinetic({ part, index, motion }: ViewProps) {
  const [size, set] = useState(55),
    [run, toggle] = useState(false),
    [phase, shift] = useState(1);
  const chars = glyphs(part.title);
  return (
    <div className={"fa-stack fl-motion fl-motion-" + index}>
      <div className="fl-display" data-playing={run && motion} style={styleVars({ "--s": size / 100 })}>
        <span className="sr-only">{part.title}</span>
        {chars.map((c, i) => (
          <span
            aria-hidden
            key={i}
            style={styleVars({
              "--phase": Math.sin(i * 0.95 + phase / 3),
              "--step": (((i + phase) % 5) - 2) / 2,
              animationDelay: -(i % 14) * 0.15 + "s",
            })}
          >
            {c === " " ? " " : c}
          </span>
        ))}
      </div>
      <div className="fa-flex">
        <Slider name="Amplitude" value={size} set={set} />
        <Slider name="Phase" value={phase} set={shift} max={24} />
        {motion && (
          <button className="fa-key fl-play" aria-pressed={run} onClick={() => toggle(!run)}>
            {run ? "Pause" : "Animate"}
          </button>
        )}
      </div>
    </div>
  );
}
function Mask({ part, index }: ViewProps) {
  const [x, set] = useState(50),
    [zoom, scale] = useState(140);
  return (
    <div className={"fa-stack fl-mask fl-mask-" + index}>
      <div
        className="fl-display"
        style={{
          backgroundImage: 'url("' + images[part.image ?? "swell"].src + '")',
          backgroundSize: zoom + "% auto",
          backgroundPosition: x + "% center",
        }}
      >
        <span>{part.title}</span>
      </div>
      <div className="fa-flex">
        <Slider name="Slide" value={x} set={set} unit="%" />
        <Slider name="Magnify" min={100} max={420} value={zoom} set={scale} unit="%" />
      </div>
    </div>
  );
}
function Scrambler({ part, index }: ViewProps) {
  const { active, step } = usePick(part.items.length);
  const text = glyphs(part.items[active].title);
  const alphabet = ["00111100", "_+?&#<>/", "FGDQ2689"][index];
  const { progress, control, stop, begin } = useReveal(text.length, 95, Math.ceil(text.length / 3));
  return (
    <div className={"fa-stack fl-decode fl-decode-" + index}>
      <div className="fl-display">
        <span>{text.slice(0, progress).join("")}</span>
        <span aria-hidden>
          {text
            .slice(progress)
            .map((ch, i) => (ch === " " ? ch : alphabet[(i * 37 + progress * 21) % alphabet.length]))
            .join("")}
        </span>
      </div>
      <Slider name="Decoded letters" value={progress} set={stop} max={text.length} />
      <div className="fa-spread">
        <div className="fa-flex">
          {control}
          <button className="fa-key" onClick={() => stop(text.length)}>
            Decode
          </button>
        </div>
        <Switcher
          active={active}
          size={part.items.length}
          step={(n) => {
            step(n);
            begin();
          }}
          name="message"
        />
      </div>
    </div>
  );
}
function RoundType({ part, index }: ViewProps) {
  const [angle, set] = useState(0),
    [scale, resize] = useState(94);
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const paths = [
    "M50 160a110 110 0 1 1 220 0a110 110 0 1 1 -220 0",
    "M30 180Q160 -40 290 180",
    "M27 155C27 -20 293 340 293 155S27 330 27 155",
  ];
  const words = index === 0 ? part.title + " ✳ " : part.title;
  return (
    <div className="fa-stack">
      <svg className={"fl-path fl-path-" + index} viewBox="0 0 320 320" role="img" aria-label={part.title}>
        <g transform={"rotate(" + angle + " 160 160)"}>
          <path id={id} d={paths[index]} fill="none" stroke="var(--rule)" />
          {index === 0 ? (
            <>
              <circle cx="160" cy="160" r="89" fill="var(--wash)" />
              <text fontSize="84" x="160" y="189" textAnchor="middle">
                {glyphs(part.title)[0]}
              </text>
            </>
          ) : index === 1 ? (
            <path fill="var(--accent)" d="M70 220a90 90 0 0 1 180 0z" />
          ) : null}
          <text fontSize={index === 1 ? 29 : 32}>
            <textPath
              href={"#" + id}
              textLength={[6.89, 3.52, 6.15][index] * scale}
              lengthAdjust="spacingAndGlyphs"
            >
              {words}
            </textPath>
          </text>
        </g>
      </svg>
      <div className="fa-flex">
        <Slider name="Rotation" value={angle} set={set} max={360} unit="°" />
        <Slider name="Stretch" value={scale} set={resize} min={40} max={100} unit="%" />
      </div>
    </div>
  );
}
function SplitFlap({ part, index, motion }: ViewProps) {
  const { active, select, step } = usePick(part.items.length);
  const item = part.items[active];
  return (
    <div className={"fl-flap fl-flap-" + index + " fa-stack"}>
      <div className="fl-station" data-motion={motion} key={active}>
        <b>{item.meta}</b>
        <div>
          {glyphs(item.title.toUpperCase()).map((c, i) => (
            <span key={i} style={{ animationDelay: Math.min(0.36, i * 0.045) + "s" }}>
              {c === " " ? " " : c}
            </span>
          ))}
        </div>
        {index === 2 && <strong>Platform {active + 1}</strong>}
      </div>
      <div className="fa-spread">
        <Choices
          name="Destinations"
          value={active}
          choose={select}
          options={part.items.map((p) => p.title)}
        />
        <Switcher active={active} size={part.items.length} step={step} name="departure" />
      </div>
    </div>
  );
}
function Monogram({ part, index }: ViewProps) {
  const [value, set] = useScratch(
    part,
    "initials",
    part.title
      .split(/\s+/)
      .map((s) => glyphs(s)[0])
      .join("")
      .slice(0, 3),
  );
  const [gap, adjust] = useState(-16);
  return (
    <div className={"fl-mark fl-mark-" + index}>
      <div>
        <div style={{ letterSpacing: gap / 100 + "em", paddingRight: gap / 100 + "em" }}>
          {glyphs(value.toUpperCase()).slice(0, 3).join("") || "✦"}
        </div>
      </div>
      <div className="fa-stack">
        <label>
          Initials
          <input
            value={value}
            maxLength={9}
            onChange={(e) => set(glyphs(e.currentTarget.value).slice(0, 3).join(""))}
          />
        </label>
        <Slider name="Spacing" value={gap} min={-40} max={16} set={adjust} unit="%" />
      </div>
    </div>
  );
}
const alphabets = [
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  "abcdefghijklmnopqrstuvwxyz",
  "0123456789&@«»!?¿%‰→☀☆○●♥♦♣♠✓©™",
];
function GlyphMap({ index }: ViewProps) {
  const [page, set] = useState(0),
    [letter, choose] = useState("G");
  const code = "U+" + letter.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0");
  return (
    <div className="fa-stack">
      <Choices
        name="Character group"
        options={["Capitals", "Lowercase", "Symbols"]}
        value={page}
        choose={(n) => {
          set(n);
          choose(alphabets[n][0]);
        }}
      />
      <div className={"fl-glyphs fl-glyphs-" + index}>
        <div>
          {Array.from(alphabets[page], (ch) => (
            <button key={ch} aria-pressed={letter === ch} onClick={() => choose(ch)}>
              {ch}
            </button>
          ))}
        </div>
        <div className="fa-panel fa-stack">
          <strong>{letter}</strong>
          <div className="fa-spread">
            <span>Glyph</span>
            <CopyText value={letter} />
          </div>
          <div className="fa-spread">
            <span>{code}</span>
            <CopyText value={code} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Poetry({ part, index }: ViewProps) {
  const [arranged, set] = useScratch<string[]>(part, "poem", []);
  const lines = arranged.join(" ").split("\n");
  return (
    <div className={"fl-poem fa-stack fl-poem-" + index}>
      <div className="fl-poetry">
        {arranged.length ? (
          lines.map((line, i) => (
            <div key={i}>
              {line
                .trim()
                .split(" ")
                .filter(Boolean)
                .map((s, n) => (
                  <span key={n}>{s}</span>
                ))}
            </div>
          ))
        ) : (
          <span>Choose words to begin</span>
        )}
      </div>
      <div className="fa-choices">
        {part.items.map((p, i) => (
          <button key={i} disabled={arranged.length >= 120} onClick={() => set([...arranged, p.title])}>
            {p.title}
          </button>
        ))}
      </div>
      <div className="fa-flex">
        <button
          className="fa-key"
          disabled={!arranged.length || arranged.at(-1) === "\n" || arranged.length >= 120}
          onClick={() => set([...arranged, "\n"])}
        >
          <ArrowDownLeft size={16} />
          New line
        </button>
        <button className="fa-key" disabled={!arranged.length} onClick={() => set(arranged.slice(0, -1))}>
          <Undo2 size={16} />
          Undo
        </button>
        <button className="fa-key" disabled={!arranged.length} onClick={() => set([])}>
          Clear
        </button>
        {!!arranged.length && <CopyText value={lines.map((line) => line.trim()).join("\n")} />}
      </div>
    </div>
  );
}
function SlidingText({ part, index, motion }: ViewProps) {
  const { active, select, step } = usePick(part.items.length);
  return (
    <div className={"fl-endings fa-stack fl-endings-" + index}>
      <div className="fl-display" data-motion={motion}>
        {part.title} <b key={active}>{part.items[active].title}</b>
      </div>
      <div className="fa-spread">
        <Choices name="Ending" options={part.items.map((p) => p.title)} value={active} choose={select} />
        <Switcher name="ending" active={active} size={part.items.length} step={step} />
      </div>
    </div>
  );
}
function Illuminated({ part, index }: ViewProps) {
  const { active, step } = usePick(part.items.length);
  const [n, enlarge] = useState(4);
  const [first, ...rest] = glyphs(part.items[active].title);
  return (
    <div className={"fa-stack fl-initial fl-initial-" + index}>
      <p>
        <span style={{ fontSize: n + "em" }}>{first}</span>
        {rest.join("")}
      </p>
      <div className="fa-flex">
        <Slider name="Initial size" value={n} set={enlarge} min={2} max={7} unit="×" />
        <Switcher name="passage" active={active} size={part.items.length} step={step} />
      </div>
    </div>
  );
}
function Anaglyph({ part, index }: ViewProps) {
  const [angle, set] = useState(43),
    [depth, adjust] = useState(10);
  const count = index === 1 ? 2 : index === 2 ? 3 : depth;
  const shadows = Array.from({ length: count }, (_, i) => {
    const r = (depth * (i + 1)) / count;
    const a = (angle * Math.PI) / 180;
    const color =
      index === 1 ? ["#00d4d6", "#ff3560"][i] : i === count - 1 ? "var(--strong)" : "var(--accent)";
    const dist = index === 1 && i === 0 ? -depth : r;
    return [Math.sin(a) * dist + "px", Math.cos(a) * dist + "px", color].join(" ");
  }).join(",");
  return (
    <div className={"fl-shadows fa-stack fl-shadows-" + index}>
      <div className="fl-display" style={{ textShadow: shadows }}>
        {part.title}
      </div>
      <div className="fa-flex">
        <Slider name="Light angle" value={angle} set={set} max={360} unit="°" />
        <Slider name="Depth" value={depth} set={adjust} min={1} max={25} unit="px" />
      </div>
    </div>
  );
}
function Letterpress({ part, index }: ViewProps) {
  const word = glyphs(part.title);
  const [pair, choose] = useState(1);
  const [spaces, set] = useRowFields<number>(part, "tracking", { 1: -9 });
  const [original, compare] = useState(false);
  const at = word.length === 1 ? 0 : Math.min(word.length - 1, pair);
  return (
    <div className={"fl-pairs fa-stack fl-pairs-" + index}>
      <div className="fl-display">
        {word.map((c, n) => (
          <button
            key={n}
            style={{ marginInlineStart: (original ? 0 : spaces[n] || 0) / 100 + "em" }}
            aria-label={"Letter " + (n + 1) + ", " + c}
            aria-pressed={n === at}
            onClick={() => choose(n)}
          >
            {c === " " ? " " : c}
          </button>
        ))}
      </div>
      <div className="fa-flex">
        <Slider
          name={"Space before “" + word[at] + "”"}
          value={spaces[at] || 0}
          min={-25}
          max={60}
          set={(v) => {
            set({ ...spaces, [at]: v });
            compare(false);
          }}
          unit="%"
        />
        <button className="fa-key" aria-pressed={original} onClick={() => compare(!original)}>
          Original
        </button>
        <button className="fa-key" onClick={() => set({})}>
          <RotateCcw size={15} />
          Reset
        </button>
      </div>
    </div>
  );
}

const digits = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const tens = ["", "", "twenty", "thirty", "forty", "fifty"];
function WordClock({ index }: ViewProps) {
  const [now, tick] = useState(() => new Date()),
    [manual, set] = useState<number | null>(null);
  useEffect(() => {
    if (manual !== null) return;
    const id = setInterval(() => tick(new Date()), 10000);
    return () => clearInterval(id);
  }, [manual]);
  const value = manual ?? now.getHours() * 60 + now.getMinutes();
  const min = value % 60;
  const words = [
    digits[Math.floor(value / 60) % 12 || 12],
    !min ? "o’clock" : min < 10 ? "oh" : min < 20 ? digits[min] : tens[Math.floor(min / 10)],
    min !== 0 && min % 10 && (min < 10 || min >= 20) ? digits[min % 10] : "",
    value < 720 ? "am" : "pm",
  ].filter(Boolean);
  const time = [Math.floor(value / 60), min].map((v) => String(v).padStart(2, "0")).join(":");
  return (
    <div className={"fl-clock fa-stack fl-clock-" + index}>
      <div className="fl-display" aria-label={words.join(" ")}>
        {index !== 0
          ? words.map((w, i) => <span key={i}>{w}</span>)
          : ["am", "pm", "oh", ...digits.slice(1), ...tens.slice(2), "o’clock"].map((w) => (
              <span key={w} data-on={words.includes(w)}>
                {w}
              </span>
            ))}
      </div>
      <div className="fa-spread">
        <b>
          {time} · {manual === null ? "Local time" : "Preview"}
        </b>
        <div className="fa-flex">
          <input
            aria-label="Preview clock time"
            type="time"
            value={time}
            onChange={(e) => {
              if (!e.currentTarget.value) return;
              const [h, m] = e.currentTarget.value.split(":").map(Number);
              set(h * 60 + m);
            }}
          />
          <button
            className="fa-key"
            onClick={() => {
              tick(new Date());
              set(null);
            }}
          >
            Live
          </button>
        </div>
      </div>
    </div>
  );
}
function QuotePrinter({ part, index }: ViewProps) {
  const [quote, write] = useScratch(part, "quote", "Good things take time.");
  const [prints, print] = useScratch<{ line: string; date: string }[]>(part, "prints", []);
  const [pos, select] = useState(0);
  const receipt = prints[pos] ?? prints[0];
  return (
    <div className={"fl-quote fl-quote-" + index}>
      <form
        className="fa-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!quote.trim()) return;
          print([{ line: quote.trim(), date: new Date().toLocaleDateString() }, ...prints].slice(0, 30));
          select(0);
        }}
      >
        <label>
          Your message
          <textarea rows={3} maxLength={240} value={quote} onChange={(e) => write(e.currentTarget.value)} />
        </label>
        <button className="fd-button" disabled={!quote.trim()}>
          Print here
        </button>
        <Switcher
          active={pos}
          size={prints.length}
          name="receipt"
          step={(n) => select((pos + n + prints.length) % prints.length)}
        />
      </form>
      <div className="fl-receipt">
        <b>{part.title}</b>
        <p>{receipt?.line ?? quote}</p>
        <span role="status">{receipt ? receipt.date + " · #" + (prints.length - pos) : "Proof"}</span>
        {index === 0 && <i />}
      </div>
    </div>
  );
}
function Neon({ part, index }: ViewProps) {
  const [power, toggle] = useState(true),
    [glow, set] = useState(16),
    [hue, change] = useState(0);
  return (
    <div className={"fl-sign fa-stack fl-sign-" + index}>
      <div
        className="fl-display"
        data-on={power}
        style={styleVars({
          "--neon": ["#ff438b", "#00ffef", "#ffbd52", "#9f71ff"][hue],
          "--glow": glow + "px",
        })}
      >
        <span>{part.title}</span>
      </div>
      <div className="fa-flex">
        <button className="fa-key" aria-pressed={power} onClick={() => toggle(!power)}>
          {power ? "Turn off" : "Turn on"}
        </button>
        <Choices name="Sign color" options={["Pink", "Aqua", "Gold", "Lilac"]} value={hue} choose={change} />
        <Slider name="Glow" value={glow} min={1} max={45} set={set} />
      </div>
    </div>
  );
}

export default collection<keyof typeof letters>({
  typewriter: Typewriter,
  kinetic: Kinetic,
  textmask: Mask,
  scrambler: Scrambler,
  roundtype: RoundType,
  splitflap: SplitFlap,
  monogram: Monogram,
  typegrid: GlyphMap,
  poetry: Poetry,
  slidingtext: SlidingText,
  illuminated: Illuminated,
  anaglyph: Anaglyph,
  letterpress: Letterpress,
  wordclock: WordClock,
  quoteprinter: QuotePrinter,
  marqueeart: Neon,
});
