# Fluid review notes

This checklist records the first three Claude Fable 5.2 API reviews at maximum effort, before the switch to Claude Code. See the [full Claude Code review](fluid-cli-review.md) for findings from direct testing in the checkout and browsers, including gaps in this earlier checklist. The review covered Fluid’s editor, generated sites, service, tests and representative screenshots. Browser results and model receipts belong to the specific preview that was tested. Future builds should run the checks in [the Fluid guide](fluid.md).

## Editor and sharing

| What needed attention | Change and verification |
| --- | --- |
| Explore was unreachable | The Fluid wordmark, slash and an empty-field down arrow open the browser. Choosing a prompt returns focus without sending it. |
| Completions favored a small part of the library | The list interleaves edits, components, themes and color families. Exact image requests can show thumbnails. While editing, it keeps earlier clauses and omits new-site prompts. |
| Accidental edits | The editor keeps 20 undo points in memory. Undo and redo save only the resulting revision and its history entry. Draft conflict checks remain active. |
| Visibility of AI use | A per-edit receipt links to a draft breakdown. Measured failed calls are retained with the next successful edit when possible. |
| Duplicate snapshots | Sharing the same revision reopens the existing link with an option for another independent publication. |
| Lost removal controls | Back up a separate, private delete key and test it in a second context. Browser storage persistence is requested when available. |
| Shared pages opened under a large composer | The viewer starts with a single Remix control. A first edit copies the design into an independent local draft. |
| Long histories on small screens | A draft opens directly from the list. Detailed prompt history scrolls with the actions and close control still reachable. |
| Ambiguous error messages | The viewer distinguishes missing, incompatible, temporarily busy and unavailable snapshots. Generation can be stopped. A timeout keeps the prompt, ID and recovery key in the open editor. A completed response is recoverable for up to five minutes from the request if sealed storage succeeded. |
| Status messages competed with editing | Persistent status and alert regions announce updates. New input clears the old notice. Suggestions sit next to the prompt. |

The new pointer and keyboard picker targets a specific section, even if several have identical titles. A live device preview uses the existing DOM. Motion-aware transitions preserve continuity when the layout changes. The corresponding browser coverage is in [FluidStudio.test.ts](../sections/FluidStudio.test.ts) and [FluidExpansion.test.ts](../sections/FluidExpansion.test.ts).

## Generated pages

| What needed attention | Change and verification |
| --- | --- |
| Accent colors disappeared on inverted covers | Split covers use their own button foreground, accent and focus colors. |
| Decorative outlines hid keyboard focus | Focus-visible takes priority over pressed and decorative treatments. |
| Weak contrast on medium backgrounds | Contrast tests cover 66 styles, 48 palettes and explicit overrides. Input edges, secondary text and focus rings use separate colors. |
| Navigation included decorative content | Separators have no heading or tab stop. Unlabeled dividers, pictures and quotations stay out of jumps and calls to action. |
| Alignment was inconsistent | Page, section, alternating and mobile settings reach headings, actions and panel copy. The container width drives the narrow layout. Follow-up checks cover empty contact panels, review cards, newspaper layouts and seat notices. |
| Portrait artwork hid the headline | A bounded image height keeps the title in view on a centered cover. |
| Masonry looked like a uniform grid | The manifest reserves different image ratios before decoding. An explicit crop remains available. |
| Display faces looked uneven | Optical scale, relative shadows and actual font weights preserve typography across the 21 type choices. |
| Late loading of fonts and widgets | Direct commands start loading in parallel with the edit. Rendering waits briefly for the requested faces and widget groups. Other widgets load on demand. |
| Long search placeholders | A compact placeholder is paired with an accessible name. |
| Incorrect prices and currencies | Subtotals keep their currency and remain separate. Missing prices stay unknown. A percentage coupon can update the local bag. |
| Touch and motion details | Hover styling respects touch input. The wheel displays its result after landing and respects reduced motion. Chart strokes keep their weight. |

Horizontal galleries, stories, filmstrips and testimonials support native swipes, buttons and keyboard movement. Browser tests check the active slide and count. Separate geometry assertions check the alignment of paired controls in ten widgets. A seat picker and its companion ticket update together. These changes share the same motion and device-preview work as the editor.

## Generation and operations

| What needed attention | Change and verification |
| --- | --- |
| Simple commands consumed the daily AI allowance | Supported edits run in the browser. The fallback service counts direct edits separately. Tests make 40 direct requests before using the 25 AI slots. |
| Partial interpretation silently discarded clauses | Direct operations require a complete match. Supported command chains succeed as one patch or the planner receives the entire request. |
| Recoverable formatting discarded useful output | Normalize known aliases, ranges, prices, labels and placement order. Keep validation of the entire candidate. Replay recorded provider replies with `--replay`. |
| Rows had inconsistent semantics | Validate numeric fields, percentages, zones, prices, colors, dates and quiz answers. Weekly heatmaps expand into daily values. |
| Provider errors appeared as refusals | Transport and access failures can use the other provider. Explicit refusals stop. An empty patch with an explanation returns it. |
| Billed failures were invisible | Keep all measured attempts and include them in the server ledger and browser receipt. |
| Browser cookies can be reset | The existing monthly reservations guard provider spend. No new sitewide daily cap was added. Per-browser counts are approximate. |
| Interrupted requests and incomplete reports | The Worker keeps settlement alive after disconnect where possible. Cleanup closes stale reservations. The report shows open holds and unknown values explicitly. |
| Fixed seeds depended on mutable style defaults | A regression digest locks the v1 palette, type, navigation, cover and alignment defaults. Preserve the existing identifiers and add new ones. Explicitly fixing every responsive value would interfere with editing a copy. |
| Custom colors could make a page unreadable | The validator preserves a foreground-only change by adjusting the background when needed. The renderer checks derived colors for each surface. |

The service generates two additional compatible themes from the first design without additional inference. The portable removal mechanism uses a separate key so the public link never carries a deletion credential.

See [the service regression suite](../lib/fluid/audit.test.ts) for the guardrails and [the usage query](../scripts/fluid-usage.sql) for aggregate accounting.
