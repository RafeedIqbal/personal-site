# Fluid in Claude Code

## December 16, 2026 · Learn More and Relay walkthrough

A follow-up review ran in the signed-in Claude Code CLI with `claude-fable-5-2` at maximum effort. It exercised the local app with Playwright and reviewed the code. The reviewer checked seven tools, all 21 timed captures, five screen sizes, links, keyboard controls and a $91,000 deal that yielded $7,280 commission. Development continued during the review, so we retested the findings on the resulting build.

The report now pairs the account plan with the mode used in each run, explains gaps between timing checks, and links tool names directly to screenshots. The zoomed viewer supports arrow-key panning. The tour handles a prior commission rule, a fresh example in another tab and repeated Undo and Redo. The editor and its CRM no longer compete for one view transition name.

The CLI reported 30 uncached input tokens, 1,144,578 cache reads, 149,228 cache writes and 54,662 output tokens. Its $4.803284 list-price equivalent belongs to development and is excluded from the Fluid app’s study costs.

## December 15–16, 2026 · Editor, output quality and measurement

Ten further sessions used the signed-in Claude Code CLI with `claude-fable-5-2` and maximum effort. The hands-on sessions could read the checkout, run checks and interact with the local production app. The wording sessions supplied two sets of synthetic requests. One earlier attempt encountered a network interruption before an answer or usage receipt arrived. No other model took over. The Claude Artifacts comparison in the [public evaluation](fluid-evaluation.md) used the web product separately.

### What changed after the reviews

| Area | Observation and follow-up |
| --- | --- |
| Widget behavior | A row could inherit another row’s value after an edit. Stable record keys now connect the control to its source. The catalog runner exercises real input changes, view switches, size changes and a return to the original control. Focus recovery and keyboard activation have separate tests. |
| Generated pages | The review found missing requested sections, poorly framed photos, labels with weak contrast and mismatches between a section’s content and alignment. The planner now considers the requested sections, photo tags, placement and palette before rendering. The inspector can adjust a photo’s focal point and preview the crop. The first timed North Loop screenshot still shows the original framing error. |
| Visual editing | Stopping a request sometimes started it again. A repeated caption could target another card. The selection panel now handles cancellation, field identity, keyboard selection, draft changes and private notes. Tests cover composing a change on a narrow display, undoing it as one action and resuming the running app. |
| Measurement | Two unusually fast edits used familiar wording. We published a retest plus an independent set of 20 requests, kept the original timings and disclosed overlapping runs and limited observation times. A full-screen screenshot now handles Escape separately from the report. |
| Live demo | A final check used over 150 scripted actions across desktop and emulated phone sessions. The fixes preserve a selected event through layout changes, retain the hero’s destinations as sections are added, combine a typed search with task filters, and keep the demo address for ordinary in-app actions. |
| Color and small screens | A light/dark round trip used to replace parts of the design. It now keeps the original style and private state. Phone controls take less space and a new chart scrolls into view above them. Chart drafts, selected bins, tables and filters survive removing and restoring their sections. Tests cover the 320-pixel layout and all report tables. |

These reviews ran against builds under development. The [browser and catalog checks](fluid.md#checks) cover the subsequent fixes. A repeated automated interaction can expose a regression. It cannot guarantee every possible generated combination, date, device or aesthetic judgment.

### Additional Claude Code usage

The CLI separates uncached input, cache reads, cache writes and output. The final column is its list-price equivalent, rounded to six places. The subscription’s actual cost is outside the Fluid usage ledger.

| Session | Uncached input | Cache reads | Cache writes | Output | List-price equivalent |
| --- | ---: | ---: | ---: | ---: | ---: |
| Component behavior | 2,702 | 29,867,826 | 539,592 | 243,582 | $24.360137 |
| Design samples | 132 | 13,291,775 | 349,825 | 125,595 | $13.280411 |
| Visual editor | 136 | 12,946,610 | 292,107 | 134,011 | $12.624562 |
| Benchmark review | 3,286 | 17,480,338 | 500,268 | 179,764 | $18.697392 |
| First wording set | 4 | 36,996 | 28,033 | 18,080 | $1.179159 |
| Fresh wording set | 4 | 38,419 | 41,166 | 35,111 | $2.070812 |
| Follow-up interaction review | 8,035 | 15,451,120 | 437,951 | 136,675 | $15.625786 |
| Photo and layout review | 98 | 6,354,107 | 251,795 | 59,227 | $7.669405 |
| Relay CRM review | 4,914 | 20,132,311 | 594,277 | 202,195 | $21.656336 |
| Final hands-on Relay review | 4,334 | 35,147,291 | 682,081 | 198,500 | $25.916796 |

### Photo direction and adaptive workflows

The photo review compared the cycling example to the benchmark captures, exercised 75 openings and inspected desktop and phone layouts. We reserved decorative masks for deliberate requests, restyled the ride schedule and FAQ, corrected the hierarchy on side-by-side openings, and added an [original cycling scene](fluid-assets.md#generated-cycling-image). The later North Loop example is separate from the timed run.

The CRM review used a local build and inspected the evolving source separately. It found KPI clicks changing the dashboard, competing undo paths, overwritten table layouts, misleading date filters and record commands being interpreted as design edits. Subsequent changes gave KPI cards their own drill-downs, separated charts, added one chronological undo history, kept wide tables scrollable, made the gallery workspace-aware, and kept record commands in the browser. The production browser suite exercises these cases, including local midnight, stale forms, changing stages, a filtered export and switching jobs with a draft in progress. The reviewer did not certify the subsequent changes.

### Final hands-on review and follow-up

Claude Code tested an earlier production build across desktop, tablet and phone sizes. It exercised ambiguous commands, repeated undo, saved views, privacy boundaries and eight workspace styles. Its most consequential findings were silent changes to the wrong numeric field and an oversized navigation band above short results. The fixes now ask what a bare number means, distinguish probability from dollars, require a won or lost outcome and keep navigation at its content height.

Further fixes cover undoing compound filters, switching roles after a drill-down, using a suggestion directly, resuming a saved layout with fresh records, asking about deals by rep and region, and highlighting custom numeric fields. On phones the first task fits above the prompt. Wide tables page by whole fields and keep the company name visible. Ambiguous or bulk assignments have a review step. These behaviors have independent [browser tests](../sections/FluidSales.test.ts) and [unit tests](../lib/fluid/sales.test.ts). The final implementation and verification followed the CLI review.

We replayed the CLI review’s five groups of requests in Chromium after the changes. The 354 submissions included 310 distinct phrases. Of those submissions, 331 completed locally and 23 returned guidance on unsupported, private or invalid requests. None tried to call the model. This checks routing. For example, renaming the app with “Call it Pipeline HQ” used to trigger the warning about placing phone calls. The separate [43 request checks](fluid-evaluation.md#does-the-workspace-understand-everyday-requests) verify specific values, controls and messages. Both sets informed development.

## December 15, 2026 · Expanded catalog and live software demo

Two sessions used the installed Claude Code CLI, the signed-in subscription and `claude-fable-5-2` with maximum effort. Both could inspect this checkout and run local shell and browser tests. The design-generation API did not run either review. Both sessions reported zero tool permission denials and the same model throughout.

The implementation pass contributed sixteen Lab tools and sixteen Sound tools, each with three views. The second pass evaluated a production build of Fluid during development. It exercised the running task demo in Chromium, WebKit and Firefox, mocked slow edits, looked for private markers in storage and requests, sampled 292 standalone components, compared all themes on the same content and compared the view and cover previews. Its browser results describe that build. The checks below target the changes made afterwards.

| Observation | Change and repeatable check |
| --- | --- |
| New design and reopening a live draft could clear private work | Enter a task, open the same revision, then start a new design. The first action keeps the app running. The second offers a choice before leaving. A reload can offer Continue for the saved design. |
| Workspace controls stopped responding during a model call | Delay an edit response, switch views and filter to Mine. The view changes immediately. The returned edit keeps recent choices that still apply. Changing views repeatedly shares an undo entry. |
| A rename or reorder could attach a completion, estimate or quantity to the wrong record | Public source rows have section-local IDs. Change text in the inspector or reorder and rename rows in a generated edit. Confirm the private values follow the identified row. Ambiguous source mappings fail validation. |
| Reaching the prompt from an app took many tab stops | Use Ctrl K or ⌘ K, then Escape. Focus returns to the same control when available. Typed undo and redo also work. |
| Common phrases required a model, and an offline miss could replace the theme | Try “Show one task at a time”, “Add a priority field”, “Add a chart” and “Group tasks by priority”. An unrecognized offline edit leaves the design unchanged. |
| The demo moved during startup and its controls obscured short screens | The presentation route renders the first workspace with its heading. On a 320 by 568 touch viewport, the first task and the chart preview clear the prompt. Cancel returns to the original position. |
| Several views were hard to distinguish at thumbnail size | Numbered navigation tracks the current section. The checklist shows progress. A ribbon can be dismissed. Button previews capture their distinct actions. Changing the filmstrip layout keeps the current frame. |
| The keyboard could shrink below a comfortable target | Check the scale explorer at 240 and 320 pixels. Labeled note pads replace overlapping keys when the inner width is under 225 pixels. The same focus and notes survive the change. |
| Firefox and WebKit reported closing an audio context while it was resuming | The engine checks its state and handles the pending operation on teardown. The browser test starts an instrument, changes its view, then leaves and verifies exactly one context opened and closed. |

The instruments were checked with audio graph and signal measurements in local browsers. The drawing tests include narrow viewports and reduced motion. Real phones, on-screen keyboards and screen reader hardware still need hands-on review. Browser automation cannot establish subjective sound quality or replace an accessibility review by people using assistive technology.

### Claude Code usage

The following figures come from the CLI result metadata, with cache reads and writes separated from input. The dollar amounts are list-price equivalents from the CLI. They are separate from Fluid's provider receipts and do not establish any additional subscription charge.

| Session | Uncached input | Cache reads | Cache writes | Output | List-price equivalent |
| --- | ---: | ---: | ---: | ---: | ---: |
| Lab and Sound implementation | 11,041 | 75,948,974 | 1,932,295 | 1,145,184 | $91.835853 |
| Independent application review | 36 | 3,144,710 | 314,735 | 169,755 | $12.455190 |

See [the demo walkthrough](fluid-catalog.md) and [how to run the checks](fluid.md#checks). The earlier review below covered the smaller catalog and a separate preview.

## Previous preview review

The installed Claude Code CLI ran Fable 5.2 at maximum effort with the signed-in Max account. The review had the working checkout, a shell, local Playwright browsers and authorized access to the Vercel preview. Claude wrote its own review scripts, inspected screenshots and used the site directly. The complete run reported zero tool denials.

### Scope

The first tested build was `27caca6`. Further edits already in the working tree were outside that build. Claude used Chromium, Firefox and WebKit locally and on the preview, including an emulated phone locally. It tested all 108 components, the original 12 prompt ideas, 320–1440 px reflow, keyboard navigation, local sharing and deletion, recovery and the offline request allowance. The baseline suites passed 42 unit tests, 9 dependency checks and 44 browser tests.

Its hosted session exercised 48 direct commands plus a single AI generation for a repair night market. The generation used GPT-6 Luna, 2,173 input tokens and 990 output tokens, with a reported estimate of $0.00076655. This is Fluid's generation receipt. Claude Code's own session usage is separate. The review did not cover real phones, physical keyboards on mobile, assistive technology users or every remote provider failure.

### Changes made after the review

| Finding | Change | How to check |
| --- | --- | --- |
| Ten pagers and steppers wrapped on wide and narrow pages | Size the buttons relative to the available container width, including inside a shrink-to-fit group. | Compare the two button positions for all ten widgets across four widths. |
| The repair market received abstract art | Combine the subject cues with matches from image tags and descriptions. | Check the shortlist for tools, neon signs and candles. A model can still choose among the candidates. |
| Losing a completed reply could lead to a second generation | Retry with a request ID and temporary key. Recover the authenticated, encrypted answer for up to five minutes. Recompute direct replies locally. | Drop a completed reply and resend. Check one saved prompt and its original receipt. Reject a changed request or key. |
| Empty contact panels left a blank column | Position the form under its heading while the entries list is empty. | Test a right-aligned form with no entries. |
| Reviews shrank inside equal columns | Limit the automatic quotation margins to the intended layout. | Compare each card width to its actual track. |
| Seat selections ran into the disclaimer | Place the preview notice on its own line. | Select seats and check the text positions and companion ticket. |
| Color-locked looks appeared identical | Give each choice a type specimen in its heading font plus a name on hover or focus. | Keep the palette fixed and switch between all three looks. |
| Shared versions were easy to confuse | Show the revision, colors, link suffix and available change description. Check for a confirmed 404 when opening History. | Share two versions, revoke one in a second browser and check the first browser. |
| The image picker requested full page pictures | Supply local WebP sources at three sizes and size picker thumbnails separately. | Measure a fresh picker at 1440 px and at 390 px with a 3× display. |
| Slash opened on the close button | Put keyboard focus in the search field. | Type a slash and immediately search. |
| Mid-gray pages reduced contrast on plans | Compute foreground contrast against the actual plan surface. | Use #777777 for the page and run contrast checks. |
| A read-only seed visit created a visitor cookie | Set visitor cookies on mutations. | Check response headers for GET and HEAD from a new profile. |
| History counted editor actions as typed prompts | Count typed prompts and actions separately. | Edit, duplicate, move, remove and undo after one prompt. Check the counts. |
| The City paper cover left an unused column | Place the photograph alongside the story when space allows. | Check the image and text positions at desktop and narrow widths. |
| A variable prefix limited prompt caching | Keep the shared planner rules ahead of the variable shortlist. | Compare the common prefix across briefs. Provider cache reads and savings vary. |
| Simple commands took a network round trip | Run direct edits in a lazy browser module. Preview highlighted suggestions on the current canvas. | Use arrow keys to preview, Tab to fill, Escape to cancel or Enter to commit. Check for zero edit requests. |
| Ordinary rearrangements needed a new prompt | Provide section move, duplicate, remove and text controls. Recognize the corresponding commands locally. | Move and copy a gallery, edit one item in the copy, remove it and undo at 320 px. |
| It was hard to see exactly what changed | Jump from a change summary to the affected section. Hold Undo for a temporary comparison. | Compare by pointer and keyboard, then confirm the current design and unfinished form input survive. |

The last three rows implement the three feature proposals. The [editor guide](fluid.md) describes the commands, retention and preview deployment. The [earlier review](fluid-audit.md) records the initial checklist and its follow-up corrections.

### Follow-up review

Claude Code returned to the checkout with the same model and effort. It tested the running build of `f794cf5`, while the fixes below were in development. It used fresh local browser profiles in Chromium, Firefox and WebKit. It used Chromium on the authenticated preview, plus WebKit for search timing. The hosted flow included a guard against any AI calls or mutations. All full flows used zero Fluid API requests. Separate offline tests covered lost replies, a visitor remix, version labels and deletion. One local test snapshot outlived its disposable browser. Its exact contents and creation time matched the test, and cleanup verified a transition from HTTP 200 to 404.

| Finding | Change | How to check |
| --- | --- | --- |
| Repeat moves lost clicks and keyboard focus during saves | Keep the section toolbar mounted with stable controls and skip the page transition for section actions. Move focus to Undo after removal. | Move a section three times at the same pointer position. Repeat from the keyboard without refocusing. |
| Inspecting one change hid the others | Keep sibling changes after a jump. Pause expiry during hover or focus. | Add a product grid and coupon together, inspect both changes and hold focus for longer than 6.5 seconds. |
| Opening Explore consumed only part of a quickly typed search | Mount search synchronously and send the full initial query to Explore. Rank exact matches ahead of related ideas, images and themes. | Type `/piano` on a fresh page, use the arrow keys, then press Escape. Repeat and press Enter to complete the component prompt. |
| Undo could fire after a cancelled hold or a slide off the button | Track which pointer or key started the press. Cancel on an outside release, Escape or loss of capture. Keep an active pointer through WebKit focus changes. | Compare with Space, hold with the pointer after keyboard focus, then slide away or press Escape. The revision should stay unchanged. |
| A converter choice wrapped at 320 px | Reduce horizontal padding inside narrow converter sections while retaining touch height. | Check the distance, mass and temperature controls at 320 px and inside a sidebar layout. |

Additional checks cover selecting text by dragging on a picked section, keeping unfinished contact and guestbook inputs in the mounted canvas during undo, and moving search above a simulated on-screen keyboard. A new form with a reused section ID starts empty. The app keeps these inputs separate from persistent drafts, model requests and seeds. The browsers emulate small screens and touch. Real phones and screen readers were outside these checks.
