import type { Receipt } from "@/lib/fluid/usage";
import { readDesign, type Design } from "@/lib/fluid/design";

export type Draft = {
  id: string;
  revision: number;
  updated: number;
  design: Design;
  prompts: string[];
  actions?: DraftAction[];
  receipts?: (Receipt | null)[];
  focus: string;
};
export type DraftAction = "edit" | "view" | "look" | "undo" | "redo" | "section";
export function draftActions(draft: Draft): DraftAction[] {
  // Before action metadata, the editor used these exact labels.
  return (
    draft.actions ??
    draft.prompts.map((text) =>
      text.startsWith("Undo “")
        ? "undo"
        : text.startsWith("Redo “")
          ? "redo"
          : /^Use the .+ look$/.test(text)
            ? "look"
            : "edit",
    )
  );
}
export type SharedLink = {
  id: string;
  title: string;
  draft: string;
  revision: number;
  created: number;
  ready: boolean;
  theme?: Design["theme"];
  deleted?: boolean;
  token: string;
};
export class Conflict extends Error {
  constructor() {
    super("This draft changed in another tab. Reopen it from History to retry your prompt.");
  }
}
type Shelf = { drafts: Draft; links: SharedLink };
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("fluid", 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("drafts", { keyPath: "id" });
      db.createObjectStore("links", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Close other Fluid tabs, then retry."));
  });
}

// Resolve on transaction completion, never on a successful but uncommitted put.
async function transact<T>(
  shelf: keyof Shelf,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore, finish: (result: T) => void, fail: (reason: Error) => void) => void,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(shelf, mode);
      let value: T;
      let error: Error | undefined;
      tx.oncomplete = () => resolve(value);
      tx.onabort = () => reject(error || tx.error || new Error("Couldn’t save changes."));
      operation(
        tx.objectStore(shelf),
        (result) => {
          value = result;
        },
        (reason) => {
          error = reason;
          tx.abort();
        },
      );
    });
  } finally {
    db.close();
  }
}
export function list<S extends keyof Shelf>(shelf: S) {
  return transact<Shelf[S][]>(shelf, "readonly", (store, finish) => {
    const query = store.getAll();
    query.onsuccess = () => finish(query.result);
  });
}
export async function loadDraft(id: string) {
  const draft = await transact<Draft | undefined>("drafts", "readonly", (store, finish) => {
    const query = store.get(id);
    query.onsuccess = () => finish(query.result);
  });
  if (draft && !readDesign(draft.design)) throw new Error("This design version is unavailable.");
  return draft;
}
export function saveDraft(draft: Draft, expected: number) {
  return transact<void>("drafts", "readwrite", (store, finish, fail) => {
    const query = store.get(draft.id);
    query.onsuccess = () => {
      if ((query.result?.revision ?? 0) !== expected) return fail(new Conflict());
      store.put(draft);
      finish();
    };
  });
}
export function deleteDraft(draft: Draft) {
  return transact<void>("drafts", "readwrite", (store, finish, fail) => {
    const query = store.get(draft.id);
    query.onsuccess = () => {
      if (query.result && query.result.revision !== draft.revision) return fail(new Conflict());
      store.delete(draft.id);
      finish();
    };
  });
}
export function randomHex(bytes: number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export function prepareLink(draft: Draft, separate = false) {
  return transact<SharedLink>("links", "readwrite", (store, finish) => {
    const query = store.getAll();
    query.onsuccess = () => {
      const current = query.result.find(
        (item: SharedLink) =>
          !item.deleted &&
          item.draft === draft.id &&
          item.revision === draft.revision &&
          (!item.ready || !separate),
      );
      if (current) return finish(current);
      const link: SharedLink = {
        id: randomHex(16),
        title: draft.design.name,
        theme: draft.design.theme,
        draft: draft.id,
        revision: draft.revision,
        created: Date.now(),
        ready: false,
        token: randomHex(32),
      };
      store.add(link);
      finish(link);
    };
  });
}
export function confirmLink(id: string) {
  return transact<void>("links", "readwrite", (store, finish, fail) => {
    const query = store.get(id);
    query.onsuccess = () => {
      if (!query.result) return fail(new Error("Missing link controls."));
      store.put({ ...query.result, ready: true });
      finish();
    };
  });
}
export function forgetLink(id: string) {
  return transact<void>("links", "readwrite", (store, finish) => {
    store.delete(id);
    finish();
  });
}
export function linkURL(id: string) {
  return window.location.origin + "/fluid/s/" + id;
}

export class ServiceError extends Error {
  status: number;
  usage?: Receipt;
  constructor(message: string, status: number, usage?: Receipt) {
    super(message);
    this.status = status;
    this.usage = usage;
  }
}
async function call<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch("/api/fluid" + path, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
    redirect: "error",
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw new Error("Unexpected response.");
  const body = await response.json();
  if (!response.ok) throw new ServiceError(body?.error || "Please try again.", response.status, body?.usage);
  return body;
}
export function post<T>(path: string, body: unknown, signal?: AbortSignal) {
  return call<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}
export async function fetchSeed(id: string, signal: AbortSignal) {
  const data = await call<{ design: unknown }>("/seeds/" + id, { signal });
  const design = readDesign(data.design);
  if (!design) throw new ServiceError("Unsupported design version.", 422);
  return design;
}
// Mark only a confirmed 404. A network outage or a login page must never
// discard the local delete key or cause a second publication.
export async function verifyLink(link: SharedLink, signal: AbortSignal) {
  if (!link.ready || link.deleted) return link;
  try {
    const response = await fetch("/api/fluid/seeds/" + link.id, {
      method: "HEAD",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(4500)]),
    });
    if (response.status === 404 && response.headers.get("content-type")?.includes("application/json")) {
      await transact<void>("links", "readwrite", (store, finish) => {
        const query = store.get(link.id);
        query.onsuccess = () => {
          if (query.result) store.put({ ...query.result, deleted: true });
          finish();
        };
      });
      return { ...link, deleted: true };
    }
  } catch {
    // Preserve the last confirmed status while offline.
  }
  return link;
}
export async function publishedLink(draft: Draft, signal: AbortSignal) {
  const links = await list("links");
  const candidates = links
    .filter((l) => l.draft === draft.id && l.revision === draft.revision && l.ready && !l.deleted)
    .sort((a, b) => b.created - a.created);
  for (const link of candidates) {
    if (signal.aborted) return;
    const verified = await verifyLink(link, signal);
    if (!verified.deleted) return verified;
  }
}
export async function publish(draft: Draft, separate = false) {
  const link = await prepareLink(draft, separate);
  if (link.ready) return link;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(link.token));
  const proof = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
  const result = await post<{ id: string }>("/seeds", { id: link.id, proof, design: draft.design });
  if (result.id !== link.id) throw new Error("Unconfirmed publication.");
  await confirmLink(link.id);
  void navigator.storage?.persist?.().catch(() => false);
  return { ...link, ready: true };
}
export async function unpublish(link: Pick<SharedLink, "id" | "token">) {
  const result = await call<{ deleted: true }>("/seeds/" + link.id, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: link.token }),
  }).catch((e) => {
    if (e instanceof ServiceError && e.status === 404) return { deleted: true };
    throw e;
  });
  if (result.deleted !== true) throw new Error("Unconfirmed deletion.");
  await forgetLink(link.id);
}
