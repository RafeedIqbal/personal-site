import { ArrowDown, ArrowUp, CopyPlus, PencilLine, Trash2 } from "lucide-react";
import type { Design, Part } from "@/lib/fluid/design";
import { sectionLimits, type Arrangement } from "@/lib/fluid/sections";

export default function SectionTools({
  design,
  busy,
  part,
  change,
  editText,
}: {
  design: Design;
  busy: boolean;
  part: Part;
  change: (action: Arrangement) => void;
  editText: () => void;
}) {
  const limits = sectionLimits(design, part);
  return (
    <div className="fluid-section-tools" role="group" aria-label="Section actions">
      <button type="button" aria-disabled={busy} onClick={() => !busy && editText()}>
        <PencilLine size={15} aria-hidden /> Edit text
      </button>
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
