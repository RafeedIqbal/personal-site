import { useEffect, useEffectEvent } from "react";

// Sample the latest rate on each tick. Scrubbing a speed control never
// cancels the next beat or starts the phrase over. Skip time spent asleep.
export function usePulse(
  running: boolean,
  period: number,
  advance: (index: number) => void,
  immediate = false,
) {
  const interval = useEffectEvent(() => period);
  const play = useEffectEvent(advance);
  useEffect(() => {
    if (!running) return;
    let index = 0;
    let timer: number;
    let due = performance.now();
    function schedule() {
      const ms = interval();
      due += ms;
      const now = performance.now();
      if (due < now) due = now + ms;
      timer = window.setTimeout(step, due - now);
    }
    function step() {
      play(index++);
      schedule();
    }
    if (immediate) step();
    else schedule();
    return () => clearTimeout(timer);
  }, [running, immediate]);
}
