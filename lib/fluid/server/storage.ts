import { FluidError, readDesign, type Design } from "../design.ts";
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
  "CREATE INDEX IF NOT EXISTS ledger ON attempts(provider, cycle, task)",
  `CREATE TABLE IF NOT EXISTS publications (
    visitor TEXT NOT NULL, day TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY(visitor,day,id)
  ) WITHOUT ROWID`,
  "CREATE INDEX IF NOT EXISTS publication_cleanup ON publications(day)",
];
export type Metrics = { used: number; count: number; successes: number; time: number; cost: number };
type Budget = { limit: number; cycle: string };
const billion = 1_000_000_000;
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

  async reserve(visitor: string, request: string) {
    // One conditional write. Concurrent requests cannot both claim the final spot.
    const row = await this.db
      .prepare(
        `INSERT OR IGNORE INTO requests(visitor, day, request, at)
      SELECT ?1, ?2, ?3, ?4 WHERE (
        SELECT count(*) FROM requests WHERE visitor=?1 AND day=?2 AND (accepted=1 OR at>?5)
      ) < 25 RETURNING request`,
      )
      .bind(visitor, this.day, request, this.now, this.now - 120000)
      .first();
    if (row) return;
    const duplicate = await this.db
      .prepare("SELECT 1 FROM requests WHERE visitor=? AND day=? AND request=?")
      .bind(visitor, this.day, request)
      .first();
    if (duplicate)
      throw new FluidError(
        "This edit has already been submitted. Check the open design before trying again.",
        409,
      );
    throw new FluidError(
      "You’ve used today’s 25 prompts. Try again after midnight UTC. History and sharing are still available.",
      429,
    );
  }
  async finish(visitor: string, request: string, ok: boolean) {
    const sql = ok ? "UPDATE requests SET accepted=1" : "DELETE FROM requests";
    await this.db
      .prepare(sql + " WHERE visitor=? AND day=? AND request=? AND accepted=0")
      .bind(visitor, this.day, request)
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
  async settle(id: string, charge: number | null, ms: number, ok: boolean) {
    // Missing usage (e.g. a timed-out call) retains the full reservation.
    await this.db
      .prepare("UPDATE attempts SET charge=coalesce(?,charge),ms=?,ok=? WHERE id=? AND ok IS NULL")
      .bind(charge, ms, Number(ok), id)
      .run();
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
    if (!design) throw new FluidError("This version can’t be opened right now. Please try again.", 503);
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
    if (!row) throw new FluidError("Only the browser that created this link can delete it.", 403);
  }
  async cleanup() {
    for (const table of ["requests", "publications"]) {
      await this.db
        .prepare("DELETE FROM " + table + " WHERE day<?")
        .bind(new Date(this.now - 2 * 86400000).toISOString().slice(0, 10))
        .run();
    }
  }
}
