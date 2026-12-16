import assert from "node:assert/strict";
import { test } from "node:test";
import { packedBag, packWeight } from "./packing.ts";

test("gram labels stay intact and mixed units convert only once", () => {
  for (const [raw, grams] of [
    ["500", 500],
    ["380 g", 380],
    ["1,000g", 1000],
    ["1.5 kg", 1500],
    ["1 KG", 1000],
    ["2 pounds", 907.18474],
    ["16 oz", 453.59237],
    ["750 mg", 0.75],
  ] as const) {
    assert.equal(packWeight(raw).grams, grams);
    assert.equal(packWeight(raw).label, raw === "500" ? "500 g" : raw);
  }
  const bag = packedBag([{ meta: "380 g" }, { meta: "1.2 kg" }, { meta: "3 pairs" }, { meta: "1 bottle" }], {
    0: 2,
    1: 1,
    2: 1,
  });
  assert.equal(bag.kg, 1.96);
  assert.equal(bag.packed, 3);
  assert.equal(bag.missing, 1);
  assert.equal(bag.weighed, true);
});
test("don't assign a made-up weight to missing data, sizes or counts", () => {
  for (const value of [undefined, "", "N/A", "2 pairs", "1,5 kg", "-5 g", "12 L", "Size 7"]) {
    assert.equal(packWeight(value).grams, undefined);
  }
  const bag = packedBag([{}, { meta: "1 pair" }], { 1: 2 });
  assert.equal(bag.weighed, false);
  assert.equal(bag.packed, 1);
});
