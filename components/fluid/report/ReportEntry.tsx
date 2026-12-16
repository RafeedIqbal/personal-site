import type { ReactNode } from "react";
import { comparisonPath, type Comparison, type ReportTopic } from "@/lib/fluid/report/links";
import dynamic from "next/dynamic";
import { BookOpen, Waves } from "lucide-react";
import { displayTheme } from "@/lib/fluid/directions";
import type { Design, Theme } from "@/lib/fluid/design";
import type { Receipt } from "@/lib/fluid/usage";
import { tokens, pattern } from "../theme";
import Dialog from "../Dialog";

const Report = dynamic(() => import("./Report"), {
  ssr: false,
  loading: () => (
    <p role="status" className="fr-loading">
      Opening the report…
    </p>
  ),
});

const paper: Theme = {
  style: "studio",
  background: "#f8f9f8",
  ink: "#1b2421",
  accent: "#05694f",
  radius: 16,
  heading: "grotesk",
  body: "sans",
};

export default function ReportEntry({
  design,
  editButton,
  comparison,
  topic,
  receipts,
  open,
  show,
  close,
}: {
  design: Design | null;
  editButton: ReactNode;
  comparison: Comparison | null;
  topic: ReportTopic | null;
  receipts?: (Receipt | null)[];
  open: boolean;
  show: () => void;
  close: () => void;
}) {
  const theme = design ? displayTheme(design) : paper;
  return (
    <div
      className="fr-entry"
      data-created={!!design}
      data-task-app={design?.parts.length === 1 && design.parts[0].kind === "workspace"}
      data-style={theme.style}
      data-pattern={pattern(theme)}
      style={tokens(theme)}
    >
      {design && (
        <span className="fr-brand">
          <Waves size={16} aria-hidden />
          Fluid
          {design.parts.length === 1 && design.parts[0].kind === "crm" && (
            <small className="fr-adaptive">Adaptive interfaces</small>
          )}
        </span>
      )}
      {editButton}
      <button
        type="button"
        className="fr-learn"
        title="Learn More"
        aria-label="Learn More"
        aria-haspopup="dialog"
        onClick={(event) => {
          // WebKit doesn't focus buttons on a pointer click. Give the native
          // dialog an explicit return target for both keyboard and touch.
          event.currentTarget.focus({ preventScroll: true });
          show();
        }}
      >
        <BookOpen size={16} aria-hidden />
        Learn More
      </button>
      {open && (
        <Dialog name="Learn More about Fluid" className="fr-dialog" onClose={close}>
          <Report
            key={comparison ? comparisonPath(comparison) : topic}
            topic={topic}
            comparison={comparison}
            design={design}
            receipts={receipts}
          />
        </Dialog>
      )}
    </div>
  );
}
