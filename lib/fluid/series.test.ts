import assert from "node:assert/strict";
import { test } from "node:test";
import { bins, quartiles, tileAreas, units100, flowBands } from "./series.ts";

test("units, proportions and flows are conserved across chart views", () => {
  assert.deepEqual(units100([0, 0]), []);
  assert.deepEqual(units100([1, 1, 1]).filter((i) => i === 0).length, 34);
  const weights = [0, 4, 27, 100, 1, 20, 36, 2];
  assert.equal(units100(weights).length, 100);
  assert(!units100(weights).includes(0));
  for (const mode of [0, 1, 2]) {
    const boxes = tileAreas(weights, 470, 332, mode);
    assert.equal(boxes.length, weights.length - 1);
    for (const { id, w, h, x, y } of boxes) {
      assert(x >= 0 && y >= 0 && x + w <= 470.0001 && y + h <= 332.0001);
      assert(Math.abs((w * h) / (470 * 332) - weights[id] / 190) < 1e-8);
    }
  }
  const [a, b, c] = flowBands(
    [
      { from: "A", to: "B", weight: 1 },
      { from: "C", to: "D", weight: 4 },
      { from: "A", to: "D", weight: 2 },
    ],
    300,
  );
  assert.equal(c.width, 2 * a.width);
  assert.equal(b.width, 4 * a.width);
  assert(Math.abs(a.left + a.width / 2 - c.left + c.width / 2) < 1e-8);
  assert(Math.abs(b.right + b.width / 2 - c.right + c.width / 2) < 1e-8);
});

test("chart boundaries include maximums, duplicates and negative observations", () => {
  assert.deepEqual(quartiles([8, 2, 6, 4]), [2, 3.5, 5, 6.5, 8]);
  assert.deepEqual(quartiles([3]), [3, 3, 3, 3, 3]);
  assert.deepEqual(
    bins([0, 1, 2, 3, 4], 4).map((b) => b.count),
    [1, 1, 1, 2],
  );
  assert.deepEqual(bins([3, 3, 3], 5), [{ from: 3, to: 3, count: 3 }]);
  assert.deepEqual(
    bins([-2, -1, 0, 1, 2], 2).map((b) => b.count),
    [2, 3],
  );
});
