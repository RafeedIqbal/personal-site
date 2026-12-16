import { useEffect, useState } from "react";
import { ArrowUpRight, History } from "lucide-react";
import { list, loadDraft, type Draft } from "./history";

// One opaque pointer is enough to offer the last saved design after a
// reload. Never mirror form contents, tasks or a seed secret into storage.
const pointer = "fluid-last-design";
export function rememberDesign(id: string) {
  try {
    sessionStorage.setItem(pointer, id);
  } catch {
    // The History control also works in browsers without sessionStorage.
  }
}

export default function ContinueDesign({
  resume,
  fallback,
  hidden,
}: {
  resume: (draft: Draft) => void;
  fallback: () => void;
  hidden: boolean;
}) {
  const [target, setTarget] = useState<{ id: string; name: string }>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let mounted = true;
    async function read() {
      const id = sessionStorage.getItem(pointer);
      if (!id) return;
      const latest = await loadDraft(id);
      if (mounted && latest) setTarget({ id, name: latest.design.name });
    }
    void read().catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  if (!target || hidden) return null;
  return (
    <button
      type="button"
      className="fluid-continue"
      title="Open your saved design and prompts. App inputs stay in their original session."
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const latest = await loadDraft(target.id).catch(() => null);
        if (latest) resume(latest);
        else {
          setBusy(false);
          setTarget(undefined);
          fallback();
        }
      }}
    >
      <History size={14} aria-hidden />
      <span>Continue {target.name}</span>
      <ArrowUpRight size={14} aria-hidden />
    </button>
  );
}

// Keep the presentation link repeatable after a reload. Offer the last
// saved configuration without showing custom field names or past prompts
// to everyone who opens the demo in this browser.
export function ContinueWorkspace({
  resume,
  fallback,
  hidden,
}: {
  resume: (draft: Draft) => void;
  fallback: () => void;
  hidden: boolean;
}) {
  const [target, setTarget] = useState<Pick<Draft, "id" | "updated">>();
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    let live = true;
    void list("drafts")
      .then((items) => {
        const recent = items
          .filter(
            (d) =>
              d.design?.parts?.length === 1 &&
              d.design.parts[0]?.kind === "crm" &&
              (d.prompts.length > 1 || d.prompts[0] !== "Try the live demo"),
          )
          .sort((a, b) => b.updated - a.updated)[0];
        if (live && recent) setTarget({ id: recent.id, updated: recent.updated });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  if (!target || hidden) return null;
  return (
    <aside aria-label="Saved workspace" className="fluid-resume">
      <History size={16} aria-hidden />
      <span>
        Saved layout ·{" "}
        {new Date(target.updated).toLocaleDateString(undefined, { month: "short", day: "numeric" })}{" "}
        <small>Fresh sample data</small>
      </span>
      <button
        type="button"
        disabled={opening}
        onClick={async () => {
          setOpening(true);
          const next = await loadDraft(target.id).catch(() => null);
          if (next) resume(next);
          else fallback();
          setTarget(undefined);
          setOpening(false);
        }}
      >
        Use saved layout
      </button>
      <button type="button" disabled={opening} onClick={() => setTarget(undefined)}>
        Start fresh
      </button>
    </aside>
  );
}
