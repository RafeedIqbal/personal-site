import { useState } from "react";
import { ChartColumn, PencilLine, Table2 } from "lucide-react";
import { fromRows, maxBins, maxSamples, observations, axisLabels } from "@/lib/fluid/distribution";
import { bins, quartiles } from "@/lib/fluid/series";
import { Slider, useScratch, type ViewProps } from "./common";
import "./Histogram.css";

const plural = (n: number) => n + (n === 1 ? " value" : " values");
const percentage = (n: number, total: number) => Number(((100 * n) / total).toFixed(1)) + "%";

function bars(values: number[], count: number, unit: string) {
  const data = bins(values, count);
  const step = data.length ? data[0].to - data[0].from : 0;
  const places = step > 0 ? Math.max(2, 2 - Math.floor(Math.log10(step))) : 2;
  const label = (x: number) =>
    places > 10 ? String(Number(x.toPrecision(7))) : String(Number(x.toFixed(places)));
  const narrow = data.some((r) => r.from !== r.to && label(r.from) === label(r.to));
  const show = (n: number) => (narrow || n === data[0]?.from || n === data.at(-1)?.to ? String(n) : label(n));
  return data.map(({ from, to, count }, i) => {
    const start = show(from),
      end = show(to);
    const name =
      (from === to ? start : start + (i === data.length - 1 ? " to " : " to under ") + end) +
      (unit && " " + unit);
    const share = percentage(count, values.length);
    return { name, count, start, end, share, description: name + ", " + plural(count) + ", " + share };
  });
}

type Scratch = { source: string; data: number[] };
type Buckets = { initial: number; value: number };
export default function Histogram({ part, index }: ViewProps) {
  const { values, missing } = fromRows(part.items);
  const source = values.join(",");
  const [scratch, remember] = useScratch<Scratch | undefined>(part, "observations", undefined);
  const [control, change] = useScratch<Buckets | undefined>(part, "bin-count", undefined);
  const [draft, setDraft] = useScratch<{ source: string; text: string } | undefined>(
    part,
    "pending-values",
    undefined,
  );
  const edit = draft?.source === source ? draft.text : undefined;
  const type = (text?: string) => setDraft(text === undefined ? undefined : { source, text });
  const [table, setTable] = useScratch(part, "histogram-table", false);
  const [pinned, setPinned] = useScratch<{ key: string; index: number } | undefined>(
    part,
    "selected-range",
    undefined,
  );
  const [hover, point] = useState<number>();
  const manual = scratch?.source === source;
  const series = manual ? scratch.data : values;
  const unit = part.settings.unit ?? "";
  const initial = part.settings.bins ?? 6;
  const count = control?.initial === initial ? control.value : initial;
  // Never highlight a different range after a prompt changes the data or
  // bin count. Undoing a change can still recover the original selection.
  const key = count + "|" + series.join(",");
  const pin = pinned?.key === key ? pinned.index : undefined;
  const select = (index?: number) => setPinned(index === undefined ? undefined : { key, index });
  const data = bars(series, count, unit);
  const peak = Math.max(1, ...data.map((d) => d.count));
  const active = hover ?? pin ?? -1;
  const reading = data[active];
  const axis = axisLabels(part.title, unit);
  const median = quartiles(series)[2];
  const single = data.length === 1 && data[0].start === data[0].end;
  const checked = edit !== undefined && observations(edit);
  const style = ["bars", "skyline", "dots"][index];
  const ticks = !single && data.length ? [...data.map((d) => d.start), data.at(-1)!.end] : [];
  const stride = Math.ceil(Math.max(1, ...ticks.map((t) => t.length)) / 4);
  const chart = (
    <div className="fhist-plot">
      <span className="fhist-y">{axis.y}</span>
      <div className="fhist-area">
        <div className="fhist-sheet" style={{ minWidth: data.length * 40 }}>
          <div
            role="group"
            aria-label={part.title + " histogram"}
            className="fhist-bars"
            data-shape={style}
            onPointerLeave={() => point(undefined)}
            onKeyDown={(event) => {
              if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const current = Array.from(event.currentTarget.querySelectorAll("button")).indexOf(
                event.target as HTMLButtonElement,
              );
              const next =
                event.key === "End"
                  ? data.length - 1
                  : event.key === "Home"
                    ? 0
                    : (current + (event.key === "ArrowLeft" ? -1 : 1) + data.length) % data.length;
              event.currentTarget.querySelectorAll("button")[next]?.focus();
            }}
          >
            {data.map((r, i) => (
              <button
                key={i}
                type="button"
                aria-label={r.description}
                aria-pressed={i === active}
                data-count={r.count}
                onPointerMove={(e) => {
                  if (e.pointerType === "mouse") point(i);
                }}
                onFocus={(event) => {
                  // Native focus can leave a partially visible bucket clipped by
                  // the scroll container. Also cover Tab and screen reader focus.
                  event.currentTarget.scrollIntoView({
                    block: "nearest",
                    inline: "nearest",
                    behavior: "instant",
                  });
                  point(undefined);
                  select(i);
                }}
                onClick={() => {
                  point(undefined);
                  select(i);
                }}
              >
                <span className="fhist-fill" style={{ height: (100 * r.count) / peak + "%" }}>
                  <b>{r.count}</b>
                  {index === 2 && r.count > 0 && (
                    <svg viewBox="0 0 100 300" preserveAspectRatio="xMidYMax meet" aria-hidden>
                      {Array.from({ length: r.count }, (_, j) => {
                        const per = r.count;
                        const cols = Math.ceil(Math.sqrt(per / 3));
                        const rows = Math.ceil(per / cols);
                        const step = Math.min(100 / cols, 300 / rows);
                        return (
                          <circle
                            key={j}
                            r={step * 0.41}
                            cx={50 + ((j % cols) - (cols - 1) / 2) * step}
                            cy={300 - (Math.floor(j / cols) + 0.5) * step}
                          />
                        );
                      })}
                    </svg>
                  )}
                </span>
              </button>
            ))}
          </div>
          <div className="fhist-ticks" aria-hidden>
            {ticks.map((t, i) => (
              <span key={i} style={{ left: (i * 100) / data.length + "%" }}>
                {t.length <= 10 &&
                (i === 0 ||
                  i === data.length ||
                  (i % stride === 0 && i >= stride && i <= data.length - stride))
                  ? t
                  : ""}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="fhist-x">{axis.x}</div>
      {data.length > 1 && (
        <p className="fhist-rule">
          Each bin includes its lower edge. The last bin also includes {data.at(-1)!.end}
          {unit && " " + unit}.
        </p>
      )}
    </div>
  );
  return (
    <figure className="fhist" aria-label={part.title}>
      <figcaption className="fx-row">
        <span>
          <b>{plural(series.length)}</b>
          {data.length > 0 && (
            <>
              {" "}
              · {data.length} {data.length === 1 ? "bin" : "bins"}
              {unit && " · " + unit}
            </>
          )}
          {manual && " · In this session"}
        </span>
        <div className="fx-actions">
          <button
            type="button"
            className="fa-key"
            onClick={(event) => {
              const section = event.currentTarget.closest(".fhist");
              type(edit === undefined ? series.join(", ") : undefined);
              // Only the explicit edit action should focus the field. Restoring
              // a removed chart must not steal focus from Undo or Redo.
              if (edit === undefined)
                requestAnimationFrame(() => section?.querySelector("textarea")?.focus());
            }}
            aria-expanded={edit !== undefined}
          >
            <PencilLine size={15} /> Edit values
          </button>
          {data.length > 0 && (
            <button type="button" className="fa-key" onClick={() => setTable(!table)}>
              {table ? (
                <>
                  <ChartColumn size={16} />
                  Chart
                </>
              ) : (
                <>
                  <Table2 size={16} />
                  Data
                </>
              )}
            </button>
          )}
        </div>
      </figcaption>
      {!!missing && !manual && (
        <p role="status">
          {missing === 1 ? "One row has" : missing + " rows have"} no usable numbers. Enter observations in
          Edit values.
        </p>
      )}
      {edit !== undefined && (
        <form
          className="fhist-editor fa-panel"
          onSubmit={(e) => {
            e.preventDefault();
            if (!checked) return;
            remember({ source, data: checked });
            type(undefined);
            point(undefined);
            select(undefined);
          }}
        >
          <label>
            Observations
            <textarea
              value={edit}
              rows={3}
              maxLength={8192}
              aria-invalid={!checked}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <p aria-live="polite">
            {checked
              ? plural(checked.length) + ". Changes here stay in this session."
              : "Enter up to " + maxSamples + " numbers separated by commas, spaces or line breaks."}
          </p>
          <div className="fx-actions">
            <button type="submit" className="fd-button" disabled={!checked}>
              Update chart
            </button>
            <button type="button" className="fa-key" onClick={() => type(undefined)}>
              Cancel
            </button>
            {manual && (
              <button
                type="button"
                className="fa-key"
                onClick={() => {
                  remember(undefined);
                  type(undefined);
                  point(undefined);
                  select(undefined);
                }}
              >
                Restore original values
              </button>
            )}
          </div>
        </form>
      )}
      {data.length > 0 && (
        <>
          <div className="fhist-footer">
            <div className="fhist-reading" role="status" aria-atomic="true">
              {reading || single ? (
                <>
                  <b>{(reading ?? data[0]).name}</b>
                  <span>
                    {single ? "All values are the same" : plural(reading.count) + " · " + reading.share}
                  </span>
                </>
              ) : (
                <>
                  <b>
                    Median {Number(median.toPrecision(8))}
                    {unit && " " + unit}
                  </b>
                  <span>
                    {table ? "Choose a range for details." : "Explore a bar to see its range and share."}
                  </span>
                </>
              )}
            </div>
            {!single && (
              <Slider
                name="Bins"
                min={1}
                max={maxBins}
                value={count}
                set={(value) => {
                  point(undefined);
                  select(undefined);
                  change({ initial, value });
                }}
              />
            )}
          </div>
          {table ? (
            <div role="group" aria-label="Bin counts" className="fg-data-rows">
              {data.map((r, i) => (
                <button key={i} aria-pressed={i === active} type="button" onClick={() => select(i)}>
                  <span>{r.name}</span>
                  <b>
                    {plural(r.count)} · {r.share}
                  </b>
                </button>
              ))}
            </div>
          ) : (
            chart
          )}
        </>
      )}
    </figure>
  );
}
