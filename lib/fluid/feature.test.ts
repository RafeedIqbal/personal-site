import { test } from "node:test";
import assert from "node:assert/strict";
import { insert, start } from "./catalog.ts";
import { readDesign, validateEdit } from "./design.ts";
import { directEdit } from "./edits.ts";
import { featureSource, shortcuts } from "./feature.ts";
import { editSection } from "./sections.ts";

test("new analysis and duplicates do not displace hero destinations or change older sections", () => {
  const page = start("Open studios", "poster");
  insert(page, "hero");
  insert(page, "schedule");
  insert(page, "faq");
  const original = validateEdit(page, "page").design;
  const added = directEdit("Add a histogram", original)!.design;
  assert.deepEqual(
    added.parts.map((p) => p.id),
    ["hero", "schedule", "histogram", "faq"],
  );
  assert.deepEqual(
    added.parts.filter((p) => p.id !== "histogram"),
    original.parts,
  );
  const copy = editSection(added, "schedule", "duplicate").design;
  const restored = readDesign(JSON.parse(JSON.stringify(copy)))!;
  assert.deepEqual(
    shortcuts(restored).map((p) => p.id),
    ["schedule", "faq"],
  );
  const left = editSection(restored, "faq", "remove").design;
  const links = shortcuts(left);
  assert.equal(links[0].id, "schedule");
  assert.equal(links.length, 2);
  assert.notEqual(links[1].id, "faq");
});

test("the hero follows a single chosen inventory through copying, removal, and reuse of an ID", () => {
  for (const [feature, kind] of [
    ["event", "schedule"],
    ["bag", "products"],
  ] as const) {
    const page = start("A day outside", "studio");
    insert(page, "hero", { settings: { feature } });
    insert(page, kind);
    const original = validateEdit(page, "page").design;
    const two = editSection(original, kind, "duplicate").design;
    const reloaded = readDesign(JSON.parse(JSON.stringify(two)))!;
    assert.equal(featureSource(reloaded, feature)?.id, kind);
    const second = structuredClone(two);
    second.parts[0].settings.featureTarget = kind + "-2";
    assert.equal(featureSource(second, feature)?.id, kind + "-2");
    assert.equal(featureSource(editSection(second, kind, "remove").design, feature)?.id, kind + "-2");
    const removed = editSection(two, kind, "remove").design;
    insert(removed, kind);
    assert.equal(removed.parts[0].settings.feature, undefined);
    assert.equal(featureSource(removed, feature), undefined);
    const invalid = structuredClone(two);
    invalid.parts[0].settings.featureTarget = kind === "schedule" ? "products" : "schedule";
    assert.equal(readDesign(invalid), null);
    const ambiguous = structuredClone(two);
    delete ambiguous.parts[0].settings.featureTarget;
    assert.equal(featureSource(ambiguous, feature), undefined);
  }
});
