import {
  ArrowUp,
  Play,
  ChevronDown,
  History as HistoryIcon,
  LayoutGrid,
  Plus,
  Share,
  Square,
} from "lucide-react";
import type { Phase } from "./Notice";

type Props = {
  floating: boolean;
  hydrated: boolean;
  saved: boolean;
  phase: Phase;
  canSubmit: boolean;
  reset: () => void;
  demo: () => void;
  explore: () => void;
  history: () => void;
  share: () => void;
  cancel: () => void;
};
export default function PromptTools({
  floating,
  hydrated,
  saved,
  phase,
  canSubmit,
  reset,
  demo,
  explore,
  history,
  share,
  cancel,
}: Props) {
  const busy = phase !== "idle";
  return (
    <div className="fluid-tools">
      {!floating && (
        <button
          type="button"
          aria-label="Explore ideas and elements"
          title="Explore ideas and elements (/)"
          aria-haspopup="dialog"
          disabled={!hydrated || busy}
          onClick={explore}
          className="fluid-identity"
        >
          <svg
            viewBox="0 0 30 26"
            fill="none"
            width="25"
            height="22"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
          >
            <path d="M2 13C8 13 7 3 14 3s6 10 14 10M2 18C9 18 8 8 14 8s6 10 14 10M2 23c8 0 6-10 12-10s6 10 14 10" />
          </svg>
          Fluid <ChevronDown size={15} aria-hidden />
        </button>
      )}
      {!floating && !canSubmit && (
        <button
          type="button"
          onClick={demo}
          className="fluid-demo"
          disabled={!hydrated || busy}
          aria-label="Try live demo"
          title="Switch views while you work on the same project"
        >
          <Play size={13} aria-hidden fill="currentColor" />
          <span>
            Try <span>live </span>demo
          </span>
        </button>
      )}
      {floating && (
        <button
          type="button"
          aria-label="Explore elements and styles"
          title="Explore elements and styles (/)"
          aria-haspopup="dialog"
          disabled={busy}
          className="fluid-tool fluid-explore-button"
          onClick={explore}
        >
          <LayoutGrid size={18} />
        </button>
      )}
      {floating && (
        <button
          disabled={busy}
          className="fluid-tool fluid-reset"
          type="button"
          aria-label="New design"
          title="New design"
          onClick={reset}
        >
          <Plus size={19} />
        </button>
      )}
      <button
        type="button"
        disabled={!hydrated || busy}
        className="fluid-tool fluid-clock"
        aria-label="History"
        title="History"
        onClick={history}
      >
        <HistoryIcon size={19} />
      </button>
      {floating && (
        <button
          type="button"
          disabled={busy || !saved}
          className="fluid-tool fluid-share"
          aria-label="Share"
          title="Share a snapshot"
          onClick={share}
        >
          <Share size={18} />
          <span>Share</span>
        </button>
      )}
      {busy ? (
        <button
          key="stop"
          type="button"
          className="fluid-send"
          disabled={phase === "saving"}
          aria-label="Stop generation"
          onClick={cancel}
        >
          <Square fill="currentColor" size={14} />
        </button>
      ) : (
        <button
          key="send"
          className="fluid-send"
          type="submit"
          disabled={!canSubmit}
          aria-label="Send prompt"
        >
          <ArrowUp size={21} strokeWidth={2.25} />
        </button>
      )}
    </div>
  );
}
