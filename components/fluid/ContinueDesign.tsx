import { useEffect, useState } from "react";
import { ArrowUpRight, History } from "lucide-react";
import { loadDraft, type Draft } from "./history";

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
