# Fluid in Claude Code

The installed Claude Code CLI ran Fable 5.2 at maximum effort with the signed-in Max account. The review had the working checkout, a shell, local Playwright browsers and authorized access to the Vercel preview. Claude wrote its own review scripts, inspected screenshots and used the site directly. The complete run reported zero tool denials.

## Scope

The tested build was `27caca6`. Further edits already in the working tree were outside that build. Claude used Chromium, Firefox and WebKit locally and on the preview, including an emulated phone locally. It tested all 108 components, the original 12 prompt ideas, 320–1440 px reflow, keyboard navigation, local sharing and deletion, recovery and the offline request allowance. The baseline suites passed 42 unit tests, 9 dependency checks and 44 browser tests.

Its hosted session exercised 48 direct commands plus a single AI generation for a repair night market. The generation used GPT-6 Luna, 2,173 input tokens and 990 output tokens, with a reported estimate of $0.00076655. This is Fluid's generation receipt. Claude Code's own session usage is separate. The review did not cover real phones, physical keyboards on mobile, assistive technology users or every remote provider failure.

## Changes made after the review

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
