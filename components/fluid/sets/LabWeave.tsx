import { useRef, useState } from "react";
import { Dices, Minus, Pause, Play, Plus } from "lucide-react";
import { Choices } from "../Collections";
import {
  Field,
  Slider,
  mix,
  names,
  pixel,
  random,
  raster,
  useCanvas,
  useMotion,
  useScheme,
  type Raster,
  type View,
} from "./LabKit";

/* Weaving draft */

// The order in which threads pass through the four shafts, or picks press the
// four treadles. Each list repeats across the cloth.
const orders: Record<string, number[]> = {
  straight: [0, 1, 2, 3],
  point: [0, 1, 2, 3, 2, 1],
  broken: [0, 1, 3, 2],
};
// Which shafts each treadle lifts, as sixteen switches: treadle × 4 + shaft.
const tie = (rows: number[][]) => Array.from({ length: 16 }, (_, i) => rows[i >> 2].includes(i & 3));
const twill = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
];
const weaves: Record<string, { threading: string; treadling: string; lifts: boolean[] }> = {
  plain: {
    threading: "straight",
    treadling: "straight",
    lifts: tie([
      [0, 2],
      [1, 3],
      [0, 2],
      [1, 3],
    ]),
  },
  twill: { threading: "straight", treadling: "straight", lifts: tie(twill) },
  herringbone: { threading: "point", treadling: "straight", lifts: tie(twill) },
  diamond: { threading: "point", treadling: "point", lifts: tie(twill) },
};
function Draft(props: View) {
  const colors = useScheme(props);
  const [weave, setWeave] = useState("diamond");
  const [threading, setThreading] = useState(weaves.diamond.threading);
  const [treadling, setTreadling] = useState(weaves.diamond.treadling);
  const [lifts, setLifts] = useState(weaves.diamond.lifts);
  const [ends, setEnds] = useState(28);
  const shaft = (column: number) => orders[threading][column % orders[threading].length];
  const treadle = (row: number) => orders[treadling][row % orders[treadling].length];
  const { ref } = useCanvas(({ ctx, w, h }) => {
    ctx.clearRect(0, 0, w, h);
    // The classic layout: threading above the cloth, treadling beside it and
    // the tie-up in the corner where the two meet.
    const unit = Math.min(w, h) / (ends + 6);
    const left = (w - unit * (ends + 5)) / 2;
    const top = (h - unit * (ends + 5)) / 2;
    const side = left + unit * (ends + 1);
    const cloth = top + unit * 5;
    const warp = colors.strong;
    const weft = mix(colors.paper, colors.ink, 0.16);
    const box = (x: number, y: number, on: boolean, fill: string) => {
      ctx.fillStyle = on ? fill : colors.paper;
      ctx.fillRect(x, y, unit, unit);
      ctx.strokeRect(x, y, unit, unit);
    };
    ctx.lineWidth = 1;
    ctx.strokeStyle = colors.rule;
    for (let column = 0; column < ends; column++) {
      for (let row = 0; row < 4; row++)
        box(left + column * unit, top + row * unit, shaft(column) === 3 - row, colors.ink);
    }
    for (let row = 0; row < ends; row++) {
      for (let column = 0; column < 4; column++)
        box(side + column * unit, cloth + row * unit, treadle(row) === column, colors.ink);
    }
    for (let i = 0; i < 16; i++)
      box(side + (i >> 2) * unit, top + (3 - (i & 3)) * unit, lifts[i], colors.accent);
    // Weft lies across every row. A warp thread shows wherever its shaft is lifted.
    const gap = Math.max(0.6, unit * 0.09);
    ctx.fillStyle = mix(colors.paper, colors.ink, 0.42);
    ctx.fillRect(left, cloth, unit * ends, unit * ends);
    for (let row = 0; row < ends; row++) {
      ctx.fillStyle = weft;
      ctx.fillRect(left, cloth + row * unit + gap, unit * ends, unit - gap * 2);
    }
    for (let row = 0; row < ends; row++) {
      for (let column = 0; column < ends; column++) {
        if (!lifts[treadle(row) * 4 + shaft(column)]) continue;
        const x = left + column * unit + gap;
        const y = cloth + row * unit - gap;
        ctx.fillStyle = warp;
        ctx.fillRect(x, y, unit - gap * 2, unit + gap * 2);
        ctx.fillStyle = mix(warp, colors.dark ? colors.paper : colors.ink, 0.3);
        ctx.fillRect(x + unit - gap * 3, y, gap, unit + gap * 2);
      }
    }
  }, false);
  const choose = (name: string) => {
    setWeave(name);
    setThreading(weaves[name].threading);
    setTreadling(weaves[name].treadling);
    setLifts(weaves[name].lifts);
  };
  return (
    <div className="lab">
      <div className="lab-stage lab-sheet">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            "Weaving draft. " +
            threading +
            " threading above the cloth, " +
            treadling +
            " treadling beside it and the tie-up between them"
          }
        />
      </div>
      <div className="fx-panel lab-console">
        <Field label="Weave">
          <Choices label="Weave" labels={Object.keys(weaves)} active={weave} select={choose} />
        </Field>
        <Field label="Tie-up: which shafts each treadle lifts">
          <div className="lab-tieup" role="group" aria-label="Tie-up">
            {[3, 2, 1, 0].flatMap((row) =>
              [0, 1, 2, 3].map((column) => (
                <button
                  key={column * 4 + row}
                  type="button"
                  aria-label={"Treadle " + (column + 1) + " lifts shaft " + (row + 1)}
                  aria-pressed={lifts[column * 4 + row]}
                  onClick={() => {
                    setLifts(lifts.map((on, i) => (i === column * 4 + row ? !on : on)));
                    setWeave("");
                  }}
                />
              )),
            )}
          </div>
        </Field>
        <Field label="Threading">
          <Choices
            label="Threading"
            labels={Object.keys(orders)}
            active={threading}
            select={(name) => {
              setThreading(name);
              setWeave("");
            }}
          />
        </Field>
        <Field label="Treadling">
          <Choices
            label="Treadling"
            labels={Object.keys(orders)}
            active={treadling}
            select={(name) => {
              setTreadling(name);
              setWeave("");
            }}
          />
        </Field>
        <div className="lab-sliders">
          <Slider label="Threads" value={ends} set={setEnds} min={12} max={44} />
        </div>
        <p className="lab-note">
          A warp thread shows wherever the treadle pressed for that row lifts the shaft it runs through.
          Everywhere else the weft covers it.
        </p>
      </div>
    </div>
  );
}

/* Tartan */

type Stripe = { ink: number; count: number };
function Tartan(props: View) {
  const colors = useScheme(props);
  const [sett, setSett] = useState<Stripe[]>([
    { ink: 1, count: 18 },
    { ink: 0, count: 4 },
    { ink: 4, count: 12 },
    { ink: 7, count: 2 },
  ]);
  const [mirrored, setMirrored] = useState(true);
  const [thread, setThread] = useState(3);
  const [round, setRound] = useState(8);
  const image = useRef<Raster | null>(null);
  const palette = [colors.ink, ...colors.hues, colors.paper];
  const labels = names(palette);
  // A mirrored sett runs to its last stripe and back, as most tartans do.
  const run = mirrored ? [...sett, ...sett.slice(1, -1).reverse()] : sett;
  const threads = run.flatMap((stripe) => Array<number>(stripe.count).fill(stripe.ink));
  const { ref } = useCanvas(({ ctx, w, h, dpr }) => {
    const size = Math.min(520, Math.ceil((Math.max(w, h) * dpr) / thread));
    const out = raster(image, size, size);
    const inks = palette.map(pixel);
    // Two over, two under, stepping one thread each row: the diagonal of a twill.
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const over = ((x + y) & 3) < 2 ? x : y;
        out.pixels[y * size + x] = inks[threads[over % threads.length]];
      }
    }
    out.ctx.putImageData(out.image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(out.canvas, 0, 0, (size * thread) / dpr, (size * thread) / dpr);
  }, false);
  const edit = (index: number, change: Partial<Stripe>) =>
    setSett(sett.map((stripe, i) => (i === index ? { ...stripe, ...change } : stripe)));
  return (
    <div className="lab">
      <div className="lab-stage">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            "Tartan of " +
            sett.map((stripe) => stripe.count + " " + labels[stripe.ink]).join(", ") +
            (mirrored ? ", mirrored" : ", repeated")
          }
        />
      </div>
      <div className="fx-panel lab-console">
        <Field label="Stripes, in threads">
          <div className="lab-sett">
            {sett.map((stripe, i) => (
              <div key={i} className="lab-inks">
                <button
                  type="button"
                  style={{ color: palette[stripe.ink] }}
                  aria-label={"Stripe " + (i + 1) + " is " + labels[stripe.ink] + ". Change color."}
                  onClick={() => edit(i, { ink: (stripe.ink + 1) % palette.length })}
                />
                <Slider
                  label={labels[stripe.ink]}
                  value={stripe.count}
                  set={(count) => edit(i, { count })}
                  min={2}
                  max={32}
                  step={2}
                />
              </div>
            ))}
          </div>
        </Field>
        <div className="lab-sliders">
          <Slider label="Thread size" value={thread} set={setThread} min={2} max={6} text={thread + " px"} />
        </div>
        <div className="fx-actions">
          <button aria-pressed={mirrored} onClick={() => setMirrored(!mirrored)}>
            Mirror
          </button>
          <button
            disabled={sett.length >= 6}
            onClick={() => setSett([...sett, { ink: (sett.length * 3 + 2) % palette.length, count: 6 }])}
          >
            <Plus size={16} />
            Add stripe
          </button>
          <button disabled={sett.length <= 2} onClick={() => setSett(sett.slice(0, -1))}>
            <Minus size={16} />
            Remove stripe
          </button>
          <button
            onClick={() => {
              const next = random(round * 29);
              setSett(
                sett.map(() => ({
                  ink: Math.floor(next() * palette.length),
                  count: 2 + Math.floor(next() ** 2 * 12) * 2,
                })),
              );
              setRound(round + 1);
            }}
          >
            <Dices size={16} />
            Shuffle
          </button>
        </div>
        <p className="lab-note">
          The same stripes run down the warp and across the weft. Where two colors cross, the twill blends
          them into a third.
        </p>
      </div>
    </div>
  );
}

/* Braid */

function Braid(props: View) {
  const colors = useScheme(props);
  const animated = useMotion(props.motion);
  const [strands, setStrands] = useState(5);
  const [tight, setTight] = useState(50);
  const [follow, setFollow] = useState(0);
  const [travel, setTravel] = useState(0);
  const [running, setRunning] = useState(true);
  const live = animated && running;
  const { ref } = useCanvas(({ ctx, w, h, time }) => {
    ctx.clearRect(0, 0, w, h);
    // Every strand zigzags between the two edges. One trip across takes
    // `strands - 1` beats, and neighbors start an even share of a round apart.
    const round = 2 * (strands - 1);
    const step = (strands - 1) / strands;
    const lane = Math.min((w * 0.86) / (strands - 1), 110);
    const left = (w - lane * (strands - 1)) / 2;
    const beat = lane * (1.15 - (tight / 100) * 0.9);
    const slope = Math.hypot(lane, beat);
    const width = (1.5 * step * lane * beat) / slope;
    const edge = Math.max(2, width * 0.12);
    const start = live ? time * 0.9 : (travel / 100) * round;
    const spot = (lanes: number, beats: number) => [left + lanes * lane, (beats - start) * beat];
    const whole: number[][] = [];
    const passes: number[][] = [];
    for (let strand = 0; strand < strands; strand++) {
      const lead = (strand * round) / strands;
      const first = Math.floor((start + lead) / (strands - 1)) - 1;
      const last = Math.ceil((start + lead + h / beat) / (strands - 1)) + 1;
      for (let turn = first; turn <= last; turn++) {
        const rightward = turn % 2 === 0;
        const from = rightward ? 0 : strands - 1;
        const way = rightward ? 1 : -1;
        const when = turn * (strands - 1) - lead;
        whole.push([
          strand,
          ...spot(from + way * step * 0.5, when - step * 0.5),
          ...spot(from, when),
          ...spot(from + way * step * 0.5, when + step * 0.5),
        ]);
        for (let cross = 1; cross < strands; cross++) {
          whole.push([
            strand,
            ...spot(from + way * step * (cross - 0.52), when + step * (cross - 0.52)),
            ...spot(from + way * step * (cross + 0.52), when + step * (cross + 0.52)),
          ]);
          // Rightward strands pass over at even crossings, leftward ones at odd.
          const even = (rightward ? cross : strands - cross) % 2 === 0;
          if (rightward === even)
            passes.push([strand, way, ...spot(from + way * step * cross, when + step * cross)]);
        }
      }
    }
    const tint = (strand: number, rim: boolean) => {
      const faded = follow > 0 && follow - 1 !== strand;
      if (rim) return mix(colors.soft, colors.ink, faded ? 0.35 : 1);
      return faded ? mix(colors.soft, colors.ink, 0.14) : colors.hues[strand % 6];
    };
    const lay = (points: number[], thickness: number, color: string) => {
      ctx.beginPath();
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.lineWidth = thickness;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    // Every strand is laid whole, edges before fills, so no seam shows.
    ctx.lineJoin = "round";
    for (const [strand, ...points] of whole) lay(points, width + edge, tint(strand, true));
    for (const [strand, ...points] of whole) lay(points, width, tint(strand, false));
    // Then the passing strand is laid again, only where it covers the one beneath.
    const along = [(lane * step) / 2, (beat * step) / 2];
    const aside = [beat / slope, lane / slope];
    const band = (width + edge) / 2;
    for (const [strand, way, x, y] of passes) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + way * along[0] + aside[0] * band, y - along[1] + way * aside[1] * band);
      ctx.lineTo(x - way * along[0] + aside[0] * band, y + along[1] + way * aside[1] * band);
      ctx.lineTo(x - way * along[0] - aside[0] * band, y + along[1] - way * aside[1] * band);
      ctx.lineTo(x + way * along[0] - aside[0] * band, y - along[1] - way * aside[1] * band);
      ctx.clip();
      const piece = (shift: number) => [
        x - way * along[0] + aside[0] * shift,
        y - along[1] - way * aside[1] * shift,
        x + way * along[0] + aside[0] * shift,
        y + along[1] - way * aside[1] * shift,
      ];
      lay(piece(0), width, tint(strand, false));
      for (const side of [-1, 1]) lay(piece((side * (width + edge / 2)) / 2), edge / 2, tint(strand, true));
      ctx.restore();
    }
  }, live);
  return (
    <div className="lab">
      <div className="lab-stage">
        <canvas
          ref={ref}
          role="img"
          aria-label={
            "Flat braid of " +
            strands +
            " strands, each crossing over one and under the next from edge to edge"
          }
        />
      </div>
      <div className="fx-panel lab-console">
        <div className="lab-sliders">
          <Slider
            label="Strands"
            value={strands}
            set={(next) => {
              setStrands(next);
              setFollow(Math.min(follow, next));
            }}
            min={3}
            max={8}
          />
          <Slider label="Tightness" value={tight} set={setTight} text={tight + "%"} />
          <Slider
            label="Follow"
            value={follow}
            set={setFollow}
            max={strands}
            text={follow ? "strand " + follow : "all"}
          />
          {!live && <Slider label="Travel" value={travel} set={setTravel} text={travel + "%"} />}
        </div>
        <div className="fx-actions">
          {animated && (
            <button aria-pressed={running} onClick={() => setRunning(!running)}>
              {running ? <Pause size={16} /> : <Play size={16} />}
              Keep braiding
            </button>
          )}
        </div>
        <p className="lab-note">
          Each strand runs to one edge, turns and runs back, passing over one neighbor and under the next.
          Follow a single strand to see its whole path.
        </p>
      </div>
    </div>
  );
}
export function Loom(props: View) {
  if (props.mode === "tartan") return <Tartan {...props} />;
  return props.mode === "braid" ? <Braid {...props} /> : <Draft {...props} />;
}
