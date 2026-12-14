import { useEffect, useState } from "react";
import { LoaderCircle, X } from "lucide-react";
import type { Receipt } from "@/lib/fluid/usage";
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
