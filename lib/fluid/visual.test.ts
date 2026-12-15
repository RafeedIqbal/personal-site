import { test } from "node:test";
import assert from "node:assert/strict";
import { start, insert } from "./catalog.ts";
import { MAX_PROMPT, validateEdit } from "./design.ts";
import {
  changeCopy,
  copyValue,
  relativePoint,
  restrictSelection,
  selectedPrompt,
  toggleSelection,
  visualEdit,
  type Pin,
} from "./visual.ts";

function page() {
  const design = start("New maps", "studio");
  insert(design, "hero");
  insert(design, "gallery", {
    items: [
      { title: "Night", image: "fox" },
      { title: "Night", image: "barnowl" },
    ],
  });
  insert(design, "button", { settings: { variant: "jump", destination: "gallery" } });
  return validateEdit(design, "page").design;
}

test("visual changes are draft-only and retain identical rows, keys and links", () => {
  const design = page();
  const original = structuredClone(design);
  const target = { id: "gallery", field: "title", row: 1 } as const;
  const draft = visualEdit(design, (d) => {
    changeCopy(d, target, "  Dusk  ");
    changeCopy(d, { ...target, field: "image" }, "otter");
    changeCopy(d, { id: "gallery", field: "label" }, "See wildlife");
  }).design;
  assert.deepEqual(design, original);
  assert.equal(copyValue(draft, target), "Dusk");
  assert.equal(copyValue(draft, { ...target, row: 0 }), "Night");
  assert.equal(copyValue(draft, { ...target, field: "image" }), "otter");
  assert.equal(draft.parts[1].label, "See wildlife");
  assert.deepEqual(draft.parts[2], original.parts[2]);
  assert.deepEqual(
    draft.parts[1].items.map((row) => row.rowId),
    original.parts[1].items.map((row) => row.rowId),
  );
  assert.throws(() => changeCopy(design, { ...target, field: "image" }, "https://example.com/photo"));
  assert.throws(() => changeCopy(design, { ...target, row: 99 }, "Stale row"));
  assert.throws(() => changeCopy(design, target, "a".repeat(161)));
  assert.throws(() => visualEdit(design, (d) => changeCopy(d, target, "  ")));
});
test("multi-selection restores unselected work and rechecks cross-section references", () => {
  const design = page();
  const patch = structuredClone(design);
  const selected = ["hero", "gallery"];
  patch.name = "Drift";
  patch.theme.style = "y2k";
  patch.parts[2].title = "New button";
  assert.throws(() => restrictSelection(design, { design: patch, focus: "page" }, selected), /outside/);
  patch.parts[0].title = "On the move";
  const result = restrictSelection(design, { design: patch, focus: "page" }, selected).design;
  assert.equal(result.parts[0].title, "On the move");
  assert.deepEqual(result.theme, design.theme);
  assert.equal(result.name, design.name);
  assert.deepEqual(result.parts.slice(1), design.parts.slice(1));
  patch.parts.splice(1);
  assert.throws(() => restrictSelection(design, { design: patch, focus: "page" }, selected));
  assert.deepEqual(toggleSelection([{ id: "page" }], { id: "hero" }, true), [{ id: "hero" }]);
  assert.deepEqual(toggleSelection([{ id: "hero" }], { id: "hero" }, true), [{ id: "page" }]);
});
test("selection prompts send relative bounds, field and row without the private comment or stroke", () => {
  const box = { left: 25, top: 20, width: 100, height: 200 };
  const pin: Pin = {
    key: 17,
    id: "gallery",
    row: 1,
    field: "text",
    note: "Private comment",
    points: [relativePoint(40, 15, box), relativePoint(93, 70, box), relativePoint(151, 160, box)],
  };
  const request = selectedPrompt("  Use fewer words ", ["gallery", "hero"], pin);
  assert.equal(
    request,
    "Edit only sections gallery, hero. Focus on gallery row 2 text at 15–100% from the left, 0–70% from the top. Use fewer words",
  );
  assert.throws(() => selectedPrompt("x".repeat(MAX_PROMPT), ["gallery", "hero"], pin));
});

test("framing stays with its photo and is validated before edits or seeds", () => {
  const target = { id: "hero", field: "image" } as const;
  const design = visualEdit(page(), (d) => {
    changeCopy(d, target, "pace");
    Object.assign(d.parts[0].settings, { focalX: 0, focalY: 100 });
  }).design;
  assert.equal(design.parts[0].settings.focalX, 0);
  changeCopy(design, target, "pace");
  assert.equal(design.parts[0].settings.focalY, 100);
  for (const n of [101, -1, 0.25]) {
    assert.throws(() =>
      visualEdit(design, (d) => {
        d.parts[0].settings.focalX = n;
      }),
    );
  }
  assert.throws(() =>
    visualEdit(design, (d) => {
      d.parts[1].settings.focalX = 20;
    }),
  );
  changeCopy(design, target, "cove");
  assert.equal(design.parts[0].settings.focalX, undefined);
  assert.equal(design.parts[0].settings.focalY, undefined);
});
