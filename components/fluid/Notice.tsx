import { useEffect, useId, useState } from "react";
import { ChevronDown, LoaderCircle, X } from "lucide-react";
import { dollars, totals, type Receipt } from "@/lib/fluid/usage";
import Changes, { type Change } from "./Changes";
import { receiptLabel } from "./session";

export type Phase = "idle" | "generating" | "saving";
type Props = {
  phase: Phase;
  changes: Change[];
  go: (id: string) => void;
  floating: boolean;
  hidden: boolean;
  error: boolean;
  message: string;
  receipt: Receipt | null;
  saved: boolean;
  dismiss: () => void;
  retry: () => void;
  info: () => void;
};
const unsaved =
  "This design is open but hasn’t been saved. Allow browser storage and retry to enable sharing.";

function Elapsed() {
  const [seconds, update] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = window.setInterval(() => update(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  return seconds >= 8 ? <span>{seconds}s</span> : null;
}
// Keep a complete receipt within reach, even on a phone with a large
// system font. Errors and unsaved work always take precedence.
function EditSummary({
  changes,
  receipt,
  message,
  info,
  details,
}: Pick<Props, "changes" | "message" | "info"> & { receipt: Receipt; details: string }) {
  const [expanded, setExpanded] = useState(false);
  const sum = totals([receipt]);
  const label = changes.length
    ? changes.length + " change" + (changes.length === 1 ? "" : "s")
    : "Edit details";
  return (
    <div className="fluid-summary">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={details}
        onClick={() => setExpanded(!expanded)}
      >
        <ChevronDown size={15} aria-hidden />
        <span className="fluid-summary-label">{expanded ? "Less" : label}</span>
        {message && !expanded && <span>· Note</span>}
      </button>
      {!expanded && (
        <button type="button" onClick={info} aria-label={"See usage details, " + receiptLabel(receipt)}>
          {sum.missing ? "Usage" : dollars(sum.nanoUSD)}
        </button>
      )}
    </div>
  );
}

export default function Notice({
  phase,
  changes,
  go,
  floating,
  hidden,
  error,
  message,
  receipt,
  saved,
  dismiss,
  retry,
  info,
}: Props) {
  const details = useId();
  const busy = phase !== "idle";
  const progress = phase === "saving" ? "Saving…" : floating ? "Updating your page…" : "Building your page…";
  const caption = busy ? progress : message || (!saved ? unsaved : "");
  const cost = !busy && receipt ? receiptLabel(receipt) : "";
  const notice = [caption, cost].filter(Boolean).join(" ");
  const visual =
    hidden || !notice ? null : (
      <div
        className="fluid-status"
        data-error={error}
        data-free={!caption && !changes.length && !receipt?.calls.length}
      >
        {busy ? (
          <>
            <LoaderCircle size={17} className="fluid-spin" />
            {progress}
            {phase === "generating" && <Elapsed />}
          </>
        ) : (
          <>
            <div>
              {floating &&
                receipt &&
                saved &&
                !error &&
                (receipt.calls.length > 0 || changes.length === 1 || message) && (
                  <EditSummary
                    key={notice}
                    changes={changes}
                    message={message}
                    receipt={receipt}
                    info={info}
                    details={details}
                  />
                )}
              <div id={details} className="fluid-receipt-body">
                {caption && <span>{caption}</span>}
                {!error && changes.length > 0 && <Changes items={changes} go={go} />}
                {cost &&
                  (saved && floating && !error ? (
                    <button type="button" className="fluid-receipt" title="See usage details" onClick={info}>
                      {cost}
                    </button>
                  ) : (
                    <small>{cost}</small>
                  ))}
              </div>
            </div>
            {!saved && !message ? (
              <button onClick={retry}>Retry save</button>
            ) : (
              <button aria-label="Dismiss message" onClick={dismiss}>
                <X size={16} />
              </button>
            )}
          </>
        )}
      </div>
    );
  const content = hidden ? <span className="sr-only">{notice}</span> : visual;
  return (
    <>
      <div role="status" aria-atomic="true">
        {!error && content}
      </div>
      <div role="alert" aria-atomic="true">
        {error && content}
      </div>
    </>
  );
}
