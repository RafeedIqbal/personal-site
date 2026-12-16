import assert from "node:assert/strict";
import { test } from "node:test";
import { insert, start } from "./catalog.ts";
import { eventDate, eventLabel } from "./programme.ts";
import { finishComposition } from "./server/composition.ts";

test("dates keep their local time and only explicit years determine a weekday", () => {
  assert.equal(eventLabel("2028-02-29 · 19:00 JST"), "Tue, Feb 29, 2028 · 19:00 JST");
  assert.equal(eventLabel("2027-07-03"), "Sat, Jul 3, 2027");
  assert.equal(eventDate("Sunday, June 13th at 7 p.m.").weekday, "Sunday");
  assert.equal(eventDate("June 13 · 17:20").weekday, undefined);
  assert.equal(eventDate("May 18 — 8 am PDT").time, "8 am PDT");
  assert.equal(eventDate("Feb. 29").day, 29);
  assert.equal(eventDate("May 18, 2028 @ 12:30 PM").utc, Date.UTC(2028, 4, 18));
  for (const value of [
    "Every Friday · 8 am",
    "Wednesday",
    "2027-02-29",
    "2027-13-18",
    "Fall 15",
    "5/6/27",
    "Apr 31",
    "August 0",
    "2027-06-22 to 2027-07-05",
  ]) {
    assert.equal(eventDate(value).day, undefined);
    assert.equal(eventLabel(value), value);
  }
});

const today = new Date("2026-12-15T23:30Z");
const old = ["2024-05-04 · 9:45 am", "Sun, May 5, 2024 at 14:00"];
function programme(prompt: string, labels = old) {
  const design = start("Lake club", "alpine");
  const schedule = insert(design, "schedule", {
    items: labels.map((meta, i) => ({ title: "Walk " + (i + 1), meta })),
  });
  finishComposition(design, prompt, today);
  return schedule.items.map((row) => row.meta);
}
test("upcoming demo schedules advance together, preserving start times and day intervals", () => {
  assert.deepEqual(programme("Show upcoming walks"), ["2026-12-19 · 9:45 am", "2026-12-20 · 14:00"]);
});
test("explicit, ambiguous, mixed and historical programmes keep the original labels", () => {
  for (const prompt of [
    "Upcoming events and past walks",
    "Show the next walks on May 4 and 5",
    "Upcoming events in 2024",
    "Show me this week's events on the 4th",
    "Upcoming walks on 04/05",
    "Add a schedule",
  ])
    assert.deepEqual(programme(prompt), old, prompt);
  for (const labels of [
    [old[0], "Every Thursday"],
    [old[0], "December 19, 2026"],
    ["May 18", "June 2"],
  ]) {
    assert.deepEqual(programme("Show upcoming walks", labels), labels);
  }
});
