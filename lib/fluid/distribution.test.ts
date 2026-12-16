import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { directEdit } from "./edits.ts";
import { bins } from "./series.ts";
import { insert, start } from "./catalog.ts";
import { axisLabels, observations, fromRows, maxSamples } from "./distribution.ts";
import { readDesign } from "./design.ts";

test("an introduction about a measurement preserves the supplied histogram and unit", () => {
  const { histogram }: { histogram: string[] } = JSON.parse(
    readFileSync("scripts/fixtures/fluid-holdout.json", "utf8"),
  );
  const prompt = histogram.at(-1)!;
  const page = start("Workshops", "alpine");
  insert(page, "hero");
  insert(page, "faq");
  const original = structuredClone(page);
  const result = directEdit(prompt, page);
  assert(result);
  const chart = result.design.parts.find((p) => p.kind === "histogram");
  assert(chart);
  assert.equal(chart.title, "Time in the saddle");
  assert.equal(chart.settings.unit, "minutes");
  assert.equal(chart.settings.bins, 4);
  const { values } = fromRows(chart.items);
  assert.deepEqual(values, [15, 20, 25, 25, 30, 30, 38, 45, 50, 60, 70, 75]);
  assert.deepEqual(bins(values, 4).map((b) => b.count), [4, 3, 2, 3]);
  assert.deepEqual(result.design.parts.filter((p) => p !== chart), original.parts);
  assert.deepEqual(page, original);
  // Asking for a new chart must not replace a histogram already on the page.
  const another = directEdit(prompt, result.design);
  assert.equal(another?.design.parts.filter((p) => p.kind === "histogram").length, 2);
  assert.deepEqual(another?.design.parts.find((p) => p.id === chart.id), chart);
});

test("conversational chart descriptions still defer extra instructions and conflicting quantities", () => {
  const brief =
    'Our dashboard needs a graph of how long deliveries take. Make it a histogram called "Arrival times" with three bins. Values in seconds: 1, 2, 4, 4.';
  const requests = [
    [brief, "seconds"],
    ['A histogram of how far our runners go. Title: "Routes". Two bins, distances in miles: 1, 2, 4, 4.', "miles"],
    ['I want visitors to see how long our sessions last. Show a histogram titled "Visits" with 2 bins of equal width and these values in hours: 1, 2, 4, 4.', "hours"],
    ['I have a list of queue times in seconds (1, 2, 4, 4). I would like the dashboard to show it as a histogram with 3 bins titled "At checkout".', "seconds"],
    ['Include a histogram of the distances they swim. Title it "Training". 3 bins of the same size. Values in meters: 1, 2, 4, 4.', "meters"],
  ];
  for (const [request, unit] of requests) {
    const chart = directEdit(request, null)?.design.parts[0];
    assert(chart, request);
    assert.equal(chart.kind, "histogram");
    assert.equal(chart.settings.unit, unit);
    assert.deepEqual(fromRows(chart.items).values, [1, 2, 4, 4]);
  }
  for (const request of [
    brief.replace("seconds", "km"),
    brief.replace("deliveries", "deliveries and pickups"),
    brief.replace("Make it", "Also add"),
    brief.replace("seconds", "minutes or seconds"),
    brief.replace("three bins", "three bins without outliers"),
    brief.replace("1, 2", "1, unknown, 2"),
    brief + " Convert to minutes.",
    brief + " Put it below the gallery.",
    brief + " Color the longest wait red.",
    brief + " 7, 8, 9.",
  ])
    assert.equal(directEdit(request, null), null, request);
});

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

test("a phrasing change keeps equal-width counts local and preserves the actual measurements", () => {
  const data = "-6, 1, 2, 7, 7";
  for (const [prompt, title, unit] of [
    ["Plot a histogram called “Days below zero” from " + data + " in 3 buckets", "Days below zero"],
    ["Graph these test scores into three intervals: " + data, "Test scores"],
    ["Show the distribution of air temperatures in °C using 3 bins: " + data, "Air temperatures", "°C"],
    ["Chart these hourly changes in percent in 3 bins: " + data, "Hourly changes", "percent"],
    [
      "Show the distribution of spending in USD as a chart titled Daily change with three bins: " + data,
      "Daily change",
      "USD",
    ],
    ["Add a bar chart of how many orders fall into each of 3 price ranges: " + data, "Orders"],
    ["Add a histogram of " + data + " with three bins", "Distribution"],
  ]) {
    const part = directEdit(prompt!, null)?.design.parts[0];
    assert(part, prompt);
    assert.equal(part.kind, "histogram");
    assert.equal(part.title, title);
    assert.equal(part.settings.bins, 3);
    assert.equal(part.settings.unit, unit);
    assert.deepEqual(fromRows(part.items).values, [-6, 1, 2, 7, 7]);
  }
  const sample = directEdit("Add a histogram of our response times in ms: 4, 12, 14", null)!.design;
  const adjusted = directEdit("Change the bin count to eight", sample)!;
  assert.equal(adjusted.design.parts.length, 1);
  assert.equal(adjusted.design.parts[0].settings.bins, 8);
  assert.equal(adjusted.design.parts[0].title, "Response times");
  assert.equal(adjusted.design.parts[0].settings.unit, "ms");
  assert.deepEqual(sample.parts[0].items, adjusted.design.parts[0].items);
  assert.equal(directEdit("Add a histogram of running times in seconds: 1,2,3. Make it purple.", null), null);
  assert.equal(directEdit("Add a histogram: -2, 7, 8, bad, 10", null), null);
  assert.equal(directEdit("Add a histogram and a line chart with 3 bins for 10,20,30", null), null);
});

test("headline requests keep punctuation and resolve an exact unique string", () => {
  const { design } = directEdit("Add a hero then add a gallery", null)!;
  design.parts[0].title = "Climb the hill";
  for (const [prompt, title] of [
    ["The hero should say Ride on instead", "Ride on"],
    ["Update the heading: Ride on!", "Ride on!"],
    ["Can you change the big title to Ride on?", "Ride on"],
    ["Please change the title of the hero to “Start here?”", "Start here?"],
    ["Set the main title to Read more", "Read more"],
    ["Set the main title to “Artists say: blue, red and green!”", "Artists say: blue, red and green!"],
    ["Replace “Climb the hill” with “Ride on”", "Ride on"],
  ]) {
    const next = directEdit(prompt, design);
    assert.equal(next?.design.parts[0].title, title, prompt);
    assert.deepEqual(next.design.parts.slice(1), design.parts.slice(1));
  }
  design.parts[1].title = "Alpine views";
  const renamed = directEdit("Change the title of the Alpine views section to Wildlife", design);
  assert.equal(renamed?.design.parts[1].title, "Wildlife");
  for (const brief of [
    "Can you change the title to something friendlier?",
    "The hero should say less",
    "Rewrite the title to a shorter version",
    "Change the headline to what a customer might say",
    "Make the main title say more about our location",
  ])
    assert.equal(directEdit(brief, design), null, brief);
  assert.equal(directEdit("The hero should say “Less”", design)?.design.parts[0].title, "Less");
  design.parts[1].title = "Climb the hill";
  assert.equal(directEdit("Replace “Climb the hill” with “Ride on”", design), null);
  assert.equal(directEdit('Set the title to "Hello" and add a gallery', design), null);
});

test("graphs sit with related sections, honor existing placement and leave every original row intact", () => {
  const page = start("Winter studio", "alpine");
  insert(page, "navbar");
  insert(page, "hero");
  const schedule = insert(page, "schedule", { title: "Upcoming sessions" });
  insert(page, "gallery");
  insert(page, "faq");
  insert(page, "footer");
  const original = structuredClone(page);
  const chart = directEdit(
    "Add a histogram titled “Session durations” with values in minutes: 15, 20, 30, 40, 60. Use five bins.",
    page,
  )!;
  assert.deepEqual(
    chart.design.parts.map((p) => p.kind),
    ["navbar", "hero", "schedule", "histogram", "gallery", "faq", "footer"],
  );
  assert.deepEqual(
    chart.design.parts.filter((p) => p.kind !== "histogram").map((p) => p.id),
    page.parts.map((p) => p.id),
  );
  assert.deepEqual(
    chart.design.parts[2].items.map((p) => p.title),
    schedule.items.map((p) => p.title),
  );
  assert.deepEqual(page, original);
  const unrelated = directEdit(
    "Add a histogram titled “Temperatures” with values in °C: -1, 0, 4, 7.",
    page,
  )!;
  assert.deepEqual(
    unrelated.design.parts.map((p) => p.kind),
    ["navbar", "hero", "schedule", "gallery", "histogram", "faq", "footer"],
  );
  assert.deepEqual(axisLabels("Session durations", "minutes"), {
    x: "Time (minutes)",
    y: "Number of sessions",
  });
  assert.deepEqual(axisLabels("Temperatures", "°C"), { x: "Temperature (°C)", y: "Count" });
});

test("chained photo commands fill only the newly created section unless a separate one is requested", () => {
  for (const owner of ["a hero", "an article"]) {
    const result = directEdit("Add " + owner + " then add a forest photo", null)!;
    assert.equal(result.design.parts.length, 1);
    assert.equal(result.design.parts[0].image, "mist");
    const another = directEdit("Add an image", result.design)!;
    assert.equal(another.design.parts.length, 2);
    assert.equal(another.design.parts[0].image, "mist");
    assert.equal(another.design.parts[1].kind, "image");
  }
  assert.equal(directEdit("Add a hero then add an image section", null)!.design.parts.length, 2);
});

test("literal heading changes validate the old copy and leave extra requests to the planner", () => {
  const { design } = directEdit("Add a hero then add an FAQ", null)!;
  const initial = design.parts[0];
  initial.title = "Begin here";
  for (const [request, wanted] of [
    ["New hero headline: “A brighter start!”", "A brighter start!"],
    [
      "Hey, could the main heading in the hero read ‘An artist’s world’ instead of ‘Begin here’?",
      "An artist’s world",
    ],
    ['Replace "Begin here" with "Begin in red" in the hero.', "Begin in red"],
    ['The main title now says "Begin here". Please change it to "It’s easy!"', "It’s easy!"],
    ["Please update the h1 so it says 'Let's go!'", "Let's go!"],
    [
      'Change the hero heading from "Begin here" to "Blue, red, and then green."',
      "Blue, red, and then green.",
    ],
  ]) {
    const result = directEdit(request, design, design.parts[1].id);
    assert.equal(result?.design.parts[0].title, wanted, request);
    assert.deepEqual(result.design.parts.slice(1), design.parts.slice(1));
    assert.deepEqual(result.design.theme, design.theme);
  }
  for (const input of [
    'Replace "Different" with "Changed" in the hero',
    'Could the hero title say "New" instead of "Wrong"?',
    "Set the hero headline to 'Around the world' then change the FAQ to 'Other'",
    "Change the main title to 'Go' and also make the FAQ blue.",
    'Do not make the headline "Settings".',
    'Change the hero headline to "Go" or "Now".',
    'Make the first two hero titles "Go!"',
    'For the hero title can you give me a variation of "Go"?',
    'New hero headline: "Today" and add pricing.',
  ])
    assert.equal(directEdit(input, design), null, input);
  assert.equal(initial.title, "Begin here");
});

test("histogram facts can come before or after the numbers without eating prose or extra edits", () => {
  for (const [prompt, title, unit] of [
    [
      "Let's add a histogram. Title: “Time at sea”. Bins: 3. Values in minutes: 1, 2, 3, 5.",
      "Time at sea",
      "minutes",
    ],
    [
      "Here are the distances in kilometers: [1, 2, 3, 5]. Could you show them as a histogram with 3 bins and the title ‘Train travel’?",
      "Train travel",
      "km",
    ],
    [
      "Would you please include a histogram? Title it 'The bus driver’s log'. Use three equal-width bins, plot these speeds in km/h: 1, 2, 3, 5. Thanks!",
      "The bus driver’s log",
      "km/h",
    ],
    [
      'Add a histogram named "3 bins in m" with three buckets for data in seconds: 1, 2, 3, 5.',
      "3 bins in m",
      "seconds",
    ],
    [
      'Add a histogram. The title should be "Earnings in USD". 3 equal bins. Data in EUR: 1,2,3,5.',
      "Earnings in USD",
      "EUR",
    ],
  ]) {
    const part = directEdit(prompt, null)?.design.parts[0];
    assert(part, prompt);
    assert.equal(part.kind, "histogram");
    assert.equal(part.title, title);
    assert.equal(part.settings.bins, 3);
    assert.equal(part.settings.unit, unit);
    assert.deepEqual(fromRows(part.items).values, [1, 2, 3, 5]);
  }
  const brief = "Add a histogram. Title: “Queue times”. Bins: 3. Times in seconds: 1,2,3,5.";
  const existing = directEdit(brief, null)!.design;
  const page = directEdit("Could you please " + brief, existing, "histogram")!.design;
  assert.equal(page.parts.length, 2);
  assert.deepEqual(page.parts[0], existing.parts[0]);
  for (const prompt of [
    brief + " Remove outliers.",
    brief + " Make the bars red.",
    brief + " Then add a pie chart.",
    brief + " Also put it below the FAQ.",
    brief.replace("Times", "Exclude times"),
    brief.replace("1,2,3,5", "1,2,two,5"),
    brief.replace("1,2,3,5", "1,2,3,5. And 7,8,9"),
    brief.replace("seconds", "seconds and hours"),
    brief.replace("3.", "3. Use four bins."),
    brief.replace("Add", "Don't add"),
    "Create a chart of waiting times for bins 2024 and 2025 with comparisons.",
  ])
    assert.equal(directEdit(prompt, existing), null, prompt);
});
