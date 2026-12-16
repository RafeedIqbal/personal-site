# Fluid evaluation

Open [**Learn More**](https://www.rafeed.dev/fluid/demo#learn) from the top right of Fluid. The full-page report uses the current design’s colors and typography. Mark a deal won and switch between the board, chart and table. Scroll down for the architecture, timed comparisons, screenshots, models and cost receipts. [Follow a deal in Relay](https://www.rafeed.dev/fluid/demo#tour) to change a working interface. The [task planner](https://www.rafeed.dev/fluid/demo/tasks) offers a second example.

## Changing a working CRM

The [adaptive study](../public/fluid/benchmarks/adaptive.json) checks a fixed sequence of 11 local changes in 12 rounds at 1440 × 960 and 390 × 844. Each viewport gets a fresh Chromium context. Their order alternates each round. We use a local production build with default motion. Both widths run on the same computer. The small viewport measures a phone layout, without simulating the processor or network of a phone.

The 264 observations include switching to an owner board, adding Priority, computing commission, charting it, plotting a histogram, changing appearance, switching between three roles, creating a pipeline stage and showing only selected deals. Each operation must produce its own visible state. The setup edits Northstar to $60,000 and selects it. After the second prompt the test sets priority to High and starts an unsaved note. The final check reopens the draft and verifies the amount, $4,800 commission, stage options, note, selection and priority. Setup and form actions are untimed. Any mismatch or API request fails the run.

| Timer start | Median | 95th percentile | Maximum |
| --- | ---: | ---: | ---: |
| Completed prompt input event | 63.1 ms | 80.0 ms | 81.6 ms |
| Enter keydown | 42.6 ms | 57.3 ms | 59.5 ms |

The input clock includes the automation delay before Enter. The editor can start previewing during that interval. Both clocks stop on the second consecutive animation frame with the expected result, an empty composer and an active canvas. This approximates readiness in the browser. It excludes initial page load, human typing, physical display latency and remote planning. Percentiles use nearest rank. There were no API calls, model tokens or model charges in this study. Its workflow and timing boundaries differ from the website comparison.

Run `npm run build` and `npm run start -- --hostname 127.0.0.1 --port 3048`. In a second terminal run `npm run eval:fluid:adaptive`. The [browser harness](../scripts/fluid-adaptive.mts) writes a new file to `output/fluid/adaptive/adaptive.json` and leaves the published evidence unchanged. Stop the local server when finished.

### Does the workspace understand everyday requests?

Run `npm run eval:fluid:requests` against the same local server. The [43 request checks](../scripts/fluid-requests.mts) each start in a clean Chromium context with a fixed calendar date. They verify the results people can see. “How much revenue did Maya close?” needs six won deals and $188,000. “Give Northstar a 10% discount” needs a review of the proposed $43,200 value. “Rank deals by probability” needs a visible descending sort with a 100% deal first.

In the regression run, 35 requests produced their expected result or review. The other eight kept the 48 rows and dashboard totals intact and explained why the request could not proceed. Examples include deleting all deals and sending a message. The harness blocks and counts requests to the API or third parties. It observed zero. Results go to `output/fluid/requests/results.json`. We used these phrases when improving the local commands, so this measures regression coverage. It cannot estimate success on unseen requests.

## How long does a website change take?

The strongest result is for an edit Fluid can recognize locally. A single hosted run on 15 December 2026 took **11.426 s** to build a cycling club page, **192 ms** to change its headline and **822 ms** to add a histogram. The page used GPT-6 Luna for the initial build. The two changes used the built-in interpreter. The first call took 7.563 s, leaving 3.863 s for the rest of the path. We did not measure transport, rendering and observation separately in that run.

The two local commands were developed with the sample task in mind. We checked how much that mattered with 60 more browser trials. **The median for the 20 fresh requests was 3.491 s.** Eight ran locally. Their median was 53.5 ms. Twelve needed a model and took a median of 5.444 s end to end. All 20 met the automated requirements. A visitor who asks for new copy, a different concept or a more complicated change may wait longer.

[North Loop](https://www.rafeed.dev/fluid/demo/club) is a later generation from the same first prompt. Bookmark a ride, open the first FAQ and try both suggested changes. The editor preserves the saved ride and the open question while the page changes. On 16 December we rendered that saved site plan again with updated layout rules and the [generated cycling asset](fluid-assets.md#generated-cycling-image). Its generation receipt measures the site plan. The built-in artwork is separate and the new render is untimed. The timed screenshots below preserve the original output, including its poor crop.

## One brief across seven tools

[See all the builds](https://www.rafeed.dev/fluid/demo/club#compare/all/build), [compare headline changes](https://www.rafeed.dev/fluid/demo/club#compare/all/headline) or [compare histograms](https://www.rafeed.dev/fluid/demo/club#compare/all/histogram). Choose **Copy link** to share the selected tool and step. The link opens the report over the public North Loop example and includes no draft, seed, prompt log or session data.

Select a tool in **Builder comparison** to open its screenshots. In **Screenshots**, each of the three prompts has all seven captures and notes about the results. Choose **Compare with Fluid** to bring two outputs together. In the viewer, the left and right arrow keys move between tools. When zoomed in, use the arrow keys to pan. Escape returns you to the same place in the report.

To repeat the test, start an empty project. Submit the first prompt. Wait for a rendered preview, try the FAQ, then submit the second and third prompts in order. Capture each output and keep the app open between changes. The [recorded prompts and observations](../public/fluid/benchmarks/builders.json) include exact wording, timestamps, plans, costs, screenshot references and notes about interactions outside a crop.

1. Build a one-page website for North Loop, a neighborhood cycling club. Add a navbar, a hero with the headline “Ride together”, a list of upcoming rides and a collapsible FAQ. Use cream and forest green. No backend.
2. Change the hero headline to “Weekend riders”.
3. Add a histogram titled “Ride lengths” with these distances in km: 5, 7, 8, 8, 10, 12, 12, 12, 14, 18, 21, 24, 25, 28, 32, 35. Use 5 bins.

Each time links to the actual capture. A range brackets the last check without the requested result and the first check showing it. The earlier v0 check was recorded to a tenth of a second. A ≤ means the result was visible by that check and may have been ready earlier. The in-app report rounds ranges and upper bounds outwards to a tenth of a second.

| Tool | Plan | Model or mode | First preview | Headline | Histogram | Observations |
| --- | --- | --- | ---: | ---: | ---: | --- |
| Fluid | Hosted preview | GPT-6 Luna · Low | [11.426 s](../public/fluid/benchmarks/fluid-1.jpg) | [0.192 s](../public/fluid/benchmarks/fluid-2.jpg) | [0.822 s](../public/fluid/benchmarks/fluid-3.jpg) | Three rides. The photo clipped heads. Both edits kept the FAQ functional. |
| Lovable | Free | Unrecorded | [111.006–149.642 s](../public/fluid/benchmarks/lovable-1.jpg) | [15.379 s](../public/fluid/benchmarks/lovable-2.jpg) | [38.850 s](../public/fluid/benchmarks/lovable-3.jpg) | Five rides and a group photo. Contiguous bins matched the expected counts. |
| Vercel v0 | Free | v0 Max | [92.591 s](../public/fluid/benchmarks/v0-1.jpg) | [13.5–66.401 s](../public/fluid/benchmarks/v0-2.jpg) | [26.379 s](../public/fluid/benchmarks/v0-3.jpg) | Five rides, sticky navigation. The preview appeared while checks continued. |
| Bolt.new | Free | Standard | [66.433–105.819 s](../public/fluid/benchmarks/bolt-1.jpg) | [48.600–65.216 s](../public/fluid/benchmarks/bolt-2.jpg) | [50.844 s](../public/fluid/benchmarks/bolt-3.jpg) | The first answer reopened on edit. Correct counts with gaps between bars. |
| Figma Make | Free | Auto | [≤116.992 s](../public/fluid/benchmarks/figma-1.jpg) | [8.630 s](../public/fluid/benchmarks/figma-2.jpg) | [22.130 s](../public/fluid/benchmarks/figma-3.jpg) | The initial calendar used past dates. The chart included a screen-reader description. |
| Claude Artifacts | Ultra* | Fable 5.2 · Extra | [≤546.202 s](../public/fluid/benchmarks/claude-1.jpg) | [37.263 s](../public/fluid/benchmarks/claude-2.jpg) | [≤337.359 s](../public/fluid/benchmarks/claude-3.jpg) | Illustrated route and a chart with a text summary and table. |
| Gemini Canvas | Work Pro* | Canvas · Hydrogen | [≤42.363 s](../public/fluid/benchmarks/gemini-1.jpg) | [9.275 s](../public/fluid/benchmarks/gemini-2.jpg) | [11.590 s](../public/fluid/benchmarks/gemini-3.jpg) | Filtered rides, joined one locally and reversed the action. |

\* The tests ran on 15 December 2026. We checked the Ultra and Work Pro plan labels on the accounts with the saved projects on 16 December. We recorded the other plan labels during the runs. The model or mode column shows the selection we could identify separately from account access.

Also see the later Fluid [build](../public/fluid/benchmarks/club-1.jpg), [headline](../public/fluid/benchmarks/club-2.jpg) and [chart](../public/fluid/benchmarks/club-3.jpg).

The expected five equal-width intervals span 5–35 km. Lower boundaries belong to each interval. The last interval includes 35. The expected counts are **5, 4, 2, 3, 2** with a median ride of 13 km. Other defensible binning conventions exist. Only a working preview counted. Suggestions, code and a progress indicator were insufficient. Screenshots capture full pages or relevant portions. We kept the projects private.

Each tool had one run. Fluid used scripted observation of a hosted preview at `144f07b`. The other tools used browser checks. Time includes any prompts to choose defaults, opening a generated view and delays between observations. Accounts, models, networks, preview sizes and cache warmth differed. Lovable and Bolt overlapped with each other and part of the follow-up API study. Figma and Gemini also overlapped. Claude ran during other browser activity. v0 ran separately. This sample cannot establish a universal speed ranking or equal visual quality.

Fluid is a single-page interface demonstration. It can change existing interactions using registered components. It cannot publish an independent app, write arbitrary code, add authentication or a database to a generated site, send real form submissions, or complete purchases. The test gives builders capable of shipping full applications little opportunity to show those strengths.

## Does the wording matter?

The [frozen design](../scripts/fixtures/fluid-wording-club.json) is the exact club fixture in both timed commits. The verifier pairs those revisions with that file and checks the original hashes. The later [visual example](../lib/fluid/report/club.json) is the starting point for new captures. A visual refresh does not change the historical measurements.

We collected ten ways to request a literal headline and ten ways to ask for a histogram. Each test started from the same saved club design in a new tab, with a ride bookmarked and a question open. We kept the browser and visitor warm. The checks cover the requested text, chart title, bin count, units, sample values, rendered output, unrelated content and saved interactions. The [evidence](../public/fluid/benchmarks/wording.json) includes each request and its individual checks.

| Set | Revision | Passed | Local edits | Browser median | Estimated model cost |
| --- | --- | ---: | ---: | ---: | ---: |
| First twenty | `4e28c97` | 20/20 | 2 | 4.460 s | $0.009512755 |
| Same twenty after parser changes | `53bd5b2` | 20/20 | 16 | 0.052 s | $0.002318950 |
| Twenty new requests after the changes | `53bd5b2` | 20/20 | 8 | 3.491 s | $0.006184225 |

The [literal text parser](../lib/fluid/literal.ts) and [distribution parser](../lib/fluid/distribution.ts) recognize more ways to specify a target, delimit new copy or provide units and bins. The repeat set helped shape the rules, so its 52 ms median gives an optimistic impression. We froze the implementation and collected a [different set](../scripts/fixtures/fluid-holdout.json) for the last row. All requests are synthetic. The study covers two operations on one document. It cannot predict what share of real edits would run locally.

## Picking a model

On 16 December 2026 the [main study](../public/fluid/benchmarks/providers.json) used four briefs per task and three rounds. Each brief went to GPT-6 Luna with three reasoning settings and Claude Haiku 5.5. Jev chose among existing styles on the four restyle briefs. The runner sent one request at a time with no automatic fallback. Of 252 attempts, 238 returned a valid change and 232 passed every requirement in the [task definitions](../scripts/fluid-cases.mts).

We count a pass only if the response validates and all requested details pass their checks. For example, a page can render successfully and still omit a requested control. Pass rates include failures. Latency percentiles in the provider table use the nearest rank among passing requests and exclude the browser. The estimated cost per pass includes known charges for failed attempts. These checks measure brief coverage. Use the screenshots to judge visual quality.

Low and medium reasoning each passed all 12 initial build trials. Low had the shorter median among passes (5.066 s against 9.289 s). On [six additional briefs](../public/fluid/benchmarks/builds.json) repeated three times, low effort returned 18 valid changes and passed 9. With reasoning off the results were 16 valid changes and 8 passes. Both settings missed every attempt on three of these harder briefs. The follow-up only breaks a primary tie between low and no reasoning. Here it did not alter the selection.

The [routing table](../lib/fluid/server/policy.ts) uses low effort for new builds, photo briefs and data, medium for edits, and no extra reasoning for an OpenAI restyle. Jev can pick a theme on eligible requests. Each provider’s starting estimates come from that setting’s 12 primary trials. Available credentials, budget, recent success, cost and latency affect the actual provider choice. The provider tests call the same generator directly. They exclude the website, browser and production relay.

## Which instructions are worth caching?

We ran [26 paired comparisons](../public/fluid/benchmarks/cache.json), alternating which request went first. Both requests had the same task and reasoning setting. The second strategy made the shared part of the instructions an explicit [prompt cache](https://developers.openai.com/api/docs/guides/prompt-caching) boundary. It never puts a visitor’s page into another visitor’s prompt.

| Task and strategy | Cache hits | Passed | Median request | Estimated model cost |
| --- | ---: | ---: | ---: | ---: |
| New pages, original | 0/18 | 13/18 | 5.1585 s | $0.011699275 |
| New pages, shared prefix | 18/18 | 15/18 | 5.7375 s | $0.006726140 |
| Changes, original | 8/8 | 8/8 | 2.2700 s | $0.000857400 |
| Changes, shared prefix | 8/8 | 8/8 | 1.8045 s | $0.001173340 |

Fluid uses the shared prefix for new pages and the default policy for edits. The runner used the selected reasoning effort in each matched pair and timed all attempts. Cache hit rates use responses with usage receipts. A single pair per brief cannot separate model variability from the cache effect. A busy sequence of test requests also gives the cache more opportunities to hit than occasional visits.

## How much did it cost?

The [cost ledger](../public/fluid/benchmarks/costs.json) reconciles the published experiments in integer billionths of a US dollar. Across 376 model attempts we received 373 receipts for 1,376,962 input tokens, including cached input, and 209,539 output tokens. Their estimated cost was **$0.201821577**. Another 3 attempts have unknown cost. Development, [Claude Code reviews](fluid-cli-review.md), hosting, subscriptions, other verification requests and third-party tools are separate.

The timed Fluid page cost an estimated $0.00067205 for 3,413 input and 491 output tokens. Both edits ran on the device. The Lovable Free run used 3 credits. A separate pilot used 3.1. Figma Make showed 29, 6 and 22 credits for the three stages. We kept vendor units separate because a credit buys different things across plans. An unavailable meter is recorded as unknown.

## Reproducing the checks

Use Node 24 and run `npm ci` from the repository root. The following commands check the published data and run the local parsers without credentials or model calls.

```bash
npm run eval:fluid
npm run eval:fluid -- --builds
npm run eval:fluid:policy
npm run eval:fluid:cache
npm run eval:fluid:wording
npm run eval:fluid:wording -- --holdout
npm run eval:fluid:wording -- --verify
npm run eval:fluid:builders
npm run eval:fluid:costs
```

Install Chromium with `npx playwright install chromium`. With the app running on port 3000, `FLUID_COMPARE_URL=http://127.0.0.1:3000 npm run eval:fluid:builders -- --example` captures the later demo and its edits in `output/fluid/comparisons/example/`. This path makes no provider calls.

### New measurements

The next commands spend provider credits. Use an unused output folder per run. These examples expect local credentials in the ignored `.env` file. The model comparison uses `JEV_API_KEY`, `CHATGPT_API_KEY` and `CLAUDE_API_KEY`. The cache experiment uses only the OpenAI key.

```bash
OUT=output/fluid/recheck-models node --env-file=.env --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fluid-provider-bench.mts --live
OUT=output/fluid/recheck-builds node --env-file=.env --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fluid-provider-bench.mts --live --builds
OUT=output/fluid/recheck-models npm run eval:fluid -- --replay --export
OUT=output/fluid/recheck-builds npm run eval:fluid -- --builds --replay --export
npm run eval:fluid:policy -- --export
OUT=output/fluid/recheck-cache node --env-file=.env --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fluid-cache.mts --live
```

Keep raw responses private. With the same `OUT` directory, replace `--live` with `--replay` to verify the captures offline. Use `--replay --export` only after review to replace a public dataset. Check the resulting model policy, prices, summaries and report text before publishing.

For browser runs, set `FLUID_COMPARE_URL` to the app origin and `FLUID_COMPARE_REVISION` to its full Git commit hash. For a protected preview, `FLUID_COMPARE_ACCESS_FILE` may point to a private local file with a temporary access URL for that exact HTTPS origin. Browser measurements may also use credits.

- `npm run eval:fluid:builders -- --capture` runs the three steps against Fluid. For a public run, review the captures and use `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fluid-record.mts output/fluid/comparisons/run-XXXXX --export`. Update the picture descriptions and chart crop, then run `npm run eval:fluid:builders -- --export`. A new date for Fluid leaves the other tools’ dates and credits unchanged. Check screenshots for account information before inclusion. Update [the observations](../lib/fluid/report/builders.ts) and run `npm run eval:fluid:builders -- --export`.
- `npm run eval:fluid:wording -- --capture` checks the first twenty requests. Add `--holdout` for the other twenty. Each run writes an independent `output/fluid/wording/run-*/run.json`. To regenerate the hosted study, pass three reviewed files in order to `npm run eval:fluid:wording -- --export` for the original run, retest and held-out set.
- `npm run eval:fluid:costs -- --export` rebuilds the ledger from the published studies. Run the offline checks again and review the changes in the report, including at phone width.
