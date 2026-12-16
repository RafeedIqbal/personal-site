// One real browser session with exactly the three public prompts. Invoking
// --capture can spend API credits. The default only checks published evidence.
import assert from "node:assert/strict";
import { checkRelease } from "./fluid-target.mts";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { policy } from "../lib/fluid/server/policy.ts";
import { price, taskFor } from "../lib/fluid/server/providers.ts";
import { waitForCanvasMedia } from "./fluid-ready.mts";
import { chromium, expect, type Page } from "@playwright/test";
import {
  prompts,
  services,
  trials,
  time,
  clubExample,
  fluidVersion,
  fluidSession,
  type Service,
} from "../lib/fluid/report/builders.ts";
import { totals, type Receipt } from "../lib/fluid/usage.ts";

const tools = Object.keys(services) as Service[];

// Submission timestamps for this run only. Never export login, account,
// project, browser or preview URLs from the private capture log.
const timestamps: Record<Service, number[]> = {
  fluid: fluidSession.steps.map((r) => Date.parse(r.submitted)),
  v0: [1797358457343, 1797359772477, 1797359873446],
  lovable: [1797352422204, 1797352762346, 1797352891541],
  bolt: [1797352465675, 1797352762346, 1797352891537],
  figma: [1797353745289, 1797354000959, 1797354055179],
  claude: [1797354464304, 1797355336530, 1797355390230],
  gemini: [1797354000029, 1797354175191, 1797354220605],
};
function inspect() {
  const evidenceDir = "public/fluid/benchmarks/";
  const receipts = fluidSession.steps.map((step) => step.receipt as Receipt);
  const charges = receipts.map((r) => totals([r]));
  for (const receipt of receipts) {
    for (const call of receipt.calls) assert.equal(call.nanoUSD, call.tokens ? price(call.provider, call.tokens) : null);
  }
  const standalone = tools.map((id) => {
    const trial = trials[id];
    assert(trial.plan && trial.usage);
    assert.equal(trial.steps.length, prompts.length);
    const steps = trial.steps.map((row, i) => {
      const start = timestamps[id][i];
      if (row.ms !== undefined) assert(Number.isSafeInteger(row.ms) && row.ms > 0);
      if (row.lastPendingMs != null) {
        assert.equal(row.bound, "upper");
        assert(Number.isSafeInteger(row.lastPendingMs) && row.lastPendingMs > 0 && row.lastPendingMs < row.ms!);
      }
      assert.equal(row.outcome, "observed");
      assert(row.image && row.ms && row.cost && start);
      if (row.image) {
        assert.equal(row.image, id + "-" + (i + 1) + ".jpg");
        assert(row.alt?.trim());
        const raw = fs.readFileSync(evidenceDir + row.image);
        if (id === "fluid")
          assert.equal(createHash("sha256").update(raw).digest("hex"), fluidSession.steps[i].sha256);
        assert(
          raw.length > 1024 && raw.readUInt16BE() === 0xffd8 && raw.readUInt16BE(raw.length - 2) === 0xffd9,
        );
      }
      return { step: i + 1, submitted: start ? new Date(start).toISOString() : null, ...row };
    });
    return { id, ...services[id], ...trial, steps };
  });
  console.table(
    standalone.map(({ name, plan, steps }) => ({
      tool: name,
      tier: plan,
      build: time(steps[0]),
      edit: time(steps[1]),
      histogram: time(steps[2]),
      captures: steps.filter((r) => r.image).length,
    })),
  );
  const evidence = {
    version: 2,
    method:
      "One run per tool, three sequential prompts. Plan labels were recorded during testing unless a later planChecked date is supplied. Mode names are separate from subscription tiers. Times in ms from submission to observation of the requested rendered heading or chart. An upper bound includes the gap between checks. Where available, lastPendingMs is the previous check with no result (v0 recorded to 0.1 seconds). Different models, account plans, credit units and network conditions. Screenshots are original full pages or visible portions of a preview.",
    costs:
      "Token-based API estimate for Fluid. Credit amounts for other products are what their own interfaces displayed. Unreported usage is unknown. No currency conversion between credits.",
    assetBase: "/fluid/benchmarks/",
    prompts,
    expectedHistogram: { edges: [5, 11, 17, 23, 29, 35], lastInclusive: true, counts: [5, 4, 2, 3, 2] },
    fluid: {
      commit: fluidVersion,
      host: fluidSession.host,
      model: receipts[0].calls.at(-1)?.model ?? null,
      effort: receipts[0].route === "openai" ? fluidSession.effort : null,
      modelMs: receipts[0].calls.reduce((t, c) => t + c.ms, 0),
      calls: charges.map((r) => r.calls),
      estimatedNanoUSD: charges.map((r) => r.nanoUSD),
      inputTokens: charges.map((r) => r.input),
      outputTokens: charges.map((r) => r.output),
      faqToggled: fluidSession.steps.map((s) => s.faqToggled),
      sha256: fluidSession.steps.map((s) => s.sha256),
      receipts,
    },
    standalone,
    laterExample: {
      ...clubExample,
      url: "/fluid/demo/club",
      prompts,
      model: "gpt-6-luna",
      effort: "low",
      inputTokens: 3668,
      outputTokens: 578,
      estimatedNanoUSD: 747425,
      browserTimings: null,
    },
  };
  const output = evidenceDir + "builders.json";
  const data = JSON.stringify(evidence, null, 2) + "\n";
  assert(!/@|__lovable_|x-vercel|bypass|bearer |access_token|\\.vercel\\.app|127\\.0\\.0\\.1/i.test(data));
  if (process.argv.includes("--export")) fs.writeFileSync(output, data);
  assert.deepEqual(JSON.parse(fs.readFileSync(output, "utf8")), evidence);
}

async function receipt(page: Page) {
  return page.evaluate(
    () =>
      new Promise<Receipt | null>((resolve, reject) => {
        const req = indexedDB.open("fluid");
        req.onerror = () => reject(Error("Draft not saved"));
        req.onsuccess = () => {
          const db = req.result;
          const query = db.transaction("drafts").objectStore("drafts").getAll();
          query.onerror = () => reject(Error("Receipts unavailable"));
          query.onsuccess = () => {
            const latest = query.result.sort((a, b) => b.updated - a.updated)[0];
            db.close();
            resolve(latest?.receipts.at(-1) ?? null);
          };
        };
      }),
  );
}

async function savePicture(page: Page, path: string) {
  const stage = page.locator(".fluid-stage:not([inert]) .fd-page");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await stage.evaluate((node) => node.closest(".fluid-stage")?.scrollTo({ top: 0, behavior: "instant" }));
  await waitForCanvasMedia(page, path);
  await stage.screenshot({
    path,
    quality: 90,
    animations: "disabled",
    style: `
      .fluid-editor[data-bounded] {display:block !important; height:auto !important}
      .fluid-editor[data-bounded]>.fluid-stage {overflow:visible !important}
      .fluid-editor[data-bounded]>.fluid-dock {display:none !important}
      .fluid-dock, .fr-entry, vercel-live-feedback, nextjs-portal {visibility:hidden !important}
    `,
  });
}

// The later example starts from a saved generation of the same build brief.
// Keep it separate from timed runs. Both follow-ups must run offline.
async function example() {
  const url = new URL(process.env.FLUID_COMPARE_URL ?? "http://127.0.0.1:3048");
  assert(["127.0.0.1", "localhost"].includes(url.hostname));
  const dir = "output/fluid/comparisons/example/";
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 844 }, reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.name));
    await page.route("**/api/fluid/**", (route) => {
      errors.push("Unexpected request");
      return route.abort();
    });
    await page.goto(url.origin + "/fluid/demo/club");
    const field = page.locator(".fluid-composer textarea");
    const stage = page.locator(".fluid-stage:not([inert]) .fd-page");
    await expect(field).toBeEditable();
    for (const [i, prompt] of prompts.entries()) {
      if (i) {
        await field.fill(prompt);
        await field.press("Enter");
        await expect(field).toHaveValue("");
      }
      await expect(stage.locator("h1")).toHaveText(i ? "Weekend riders" : "Ride together");
      await expect(stage.locator(".fd-faq details")).toHaveCount(4);
      if (i === 2) {
        const bars = stage.locator(".fhist-bars button[data-count]");
        await expect(bars).toHaveCount(5);
        assert.deepEqual(
          await bars.evaluateAll((items) => items.map((el) => Number(el.getAttribute("data-count")))),
          [5, 4, 2, 3, 2],
        );
      }
      await savePicture(page, dir + "club-" + (i + 1) + ".jpg");
      const faq = stage.locator(".fd-faq details").first();
      const toggle = faq.locator("summary");
      await toggle.click();
      await expect(faq).toHaveAttribute("open", "");
      await toggle.click();
      await expect(faq).not.toHaveAttribute("open", "");
    }
    assert.deepEqual(errors, []);
    console.log("Saved separate, untimed captures at " + dir);
  } finally {
    await browser.close();
  }
}

async function capture() {
  process.umask(0o077);
  const url = new URL(process.env.FLUID_COMPARE_URL ?? "http://127.0.0.1:3048");
  assert(url.protocol === "https:" || ["127.0.0.1", "localhost"].includes(url.hostname));
  assert(!url.search && !url.username && !url.password && !url.hash);
  const base = "output/fluid/comparisons/";
  fs.mkdirSync(base, { recursive: true });
  const dir = fs.mkdtempSync(base + "run-") + "/";
  const results: unknown[] = [];
  const save = () => {
    const data = {
      revision: process.env.FLUID_COMPARE_REVISION,
      host: url.hostname,
      effort: policy[taskFor(prompts[0], null)].effort,
      prompts,
      results,
    };
    fs.writeFileSync(dir + "steps.json", JSON.stringify(data, null, 2));
  };
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 844 },
      reducedMotion: "reduce",
    });
    // A temporary preview cookie, when required, is restricted to this origin.
    const input = process.env.FLUID_COMPARE_ACCESS_FILE;
    if (input) {
      const auth = new URL(fs.readFileSync(input, "utf8").trim());
      assert(auth.protocol === "https:" && auth.origin === url.origin);
      const res = await context.request.get(auth.href);
      assert(res.ok() && new URL(res.url()).origin === url.origin, "Preview access failed");
    }
    const p = await context.newPage();
    const errors: string[] = [];
    let posts = 0;
    p.on("pageerror", (err) => errors.push(err.name));
    p.on("request", (r) => {
      if (r.url() === url.origin + "/api/fluid/edit") posts++;
    });
    const res = await p.goto(url.origin + "/fluid", { timeout: 60000 });
    checkRelease(res, url);
    console.log(dir);
    const field = p.locator(".fluid-composer textarea");
    await expect(field).toBeEditable();
    const stage = p.locator(".fluid-stage:not([inert]) .fd-page");
    for (const [index, prompt] of prompts.entries()) {
      const before = posts;
      await field.fill(prompt);
      const at = new Date().toISOString();
      const start = performance.now();
      await field.press("Enter");
      const target =
        index === 2
          ? stage.locator('[data-part="histogram"] .fhist-bars button').first()
          : stage
              .locator("h1")
              .filter({ hasText: index === 0 ? /Ride together/i : /Weekend riders/i })
              .first();
      // First frame containing the requested change, not just submitted text,
      // network completion or the optional temporary design preview.
      const seen = await target.waitFor({ state: "visible", timeout: 75000 }).then(
        () => true,
        () => false,
      );
      await p.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
      const elapsed = Math.round(performance.now() - start);
      const step = { index, at, seen, elapsed, requests: posts - before };
      results.push(step);
      save();
      if (!(await stage.isVisible())) throw Error("No page in " + dir);
      await savePicture(p, dir + "fluid-" + (index + 1) + ".jpg");
      const faq = stage.locator(".fd-faq details").first();
      const summary = faq.locator("summary");
      const wasOpen = (await faq.getAttribute("open", { timeout: 1000 }).catch(() => null)) !== null;
      const faqVisible = await summary.isVisible();
      if (faqVisible) await summary.click();
      const faqChanged = faqVisible && ((await faq.getAttribute("open")) !== null) !== wasOpen;
      if (faqChanged) await summary.click();
      const usage = await receipt(p);
      const info = {
        ...step,
        ms: seen ? elapsed : null,
        usage,
        totals: totals([usage]),
        faqChanged,
        headings: await stage.locator("h1,h2").allTextContents(),
        kinds: await stage
          .locator("[data-part]")
          .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-part"))),
        counts: await stage.locator(".fhist-bars button").allTextContents(),
        errors: [...errors],
      };
      results[index] = info;
      save();
      console.log(JSON.stringify(info));
    }
  } finally {
    await browser.close();
  }
}
if (process.argv.includes("--example")) await example();
else if (process.argv.includes("--capture")) await capture();
else inspect();
