import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Waves } from "lucide-react";
import { styleNames } from "@/lib/fluid/directions";
import type { Design } from "@/lib/fluid/design";
import type { Receipt } from "@/lib/fluid/usage";
import { comparisonPath, initialComparison, type Comparison } from "@/lib/fluid/report/links";
import Architecture from "./Architecture";
import Builders from "./Builders";
import Models from "./Models";
import Overview from "./Overview";

const chapters = ["Overview", "Architecture", "Models & costs", "Comparisons"];

export default function Report({
  design,
  comparison,
  receipts,
}: {
  design: Design | null;
  comparison: Comparison | null;
  receipts?: (Receipt | null)[];
}) {
  const [chapter, select] = useState(comparison ? 3 : 0);
  const [selection, setSelection] = useState(comparison ?? initialComparison);
  useEffect(() => {
    if (comparison && window.location.pathname === "/fluid/demo/club") {
      const hash = new URL(comparisonPath(selection), location.origin).hash;
      if (hash !== location.hash) window.history.replaceState(window.history.state, "", hash);
    }
  }, [comparison, selection]);
  const pane = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const prefix = useId();
  function jump(i: number) {
    select(i);
    tabs.current?.querySelectorAll("button")[i]?.focus({ preventScroll: true });
    pane.current?.scrollTo(0, 0);
  }
  function navigate(e: KeyboardEvent) {
    const next = (
      { ArrowLeft: chapter - 1, ArrowRight: chapter + 1, Home: 0, End: chapters.length - 1 } as Record<
        string,
        number
      >
    )[e.key];
    if (typeof next !== "number" || e.altKey || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    jump((next + chapters.length) % chapters.length);
  }
  return (
    <>
      <div className="fr-head">
        <span>
          <Waves aria-hidden size={21} />
          How Fluid works
        </span>
        <span className="fr-theme" title="Current theme">
          <i />
          <i />
          <i />
          {design ? styleNames[design.theme.style] : "Canvas"}
        </span>
      </div>
      <div className="fr-tabs" role="tablist" aria-label="Report sections" ref={tabs} onKeyDown={navigate}>
        {chapters.map((item, i) => (
          <button
            role="tab"
            aria-selected={i === chapter}
            tabIndex={i === chapter ? 0 : -1}
            id={prefix + "-" + i}
            aria-controls={prefix}
            key={item}
            onClick={() => jump(i)}
          >
            {item}
          </button>
        ))}
      </div>
      <div
        className="fr-content"
        ref={pane}
        tabIndex={0}
        id={prefix}
        role="tabpanel"
        aria-labelledby={prefix + "-" + chapter}
      >
        <div hidden={chapter !== 0}>
          <Overview jump={jump} />
        </div>
        {chapter === 1 && <Architecture />}
        {chapter === 2 && <Models receipts={receipts} />}
        {chapter === 3 && <Builders selection={selection} change={setSelection} />}
      </div>
    </>
  );
}
