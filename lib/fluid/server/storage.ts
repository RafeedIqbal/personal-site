import { FluidError, readDesign, type Design } from "../design.ts";
import type { MeasuredCall } from "../usage.ts";
import { type Provider, type Task } from "./providers.ts";

// A small common SQL surface keeps the D1 and local SQLite paths identical.
export type Binding = string | number | null;
export interface Database {
  prepare(sql: string): {
    bind(...bindings: Binding[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<unknown>;
    };
  };
}
export const initSQL = [
  `CREATE TABLE IF NOT EXISTS seeds (
    id TEXT PRIMARY KEY,
    proof TEXT NOT NULL,
    snapshot TEXT,
    created INTEGER NOT NULL,
    deleted INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS requests (
    visitor TEXT NOT NULL,
    day TEXT NOT NULL,
    request TEXT NOT NULL,
    at INTEGER NOT NULL,
    accepted INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (visitor, day, request)
  ) WITHOUT ROWID`,
  "CREATE INDEX IF NOT EXISTS cleanup ON requests(day)",
  "CREATE INDEX IF NOT EXISTS by_request ON requests(request)",
  `CREATE TABLE IF NOT EXISTS edit_replies (
    request TEXT PRIMARY KEY, at INTEGER NOT NULL, payload TEXT NOT NULL
  ) WITHOUT ROWID`,
  "CREATE INDEX IF NOT EXISTS reply_cleanup ON edit_replies(at)",
  `CREATE TABLE IF NOT EXISTS attempts (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    cycle TEXT NOT NULL,
    task TEXT NOT NULL,
    at INTEGER NOT NULL,
    charge INTEGER NOT NULL,
    ms INTEGER,
    ok INTEGER
  )`,
  "CREATE INDEX IF NOT EXISTS open_attempts ON attempts(at) WHERE ok IS NULL",
  "CREATE INDEX IF NOT EXISTS ledger ON attempts(provider, cycle, task)",
  // Separate from budget holds so an unknown bill is never reported as a measured cost.
  `CREATE TABLE IF NOT EXISTS usage_samples (
    attempt TEXT PRIMARY KEY, model TEXT NOT NULL,
    input_tokens INTEGER, output_tokens INTEGER, read_tokens INTEGER,
    write_tokens INTEGER, long_write_tokens INTEGER, reasoning_tokens INTEGER,
    nano_usd INTEGER
  ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS publications (
    visitor TEXT NOT NULL, day TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY(visitor,day,id)
  ) WITHOUT ROWID`,
  "CREATE INDEX IF NOT EXISTS publication_cleanup ON publications(day)",
];
export type Metrics = { used: number; count: number; successes: number; time: number; cost: number };
type Budget = { limit: number; cycle: string };
const billion = 1_000_000_000;
const replayWindow = 5 * 60 * 1000;
export function budget(provider: Provider, at: number): Budget {
  const date = new Date(at);
  // Each monthly cycle follows its grant anniversary, including the initial prorated OpenAI grant.
  const [day, hour, minute] =
    provider === "jev" ? [21, 0, 0] : provider === "claude" ? [3, 20, 57] : [7, 0, 0];
  const year = date.getUTCFullYear();
  let month = date.getUTCMonth();
  if (at < Date.UTC(year, month, day, hour, minute)) month--;
  const cycle = new Date(Date.UTC(year, month, day, hour, minute)).toISOString().slice(0, 10);
  const dollars = provider === "jev" ? 5 : provider === "openai" && cycle === "2026-12-07" ? 139.5 : 180;
  return { cycle, limit: dollars * billion };
}
export async function sha256(input: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
export class Store {
  db: Database;
  now: number;
  day: string;
  constructor(db: Database, now = Date.now()) {
    this.db = db;
    this.now = now;
    this.day = new Date(now).toISOString().slice(0, 10);
  }

  async reserve(visitor: string, request: string, direct = false, recoverable = false) {
    const day = this.day + (direct ? "/direct" : "");
    // One conditional write. A first response can be lost along with the
    // browser's first session cookie, so also check the random request ID.
    const row = await this.db
      .prepare(
        `INSERT OR IGNORE INTO requests(visitor, day, request, at)
      SELECT ?1, ?2, ?3, ?4 WHERE NOT EXISTS (SELECT 1 FROM requests WHERE request=?3)
      AND (?6=1 OR (
        SELECT count(*) FROM requests WHERE visitor=?1 AND day=?2 AND (accepted=1 OR at>?5)
      ) < 25) RETURNING request`,
      )
      .bind(visitor, day, request, this.now, this.now - 120000, Number(direct))
      .first();
    if (row) return "reserved";
    const duplicate = await this.db
      .prepare("SELECT accepted,at FROM requests WHERE request=?")
      .bind(request)
      .first<{ accepted: number; at: number }>();
    if (duplicate && recoverable) {
      if (duplicate.accepted) return "recover";
      if (duplicate.at > this.now - 120000)
        throw new FluidError("That edit is still in progress. Wait a moment and retry the same prompt.", 425);
    }
    if (duplicate)
      throw new FluidError(
        "This edit has already been submitted. Check the open design before trying again.",
        409,
      );
    throw new FluidError(
      "You’ve used today’s 25 AI prompts. Try again after midnight UTC. Direct edits, history and sharing are still available.",
      429,
    );
  }
  async remember(request: string, payload: string) {
    await this.pruneReplies();
    await this.db
      .prepare("INSERT INTO edit_replies(request,at,payload) VALUES(?,?,?)")
      .bind(request, this.now, payload)
      .run();
  }
  async recall(request: string) {
    const row = await this.db
      .prepare("SELECT payload FROM edit_replies WHERE request=? AND at>?")
      .bind(request, this.now - replayWindow)
      .first<{ payload: string }>();
    return row?.payload;
  }
  private async pruneReplies() {
    await this.db
      .prepare("DELETE FROM edit_replies WHERE at<=?")
      .bind(this.now - replayWindow)
      .run();
  }
  async finish(visitor: string, request: string, ok: boolean, direct = false) {
    const sql = ok ? "UPDATE requests SET accepted=1" : "DELETE FROM requests";
    await this.db
      .prepare(sql + " WHERE visitor=? AND day=? AND request=? AND accepted=0")
      .bind(visitor, this.day + (direct ? "/direct" : ""), request)
      .run();
  }
  async metrics(provider: Provider, task: Task) {
    const { limit, cycle } = budget(provider, this.now);
    const row = await this.db
      .prepare(
        `SELECT coalesce(sum(charge),0) used,
      count(CASE WHEN task=?3 THEN ok END) count,
      coalesce(sum(CASE WHEN task=?3 THEN ok END),0) successes,
      coalesce(sum(CASE WHEN task=?3 AND ok IS NOT NULL THEN ms END),0) time,
      coalesce(sum(CASE WHEN task=?3 THEN charge END),0) cost
      FROM attempts WHERE provider=?1 AND cycle=?2`,
      )
      .bind(provider, cycle, task)
      .first<Metrics>();
    if (!row) throw new FluidError("The AI service is temporarily unavailable. Try again shortly.", 503);
    return { ...row, limit };
  }
  async hold(provider: Provider, task: Task, amount: number) {
    const { cycle, limit } = budget(provider, this.now);
    const id = crypto.randomUUID();
    const row = await this.db
      .prepare(
        `INSERT INTO attempts(id,provider,cycle,task,at,charge)
      SELECT ?1,?2,?3,?4,?5,?6 WHERE
      (SELECT coalesce(sum(charge),0) FROM attempts WHERE provider=?2 AND cycle=?3)+?6<=?7 RETURNING id`,
      )
      .bind(id, provider, cycle, task, this.now, amount, limit)
      .first();
    return row ? id : null;
  }
  async settle(id: string, charge: number | null, ms: number, ok: boolean, sample?: MeasuredCall) {
    // Missing usage (e.g. a timed-out call) retains the full reservation.
    await this.db
      .prepare("UPDATE attempts SET charge=coalesce(?,charge),ms=?,ok=? WHERE id=? AND ok IS NULL")
      .bind(charge, ms, Number(ok), id)
      .run();
    if (sample) {
      const u = sample.tokens;
      await this.db
        .prepare(
          `INSERT OR IGNORE INTO usage_samples
        (attempt,model,input_tokens,output_tokens,read_tokens,write_tokens,long_write_tokens,reasoning_tokens,nano_usd)
        VALUES (?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          id,
          sample.model,
          u?.input ?? null,
          u?.output ?? null,
          u ? (u.cached ?? 0) : null,
          u ? (u.write ?? 0) : null,
          u ? (u.longWrite ?? 0) : null,
          u?.reasoning ?? null,
          sample.nanoUSD,
        )
        .run();
    }
  }
  async publish(visitor: string, id: string, proof: string, design: Design) {
    const allow = await this.db
      .prepare(
        `INSERT OR IGNORE INTO publications(visitor,day,id)
      SELECT ?1,?2,?3 WHERE (SELECT count(*) FROM publications WHERE visitor=?1 AND day=?2)<100 RETURNING id`,
      )
      .bind(visitor, this.day, id)
      .first();
    if (
      !allow &&
      !(await this.db
        .prepare("SELECT 1 FROM publications WHERE visitor=? AND day=? AND id=?")
        .bind(visitor, this.day, id)
        .first())
    ) {
      throw new FluidError("Too many links today. You can share again after midnight UTC.", 429);
    }
    const data = JSON.stringify(design);
    const saved = await this.db
      .prepare("INSERT OR IGNORE INTO seeds(id,proof,snapshot,created) VALUES(?,?,?,?) RETURNING id")
      .bind(id, proof, data, this.now)
      .first();
    if (saved) return;
    const same = await this.db
      .prepare("SELECT 1 FROM seeds WHERE id=? AND proof=? AND snapshot=? AND deleted IS NULL")
      .bind(id, proof, data)
      .first();
    if (!same) throw new FluidError("That link is no longer available. Share a fresh copy.", 409);
  }
  async view(id: string) {
    const row = await this.db
      .prepare("SELECT snapshot FROM seeds WHERE id=? AND deleted IS NULL")
      .bind(id)
      .first<{ snapshot: string }>();
    if (!row) throw new FluidError("This shared design is no longer available.", 404);
    const design = readDesign(JSON.parse(row.snapshot));
    if (!design) throw new FluidError("This snapshot needs another version of Fluid.", 422);
    return design;
  }
  async remove(id: string, credential: string) {
    // Keep a tombstone and the proof for a lost deletion reply, never the archived content.
    const proof = await sha256(credential);
    const row = await this.db
      .prepare(
        "UPDATE seeds SET snapshot=NULL,deleted=coalesce(deleted,?) WHERE id=? AND proof=? RETURNING id",
      )
      .bind(this.now, id, proof)
      .first();
    if (!row) throw new FluidError("The delete key for this link is missing or incorrect.", 403);
  }
  async cleanup() {
    await this.pruneReplies();
    // Preserve the cost reservation when a terminated request has no receipt.
    await this.db
      .prepare("UPDATE attempts SET ok=0 WHERE ok IS NULL AND at<?")
      .bind(this.now - 300000)
      .run();
    for (const table of ["requests", "publications"]) {
      await this.db
        .prepare("DELETE FROM " + table + " WHERE day<?")
        .bind(new Date(this.now - 2 * 86400000).toISOString().slice(0, 10))
        .run();
    }
  }
}
