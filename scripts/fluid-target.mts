import assert from "node:assert/strict";
import type { Response } from "@playwright/test";

const production = "https://www.rafeed.dev";

// Never accept an arbitrary remote origin for the browser-only CRM runs.
// The paid site tests can also target their existing protected previews.
export function crmTarget() {
  const url = new URL(process.env.FLUID_COMPARE_URL ?? process.env.FLUID_LOCAL ?? "http://127.0.0.1:3048");
  assert(!url.username && !url.password && !url.search && !url.hash && url.pathname === "/");
  const local = url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  assert(local || url.origin === production);
  if (!local) assert(!process.argv.includes("--dev"));
  return { origin: url, host: local ? "loopback" : url.hostname };
}

export function checkRelease(response: Response | null, origin: URL) {
  assert(response && response.ok() && new URL(response.url()).origin === origin.origin);
  if (origin.origin !== production) return;
  const revision = process.env.FLUID_COMPARE_REVISION;
  assert(revision && /^[0-9a-f]{40}$/.test(revision), "Set FLUID_COMPARE_REVISION to the deployed commit");
  assert.equal(response.headers()["x-fluid-revision"], revision, "Unexpected production revision");
}
