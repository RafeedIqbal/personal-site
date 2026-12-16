import { useLayoutEffect, useId, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, CirclePlay, Pause, X } from "lucide-react";
import { commission, money, rateLabel, weighted } from "@/lib/fluid/sales/metrics";
import { dashboard } from "@/lib/fluid/sales/dashboard";
import type { Deal } from "@/lib/fluid/sales/data";
import { inPeriod } from "@/lib/fluid/sales/period";
import { useCrm } from "./controller";
import { useSpotlight } from "./useSpotlight";
import "./walkthrough.css";

function projection(deal: Deal) {
  if (deal.stage === "Lost")
    return "Lost deals add nothing to the forecast. Your price and formula still apply.";
  if (deal.stage === "Won")
    return "Finance includes the full " + money(deal.amount) + " as won revenue. Your formula still applies.";
  return (
    "At " +
    deal.probability +
    "% probability, this deal adds " +
    money(weighted(deal)) +
    " to the forecast. Your edits carry over."
  );
}

// Each instruction is about the live record. Using a regular workspace
// control or submitting the same command can advance the guide too.
export function Walkthrough({ deal }: { deal: Deal }) {
  const {
    config,
    mode,
    endTour,
    runExample,
    replace,
    edit,
    records,
    selected,
    panel,
    filters,
    today,
    tourPaused: paused,
    pauseTour: pause,
  } = useCrm();
  const [start] = useState(deal.amount);
  const [progress, advance] = useState(0);
  const [amountText, setAmount] = useState<string>();
  const description = useId();
  const hasRate = config.rate != null;
  const [existingRate] = useState(config.rate);
  const byOwner = mode === "pipeline" && config.group === "owner";
  const achieved = [
    deal.amount !== start,
    byOwner,
    hasRate,
    mode === "forecast" &&
      config.metric === "commission" &&
      config.dimension === "owner" &&
      config.plot !== "histogram",
    config.role === "finance" && mode === "forecast" && config.metric === "weighted",
  ];
  // Roll back the explanation with Undo. Existing settings count as
  // completed work. A temporary prompt preview must never advance the tour.
  let step = progress;
  if (runExample) {
    if (step === 5 && !achieved[4]) step = 4;
    if (step === 4 && !achieved[3] && !achieved[4]) step = 3;
    if (step >= 3 && !hasRate) step = 2;
    if (step === 2 && !hasRate && !byOwner) step = 1;
    while (achieved[step]) step++;
    if (step !== progress) advance(step);
  }
  const done = step >= achieved.length;
  const visible = records.some((d) => d.id === deal.id);
  const payout = hasRate ? money(commission(deal, config)) : "";
  const metric = deal.stage === "Won" ? "won" : deal.stage === "Lost" ? "rate" : "open";
  const active = !!runExample && !panel;
  const guide = useSpotlight(step, metric, mode, active, paused);

  useLayoutEffect(() => {
    const el = guide.current!;
    const workspace = el.closest<HTMLElement>(".rs")!;
    const explore = (event: WheelEvent | TouchEvent) => {
      // Scrolling the app is an invitation to explore it. Don't pull the
      // reader back to the target, or leave the tour covering a different row.
      if (
        active &&
        event.target instanceof Element &&
        !event.target.closest(".rs-coach, dialog") &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.defaultPrevented
      )
        pause(true);
    };
    const leave = (e: KeyboardEvent) => {
      if (
        active &&
        ["PageUp", "PageDown", "Home", "End", " "].includes(e.key) &&
        e.target instanceof HTMLElement &&
        e.target.matches(".rs-coach h3")
      ) {
        pause(true);
      }
      if (
        active &&
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector("dialog[open]") &&
        !(e.target instanceof Element && e.target.closest(".fluid-composer"))
      ) {
        e.preventDefault();
        el.querySelector<HTMLButtonElement>("[data-close-tour]")?.click();
      }
    };
    const outside = (event: FocusEvent) => {
      const element = event.target;
      if (
        active &&
        element instanceof Element &&
        !el.contains(element) &&
        !element.closest("[data-tour-focus], dialog")
      )
        pause(true);
    };
    document.addEventListener("keydown", leave);
    workspace.addEventListener("focusin", outside);
    workspace.addEventListener("wheel", explore, { passive: true });
    workspace.addEventListener("touchmove", explore, { passive: true });
    return () => {
      document.removeEventListener("keydown", leave);
      workspace.removeEventListener("focusin", outside);
      workspace.removeEventListener("wheel", explore);
      workspace.removeEventListener("touchmove", explore);
    };
  }, [active, guide, pause]);

  function exit() {
    const root = guide.current?.closest(".rs");
    endTour();
    requestAnimationFrame(() => {
      const control = Array.from(
        root?.querySelectorAll<HTMLElement>(".rs-start-tour,.rs-mobile-ideas,.rs-more") ?? [],
      )
        .filter((el) => !!el.offsetWidth)
        .sort(
          (a, b) =>
            Number(b.classList.contains("rs-start-tour")) - Number(a.classList.contains("rs-start-tour")),
        )[0];
      control?.focus({ preventScroll: true });
    });
  }

  const sample =
    deal.amount > 0 && deal.amount < 8e10
      ? Math.max(deal.amount + 1, Math.round(deal.amount * 1.25))
      : deal.amount === 0
        ? 6000000
        : Math.round(deal.amount * 0.8);
  const steps = [
    {
      title: "Change a deal value",
      tip: hasRate
        ? "Your " + rateLabel(config) + " commission is already set. Change the price to see it update."
        : "Edit " + deal.company + " here. The same amount feeds your team’s reports.",
    },
    {
      title: deal.amount === start ? "Follow the same deal" : "Deal value updated",
      tip:
        visible && mode === "overview" && metric === "open" && dashboard(config).includes("kpis")
          ? "This total includes " +
            money(deal.amount) +
            " from " +
            deal.company +
            ". Find the deal on " +
            deal.owner +
            "’s board."
          : "Group by owner to see the same deal under " + deal.owner + " at the same price.",
      action: "Group deals by owner",
    },
    {
      title: "Add a calculation",
      tip: deal.owner + " still owns the deal. Add a commission that tracks its value.",
      action: "Calculate 8% commission",
    },
    {
      title: "Build a report",
      tip:
        deal.stage === "Lost"
          ? "Lost deals pay no commission. See how that changes the totals by owner."
          : existingRate != null && existingRate === config.rate
            ? "Your existing " +
              rateLabel(config) +
              " rule gives " +
              payout +
              ". Compare payouts across the team."
            : "At " +
              rateLabel(config) +
              ", this deal earns " +
              payout +
              ". Compare payouts across the team.",
      action: "Chart commission by owner",
    },
    {
      title: "Switch to Finance",
      tip:
        (visible && deal.stage !== "Lost"
          ? deal.owner + "’s total includes " + payout + " from this deal. "
          : "Compare commission across owners. ") + "See the same deals in the forecast.",
      action: "Show the finance view",
    },
    {
      title: "Your changes are still here",
      tip:
        filters.range && !inPeriod(deal.close, filters.range, today)
          ? "This deal falls outside the forecast period. Your price and formula still apply."
          : projection(deal),
    },
  ];
  const current = steps[step];
  const action = current.action;
  return (
    <section
      className="rs-tour"
      ref={guide}
      aria-label="Live walkthrough"
      data-step={step}
      data-guiding={active && !paused ? "" : undefined}
      data-paused={paused}
      hidden={!active}
    >
      <div className="rs-tour-frame">
        {!paused && (
          <>
            <div className="rs-tour-veil" aria-hidden onPointerDown={() => pause(true)} />
            <div className="rs-spotlight" aria-hidden />
          </>
        )}
        <div className="rs-coach">
          {!paused && (
            <>
              <h3 tabIndex={-1} aria-describedby={description + "-progress " + description}>
                {!done && (
                  <span className="rs-tour-compact" aria-hidden>
                    {step + 1}/{achieved.length}
                  </span>
                )}
                {current.title}
              </h3>
              <div id={description}>
                <p>{current.tip}</p>
                <div className="rs-tour-value">
                  <button
                    className="rs-link"
                    type="button"
                    onClick={() => edit(deal)}
                    title={"View " + deal.company}
                  >
                    {deal.company}
                  </button>
                  <strong>{money(deal.amount)}</strong>
                  {step === 1 && deal.amount !== start && <span>was {money(start)}</span>}
                  {hasRate && (
                    <b>
                      {payout} at {rateLabel(config)}
                    </b>
                  )}
                  {selected.includes(deal.id) && <span>Selected</span>}
                  {!visible && <span>Outside the current filters</span>}
                  {!step && (hasRate || byOwner) && (
                    <a
                      className="rs-fresh-tour"
                      href="/fluid/demo#tour"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Fresh tour in a new tab"
                    >
                      Fresh tour <ArrowUpRight size={14} aria-hidden />
                    </a>
                  )}
                </div>
              </div>
              {!step ? (
                <form
                  className="rs-inline"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const amount = Math.round(Number(new FormData(e.currentTarget).get("amount")) * 100);
                    if (!Number.isSafeInteger(amount) || amount < 0 || amount > 1e11) return;
                    if (amount !== deal.amount) replace({ ...deal, amount }, "");
                    advance(1);
                  }}
                >
                  <label className="rs-tour-amount">
                    <span>$</span>
                    <input
                      aria-label="New deal value (USD)"
                      type="number"
                      required
                      name="amount"
                      min={0}
                      max={1e9}
                      step={0.01}
                      value={amountText ?? sample / 100}
                      onChange={(event) => setAmount(event.currentTarget.value)}
                    />
                  </label>
                  <button type="submit" className="rs-primary">
                    Update value <ArrowRight size={15} aria-hidden />
                  </button>
                  <button type="button" className="rs-link" onClick={() => advance(1)}>
                    Keep {money(deal.amount)}
                  </button>
                </form>
              ) : done ? (
                <button type="button" className="rs-primary" onClick={exit}>
                  <Check size={16} aria-hidden /> Finish walkthrough
                </button>
              ) : (
                <button type="button" className="rs-primary" onClick={() => action && runExample?.(action)}>
                  {action} <ArrowRight size={15} aria-hidden />
                </button>
              )}
            </>
          )}
          <div className="rs-tour-tools">
            {paused ? (
              <button className="rs-link" type="button" onClick={() => pause(false)}>
                <CirclePlay size={17} aria-hidden /> Resume tour
              </button>
            ) : (
              <>
                <span className="rs-tour-progress" id={description + "-progress"}>
                  {done ? (
                    <>
                      <Check size={15} aria-hidden /> Walkthrough complete
                    </>
                  ) : (
                    <>
                      <span className="rs-tour-dots" aria-hidden>
                        {achieved.map((_, i) => (
                          <i key={i} data-lit={i <= step} />
                        ))}
                      </span>
                      Step {step + 1} of {achieved.length}
                    </>
                  )}
                </span>
                <button
                  className="rs-icon"
                  type="button"
                  aria-label="Pause walkthrough"
                  title="Pause walkthrough"
                  onClick={() => {
                    pause(true);
                    requestAnimationFrame(() =>
                      guide.current
                        ?.querySelector<HTMLButtonElement>(".rs-tour-tools .rs-link")
                        ?.focus({ preventScroll: true }),
                    );
                  }}
                >
                  <Pause size={15} aria-hidden />
                </button>
              </>
            )}
            <button
              className="rs-icon"
              type="button"
              data-close-tour
              aria-label="Close walkthrough"
              title="Close walkthrough (Esc)"
              onKeyDown={(event) => {
                if (event.key === "Tab" && !event.shiftKey) pause(true);
              }}
              onClick={exit}
            >
              <X size={18} aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
