import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUp, Waves } from "lucide-react";
import { styleNames } from "@/lib/fluid/directions";
import { workspaceLooks } from "@/lib/fluid/sales/appearance";
import type { Design } from "@/lib/fluid/design";
import type { Receipt } from "@/lib/fluid/usage";
import { comparisonPath, initialComparison, type Comparison, type ReportTopic } from "@/lib/fluid/report/links";
import Adaptive from "./Adaptive";
import Architecture from "./Architecture";
import { Builders, Screenshots } from "./Builders";
import Models, { Costs } from "./Models";
import Overview from "./Overview";

const chapters = {
  overview: "Overview",
  crm: "CRM timings",
  architecture: "Architecture",
  comparison: "Builder comparison",
  screenshots: "Screenshots",
  models: "AI models",
  costs: "Costs & tokens",
};
type Chapter = keyof typeof chapters;
const keys = Object.keys(chapters) as Chapter[];

function themeName(design: Design | null) {
  if (!design) return "Canvas";
  const { parts, theme } = design;
  // The CRM palettes share the same underlying Studio layout.
  if (parts.length === 1 && parts[0].kind === "crm" && theme.style === "studio") {
    const palette = workspaceLooks.find(
      (look) => look.background === theme.background && look.ink === theme.ink && look.accent === theme.accent,
    );
    if (palette) return palette.name;
  }
  return styleNames[theme.style];
}

// Keep chapter navigation local to this dialog. Navigating a report must
// never replace a draft, its tour fragment or the browser's Back history.
function readFrom(target: HTMLElement) {
  const pane = target.closest<HTMLElement>(".fr-content");
  if (!pane) return;
  const inset = parseFloat(getComputedStyle(pane).scrollPaddingTop) || 0;
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const top =
    target.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop - inset - margin;
  pane.scrollTo({ top, behavior: "instant" });
  target.focus({ preventScroll: true });
}

export default function Report({
  design,
  comparison,
  topic,
  receipts,
}: {
  design: Design | null;
  comparison: Comparison | null;
  topic: ReportTopic | null;
  receipts?: (Receipt | null)[];
}) {
  const [selection, setSelection] = useState<Comparison>(comparison ?? { ...initialComparison, all: true });
  const [active, setActive] = useState<Chapter>(comparison ? "screenshots" : "overview");
  const pane = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const progress = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (comparison && window.location.pathname === "/fluid/demo/club") {
      const hash = new URL(comparisonPath(selection), location.origin).hash;
      if (hash !== location.hash) window.history.replaceState(null, "", hash);
    }
  }, [comparison, selection]);

  useLayoutEffect(() => {
    const el = pane.current!;
    const sections = Array.from(el.querySelectorAll<HTMLElement>("[data-chapter]"));
    let reading: { section: HTMLElement; top: number; scroll: number } | undefined;
    const measure = () => {
      const range = el.scrollHeight - el.clientHeight;
      const start = el.getBoundingClientRect().top;
      const threshold = Math.min(140, el.clientHeight / 4);
      const scroll = el.scrollTop;
      reading = undefined;
      for (const section of sections) {
        const top = section.getBoundingClientRect().top - start;
        if (top > threshold) break;
        reading = { section, top, scroll };
      }
      const current = reading?.section.dataset.chapter as Chapter | undefined;
      setActive(scroll >= range - 1 ? "costs" : current ?? "overview");
      progress.current?.style.setProperty(
        "--read",
        String(Math.max(0, Math.min(scroll / (range || 1), 1))),
      );
    };
    // Wait until the dialog enters the top layer before measuring the linked heading.
    const frame = requestAnimationFrame(() => {
      const anchor = topic === "stock" || topic === "wording" ? topic + "-title" : topic;
      const target = comparison
        ? el.querySelector<HTMLElement>('[data-revision="' + comparison.step + '"]')
        : anchor && anchor !== "overview" && el.querySelector<HTMLElement>("#fr-" + anchor);
      if (target) readFrom(target);
      else if (document.activeElement === el.closest("dialog")?.querySelector(".fd-close")) {
        // Page Down and Space should work as soon as reading can begin.
        el.focus({ preventScroll: true });
      }
      measure();
    });
    const onScroll = () => {
      // The initial jump already measured this offset. Its queued scroll
      // event can arrive after the layout changes but before ResizeObserver.
      if (el.scrollTop !== reading?.scroll) measure();
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    const observer = new ResizeObserver(() => {
      // Model results can add several screens above Costs after a deep link
      // opens. Preserve the reader’s offset unless they or the browser scrolled.
      if (reading && el.scrollTop > 0 && el.scrollTop === reading.scroll) {
        const top = reading.section.getBoundingClientRect().top - el.getBoundingClientRect().top;
        const shift = top - reading.top;
        if (Math.abs(shift) >= 1) el.scrollTop += shift;
      }
      measure();
    });
    observer.observe(el);
    observer.observe(el.firstElementChild!);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, [comparison, topic]);

  useLayoutEffect(() => {
    const rail = nav.current!;
    const showChapter = () => {
      const link = rail.querySelector<HTMLElement>('[aria-current="location"]');
      if (link && rail.scrollWidth > rail.clientWidth && !rail.contains(document.activeElement)) {
        rail.scrollLeft = link.offsetLeft - (rail.clientWidth - link.offsetWidth) / 2;
      }
    };
    showChapter();
    const observer = new ResizeObserver(showChapter);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [active]);

  function jump(id: Chapter) {
    const section = pane.current?.querySelector<HTMLElement>('[data-chapter="' + id + '"]');
    if (section) readFrom(section);
  }
  const content = {
    overview: <Overview />,
    crm: <Adaptive />,
    architecture: <Architecture />,
    comparison: <Builders />,
    screenshots: <Screenshots readFrom={readFrom} selection={selection} change={setSelection} />,
    models: <Models />,
    costs: <Costs receipts={receipts} />,
  };
  return (
    <>
      <header className="fr-head">
        <span>
          <Waves aria-hidden size={21} /> Fluid <span className="fr-head-title">Learn More</span>
        </span>
        <span className="fr-theme" title="Current theme">
          <i />
          <i />
          <i />
          {themeName(design)}
        </span>
        <div className="fr-read-progress" ref={progress} aria-hidden />
      </header>
      <div
        className="fr-content"
        ref={pane}
        tabIndex={0}
        role="region"
        aria-label="Fluid report"
        onKeyDown={(event) => {
          // Native paging can lose its first scroll while the report is still laying out.
          // Leave shortcuts and keys on buttons, form fields and other descendants alone.
          const reader = event.currentTarget;
          if (event.target !== reader || event.defaultPrevented) return;
          if (event.metaKey || event.ctrlKey || event.altKey) return;
          const { key, shiftKey } = event;
          if (key !== " " && key !== "PageDown" && key !== "PageUp") return;
          if (shiftKey && key !== " ") return;
          const inset = parseFloat(getComputedStyle(reader).scrollPaddingTop) || 0;
          const distance = Math.max(1, (reader.clientHeight - inset) * 0.9);
          event.preventDefault();
          reader.scrollBy({ top: key === "PageUp" || shiftKey ? -distance : distance, behavior: "instant" });
        }}
      >
        <div className="fr-book">
          <div className="fr-index">
            <nav ref={nav} aria-label="In this report" className="fr-contents">
              <p aria-hidden>In this report</p>
              {keys.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-current={active === key ? "location" : undefined}
                  aria-controls={"fr-" + key}
                  onClick={() => jump(key)}
                >
                  {chapters[key]}
                </button>
              ))}
            </nav>
          </div>
          <div className="fr-page">
            <article className="fr-article">
              {keys.map((id) => (
                <section key={id} id={"fr-" + id} data-chapter={id} aria-label={chapters[id]} tabIndex={-1}>
                  {content[id]}
                </section>
              ))}
              <button className="fr-return fr-ref" onClick={() => jump("overview")} type="button">
                <ArrowUp size={16} aria-hidden /> Back to top
              </button>
            </article>
          </div>
        </div>
      </div>
    </>
  );
}
