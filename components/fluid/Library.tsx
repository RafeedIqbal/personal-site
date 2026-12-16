import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, ExternalLink, Link2, Plus, Trash2 } from "lucide-react";
import Dialog from "./Dialog";
import Usage from "./Usage";
import { RestoreKey, RemovalKey } from "./RemovalKey";
import { palette, readableTheme, visibleAccent } from "@/lib/fluid/colors";
import {
  Conflict,
  deleteDraft,
  draftActions,
  verifyLink,
  forgetLink,
  linkURL,
  list,
  loadDraft,
  publish,
  publishedLink,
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
  const [link, setLink] = useState<SharedLink>();
  const url = link ? linkURL(link.id) : seed ? linkURL(seed) : "";
  const [loading, setLoading] = useState(!!draft);
  const [native, setNative] = useState(false);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) setNative(typeof navigator.share === "function");
    });
    const abort = new AbortController();
    if (draft)
      void publishedLink(draft, abort.signal)
        .then((l) => {
          if (active) setLink(l);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    return () => {
      active = false;
      abort.abort();
    };
  }, [draft]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function share() {
    if (!draft || busy) return;
    setBusy(true);
    setError("");
    try {
      setLink(await publish(draft, !!link));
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
          Your snapshot stays available until you delete it in History. Save the private delete key before
          clearing browser data.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {loading ? (
        <p role="status">Checking saved links…</p>
      ) : url ? (
        <>
          <CopyLink url={url} key={url} />
          <div className="fluid-row fluid-share-options">
            {native && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.share({ url });
                  } catch (e) {
                    if (!(e instanceof Error && e.name === "AbortError"))
                      setError("Couldn’t share from this device. Copy the link instead.");
                  }
                }}
              >
                Share via device
              </button>
            )}
            {draft && (
              <button type="button" onClick={share} disabled={busy}>
                {busy ? "Creating link…" : "Create a separate link"}
              </button>
            )}
          </div>
          {link && <RemovalKey key={link.id} link={link} />}
        </>
      ) : (
        <button className="fluid-action" disabled={busy || !draft} onClick={share}>
          {busy ? "Creating link…" : error ? "Try again" : "Create link"}
        </button>
      )}
    </Dialog>
  );
}
type HistoryProps = {
  details?: Draft | null;
  close: () => void;
  resume: (d: Draft) => void;
  reset: () => void;
  deleted: () => void;
  active: boolean;
  current?: string;
  seed: string | null;
};
export function History({ close, resume, reset, current, seed, details, active, deleted }: HistoryProps) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [links, setLinks] = useState<SharedLink[]>([]);
  const [tab, setTab] = useState<"drafts" | "links">("drafts");
  const [chosen, setChosen] = useState<Draft | null>(details ?? null);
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
  useEffect(() => {
    if (tab !== "links" || loading) return;
    const controller = new AbortController();
    async function check() {
      const pending = await list("links");
      async function worker() {
        while (pending.length && !controller.signal.aborted) {
          const next = pending.pop()!;
          if (!next.ready || next.deleted) continue;
          const result = await verifyLink(next, controller.signal);
          if (result.deleted && !controller.signal.aborted)
            setLinks((items) => items.map((item) => (item.id === next.id ? result : item)));
        }
      }
      await Promise.all([worker(), worker()]);
    }
    void check().catch(() => {});
    return () => controller.abort();
  }, [tab, loading]);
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
        setLinks((items) => items.filter((l) => l.id !== remove.id));
        if (seed === remove.id) deleted();
      } else {
        await deleteDraft(remove);
        setDrafts(drafts.filter((d) => d.id !== remove.id));
        setChosen(null);
        if (current === remove.id) deleted();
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
            {shared && !remove.created
              ? "Private delete key"
              : format(shared ? remove.created : remove.updated)}
          </p>
          {shared ? (
            <>
              <p className="fluid-url">{linkURL(remove.id)}</p>
              <p>This link will stop working for everyone. Other links and saved copies will still work.</p>
            </>
          ) : (
            <p>This deletes the draft and its prompt history from this browser. Shared links stay active.</p>
          )}
          {active && (shared ? seed : current) === remove.id && (
            <p>This also clears your work in the open app.</p>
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
          <Usage entries={chosen.receipts} expanded={!!details} />
          <ol className="fluid-prompts">
            {chosen.prompts.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
          <div className="fluid-row fluid-history-actions">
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
                  <button className="fluid-details" onClick={() => setChosen(d)}>
                    <Swatch theme={d.design.theme} />
                    <span>
                      <strong>{d.design.name}</strong>
                      <small className="fluid-first">
                        {d.design.parts[0]?.kind === "crm" ? lastWorkspaceEdit(d) : d.prompts[0]}
                      </small>
                      <small>
                        {format(d.updated)} · {activity(d)}
                      </small>
                    </span>
                    <ChevronRight size={19} />
                  </button>
                  <button className="fluid-open" aria-label={"Open " + d.design.name} onClick={() => open(d)}>
                    Open
                  </button>
                </div>
              ))}
            </>
          ) : (
            <>
              <RestoreKey
                confirm={(key) =>
                  setRemove({
                    ...key,
                    ready: true,
                    revision: 0,
                    draft: "",
                    title: "Shared snapshot",
                    created: 0,
                  })
                }
              />
              {!links.length && !error && <p>Links you create in this browser will appear here.</p>}
              {links.map((l) => (
                <div key={l.id} className="fluid-publication">
                  <div className="fluid-publication-heading">
                    {l.theme && <Swatch theme={l.theme} />}
                    <div>
                      <strong>{l.title}</strong>
                      <small>
                        {format(l.created)} · v{l.revision} · {l.id.slice(-6)}
                      </small>
                      <small className="fluid-first">
                        {drafts.find((d) => d.id === l.draft)?.prompts[l.revision - 1]}
                      </small>
                    </div>
                  </div>
                  {l.deleted ? (
                    <div className="fluid-row">
                      <small>Deleted elsewhere</small>
                      <button
                        onClick={async () => {
                          try {
                            await forgetLink(l.id);
                            setLinks((items) => items.filter((item) => item.id !== l.id));
                          } catch {
                            setError("Couldn’t remove the saved link from this browser.");
                          }
                        }}
                      >
                        Forget link
                      </button>
                    </div>
                  ) : (
                    <>
                      {l.ready ? (
                        <CopyLink url={linkURL(l.id)} />
                      ) : (
                        <p>Publication unconfirmed. Retry Share on this draft to confirm it.</p>
                      )}
                      {l.ready && <RemovalKey link={l} />}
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
                    </>
                  )}
                </div>
              ))}
            </>
          )}
        </>
      )}
    </Dialog>
  );
}

function lastWorkspaceEdit(draft: Draft) {
  const actions = draftActions(draft);
  const at = actions.findLastIndex(
    (action) => action === "edit" || action === "look" || action === "section",
  );
  return draft.prompts[at] ?? draft.prompts[0];
}

function activity(draft: Draft) {
  const count = draftActions(draft).filter((action) => action === "edit").length;
  const other = draft.prompts.length - count;
  return (
    count +
    " " +
    (count === 1 ? "prompt" : "prompts") +
    (other ? " · " + other + " " + (other === 1 ? "action" : "actions") : "")
  );
}
function Swatch({ theme }: { theme: Draft["design"]["theme"] }) {
  const { background, ink } = readableTheme(theme);
  const accent = visibleAccent(background, ink, theme.accent ?? palette(theme)[2]);
  return (
    <span aria-hidden className="fluid-swatch" style={{ background }}>
      <i style={{ background: ink }} />
      <i style={{ background: accent }} />
    </span>
  );
}
