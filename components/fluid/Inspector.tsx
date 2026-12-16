import { PanelsRightBottom, Monitor, MousePointer2, Redo2, Smartphone, Tablet, X } from "lucide-react";
import { Undo } from "./Compare";
import type { Design, Theme } from "@/lib/fluid/design";
import { faces } from "./theme";
import { palette, readableTheme, visibleAccent } from "@/lib/fluid/colors";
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
  openVisual: () => void;
  togglePick: () => void;
  device: Device;
  setDevice: (device: Device) => void;
  timeline: Timeline;
  peek: (show: boolean) => void;
  travel: (redo: boolean) => void;
  looks: Theme[];
  choose: (theme: Theme) => void;
  busy: boolean;
};
export default function Inspector({
  design,
  target,
  pick,
  openVisual,
  picking,
  togglePick,
  device,
  setDevice,
  timeline,
  travel,
  peek,
  looks,
  choose,
  busy,
}: Props) {
  const part = design.parts.find((p) => p.id === target);
  const label =
    part?.kind === "workspace"
      ? "Tasks"
      : part
        ? part.kind === "hero"
          ? "Hero"
          : part.kind === "faq"
            ? "FAQ"
            : labelFor(part.kind)
        : "Pick";
  return (
    <div className="fluid-inspector" role="group" aria-label="Design controls">
      <div className="fluid-controls">
        {!picking && (
          <button
            type="button"
            className="fluid-open-visual"
            aria-label="Visual edits"
            title="Visual edits"
            disabled={busy}
            onClick={openVisual}
          >
            <PanelsRightBottom size={16} />
            <span>Visual edits</span>
          </button>
        )}
        {!(design.parts.length === 1 && design.parts[0].kind === "crm") && (
          <>
            <button
              type="button"
              aria-label={part && !picking ? "Pick a section · " + label : "Pick a section"}
              title={part ? "Editing " + label + " · Pick a section" : "Pick a section"}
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
          </>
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
                const accent = visibleAccent(background, ink, theme.accent ?? palette(theme)[2]);
                const label = styleNames[theme.style];
                const words = label.split(" ");
                const initials = words.length > 1 ? words[0][0] + words[1][0] : label.slice(0, 2);
                const active =
                  theme.style === design.theme.style && background === readableTheme(design.theme).background;
                return (
                  <button
                    key={theme.style}
                    type="button"
                    aria-label={initials + " · Use " + label + " look"}
                    aria-pressed={active}
                    data-name={label}
                    title={label + " · Apply look"}
                    aria-disabled={busy}
                    onPointerEnter={() => void warmTheme(theme)}
                    onFocus={() => void warmTheme(theme)}
                    onClick={() => {
                      if (!active && !busy) choose(theme);
                    }}
                  >
                    <span
                      aria-hidden
                      style={{
                        color: ink,
                        background,
                        borderBottomColor: accent,
                        fontFamily: faces[theme.heading ?? palette(theme)[3]],
                      }}
                    >
                      {initials}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="fluid-controls">
            <Undo
              disabled={busy || !timeline.past.length}
              description={timeline.past.at(-1)?.description}
              compare={!timeline.past.at(-1)?.record && !timeline.past.at(-1)?.query}
              undo={() => travel(false)}
              peek={peek}
            />
            <button
              type="button"
              onClick={() => {
                if (!busy && timeline.future.length) travel(true);
              }}
              aria-disabled={busy || !timeline.future.length}
              tabIndex={timeline.future.length ? undefined : -1}
              aria-label="Redo"
              title={timeline.future.length ? "Redo · " + timeline.future.at(-1)?.description : "Redo"}
            >
              <Redo2 size={17} />
            </button>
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
