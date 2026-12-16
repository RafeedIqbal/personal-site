import test from "node:test";
import assert from "node:assert/strict";
import { midpointMedian } from "./report/metrics.ts";
import { approveDraft, checkStock, handSpec, saveDraft, startStock, stockStep } from "./report/stock.ts";

test("the hand-written stock request passes the same workflow before composition", () => {
  assert.equal(checkStock(handSpec), "pass");
  const read = stockStep(startStock(27), "inventory");
  assert.equal(read.available, 27);
  const first = stockStep(read, "save");
  assert.equal(first.result, "lost");
  assert.equal(first.seen, null);
  assert.equal(Object.keys(first.db.drafts).length, 1);
  const retry = stockStep(first, "save");
  assert.equal(retry.saves, 2);
  assert.equal(Object.keys(retry.db.drafts).length, 1);
  assert.deepEqual(retry.seen, { sku: "NB-04", units: 4, revision: 1, approved: false });
  const before = structuredClone(retry);
  const stale = stockStep(retry, "approve");
  assert.equal(stale.result, "stale");
  assert.deepEqual(stale.db, before.db);
  assert.deepEqual(Object.values(stale.db.drafts)[0].current, {
    sku: "NB-04",
    units: 6,
    revision: 2,
    approved: false,
  });
  const refreshed = stockStep(stale, "inventory");
  const accepted = stockStep(refreshed, "approve");
  assert.equal(accepted.result, "approved");
  assert.deepEqual(accepted.seen, { sku: "NB-04", units: 6, revision: 3, approved: true });
  assert.deepEqual(stale.db, before.db);
});

test("save keys identify an intent, reject changed payloads and retain their original receipt", () => {
  const db = startStock().db;
  const request = { sku: "NB-04", units: 4 };
  const first = saveDraft(db, "a", request);
  const second = saveDraft(first.db, "b", request);
  assert.equal(Object.keys(second.db.drafts).length, 2);
  assert.throws(() => saveDraft(second.db, "a", { ...request, units: 5 }), /does not match/);
  assert.throws(() => saveDraft(second.db, "a", { ...request, sku: "XX" }), /does not match/);
  for (const units of [0, -1, 1.5, 19, Number.NaN]) {
    assert.throws(() => saveDraft(second.db, "bad", { ...request, units }));
  }
  assert.equal(approveDraft(db, "a", 1).outcome, "missing");
  const accepted = approveDraft(second.db, "a", 1);
  const again = saveDraft(accepted.db, "a", request);
  assert.equal(again.receipt, first.receipt);
  assert.equal(again.db, accepted.db);
  assert.equal(again.db.drafts.a.current.approved, true);
  assert.equal(again.db.drafts.b.current.approved, false);
  assert.equal(approveDraft(again.db, "a", 1).outcome, "stale");
  assert.equal(approveDraft(again.db, "a", 2).db, again.db);
});

test("incomplete, disconnected, hidden or incorrectly bound specs cannot pass by mentioning a label", () => {
  assert.equal(checkStock(null), "no screen");
  for (const key of ["stock", "save", "approve"]) {
    const spec = structuredClone(handSpec);
    spec.elements.request.children = spec.elements.request.children?.filter((id) => id !== key);
    assert.notEqual(checkStock(spec), "pass");
  }
  const hidden = structuredClone(handSpec);
  hidden.elements.approve.visible = false;
  assert.equal(checkStock(hidden), "approval");
  const wrong = structuredClone(handSpec);
  wrong.elements.save.on = { press: { action: "approve" } };
  assert.equal(checkStock(wrong), "save");
  const multiple = structuredClone(handSpec);
  multiple.elements.stock.on = { press: [{ action: "inventory" }, { action: "approve" }] };
  assert.equal(checkStock(multiple), "inventory");
});

test("every published attempt replays the on-screen actions and accounts for both selection and layout", async () => {
  const { default: study } = await import("../../public/fluid/benchmarks/stock.json", {
    with: { type: "json" },
  });
  const { default: ledger } = await import("../../public/fluid/benchmarks/costs.json", {
    with: { type: "json" },
  });
  assert.equal(study.trials.length, 20);
  assert.equal(study.rounds, 2);
  assert.equal(new Set(study.prompts).size, 10);
  assert.equal(study.specs.length, 1);
  assert.deepEqual(study.control, handSpec);
  assert.equal(study.passed, study.trials.length);
  for (const trial of study.trials) {
    assert.equal(trial.spec, 0);
    assert.equal(trial.outcome, "pass");
    assert.equal(checkStock(study.specs[trial.spec]), trial.outcome);
    assert.equal(trial.calls.length, 2);
    assert.equal(trial.calls[0].choices.root, "request");
    assert.equal(trial.calls[1].choices.order_node_1, "1");
    for (const c of trial.calls) {
      assert.equal(c.model, "jev-1.14.0");
      assert(Number.isSafeInteger(c.tokens.input) && c.tokens.input > 0);
      assert(Number.isSafeInteger(c.tokens.output) && c.tokens.output >= 0);
      assert.equal(c.nanoUSD, c.tokens.input * 42);
      assert(Number.isSafeInteger(c.ms) && c.ms >= 0);
    }
  }
  const duration = study.trials.map((t) => t.ms);
  assert(duration.every((ms) => Number.isFinite(ms) && ms > 0));
  const sorted = [...duration].sort((a, b) => a - b);
  assert.equal(midpointMedian(duration), (sorted[9] + sorted[10]) / 2);
  const row = ledger.groups.find((g) => g.file === "stock.json");
  assert(row);
  assert.deepEqual(
    [row.attempts, row.reported, row.input, row.output, row.nanoUSD],
    [40, 40, 41328, 7240, 1735776],
  );
});
