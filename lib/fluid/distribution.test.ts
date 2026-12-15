import assert from "node:assert/strict";
import { test } from "node:test";
import { directEdit } from "./edits.ts";
import { bins } from "./series.ts";
import { observations, fromRows, maxSamples } from "./distribution.ts";
import { readDesign } from "./design.ts";

test("histograms keep the supplied measurements and right-closed maximum", () => {
  const result = directEdit(
    "Add a histogram titled “Waits” with these values in minutes: -2, -1, 0, 0, 1, 2, 2, 4. Use 3 bins.",
    null,
  )!;
  const part = result.design.parts[0];
  assert.equal(part.title, "Waits");
  assert.equal(part.settings.unit, "minutes");
  assert.equal(part.settings.bins, 3);
  const { values, missing } = fromRows(part.items);
  assert.deepEqual(values, [-2, -1, 0, 0, 1, 2, 2, 4]);
  assert.equal(missing, 0);
  assert.deepEqual(
    bins(values, 3).map((x) => x.count),
    [2, 3, 3],
  );
  assert.deepEqual(
    bins([0.1, 0.2, 0.3, 0.4, 0.5], 4).map((x) => x.count),
    [1, 1, 1, 2],
  );
  assert.deepEqual(bins([NaN, Infinity], 3), []);
  const change = directEdit("Use 9 bins", result.design)!;
  assert.equal(change.design.parts.length, 1);
  assert.equal(change.design.parts[0].settings.bins, 9);
  assert.deepEqual(change.design.parts[0].items, part.items);
  assert.equal(part.settings.bins, 3);
  assert.throws(() => directEdit("Use 99 bins", change.design));
});

test("pasted samples can exceed 32 values and invalid fields never count as zero", () => {
  const samples = Array.from({ length: 75 }, (_, i) => i / 4);
  const { design } = directEdit("Plot a histogram of " + samples.join("\n"), null)!;
  assert(readDesign(design));
  assert.deepEqual(fromRows(design.parts[0].items).values, samples);
  assert.equal(observations("2, cats, 3"), undefined);
  assert.equal(observations("1 ".repeat(maxSamples + 1)), undefined);
  assert.deepEqual(observations("-.8, 0; +8\n2e2"), [-0.8, 0, 8, 200]);
  assert.deepEqual(
    fromRows([
      { title: "A", meta: "n/a" },
      { title: "D", meta: "12oops" },
      { title: "E", meta: "12.2 km" },
      { title: "B", meta: "0" },
      { title: "C", text: "1 2 3" },
    ]),
    { values: [12.2, 0, 1, 2, 3], missing: 2 },
  );
});

test("a targeted literal headline keeps the rest of a live design intact", () => {
  const { design } = directEdit("Add a hero then add a navbar then add a histogram", null)!;
  const result = directEdit("Change the hero headline to “Blue, green and gold”.", design, "histogram")!;
  assert.equal(result.design.parts.find((p) => p.kind === "hero")?.title, "Blue, green and gold");
  assert.deepEqual(
    result.design.parts.filter((p) => p.kind !== "hero"),
    design.parts.filter((p) => p.kind !== "hero"),
  );
});
