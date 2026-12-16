import { PanelsTopLeft, ArrowDown, ArrowUp, CopyPlus, PencilLine, Trash2 } from "lucide-react";
import { canShow, currentMode, modesFor, modeLabel } from "@/lib/fluid/modes";
import type { Design, Part } from "@/lib/fluid/design";
import { sectionLimits, type Arrangement } from "@/lib/fluid/sections";

export default function SectionTools({
  design,
  busy,
  part,
  chooseMode,
  change,
  editText,
}: {
  design: Design;
  busy: boolean;
  part: Part;
  chooseMode: (mode: string) => void;
  change: (action: Arrangement) => void;
  editText: () => void;
}) {
  const modes = modesFor(part.kind);
  const limits = sectionLimits(design, part);
  return (
    <div className="fluid-section-tools" role="group" aria-label="Section actions">
      <button type="button" aria-disabled={busy} onClick={() => !busy && editText()}>
        <PencilLine size={15} aria-hidden /> Edit text
      </button>
      {modes.length > 1 && (
        <label className="fluid-mode-picker" title="Change this section's layout">
          <PanelsTopLeft size={17} aria-hidden />
          <span>{modeLabel(currentMode(design, part), part.kind)}</span>
          <select
            aria-label="Section variant"
            value={currentMode(design, part)}
            disabled={busy}
            onChange={(e) => chooseMode(e.currentTarget.value)}
          >
            {modes.map((v) => (
              <option key={v} value={v} disabled={!canShow(design, part, v)}>
                {modeLabel(v, part.kind)}
              </option>
            ))}
          </select>
        </label>
      )}
      {(
        [
          ["up", "Move section up", ArrowUp],
          ["down", "Move section down", ArrowDown],
          ["duplicate", "Duplicate section", CopyPlus],
          ["remove", "Remove section", Trash2],
        ] as const
      ).map(([action, label, Icon]) => (
        <button
          key={action}
          type="button"
          aria-label={label}
          title={action === "remove" && limits.linked ? "Linked from " + limits.linked.title : label}
          aria-disabled={busy || limits[action]}
          tabIndex={limits[action] ? -1 : undefined}
          onClick={() => {
            if (!busy && !limits[action]) change(action);
          }}
        >
          <Icon size={17} aria-hidden />
        </button>
      ))}
    </div>
  );
}
