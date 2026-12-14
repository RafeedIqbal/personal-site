import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, ExternalLink, Link2, Plus, Trash2 } from "lucide-react";
import Dialog from "./Dialog";
import {
  Conflict,
  deleteDraft,
  linkURL,
  list,
  loadDraft,
  publish,
  ServiceError,
  unpublish,
  type Draft,
  type SharedLink,
} from "./history";

function format(date: number) {
  return new Date(date).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
function CopyLink({ url }: { url: string }) {
  const [label, setLabel] = useState("Copy link");
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="fluid-copy">
      <input
        aria-label="Shared link"
        readOnly
        ref={input}
        value={url}
        onClick={(e) => e.currentTarget.select()}
      />
      <button
        className="fluid-action"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setLabel("Copied");
          } catch {
            input.current?.select();
            setLabel("Copy manually");
          }
        }}
      >
        {label === "Copied" ? <Check size={16} /> : <Copy size={16} />}
        <span aria-live="polite">{label}</span>
      </button>
    </div>
  );
}

export function Share({
  draft,
  seed,
  close,
}: {
  draft: Draft | null;
  seed: string | null;
  close: () => void;
}) {
  const [url, setUrl] = useState(seed ? linkURL(seed) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function share() {
    if (!draft || busy) return;
    setBusy(true);
    setError("");
    try {
      setUrl(await publish(draft));
    } catch (e) {
      setError(
        e instanceof ServiceError
          ? e.message
          : "Couldn’t confirm the link. Check browser storage and your connection, then try again. Your draft is intact.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      name="Share a snapshot"
      onClose={() => {
        if (!busy) close();
      }}
      className="fluid-modal"
    >
      <div className="fluid-modal-icon">
        <Link2 size={23} />
      </div>
      <h2>{url ? "Share this link" : "Share a snapshot"}</h2>
      <p>
        Anyone with this link can view the page and make their own copy. Future edits stay separate. Prompts
        and form entries stay private.
      </p>
      {!seed && (
        <p>
          Manage the link in History on this browser. Clearing site data removes your ability to delete it.
          The link stays active until you delete it.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {url ? (
        <CopyLink url={url} />
      ) : (
        <button className="fluid-action" disabled={busy || !draft} onClick={share}>
          {busy ? "Creating link…" : error ? "Try again" : "Create link"}
        </button>
      )}
    </Dialog>
  );
}
type HistoryProps = {
  close: () => void;
  resume: (d: Draft) => void;
  reset: () => void;
  current?: string;
  seed: string | null;
};
export function History({ close, resume, reset, current, seed }: HistoryProps) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [links, setLinks] = useState<SharedLink[]>([]);
  const [tab, setTab] = useState<"drafts" | "links">("drafts");
  const [chosen, setChosen] = useState<Draft | null>(null);
  const [remove, setRemove] = useState<Draft | SharedLink | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    Promise.all([list("drafts"), list("links")])
      .then(([d, l]) => {
        if (!active) return;
        setDrafts(d.sort((a, b) => b.updated - a.updated));
        setLinks(l.sort((a, b) => b.created - a.created));
      })
      .catch(() => {
        if (active) setError("History is unavailable. Allow site storage to save your work on this browser.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function open(draft: Draft) {
    try {
      const latest = await loadDraft(draft.id);
      if (!latest) throw new Conflict();
      resume(latest);
    } catch {
      setError("Couldn’t reopen this draft. Refresh History and try again.");
    }
  }
  async function confirm() {
    if (!remove || busy) return;
    setError("");
    setBusy(true);
    try {
      if ("token" in remove) {
        await unpublish(remove);
        setLinks(links.filter((l) => l.id !== remove.id));
        if (seed === remove.id) reset();
      } else {
        await deleteDraft(remove);
        setDrafts(drafts.filter((d) => d.id !== remove.id));
        setChosen(null);
        if (current === remove.id) reset();
      }
      setRemove(null);
    } catch (e) {
      setError(
        e instanceof ServiceError || e instanceof Conflict
          ? e.message
          : "Couldn’t confirm removal. Your controls are still here. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const shared = remove && "token" in remove;
  const action = shared ? "Delete shared link" : "Remove local draft";
  return (
    <Dialog
      name="History"
      className="fluid-modal fluid-history"
      onClose={() => {
        if (!busy) close();
      }}
    >
      {error && <p role="alert">{error}</p>}
      {remove ? (
        <>
          <h2>{action}?</h2>
          <p>
            <strong>{shared ? remove.title : remove.design.name}</strong> ·{" "}
            {format(shared ? remove.created : remove.updated)}
          </p>
          {shared ? (
            <>
              <p className="fluid-url">{linkURL(remove.id)}</p>
              <p>This link will stop working for everyone. Other links and saved copies will still work.</p>
            </>
          ) : (
            <p>This deletes the draft and its prompt history from this browser. Shared links stay active.</p>
          )}
          <div className="fluid-row">
            <button
              disabled={busy}
              onClick={() => {
                setRemove(null);
                setError("");
              }}
            >
              Cancel
            </button>
            <button disabled={busy} className="fluid-action fluid-danger" onClick={confirm}>
              {busy ? "Removing…" : action}
            </button>
          </div>
        </>
      ) : chosen ? (
        <>
          <button className="fluid-back" onClick={() => setChosen(null)}>
            <ChevronLeft size={16} /> History
          </button>
          <h2>{chosen.design.name}</h2>
          <p>Prompt history · Only the latest design is saved.</p>
          <ol className="fluid-prompts">
            {chosen.prompts.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
          <div className="fluid-row">
            <button className="fluid-text-danger" onClick={() => setRemove(chosen)}>
              Remove local draft
            </button>
            <button className="fluid-action" onClick={() => open(chosen)}>
              Open design
            </button>
          </div>
        </>
      ) : (
        <>
          <h2>History</h2>
          <div className="fluid-row fluid-tabs">
            <button aria-pressed={tab === "drafts"} onClick={() => setTab("drafts")}>
              Drafts
            </button>
            <button aria-pressed={tab === "links"} onClick={() => setTab("links")}>
              Shared links
            </button>
          </div>
          {loading ? (
            <p role="status">Loading history…</p>
          ) : tab === "drafts" ? (
            <>
              <button className="fluid-new" onClick={reset}>
                <Plus size={18} /> New design
              </button>
              {!drafts.length && !error && <p>Designs you make in this browser will appear here.</p>}
              {drafts.map((d) => (
                <div key={d.id} className="fluid-entry">
                  <button onClick={() => setChosen(d)}>
                    <span>
                      <strong>{d.design.name}</strong>
                      <small>
                        {format(d.updated)} · {d.prompts.length}{" "}
                        {d.prompts.length === 1 ? "prompt" : "prompts"}
                      </small>
                    </span>
                    <ChevronRight size={19} />
                  </button>
                </div>
              ))}
            </>
          ) : (
            <>
              {!links.length && !error && <p>Links you create in this browser will appear here.</p>}
              {links.map((l) => (
                <div key={l.id} className="fluid-publication">
                  <strong>{l.title}</strong>
                  <small>{format(l.created)}</small>
                  {l.ready ? (
                    <CopyLink url={linkURL(l.id)} />
                  ) : (
                    <p>Publication unconfirmed. Retry Share on this draft to confirm it.</p>
                  )}
                  <div className="fluid-row">
                    {l.ready && (
                      <a href={linkURL(l.id)} target="_blank" rel="noreferrer">
                        Open link <ExternalLink size={14} />
                      </a>
                    )}
                    <button className="fluid-text-danger" onClick={() => setRemove(l)}>
                      <Trash2 size={15} /> Delete shared link
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </Dialog>
  );
}
