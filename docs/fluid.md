# Fluid

Open [Fluid](https://www.rafeed.dev/fluid). The canvas starts blank. Type an idea, press ↓ in the empty prompt, click **Fluid**, or type `/` to explore. The browser offers completions locally. ↑ and ↓ move through results. Highlight a theme, palette or cover to preview it on the canvas. Enter applies a visible preview or sends an unselected prompt. Tab fills in the text for further editing. Shift + Enter inserts a line break. Escape closes the list and cancels the preview. Choosing a card in Explore puts an editable prompt in the composer. Try `/piano` to find the playable instrument, a photo and starter themes together. Enter chooses a unique exact match. Selecting a category restricts the search.

After the first edit, minimize the floating prompt to use the full canvas. The **Visual Edits** button stays above the page beside **Learn More**. A shared design shows **Remix** in the same spot.

The [stock request experiment](https://www.rafeed.dev/fluid/demo#learn/stock) in Learn More replays Jev’s choice of actions with fictional data. Read inventory, save twice, then try approving an outdated copy. Refresh and approve again. [See the test and its limits](fluid-evaluation.md#can-a-generated-screen-protect-a-draft).

## Change the interface while you work

Choose **Try live demo** or visit [Relay CRM](https://www.rafeed.dev/fluid/demo). It opens a sales workspace with 48 sample deals across 24 companies. Opening the demo runs locally. Visiting its tabs leaves History alone. Changing the interface saves a personal design. Reloading the presentation starts a fresh sample book and offers the latest saved layout. **Start fresh** dismisses that offer. **History** can still reopen any saved layout.

The [guided walkthrough](https://www.rafeed.dev/fluid/demo#tour) highlights a live deal, the open pipeline, the owner’s card, a commission, a chart and a Finance projection. Each step explains how the next view uses the same records. Try the suggested $60,000, enter a different amount or keep the starting value. You can also start a tour of a selected open deal from the workspace. The guide uses the same commands and undo history as the prompt. Pause to explore or scroll away, then choose **Resume tour** to pick up where you left off. Closing with Escape or finishing leaves your changes in place. Starting again uses the existing layout and any commission rule you already have. Choose **Fresh tour** from a configured tour to open the original examples in a new tab.

1. Select Northstar, then type “Set Northstar value to $60k”. Its contribution to open pipeline goes up by $12,000. Open the deal, start a note and choose **Keep draft**.
2. Enter “Group deals by owner”, then “Add a priority field”. Give the deal high priority. Ask for “Calculate 8% commission” and “Chart commission by owner”. Try a chart bar to filter the same records. Tap it again to clear the selection.
3. Use **Switch role** to preview a rep’s day, team performance and finance. Each is a set of editable settings. There is no login or permissions change. Select **Resume draft**. If the saved record changed while the form was open, review the merged changes before saving.
4. In the pipeline, choose **Edit stages** or type “Add a stage called Negotiation at 90%”. Move a deal. Board totals and weighted forecasts change immediately. Renaming a stage preserves its identity. Updating the default probability only affects deals that enter it afterwards.
5. To try a different presentation, open **Explore → Workspace**. Try Grove, the calendar or the funnel. Use **Show selected** to find checked deals after sorting. Export filtered or selected rows as CSV if desired.
6. Ask “What’s my pipeline worth?” or “Compare this quarter to last quarter”. Choose an owner, source, region or stage to break down the result. Each bar selects the records it represents. Click the other period to switch dates. The current period can be incomplete.
7. Open **Manage team** on the owner board, or try “Add a sales rep named Sam Brown” and “Assign Northstar to Sam”. Assigned reps stay on the team until you move their deals. Use the bookmark in the heading or “Save this view as Weekly review”. Choose that view later or ask “Open saved view Weekly review”. It remembers the filters and layout and shows the latest values. Team changes and personal pins stay in the open tab until you reload.
8. Type “What if Northstar closes?” or pick **What if…** in Forecast. Move the probability and discount sliders, or choose another open opportunity. The scenario changes the projection for the visible deals and leaves every record unchanged. Try “What if we win 70% of our pipeline?” to apply one probability across open deals. **Reset** brings back the recorded probabilities. Pin the view to try it again after editing a deal.
9. Try “Flag stale deals and show only flagged”. Relay flags open deals with overdue follow-ups, past close dates or no pending next step. “Show unflagged too” restores the rest. “Clear filters” removes the current drill-down.
10. Ask “Chart profit margin by region”. A group’s margin divides total profit by total deal value for its nonzero deals. Expand the chart to change measures, grouping, style or histogram bins. The dashboard and forecast remember separate charts.
11. Try “Add a number field called Seats”, “Calculate Per Seat as deal value / Seats”, “Flag deals with Seats over 10” and “Set Northstar’s seats to 12”. At $60,000 its per-seat value is $5,000. Change 12 to 8 and it rises to $7,500. The flag clears. Blank inputs and division by zero produce no numeric result. Set a threshold on a custom number, calculation, cost, margin or commission with **Edit highlight rule**.
12. “Assign all Europe deals to Iris” reviews every affected row, including closed deals and deals outside the current filters. Cancel or apply the change in one step. “Undo deal change” restores all affected owners. Use “Assign visible deals to Maya” to limit a change to the filtered result. “Assign my biggest open deal to Iris” shows the highest-value match. A tie at the cutoff requires an explicit selection.
13. Compare “What if we close Northstar with a 10% discount?” with “Give Northstar a 10% discount”. The first simulates winning the deal. The second opens a price review with profit, weighted value and any commission. You can also open **Review discount** from a single-deal scenario. Applying the price closes that simulation and preserves the recorded odds. **Cancel** leaves the slider where it was. “Undo deal change” and “Redo deal change” step through the record history.
14. Ask “Which companies have the most revenue?” or “How much revenue did Maya close?” The first ranks accounts by the value of won deals. The second shows her total with a breakdown by source. “Chart the value of my open deals by stage” uses the same records and personal scope. Changes to a matching deal update the numbers immediately.

Ambiguous amounts, closing a deal without specifying an outcome and ambiguous company names open a choice. The user can preview an interface suggestion, cancel, explicitly apply it, or interact with the preview to accept it. A mode change and a subsequent record update have separate undo points. Undoing a typed query restores both its layout and temporary filters. Changing job presets starts with that job’s own scope.

The local interpreter handles record commands such as “Move Northstar to Won” and “Remind me to call Layers tomorrow”. Form values, record commands, filters, selections, note drafts, matching IDs and the record undo stack stay in browser memory. The current layout, stage labels, field definitions, roles, formulas, rates and prompt history for design changes can be saved. Sharing captures only the validated design. Use sample data and keep sensitive information out of creative prompts, labels and formulas. Unrecognized design prompts can go to a provider.

## Task workspace

Open [Night Market](https://www.rafeed.dev/fluid/demo/tasks) or enter “Try the task demo”. Add a task, select its due day and mark it complete. Type “Show team workload” and apply the preview. Select your bar to see your tasks. Click the title of the task to reassign it and watch both counts change. Try “Chart tasks by day”, “Switch to calendar view”, “Show one task at a time” and “Make it easier to read”. The board, chart, list, calendar and focus view use the same task records. Cancel a preview to keep the current layout. These commands run locally.

Ask for “Add time estimates”. Enter 2.5 hours on a task, then try “Chart hours by person” and “Group tasks by person”. Reassign the task and mark it complete. The totals and its position update. “Track story points” and “Add a cost field to each task” switch the field. Each measure has its own private values. “Hide costs” removes the field and returns the chart to task counts. Reopening the field during the same session restores your numbers.

Ask for “Add a priority field”, choose High and try “Group tasks by priority” or “Chart tasks by priority”. Six custom fields can coexist on a board. Dropdowns and checkboxes can drive groups and charts. All field types can control ordering. “Add an Area dropdown with Stage, Food and Lights”, “Add a checkbox called Approved”, “Add a number field called Crates”, “Add a notes field”, “Add due dates” and “Add a due time” are local examples. Try “Sort by Crates descending”, “Clear sort” or “Remove the Area field”. Each new field gets a fresh ID. Reusing a removed name creates a blank field.

The workspace understands a few task commands directly. Try “Add a task called Buy ice due Friday”, “Assign Buy ice to Maya”, “Move Buy ice to Wednesday”, “Mark Buy ice done” and “Archive completed tasks”. These commands change the running app and skip design history, AI and sharing. **Undo task change** reverses the most recent command while its notice is present. Form controls remain the most reliable way to enter personal information. Other prompts may be sent to a provider.

From a control inside the app, **Ctrl K** or **⌘ K** jumps to the composer. The slash key works outside editable controls. Escape or a keyboard submission can return focus to the original task. Type “undo”, “go back” or “redo” for design history. Consecutive workspace view clicks share one undo entry. A pending model edit leaves the running workspace usable. A recent view choice takes precedence when the edited section and its fields still exist.

For more experiments choose **Fluid → Ideas → Live apps**. Start a calculation before switching keypads or change a shop's layout with items in the bag. To change just one section on a longer page, select the section and use its variant picker. Explore **Elements → Variants** to see other choices. When a section is already on the page, its alternate views come first. Select the instance first if a page has multiple copies.

History and shared links store the design, including the chosen views. The prompt log belongs to the private draft. Task edits, form answers, game progress and other activity inside the running widgets stay in the current session. A new visit or reopening a saved design starts with its original records. See [the catalog and demo guide](fluid-catalog.md) for design references and verification steps.

## Visual edits

Choose **Visual edits** to pick a section or an item on the canvas. Double-click editable text or use the text fields in the panel. Try moving a section and changing a font, spacing or alignment. The available controls follow the selection. Select several sections to change shared properties. A pin or a sketch can locate a change for the next prompt. A generated control such as a task checkbox gets its value from the running app. Use the preview to operate it.

Switch between the phone and desktop previews before applying. For a photograph, position its focal point on the face or subject and check both crops. The inspector shows the visible portion of the actual image as the canvas changes. **Apply changes** commits the staged edits together. Exit and discard to restore the original design. Private task values remain in the current session.

## Learn More

Open [**Learn More**](https://www.rafeed.dev/fluid/demo#learn) at the top right of the editor to read the full-page report in your current theme. Scroll from the interactive CRM example through the timings, architecture, builder comparison, screenshots, AI models and costs. Use the table of contents to jump to any section. Press Escape to return to the same canvas. The [evaluation guide](fluid-evaluation.md) includes the exact prompts, linked captures and an offline way to check the measurements.

The [North Loop example](https://www.rafeed.dev/fluid/demo/club) uses a separate generation of the cycling brief. Bookmark Park Loop, expand an answer, then use the two suggested commands. Inspect the five bars, pin a bin, try the table and return to the rides. The example demonstrates which state belongs to the visitor and which belongs to the design. Opening it does not generate a new page or spend credits.

## A quick tour

1. For an instant page, open **Themes** in Explore and search for `piano afterglow`. Choose **Vaporwave**, press Enter and try the beat sequencer and piano. On a blank canvas each of the 200 cards starts a working example. Choosing a theme again keeps your content. Use **New design** to return to the blank canvas.
2. Try “Give me a ’90s college radio fan site with show artwork and a guestbook.” Try the three swatches above the prompt. All three share the same content and cost one generation.
3. Start writing in the guestbook. Use the phone and tablet buttons on desktop. The actual canvas changes width, so the unfinished message survives. Removing the section and using Undo can also recover a contact form or guestbook in the same editor session. A new form starts empty. Minimize the composer to interact with the page.
4. Pick a section with the pointer or the keyboard selector. Type “Make it navy”. Try “Right-align the hero on desktop and center it on mobile” or “Use automatic alignment”.
5. With a section selected, try **Edit text** or click a heading to rewrite it. Move the section, duplicate it or remove it. The controls protect required parts and links. You can also type “Move the gallery up”, “Change the headline to Sound check” or “Make the text bigger”.
6. Explore **Images**. Set the placement, pick a photo and send the prompt. A second gallery has its own destination. The 430 photos and 14 illustrations ship with the site. There are no uploads or external image lookups.
7. Try “Add a product grid, then add a coupon”. Put an item in the bag, reveal the code and apply it. A single coupon with a simple percentage offer can change one bag. On a cinema page a single seat selector updates its companion ticket. These are local previews.
8. Select a change summary to jump to the section. Hold **Undo** with the pointer or Space to compare with the previous design. Releasing the button brings back your work. Use **Undo** or **Redo** to revisit up to 20 changes while editing. The keyboard shortcuts are Cmd/Ctrl + Z and Cmd/Ctrl + Shift + Z when the prompt is empty. Standard undo inside a generated form stays with that field.
9. Try **Four on the floor** in Explore. Start a beat, tap a white or black piano key, then use the letter shortcuts while the piano has focus. Hold several keys together to play a chord.
10. Select the usage message for the breakdown or reopen it from **History**. Share a snapshot, edit the draft and open the first link in a second browser to check its independence.

## Run locally

Use Node 24 from `.nvmrc`. Run `npm ci` and `npm run dev` at the repository root. No provider accounts are needed for the examples.

| Mode | Configuration | Storage |
| --- | --- | --- |
| Offline | `FLUID_OFFLINE=1` forces deterministic examples and direct edits on localhost. This is also the default with no configured generation service. | Local SQLite in `.next/fluid-local.sqlite` |
| Local AI | Set `CHATGPT_API_KEY` or `CLAUDE_API_KEY` in the root `.env.local`. `JEV_API_KEY` enables bounded style selection. | The same local SQLite file |
| Hosted | Vercel gets `FLUID_WORKER_URL` and `FLUID_WORKER_KEY` on the server. The Worker gets the matching relay key, the three provider secrets and a D1 binding called `DB`. | D1 attached to that Worker |

Localhost uses HTTP. Hosted requests require HTTPS and the configured relay. The relay takes precedence if configured locally, except during forced offline runs. Keep values in ignored files or the host's secret store. Do not prefix them with `NEXT_PUBLIC_`. Deployments without a relay fail closed. A local rebuild can remove local test links. Browser drafts survive on the same origin unless site data is cleared or evicted.

## What is saved

- IndexedDB stores the latest design per creation, ordered prompts and actions, receipts, revision and last target. Undo points stay in memory until a reload or design switch. A conditional write detects competing tabs. If saving fails, the current design stays open with a retry action and sharing is disabled.
- When a session has private work, changing designs or starting over asks for confirmation. The browser can warn before a reload. Opening the current revision again leaves the running app intact. The same tab can offer **Continue** on the empty canvas after a reload. Session storage keeps a draft ID only. Continuing restores the saved layout, fields and prompt history. It cannot recover unsaved values from the previous session.
- `/fluid` starts empty each time. `/fluid/s/<id>` fetches a fixed design with **Remix** collapsed. The first successful edit starts a separate draft with its own history. Clicking a workspace view or chart in a seed changes only the current session. A remix can start from that view. Widget input stays in memory. Forms, guestbooks, polls, checkout and bookings make no external submissions.
- **Share** reuses the link for the same saved revision. A separate link can be created explicitly. A pending publication persists the new ID and a private removal key locally before sending the design and a hash. A lost reply can be retried with that ID.
- **Remove local draft** leaves published links and management entries intact. **Delete shared link** clears its stored design and keeps a deletion record. Existing remixes stay independent. Seeds have no application expiry. Vercel preview access, URL retention and availability still apply.
- **Back up delete key** copies a private credential for one link. Anyone holding it can delete that snapshot. Keep it separate from the public URL. Use **History → Use a delete key** to review and revoke from another browser. Clearing storage discards local history and unbacked keys. Each host has its own local history.
- History counts typed prompts separately from editor actions. Shared entries include a revision, a short link suffix, a color sample and the previous action when available. Opening History checks saved links. A confirmed 404 marks a published link as deleted elsewhere. Temporary errors leave its controls intact.
- A direct edit normally stays in the browser. For a server edit the browser sends the current prompt, target, design, a random request ID and a per-request recovery key. Inference gets a relevant catalog subset and a compact view of the page. Previous prompts, deletion credentials and visitor-entered widget state stay out of generation. Visible site content is included in a shared design. Never enter private material that should not appear there.

### Recovering a reply

If sending fails after submission, retry the unchanged prompt in the same open editor. The browser keeps the request ID and recovery key in memory. A completed generated reply can be recovered for up to five minutes from the original request. The service can recompute a direct edit. A busy request may need a short wait. An unavailable reply produces a warning before another generation can be started. Reloading the page loses the key.

The service uses [Web Crypto in Workers](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/) with AES-GCM, a fresh [random IV](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams) and the request ID, prompt, target and input design as authenticated data. Only the ciphertext, IV, ID and timestamp go into `edit_replies`. Expired replies cannot be recovered and are pruned on a subsequent write or cleanup. This cache is separate from shared designs and usage records.

## Implementation

`app/fluid` contains the editor and viewer. The top-level routes prerender with the portfolio’s security policy. A same-origin Next.js handler under `app/api/fluid` sets a signed anonymous cookie on mutations and forwards only the accepted request body, derived session ID and private relay authorization. The Worker rejects direct browser traffic. Server edits and link operations each use a Vercel function invocation. The portfolio has no dependency on the Worker.

| Request under `/api/fluid` | Behavior |
| --- | --- |
| `POST /edit` | Resolve direct commands or reserve a model request, validate the candidate and return the design, focus and receipt. |
| `POST /seeds` | Save a validated fixed design. Identical retries are safe. A changed design requires a new ID. |
| `GET /seeds/<id>` or `HEAD` | Return only the design or check availability with no response body. Deleted or missing links return 404. A temporary problem leaves a retry action. |
| `DELETE /seeds/<id>` | Require the private token in the body and clear the snapshot. Repeating the same authenticated removal is safe. |

`lib/fluid/design.ts` owns the strict v1 format. `lib/fluid/catalog.ts` provides defaults. `components/fluid/Canvas.tsx` constructs the json-render tree from stable IDs and a closed registry. All markup, URLs, state changes and handlers come from reviewed code. Model output can select local assets, settings and actions. For example, a button can open a dialog, reveal plain text or jump to a validated section. Untrusted strings render as text. Unknown programs, settings, targets and invalid asset references cannot execute.

### How the catalog works

- `lib/fluid/elements.ts`, `presets.ts` and `sets/` add 274 components to the original 27. The renderer loads 20 widget groups on demand. Shared controls live in `components/fluid/extra` and `components/fluid/sets`. Page data is limited to 32 sections and 72,000 serialized bytes. Additional restrictions for links, typed values and individual settings are in `design.ts`.
- [Relay's controller](../components/fluid/sales/controller.tsx) owns the sample book, drafts, filters and history. [Metrics](../lib/fluid/sales/metrics.ts) derives totals and drill-downs in integer cents. [Formulas](../lib/fluid/sales/formulas.ts) uses a restricted set of operations. [The sales schema](../lib/fluid/sales/schema.ts) validates saved settings and stable field keys. The model can request the same configuration changes through the local command interpreter. It has no record interface.
- `directions.ts`, `editions.ts` and `compositions.ts` provide 200 themes, 75 cover compositions, 19 patterns and 33 type choices. `palettes.ts` provides 48 color combinations in eight families. The model can supply custom colors, type, sizes and geometry. `colors.ts` resolves readable foreground, button, muted and focus colors. The v1 regression test locks the existing default values, so new art directions should receive fresh IDs.
- `examples.ts` and `showcase.ts` pair each direction with a subject, copy, media and working controls. `aliases.ts` connects names in the prompt and in the catalog. `sections.ts` handles section order, duplication, removal and text editing. `Changes.tsx` compares consecutive designs to generate the jump links.
- `server/brief.ts` and `server/compose.ts` use the subject and named controls to select a compact list of components, art and styles. Photo candidates use subject cues and the manifest’s tags and descriptions. Stable instructions come first for model caching. A per-creation variation changes the opening structure, style suggestions and palette where the brief allows it. A subject such as streetwear can draw from several directions. A request for the Streetwear theme selects it explicitly. The identifier stays out of provider prompts. `server/looks.ts` returns two more theme objects with each new page. A new look never duplicates the site's content in the provider request.
- `alignment.ts` resolves desktop and narrow positions for each part. Explicit section and page choices override automatic placement. In model edits, `align=auto` on a section clears the override, as does `mobilealign=auto` at either level. CSS uses the available width of the canvas, main column and inner section. Long display words are measured again when fonts load. The actual DOM stays mounted when switching among full width, 768 px and 390 px previews. Native [view transitions](https://developer.mozilla.org/en-US/docs/Web/API/Document/startViewTransition) only run when supported and motion is allowed.
- Start from the [container query guide](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries) and test [reflow at 320 CSS pixels](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), [focus visibility](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) and [minimum target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). Check a narrow section inside a wide canvas as well as an actual small viewport. Dialog positioning uses the [visual viewport](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport) to keep focus visible when an on-screen keyboard covers the lower part of a mobile page.

To add a component, update the schema, catalog, direct commands, completions, shortlist, renderer, styles and tests together. Preserve v1 defaults, the [versioned asset manifest](fluid-assets.md) and compatible renderers for shared snapshots. The Night Dial fixture captures the original preview format. A snapshot fixes design data. It does not archive the JavaScript bundle, so compatible rendering fixes can change details of older pages.

Precise edits bypass inference. The editor lazily loads the same direct command interpreter as the server. Completions, preview, confirmed section edits and changes to local examples need no model calls. If the quick command bundle fails to load, the server can still apply commands. If a visitor adds a creative brief to a starter, the server can plan from that example. Claude and OpenAI use the same structured operations. Routing starts with measured timings and costs, then factors in successful edits, latency, spend and remaining allocation for the task. Jev can pick a style on an existing page. A transient failure can try one alternative. A refusal stops. A missing capability can resolve to an available one with an explanation, such as a slider for 3D rotation.

### Updating the gallery

Keep the v1 originals in place. To generate responsive photos, run the first command below. To regenerate the Explore cards, run the second with the latest local build serving `/fluid` in a separate terminal. Chromium captures the actual components. The generator supplies a local design fixture and makes no model calls.

```bash
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fluid-photos.mts
FLUID_LOCAL=http://127.0.0.1:3000 node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/fluid-previews.mts
```

The default output is `public/fluid/previews`. Use `FLUID_SHEETS` to inspect a separate directory first. A complete run updates 129 WebP sheets and an ordering digest covering 301 components, 907 non-hero views, 200 themes, 75 covers, 13 live examples and 12 CRM workflow and style cards. Regenerate after changing the catalog order or the rendered appearance.

## Metering

Each edit returns a receipt. Direct edits and unchanged gallery examples are free. If an AI model supplies an invalid first-page plan with proposed additions, Fluid discards it and builds the closest local starter from the request. The status explains the substitution. The failed model attempt remains on the receipt. This recovery makes no extra inference and never replaces a draft, a seed or a refusal. For an AI request each reported attempt includes the model, success, elapsed milliseconds, input, output, cache details and estimated USD stored in integer nanodollars. Cache counts are subsets of input. Reasoning tokens belong to output. Earlier attempts and measured failures remain visible, including a failed generation followed by a successful edit. A disconnect can leave costs visible only in the server report.

| Provider | Input | Output | Cache read | Standard write | Extended write |
| --- | ---: | ---: | ---: | ---: | ---: |
| [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) | $0.10 | $0.50 | $0.01 | $0.125 | $0.25 |
| [Claude Haiku 5.5](https://platform.claude.com/docs/en/about-claude/pricing) | $0.10 | $0.50 | $0.01 | $0.125 | $0.20 |
| [Jev](https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost) | $0.042 | Free | — | — | — |

These are standard USD prices per million tokens checked December 16, 2026. See [OpenAI cache accounting](https://developers.openai.com/api/docs/guides/prompt-caching). Keep the model IDs in `providers.ts`, standard and long-context prices in `meter.ts` and grant dates in `storage.ts` aligned with the provider accounts. Account invoices, discounts, other workloads, evaluation scripts and the separate code review are outside this estimate.

The visitor allowance is 25 AI prompts per UTC day per anonymous browser session. A measured failure consumes a slot. Local commands, restores, sharing and widget interactions do not. The cookie is an approximate visitor identifier. Monthly reservations remain shared across visitors. Unknown usage stays unknown and a timeout can retain its reservation. [Worker background execution](https://developers.cloudflare.com/workers/runtime-apis/context/#waituntil) gives settlement time after disconnects but cannot guarantee completion.

Use the aggregate report for calls, open reservations, unmeasured attempts, tokens and cost grouped by model, task and credit cycle. It reads counts only. Older calls have no usage samples. Queries and receipts omit visitor prompts and removal keys.

```bash
worker/node_modules/.bin/cf --profile fluid-preview d1 query "$FLUID_D1_ID" --sql "$(cat scripts/fluid-usage.sql)"
```

## Checks

See the [Claude Code review and fixes](fluid-cli-review.md) and [earlier review checklist](fluid-audit.md) for additional regression scenarios.

Run `npm run test:dependencies`, `npm run test:fluid`, `npm run lint`, `npm run typecheck`, `npm audit --audit-level=moderate` and `npm run test:ui`. The browser suite builds the site and owns port 3035. Install Chromium once with `npx playwright install chromium`. Routine tests make no AI calls.

For a complete catalog check, serve the current production build on localhost and run the following. The runner intercepts edits in a disposable browser. It checks the rendered component and variant, control size, horizontal overflow and unintended breaks inside words at six viewport widths. Add a space-separated list of groups after `--` to narrow the run, for example `-- lab sound covers`.

```bash
FLUID_LOCAL=http://127.0.0.1:3000 FLUID_AXE=1 npm run test:fluid:catalog
FLUID_LOCAL=http://127.0.0.1:3000 FLUID_ENGINE=firefox npm run test:fluid:catalog
FLUID_LOCAL=http://127.0.0.1:3000 FLUID_ENGINE=webkit npm run test:fluid:catalog
FLUID_LOCAL=http://127.0.0.1:3000 npm run test:fluid:catalog -- controls
```

With `FLUID_AXE=1`, the runner checks [visible labels against accessible names](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html) and [pointer target size and spacing](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) on the canvas at each width. At 1440px it scans the whole page with the WCAG 2.0, 2.1 and 2.2 A and AA rules available in axe. The interaction suite also checks controls after a change, such as a [toggle button](https://www.w3.org/WAI/ARIA/apg/patterns/button/) for saving an event. Automated scans help catch regressions. Keyboard use, touch, contrast over artwork and the result of each action also need hands-on testing.

The `controls` check starts in each view with an editable field, changes a representative value using Playwright, switches through the other views, changes the theme and viewport width, then returns to the original view. It compares the actual visible value. Set `FLUID_ENGINE=firefox` or `FLUID_ENGINE=webkit` to repeat it in those engines. Button-driven tools, the local app demos and shared snapshots have separate behavioral tests in `sections/FluidAdaptive.test.ts`.

Follow [the evaluation guide](fluid-evaluation.md#reproducing-the-checks) for the provider matrix, paired caching experiment, phrase tests, browser comparisons and cost ledger. They run offline by default. The older `scripts/fluid-eval.mts` is a separate exploratory tool for inspecting individual responses. It accepts `--live` with provider credentials or `--replay` with previously captured responses under `output/fluid/eval`. Use `ONLY`, `CASES` and `OUT` to limit the run and choose an output folder.

## Preview deployment

The existing portfolio uses Vercel. Use `FLUID_PREVIEW_VERSION=canvas` for the `fluid-canvas-preview` Worker. The previous builds use `atlas` for `fluid-atlas-preview`, `expanded` for `fluid-expanded-preview` and no version for `fluid-preview`. Each has its own relay key. They share the existing preview-only D1 database `fluid-preview` and its usage history. No bucket, Supabase project, custom DNS route or upload service is required.

1. Install the root dependencies and run `npm ci --prefix worker --ignore-scripts`. The service pins the `cf` CLI locally. Confirm the target account with `worker/node_modules/.bin/cf --profile fluid-preview auth whoami`. Set `CLOUDFLARE_ACCOUNT_ID` for that account and `FLUID_D1_ID` to the ID of the existing preview database.
2. For a new or existing preview database, the canonical schema is `initSQL` in `lib/fluid/server/storage.ts`. Initialize each statement once with the CLI. The statements are idempotent. Keep deletion records across deploys. Apply the additions before changing Worker traffic. These include `usage_samples`, `open_attempts`, `edit_replies`, `by_request` and `reply_cleanup`. Verify them against `sqlite_master` before testing recovery.
3. Make a short-lived, owner-only JSON secrets file outside the checkout containing just the four Worker secret names from the table above and their values. Use a random 32-byte relay key encoded as hex. Set `FLUID_SECRETS_FILE` to the absolute file path. Confirm the preview binding during the dry run.

```bash
export FLUID_PREVIEW_VERSION=canvas
npm run build --prefix worker
npm audit --prefix worker --audit-level=moderate
(
  cd worker
  ./node_modules/.bin/cf --profile fluid-preview deploy --prebuilt --no-provision --secrets-file "$FLUID_SECRETS_FILE" --dry-run
  ./node_modules/.bin/cf --profile fluid-preview deploy --prebuilt --no-provision --secrets-file "$FLUID_SECRETS_FILE"
)
```

4. Remove the temporary secrets file securely after use. Set `FLUID_WORKER_URL` to the HTTPS workers.dev origin with no trailing slash. Export it and the same `FLUID_WORKER_KEY` from a protected local source. Verify the linked project is `personal-site`. Deploy just this preview with `vercel deploy --environment preview --env FLUID_WORKER_KEY --env FLUID_WORKER_URL`. Use the environment variable names on the command line, keeping the values out of shell history. The provider keys belong only on the Worker for hosted operation.
5. Test the deployment in two independent authorized browser profiles. Generate a page, publish it, change the original and share again. In the other profile, reopen the first link and edit a copy. Delete the first link from the owner profile. Confirm a fresh request returns 404, the second link works and the visitor’s copy can be restored.

For a new preview database, this command emits the SQL statements for review. Run `worker/node_modules/.bin/cf --profile fluid-preview d1 query "$FLUID_D1_ID" --sql "$statement" --dry-run` for each statement, check the binding, then run it again without `--dry-run`.

```bash
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --input-type=module -e '
  import { initSQL } from "./lib/fluid/server/storage.ts"
  for (const statement of initSQL) console.log(statement.replace(/\s+/g, " "))
'
```

## Release and recovery

The production release uses a Worker and D1 database both named `fluid-production`. The Cloudflare profile selects a login. It does not select a deployment target. Before building, check the account, look up the database by its exact name with `cf d1 list`, then verify the schema with the procedure above. Keep the production secret stable across releases so the site can recognize returning visitors.

```bash
unset FLUID_PREVIEW_VERSION
export FLUID_TARGET=production
export FLUID_D1_ID="<verified production database UUID>"
npm run build --prefix worker
(
  cd worker
  ./node_modules/.bin/cf --profile fluid-preview deploy --prebuilt --no-provision --secrets-file "$FLUID_SECRETS_FILE" --dry-run
)
```

Check the compiled name, database name and UUID against the live account. The secret file has the four Worker bindings described above. After checking the plan, deploy the same artifact without `--dry-run` and remove the temporary file. Verify the active version, secret binding names, and an authorized lookup against D1. Keep the relay URL and relay key in the Vercel project's Production environment only. A deployment from `main` picks up those values. Test a fresh visitor, saved state, a share opened by a different visitor and its revocation. Confirm that the site's actual `X-Fluid-Revision` matches the production commit before timing the public build.

For a release benchmark set `FLUID_COMPARE_URL=https://www.rafeed.dev` and `FLUID_COMPARE_REVISION` to the deployed 40-character SHA. Run `npm run eval:fluid:adaptive` and `npm run eval:fluid:requests` with separate empty `OUT` directories. Both refuse third-party and API requests. Use the explicit capture commands in [the evaluation guide](fluid-evaluation.md) for the model-backed comparisons. Publish the measured revision with the results. A later evidence-only release must preserve the measured editor, generator and Worker.

A Vercel preview with deployment protection still requires preview access, including for people opening a seed. A preview is independent of the production domain. Shared links have no built-in expiry and require the corresponding host, database, renderer and assets to stay available.

Record the source revision, Vercel deployment and Cloudflare Worker version together. For a rollback, switch traffic to compatible code versions and leave D1 in place. Never restore a database backup over newer deletion records. Test a known active link and a deleted link after changing traffic. A breaking format change must keep a reader for old versions. Recheck both the canonical portfolio and `/fluid` when production is released.
