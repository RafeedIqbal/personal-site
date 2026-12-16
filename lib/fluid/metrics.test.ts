import assert from "node:assert/strict";
import { test } from "node:test";
import { metricLabel, metricSeries } from "./metrics.ts";

test("changing chart resolution keeps the supplied currency, hours and balances", () => {
  for (const [index, count] of [7, 30, 12].entries()) {
    const stock = metricSeries({ title: "Overdue", meta: "$8640" }, 0, index);
    assert.equal(stock.points.length, count);
    assert.equal(stock.value, "$8,640");
    assert.equal(stock.points.at(-1)?.text, stock.value);
    for (const row of [
      { title: "Hours worked", meta: "86.5 h" },
      { title: "Revenue", meta: "$2,453.83" },
      { title: "Order volume", meta: "24" },
      { title: "Open rate", meta: "64%" },
    ]) {
      const series = metricSeries(row, 1, index);
      const read = (text: string) => Number(text.replaceAll(/[$,% h]/g, ""));
      const total = series.points.reduce((n, p) => n + read(p.text), 0);
      assert(Math.abs(total - read(row.meta) * (row.meta.endsWith("%") ? count : 1)) < 1e-6);
      for (const p of series.points) assert(p.height >= 0 && p.height <= 100);
    }
  }
  assert.equal(metricLabel("USD 4200.10"), "USD 4,200.10");
  assert.equal(metricLabel("2026-01-12"), "2026-01-12");
  assert.equal(metricSeries({ title: "No value", meta: "n/a" }, 1, 0).points.length, 0);
});
