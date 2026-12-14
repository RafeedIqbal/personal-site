import { Monitor, MousePointer2, Redo2, Smartphone, Tablet, Undo2, X } from "lucide-react";
import type { Design, Theme } from "@/lib/fluid/design";
import { palette, readableTheme } from "@/lib/fluid/colors";
import { styleNames } from "@/lib/fluid/directions";
import { labelFor } from "@/lib/fluid/suggestions";
import { warmTheme, type Timeline } from "./session";

const devices = [
  ["auto", "Full width", Monitor],
  ["tablet", "Tablet preview", Tablet],
  ["phone", "Phone preview", Smartphone],
] as const;
export type Device = (typeof devices)[number][0];

type Props = {
  design: Design;
  target: string;
  pick: (id: string) => void;
  picking: boolean;
  togglePick: () => void;
  device: Device;
  setDevice: (device: Device) => void;
  timeline: Timeline;
  travel: (redo: boolean) => void;
  looks: Theme[];
  choose: (theme: Theme) => void;
  busy: boolean;
};
export default function Inspector({
  design,
  target,
  pick,
  picking,
  togglePick,
  device,
  setDevice,
  timeline,
  travel,
  looks,
  choose,
  busy,
}: Props) {
  const part = design.parts.find((p) => p.id === target);
  const label = part
    ? part.kind === "hero"
      ? "Hero"
      : part.kind === "faq"
        ? "FAQ"
        : labelFor(part.kind)
    : "Pick";
  return (
    <div className="fluid-inspector" role="group" aria-label="Design controls">
      <div className="fluid-controls">
        <button
          type="button"
          aria-label="Pick a section"
          title="Pick a section"
          disabled={busy}
          aria-pressed={picking}
          onClick={togglePick}
        >
          <MousePointer2 size={16} />
          {!picking && <span>{label}</span>}
        </button>
        {part && !picking && (
          <button
            type="button"
            aria-label="Clear section target"
            title="Edit the whole page"
            disabled={busy}
            onClick={() => pick("page")}
          >
            <X size={14} />
          </button>
        )}
      </div>
      {picking ? (
        <>
          <label className="fluid-pick">
            Select on the page or
            <select aria-label="Choose a section" value="" onChange={(e) => pick(e.currentTarget.value)}>
              <option disabled value="">
                Choose a section
              </option>
              {design.parts.map((p, i) => (
                <option key={p.id} value={p.id}>
                  {i + 1}. {labelFor(p.kind)} · {p.title}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={togglePick} aria-label="Stop picking">
            <X size={16} />
          </button>
        </>
      ) : (
        <>
          {looks.length > 1 && (
            <div className="fluid-looks" role="group" aria-label="Try another look">
              <small>Looks</small>
              {looks.map((theme) => {
                const { background, ink } = readableTheme(theme);
                const accent = theme.accent ?? palette(theme)[2];
                const label = styleNames[theme.style];
                const active =
                  theme.style === design.theme.style && background === readableTheme(design.theme).background;
                return (
                  <button
                    key={theme.style}
                    type="button"
                    aria-label={"Use " + label + " look"}
                    aria-pressed={active}
                    title={label + " · Apply look"}
                    disabled={busy}
                    onPointerEnter={() => void warmTheme(theme)}
                    onFocus={() => void warmTheme(theme)}
                    onClick={() => {
                      if (!active) choose(theme);
                    }}
                  >
                    <span
                      aria-hidden
                      style={{
                        background:
                          "linear-gradient(120deg," +
                          background +
                          " 42%," +
                          ink +
                          " 42% 64%," +
                          accent +
                          " 64%)",
                      }}
                    />
                  </button>
                );
              })}
            </div>
          )}
          <div className="fluid-controls">
            {([false, true] as const).map((redo) => {
              const action = redo ? "Redo" : "Undo";
              const state = redo ? timeline.future : timeline.past;
              const Icon = redo ? Redo2 : Undo2;
              return (
                <button
                  key={action}
                  type="button"
                  onClick={() => travel(redo)}
                  disabled={busy || !state.length}
                  aria-label={action}
                  title={action + (state.length ? " · " + state.at(-1)?.description : "")}
                >
                  <Icon size={17} />
                </button>
              );
            })}
          </div>
          <div className="fluid-controls fluid-devices" role="group" aria-label="Preview size">
            {devices.map(([key, name, Icon]) => (
              <button
                type="button"
                key={key}
                aria-pressed={key === device}
                aria-label={name}
                title={name}
                onClick={() => setDevice(key)}
              >
                <Icon size={16} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
