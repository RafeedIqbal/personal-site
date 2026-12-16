# Fluid evaluation

Open [**Learn More**](https://www.rafeed.dev/fluid/demo#learn) from the top right of Fluid. The full-page report uses the current design’s colors and typography. Mark a deal won and switch between the board, chart and table. Scroll down for the architecture, timed comparisons, screenshots, models and cost receipts. [Follow a deal in Relay](https://www.rafeed.dev/fluid/demo#tour) to change a working interface. The [task planner](https://www.rafeed.dev/fluid/demo/tasks) offers a second example.

## Changing a working CRM

Open [CRM timings](https://www.rafeed.dev/fluid/demo#learn/crm), [wording results](https://www.rafeed.dev/fluid/demo#learn/wording), [model results](https://www.rafeed.dev/fluid/demo#learn/models) or [costs and tokens](https://www.rafeed.dev/fluid/demo#learn/costs) to jump straight to the measurements.

The [adaptive study](../public/fluid/benchmarks/adaptive.json) checks a fixed sequence of 11 local changes in 12 rounds at 1440 × 960 and 390 × 844. Each viewport gets a fresh Chromium context. Their order alternates each round. We tested the public site on 16 December 2026 at `82848f3` with default motion. Each session checked the deployed revision before timing. Both widths run on the same computer. The small viewport measures a phone layout, without simulating the processor or network of a phone.

The 264 observations include switching to an owner board, adding Priority, computing commission, charting it, plotting a histogram, changing appearance, switching between three roles, creating a pipeline stage and showing only selected deals. Each operation must produce its own visible state. The setup edits Northstar to $60,000 and selects it. After the second prompt the test sets priority to High and starts an unsaved note. The final check reopens the draft and verifies the amount, $4,800 commission, stage options, note, selection and priority. Setup and form actions are untimed. Any mismatch or API request fails the run.

| Timer start | Median | 95th percentile | Maximum |
| --- | ---: | ---: | ---: |
| Completed prompt input event | 299.8 ms | 509.7 ms | 686.9 ms |
| Enter keydown | 215.7 ms | 399.0 ms | 573.6 ms |

The input clock includes the automation delay before Enter. The editor can start previewing during that interval. Both clocks stop on the second consecutive animation frame with the expected result, an empty composer and an active canvas. This approximates readiness in the browser. It excludes initial page load, human typing, physical display latency and remote planning. Percentiles use nearest rank. There were no API calls, model tokens or model charges in this study. Its workflow and timing boundaries differ from the website comparison.

Run `npm run build` and `npm run start -- --hostname 127.0.0.1 --port 3048`. In a second terminal run `npm run eval:fluid:adaptive`. The [browser harness](../scripts/fluid-adaptive.mts) writes a new file to `output/fluid/adaptive/adaptive.json` and leaves the published evidence unchanged. Stop the local server when finished.

### Does the workspace understand everyday requests?

Run `npm run eval:fluid:requests` against the same local server. The [43 request checks](../scripts/fluid-requests.mts) each start in a clean Chromium context with a fixed calendar date. They verify the results people can see. “How much revenue did Maya close?” needs six won deals and $188,000. “Give Northstar a 10% discount” needs a review of the proposed $43,200 value. “Rank deals by probability” needs a visible descending sort with a 100% deal first.

In the [production regression run](../public/fluid/benchmarks/requests.json), 35 requests produced their expected result or review. The other eight kept the 48 rows and dashboard totals intact and explained why the request could not proceed. Examples include deleting all deals and sending a message. The harness blocks and counts requests to the API or third parties. It observed zero. Results go to `output/fluid/requests/results.json`. We used these phrases when improving the local commands, so this measures regression coverage. It cannot estimate success on unseen requests.

The [earlier production sample](../public/fluid/benchmarks/adaptive-4519fad.json) at `4519fad` recorded a median of **202.6 ms from Enter** and a 95th percentile of 327.2 ms. The median from full input was 286.3 ms. Each run used the same commands, 24 sessions and 264 observations. We report them separately. Browser scheduling and machine load can change the timings between runs.

The [intermediate run](https://github.com/RafeedIqbal/personal-site/blob/cd8413a184b12d4a4a416cd2818f154d8290e2f6/public/fluid/benchmarks/adaptive.json) measured 204.6 ms from Enter. Its [40 wording edits](https://github.com/RafeedIqbal/personal-site/blob/cd8413a184b12d4a4a416cd2818f154d8290e2f6/public/fluid/benchmarks/wording.json) passed the content and state checks. Visual review showed that the expanded FAQ on the saved page used the same color for the text and background. We fixed the contrast and reran the CRM, cycling and wording studies with the same prompts and timing rules. The [separate browser test](../sections/FluidReport.test.ts) also checks the contrast of the open question and answer before and after edits.

## How long does a website change take?

On 16 December 2026, a [single public run](../public/fluid/benchmarks/builders.json) at `82848f3` took **7.344 s** to build the cycling club page, **184 ms** to change its headline and **229 ms** to add the histogram. GPT-6 Luna · Low handled the first prompt. Both edits ran locally. Model calls accounted for 5.389 s of the initial wait. Transport, rendering, validation and observation account for the other 1.955 s combined.

The headline and histogram commands were developed with the club brief in mind. All **40 of 40** production replays passed. Every edit kept the saved ride and open question. The 33 local edits took a median of 198 ms. The 7 model-backed edits took a median of 2.049 s including rendering and network time. These known prompts test for regressions.

On the [earlier run](https://github.com/RafeedIqbal/personal-site/blob/4519fadebde329f2d3a8d6144b869e3e4c9aaab2/public/fluid/benchmarks/wording.json#L1186-L1223), 39 of 40 passed. Set B’s last histogram lost its unit. It took 11.288 s and used a model. With the same wording on this release, the browser drew “Time in the saddle” in 199 ms, including the minutes label, all 12 observations and four bins with counts 4, 3, 2 and 3. That edit used no model tokens.

[North Loop](https://www.rafeed.dev/fluid/demo/club) is a separate saved generation of the first prompt. Bookmark a ride, open the first question and try both suggested changes. The editor keeps the saved ride and open question while the page changes. Its receipt covers the site plan. The [built-in cycling artwork](fluid-assets.md#generated-cycling-image) is separate. We captured this example again on production without timing it.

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
| Fluid | Production API | GPT-6 Luna · Low | [7.344 s](../public/fluid/benchmarks/fluid-1.jpg) | [0.184 s](../public/fluid/benchmarks/fluid-2.jpg) | [0.229 s](../public/fluid/benchmarks/fluid-3.jpg) | Canopy Loop leads the four-ride schedule. Each ride has a save button. The FAQ opened and closed. |
| Lovable | Free | Unrecorded | [111.006–149.642 s](../public/fluid/benchmarks/lovable-1.jpg) | [15.379 s](../public/fluid/benchmarks/lovable-2.jpg) | [38.850 s](../public/fluid/benchmarks/lovable-3.jpg) | Five rides and a group photo. Contiguous bins matched the expected counts. |
| Vercel v0 | Free | v0 Max | [92.591 s](../public/fluid/benchmarks/v0-1.jpg) | [13.5–66.401 s](../public/fluid/benchmarks/v0-2.jpg) | [26.379 s](../public/fluid/benchmarks/v0-3.jpg) | Five rides, sticky navigation. The preview appeared while checks continued. |
| Bolt.new | Free | Standard | [66.433–105.819 s](../public/fluid/benchmarks/bolt-1.jpg) | [48.600–65.216 s](../public/fluid/benchmarks/bolt-2.jpg) | [50.844 s](../public/fluid/benchmarks/bolt-3.jpg) | The first answer reopened on edit. Correct counts with gaps between bars. |
| Figma Make | Free | Auto | [≤116.992 s](../public/fluid/benchmarks/figma-1.jpg) | [8.630 s](../public/fluid/benchmarks/figma-2.jpg) | [22.130 s](../public/fluid/benchmarks/figma-3.jpg) | The initial calendar used past dates. The chart included a screen-reader description. |
| Claude Artifacts | Ultra* | Fable 5.2 · Extra | [≤546.202 s](../public/fluid/benchmarks/claude-1.jpg) | [37.263 s](../public/fluid/benchmarks/claude-2.jpg) | [≤337.359 s](../public/fluid/benchmarks/claude-3.jpg) | Illustrated route and a chart with a text summary and table. |
| Gemini Canvas | Work Pro* | Canvas · Hydrogen | [≤42.363 s](../public/fluid/benchmarks/gemini-1.jpg) | [9.275 s](../public/fluid/benchmarks/gemini-2.jpg) | [11.590 s](../public/fluid/benchmarks/gemini-3.jpg) | Filtered rides, joined one locally and reversed the action. |

\* We ran Fluid on 16 December 2026. The six competitor runs are from 15 December 2026. We checked the Ultra and Work Pro plan labels on the accounts with the saved projects on 16 December. We recorded the other plan labels during the runs. The model or mode column shows the selection we could identify separately from account access.

Also see the separate saved Fluid [build](../public/fluid/benchmarks/club-1.jpg), [headline](../public/fluid/benchmarks/club-2.jpg) and [chart](../public/fluid/benchmarks/club-3.jpg).

The expected five equal-width intervals span 5–35 km. Lower boundaries belong to each interval. The last interval includes 35. The expected counts are **5, 4, 2, 3, 2** with a median ride of 13 km. Other defensible binning conventions exist. Only a working preview counted. Suggestions, code and a progress indicator were insufficient. Screenshots capture full pages or relevant portions. We kept the projects private.

The table shows one run per tool. We timed Fluid on `82848f3` with a browser script and kept the original observations for the six other tools. Time includes any prompts to choose defaults, opening a generated view and delays between observations. Accounts, models, networks, preview sizes and cache warmth differed. Lovable and Bolt overlapped with each other and part of the follow-up API study. Figma and Gemini also overlapped. Claude ran during other browser activity. v0 ran separately. This sample cannot establish a universal speed ranking or equal visual quality.

Fluid is a single-page interface demonstration. It can change existing interactions using registered components. It cannot publish an independent app, write arbitrary code, add authentication or a database to a generated site, send real form submissions, or complete purchases. The test gives builders capable of shipping full applications little opportunity to show those strengths.

## Does the wording matter?

The three preview rows used the [original club fixture](../scripts/fixtures/fluid-wording-club.json). The two production rows use the [current club demo](../lib/fluid/report/club.json). The verifier checks the prompt and design hashes for each revision. The public runs reuse both known prompt sets, so comparisons with the first experiments involve both a different design and a different version of the editor.

We collected ten ways to request a literal headline and ten ways to ask for a histogram. Each test started from the same saved club design in a new tab, with a ride bookmarked and a question open. We kept the browser and visitor warm. The checks cover the requested text, chart title, bin count, units, sample values, rendered output, unrelated content and saved interactions. The [evidence](../public/fluid/benchmarks/wording.json) includes each request and its individual checks.

| Set | Revision | Passed | Local edits | Browser median | Estimated model cost |
| --- | --- | ---: | ---: | ---: | ---: |
| Production · set A | `82848f3` | 20/20 | 19 | 0.1955 s | $0.00038055 |
| Production · set B | `82848f3` | 20/20 | 14 | 0.248 s | $0.0022888 |
| Preview · first twenty (set A) | `4e28c97` | 20/20 | 2 | 4.460 s | $0.009512755 |
| Preview · same twenty after parser changes | `53bd5b2` | 20/20 | 16 | 0.052 s | $0.002318950 |
| Preview · new requests after the changes (set B) | `53bd5b2` | 20/20 | 8 | 3.491 s | $0.006184225 |

The [literal text parser](../lib/fluid/literal.ts) and [distribution parser](../lib/fluid/distribution.ts) recognize more ways to specify a target, delimit new copy or provide units and bins. The repeat set helped shape the rules, so its 52 ms median gives an optimistic impression. We froze the implementation and collected a [different set](../scripts/fixtures/fluid-holdout.json) for the last row. All requests are synthetic. The study covers two operations on one document. It cannot predict what share of real edits would run locally.

## Picking a model

On 16 December 2026 the [main study](../public/fluid/benchmarks/providers.json) used four briefs per task and three rounds. Each brief went to GPT-6 Luna with three reasoning settings and Claude Haiku 5.5. Jev chose among existing styles on the four restyle briefs. The runner sent one request at a time with no automatic fallback. Of 252 attempts, 239 returned a valid change and 237 passed every requirement in the [task definitions](../scripts/fluid-cases.mts).

We count a pass only if the response validates and all requested details pass their checks. For example, a page can render successfully and still omit a requested control. Pass rates include failures. Latency percentiles in the provider table use the nearest rank among passing requests and exclude the browser. The estimated cost per pass includes known charges for failed attempts. These checks measure brief coverage. Use the screenshots to judge visual quality.

The [routing table](../lib/fluid/server/policy.ts) starts each provider with results from 12 primary trials per task. The table shows the OpenAI setting Fluid selected and the median time among passing attempts for each provider.

| Task | GPT-6 Luna effort | Luna passed | Luna median | Haiku 5.5 passed | Haiku median |
| --- | --- | ---: | ---: | ---: | ---: |
| New sites and tools | low | 12/12 | 4.704 s | 11/12 | 10.990 s |
| Photography | low | 12/12 | 3.663 s | 12/12 | 10.818 s |
| Data | none | 11/12 | 2.871 s | 9/12 | 6.861 s |
| Edits | medium | 12/12 | 2.350 s | 12/12 | 4.036 s |
| Themes | none | 12/12 | 1.097 s | 12/12 | 3.499 s |

Jev passed 12/12 theme selections with a 0.326 s median. Available credentials, budget, recent success, cost and latency also affect the live provider choice. These tests call the generator directly and exclude the website, browser and production relay.

On [six additional briefs](../public/fluid/benchmarks/builds.json), each repeated three times, low effort returned 18 valid changes and passed 9 of 18 trials. With reasoning off, 16 changes were valid and 8 of 18 passed. Neither setting passed any attempt on 3 of those six briefs. We only use this study to break a tie when those two settings share the best OpenAI pass rate on the original builds. It did not affect the choice in this run.

## Which instructions are worth caching?

We ran [26 paired comparisons](../public/fluid/benchmarks/cache.json), alternating which request went first. Both requests had the same task and reasoning setting. The second strategy made the shared part of the instructions an explicit [prompt cache](https://developers.openai.com/api/docs/guides/prompt-caching) boundary. It never puts a visitor’s page into another visitor’s prompt.

| Task and strategy | Cache hits | Passed | Median request | Estimated model cost |
| --- | ---: | ---: | ---: | ---: |
| New pages, original | 0/18 | 13/18 | 4.1050 s | $0.011846775 |
| New pages, shared prefix | 18/18 | 13/18 | 3.8180 s | $0.00674614 |
| Changes, original | 8/8 | 8/8 | 1.2165 s | $0.0008559 |
| Changes, shared prefix | 8/8 | 8/8 | 1.3230 s | $0.00110134 |

Fluid uses the shared prefix for new pages and the default policy for edits. The runner used the selected reasoning effort in each matched pair and timed all attempts. Medians average the two middle observations. Cache hit rates use responses with usage receipts. A single pair per brief cannot separate model variability from the cache effect. A busy sequence of test requests also gives the cache more opportunities to hit than occasional visits.

## Can a generated screen protect a draft?

[Try the stock request](https://www.rafeed.dev/fluid/demo#learn/stock) in Learn More. On 16 December 2026 UTC, the [hand-written screen](../lib/fluid/report/stock.ts) passed first. Jev then composed **20 of 20 passing screens without repair**. All ten wordings in both rounds produced the same three controls, in the same order. This measures consistency on a single, narrow task. It gives no estimate of performance on other workflows.

The [composer test](../scripts/fluid-stock.mts) uses [json-render’s experimental composer](https://json-render.dev/docs/jev) from `@json-render/core` 0.24.0 with Jev through the TypeSafe SDK. The requested alias was `jev-latest`. All receipts named `jev-1.14.0`. Jev selected controls from five app-owned actions and chose their order. The two unused choices looked up price and deliveries. Only complete screens qualify. Every attempt counts, with no model retry, repair or fallback. The [published choices and receipts](../public/fluid/benchmarks/stock.json) let the offline test rebuild each screen and compare it to the exact saved spec. Identical trees share a spec index.

The app supplies the records, request key and revision checks. The same test runs against the hand-written and composed controls, with both 18 and 31 notebooks in stock.

1. Read inventory and save a draft for four. Drop the reply after the write.
2. Retry Save with the same key. Check for a single draft and the original receipt.
3. Have a second editor change the quantity to six. Attempt to approve revision 1 while revision 2 is current. Require a refusal with no data change.
4. Refresh and approve revision 2. This catches an implementation that refuses every approval.

![The generated stock request blocks the outdated approval after two saves create one draft.](images/fluid-stock-request.png)

The interactive example renders the recorded controls and uses these same handlers with 18 notebooks. All records are fictional and held in memory. It simulates a lost response and a second editor. Concurrent database writes and real authorization are outside this test.

The 40 calls used 41,328 input and 7,240 output tokens for an estimated **$0.001735776**. The median was 535.5 ms per attempt, averaging the two middle values. This times both direct provider calls, composition and the local checks. It excludes a browser, the production Worker and page load. Opening the replay costs no model tokens.

## How much did it cost?

The [cost ledger](../public/fluid/benchmarks/costs.json) totals the published experiments using integer billionths of a US dollar. The timed cycling site and two production wording replays needed 8 model calls for 43 prompts. Their receipts reported 23,499 input and 959 output tokens, worth **$0.003379075** at list prices. The browser-only CRM studies made no provider requests.

Including the direct studies and earlier examples, we recorded 419 receipts for 423 attempts. The known subtotal is **$0.208392153** for 1,434,757 input and 222,335 output tokens. Four calls had no usage data. Development, [Claude Code reviews](fluid-cli-review.md), hosting, subscriptions, other verification requests and third-party tools are separate.

The timed Fluid page cost an estimated $0.000709725 for 3,664 input and 578 output tokens. Both edits ran on the device. The Lovable Free run used 3 credits. A separate pilot used 3.1. Figma Make showed 29, 6 and 22 credits for the three stages. We kept vendor units separate because a credit buys different things across plans. An unavailable meter is recorded as unknown.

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
npm run eval:fluid:stock
npm run eval:fluid:costs
```

Install Chromium with `npx playwright install chromium`. With the app running on port 3000, `FLUID_COMPARE_URL=http://127.0.0.1:3000 npm run eval:fluid:builders -- --example` captures the later demo and its edits in `output/fluid/comparisons/example/`. This path makes no provider calls.

### New measurements

The next commands spend provider credits. Use an unused output folder per run. These examples expect local credentials in the ignored `.env` file. The model comparison uses `JEV_API_KEY`, `CHATGPT_API_KEY` and `CLAUDE_API_KEY`. The cache experiment uses only the OpenAI key. The stock experiment uses only the Jev key.

```bash
OUT=output/fluid/recheck-models node --env-file=.env --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fluid-provider-bench.mts --live
OUT=output/fluid/recheck-builds node --env-file=.env --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fluid-provider-bench.mts --live --builds
OUT=output/fluid/recheck-models npm run eval:fluid -- --replay --export
OUT=output/fluid/recheck-builds npm run eval:fluid -- --builds --replay --export
npm run eval:fluid:policy -- --export
OUT=output/fluid/recheck-stock node --env-file=.env --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fluid-stock.mts --live
OUT=output/fluid/recheck-stock npm run eval:fluid:stock
OUT=output/fluid/recheck-cache node --env-file=.env --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fluid-cache.mts --live
```

Review the stock results before using `OUT=output/fluid/recheck-stock npm run eval:fluid:stock -- --export`. Refresh the cost ledger and review the example and conclusions after any export. Keep raw responses private. For provider and cache tests with the same `OUT` directory, replace `--live` with `--replay` to verify the captures offline. Use `--replay --export` only after review to replace a public dataset. Check the resulting model policy, prices, summaries and report text before publishing.

To measure production, set `FLUID_COMPARE_URL=https://www.rafeed.dev` and `FLUID_COMPARE_REVISION` to its full Git commit hash. The harness checks the response revision before timing. For a protected preview, `FLUID_COMPARE_ACCESS_FILE` may point to a private local file with a temporary access URL for that exact HTTPS origin. Browser measurements may also use credits.

- Use separate empty `OUT` directories for `npm run eval:fluid:adaptive` and `npm run eval:fluid:requests`. Confirm the revision, browser settings, complete sequence, state checks and zero API calls before publishing the resulting `adaptive.json` and `results.json` as `adaptive.json` and `requests.json` under `public/fluid/benchmarks/`.
- `npm run eval:fluid:builders -- --capture` runs the three steps against Fluid. Review the screenshots for account information first. Import a public run with `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fluid-record.mts output/fluid/comparisons/run-XXXXX --export`. Update the [descriptions, observations and chart crop](../lib/fluid/report/builders.ts), then run `npm run eval:fluid:builders -- --export`. A fresh Fluid observation leaves the other tools’ dates and credits unchanged.
- `npm run eval:fluid:wording -- --capture` tests set A. Add `--holdout` for set B. Each writes `output/fluid/wording/run-*/run.json`. To import the two reviewed production files use `npm run eval:fluid:wording -- --export path/to/set-A/run.json path/to/set-B/run.json`. The three preview records remain intact.
- `npm run eval:fluid:costs -- --export` rebuilds the ledger from the published studies. Run the offline checks again and review the changes in the report, including at phone width.
