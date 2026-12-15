// A separate, synthetic sensitivity check. Only --capture opens a browser
// or permits a provider call. Never mix this series with the original timings.
import { chromium, expect, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import fs from "node:fs";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { directEdit } from "../lib/fluid/edits.ts";
import { readDesign, type Design } from "../lib/fluid/design.ts";
import { fromRows } from "../lib/fluid/distribution.ts";
import { totals, type Receipt } from "../lib/fluid/usage.ts";
import original from "../lib/fluid/report/club.json" with { type: "json" };
import requests from "./fixtures/fluid-wording.json" with { type: "json" };

const base = readDesign(original)!;
assert(base);
const fixtureHash = createHash("sha256").update(JSON.stringify({ base, requests })).digest("hex");
const numbers = [5, 7, 8, 8, 10, 12, 12, 12, 14, 18, 21, 24, 25, 28, 32, 35];
const bins = [5, 4, 2, 3, 2];
const cases = requests.headline.flatMap(
  (prompt, i) =>
    [
      { kind: "headline", prompt, index: i + 1 },
      { kind: "histogram", prompt: requests.histogram[i], index: i + 1 },
    ] as const,
);
type Case = (typeof cases)[number];
assert.equal(requests.histogram.length, 10);
assert.equal(new Set(cases.map((c) => c.prompt)).size, 20);
assert(cases.every((c) => c.prompt.includes(c.kind === "headline" ? "Weekend riders" : numbers.join(", "))));
const initial = base.parts.find((p) => p.kind === "hero")!;
function checks(kind: Case["kind"], result: Design | null) {
  const hist = result?.parts.find((p) => p.kind === "histogram");
  const previous = result && structuredClone(result);
  const hero = previous?.parts.find((p) => p.id === initial.id);
  const heading = hero?.title === (kind === "headline" ? "Weekend riders" : initial.title);
  if (hero && kind === "headline") hero.title = initial.title;
  if (previous && kind === "histogram" && hist)
    previous.parts.splice(
      previous.parts.findIndex((p) => p.id === hist.id),
      1,
    );
  const unchanged =
    !!previous && isDeepStrictEqual(JSON.parse(JSON.stringify(previous)), JSON.parse(JSON.stringify(base)));
  const data = hist && fromRows(hist.items);
  return {
    heading,
    unchanged,
    title: kind === "headline" || hist?.title === "Ride lengths",
    bins: kind === "headline" || hist?.settings.bins === 5,
    unit: kind === "headline" || /^(km|kilomet(?:re|er)s?)$/i.test(hist?.settings.unit ?? ""),
    data:
      kind === "headline" ||
      (!!data &&
        !data.missing &&
        isDeepStrictEqual(
          data.values.slice().sort((a, b) => a - b),
          numbers,
        )),
  };
}

function offline() {
  const byKind = (["headline", "histogram"] as const).map((kind) => {
    let attempted = 0,
      correct = 0,
      handled = 0;
    for (const c of cases.filter((q) => q.kind === kind)) {
      attempted++;
      try {
        const edit = directEdit(c.prompt, structuredClone(base), "page");
        if (!edit) continue;
        handled++;
        const result = checks(kind, edit.design);
        if (Object.values(result).every(Boolean)) correct++;
        else
          console.log(
            kind,
            c.index,
            "failed checks",
            Object.entries(result)
              .filter(([, ok]) => !ok)
              .map(([k]) => k),
          );
      } catch {
        console.log(kind, c.index, "local rejection");
      }
    }
    return { kind, attempted, handled, correct };
  });
  console.table(byKind);
  console.log("No requests made. No timing claims from this offline check.");
}

function latest(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ design: Design; receipt: Receipt | null } | null>((resolve, reject) => {
        const req = indexedDB.open("fluid");
        req.onerror = () => reject(Error("Cannot open draft store"));
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("drafts")) {
            db.close();
            resolve(null);
            return;
          }
          const all = db.transaction("drafts").objectStore("drafts").getAll();
          all.onerror = () => reject(Error("Cannot inspect draft"));
          all.onsuccess = () => {
            db.close();
            const draft = all.result.sort((a, b) => b.updated - a.updated)[0];
            resolve(draft ? { design: draft.design, receipt: draft.receipts.at(-1) ?? null } : null);
          };
        };
      }),
  );
}

async function measure(page: Page, c: Case, origin: string) {
  const errors: string[] = [];
  let posted = 0,
    responseMs: number | null = null;
  let receipt: Receipt | null = null;
  const url = origin + "/api/fluid/edit";
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("request", (r) => {
    if (r.url() === url) posted++;
  });
  page.on("requestfinished", (r) => {
    if (r.url() === url) {
      const { responseEnd } = r.timing();
      if (responseEnd >= 0) responseMs = Math.round(responseEnd);
    }
  });
  page.on("response", async (r) => {
    if (r.url() === url) {
      const body = await r.json().catch(() => null);
      if (body?.usage) receipt = body.usage;
    }
  });
  await page.goto(origin + "/fluid/demo/club", { timeout: 45000 });
  const field = page.locator(".fluid-composer textarea");
  await expect(field).toBeEditable({ timeout: 20000 });
  const stage = page.locator(".fluid-stage:not([inert])");
  await expect(stage.locator(".fd-hero h1")).toHaveText("Ride together");
  const bookmark = page.getByRole("button", { name: "Bookmark Park Loop" });
  await bookmark.click();
  const summary = stage.locator(".fd-faq details").first().locator("summary");
  await summary.click();
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  await field.fill(c.prompt);
  await page.evaluate(() => document.fonts.ready);
  const submitted = new Date().toISOString();
  const start = performance.now();
  await field.press("Enter");
  const observed = await page
    .waitForFunction(
      () => {
        if (document.querySelector('.fluid-status[data-error="true"]')) return "error";
        const stage = document.querySelector(".fluid-stage:not([inert])");
        const box = document.querySelector<HTMLTextAreaElement>(".fluid-composer textarea");
        if (!stage || !box || box.value.trim()) return false;
        const target =
          stage.querySelector<HTMLElement>(".fhist-bars button") ??
          stage.querySelector<HTMLElement>(".fd-hero h1");
        if (!target?.getClientRects().length || stage.querySelector(".fx-placeholder")) return false;
        return "painted";
      },
      null,
      { polling: "raf", timeout: 66500 },
    )
    .then(
      (r) => r.jsonValue(),
      () => "timeout",
    );
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  const elapsedMs = Math.round(performance.now() - start);
  const draft = await latest(page);
  const design = draft && readDesign(draft.design);
  const usage = draft?.receipt ?? receipt;
  const values = await stage
    .locator(".fhist-bars [data-count]")
    .evaluateAll((list) => list.map((el) => Number(el.getAttribute("data-count"))));
  const displayed = await stage.locator(".fd-hero h1").allTextContents();
  const kept =
    (await stage.locator('.fd-save-event[aria-pressed="true"]').count()) === 1 &&
    (await stage.locator(".fd-faq details[open]").count()) === 1 &&
    (await stage.locator('.fd-live-detail [aria-pressed="true"]').count()) === 1;
  const result = {
    ...checks(c.kind, design),
    rendered:
      observed === "painted" &&
      (c.kind === "headline"
        ? displayed.includes("Weekend riders")
        : isDeepStrictEqual(values, bins) &&
          (await stage.locator('[data-part="histogram"] h2').allTextContents()).includes("Ride lengths")),
    continuity: kept,
    noErrors: errors.length === 0,
  };
  const pass = Object.values(result).every(Boolean);
  const path =
    posted === 0 && usage?.route === "direct"
      ? "local"
      : usage?.calls.length
        ? "model"
        : posted
          ? "server"
          : "unknown";
  return {
    ...c,
    submitted,
    elapsedMs,
    observed,
    posted,
    path,
    pass,
    checks: result,
    responseMs,
    totals: totals([usage]),
    calls:
      usage?.calls.map(({ provider, model, ms, nanoUSD, tokens, ok }) => ({
        provider,
        model,
        ms,
        nanoUSD,
        tokens,
        ok,
      })) ?? [],
  };
}

async function capture() {
  process.umask(0o077);
  const url = new URL(process.env.FLUID_COMPARE_URL ?? "http://127.0.0.1:3048");
  const local = ["127.0.0.1", "localhost"].includes(url.hostname);
  assert((url.protocol === "https:" || local) && !(url.search || url.username || url.password || url.hash));
  const parent = "output/fluid/wording/";
  fs.mkdirSync(parent, { recursive: true });
  const dir = fs.mkdtempSync(parent + "run-") + "/";
  const rows: Awaited<ReturnType<typeof measure>>[] = [];
  const revision = process.env.FLUID_COMPARE_REVISION;
  assert(!revision || /^[a-f0-9]{40}$/.test(revision));
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 844 },
      reducedMotion: "reduce",
    });
    const file = process.env.FLUID_COMPARE_ACCESS_FILE;
    if (file) {
      const auth = new URL(fs.readFileSync(file, "utf8").trim());
      assert(auth.protocol === "https:" && auth.origin === url.origin);
      const res = await context.request.get(auth.href);
      assert(res.ok() && new URL(res.url()).origin === url.origin, "Preview access failed");
    }
    console.log(dir);
    for (const c of cases) {
      const page = await context.newPage();
      try {
        // Same visitor and warm browser, fresh independent page per edit.
        // Clear only this disposable context's local drafts.
        await page.addInitScript(() => {
          if (location.pathname === "/fluid/demo/club") indexedDB.deleteDatabase("fluid");
        });
        const entry = await measure(page, c, url.origin);
        rows.push(entry);
        fs.writeFileSync(
          dir + "run.json",
          JSON.stringify({ version: 1, revision, fixtureHash, local, rows }, null, 2) + "\n",
        );
        console.log(
          c.kind,
          c.index,
          entry.path,
          entry.pass,
          entry.elapsedMs,
          Object.entries(entry.checks)
            .filter(([, ok]) => !ok)
            .map(([k]) => k)
            .join(","),
        );
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}
if (process.argv.includes("--capture")) await capture();
else offline();
