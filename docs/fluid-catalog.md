# Fluid · Change the interface while you work

Start on [a blank canvas](http://localhost:3000/fluid) and choose **Try live demo**, or [open Relay CRM](http://localhost:3000/fluid/demo). Pick a deal, edit its amount and leave a note unfinished. Use **Switch role** and **Explore → Workspace** to see what changes and what remains. The [walkthrough](fluid.md#change-the-interface-while-you-work) includes exact steps.

| Try in Relay | What the same data can do |
| --- | --- |
| **Group deals by owner** | Move a card to reassign the deal. Switch back to a table to see the new owner. |
| **Add a stage called Negotiation at 90%** | Drag a deal into the new column, or select the stage with the keyboard. Compare the new weighted pipeline. |
| **Calculate 8% commission** | Inspect commission on every deal, then ask for **Chart commission by owner**. Lost deals pay zero. |
| **Add a number field called Seats** | Enter a seat count and ask for **Calculate Per Seat as deal value / Seats**. A missing or zero divisor has no result. |
| **Plan my day as a sales rep** | Work through overdue follow-ups. Switch to **Build my team dashboard** for the whole team. |
| **What’s my pipeline worth?** | Explore live value and weighted value by stage. Click a bar to check its records. |
| **Compare this quarter to last quarter** | Switch periods or choose a bar from either period to check the deals behind it. |
| **Add a sales rep named Sam Brown** | Assign a deal to the rep, see it on the team board, then filter by the new owner. |
| **Save this view as Weekly review** | Reopen the layout and filters from the heading while continuing with current data. Pins and team changes last until reload. |
| **Show the finance view** | See costs and profit. Adjust the sales goal, then filter the deal list from a chart. |
| **Add a histogram of deal values** | Change the bin count and select a range. The matching rows update as records change. |

For the [task planner](http://localhost:3000/fluid/demo/tasks), add a task to Night Market. Type **Show team workload** and apply the preview. Click your bar to narrow the board, then finish the task. The chart updates from the same records. Ask for **Chart tasks by day** and move the task to another day. Try **Switch to calendar view** or **Show one task at a time**. Change the theme. You should still find your task on the right day with its completion state intact.

To change a whole site, start with **Add a navbar**, **Add a sidebar** and **Add a guestbook**. Type a message in the guestbook. Ask **Make it 90s**, then **Make it more minimalist**. Both changes run locally and keep the draft. A longer request such as “Make a neighborhood site with a gig calendar and a guestbook” can use the online planner.

This is a local experiment in how software can adapt to a person. Each prompt can change a view, add a control or change the way information is presented. The person can continue the same activity. The editor starts with just a prompt and also accepts a whole single-page website brief.

### Add a capability while you work

1. Ask for **Add time estimates**. Use **Apply preview** to give every task an editable field. Enter `2.5` on the task you just added.
2. Ask for **Chart hours by person**. If the chart is already open it now measures hours. **Group tasks by person** changes the board as well. Change the owner in the task editor. The task and its hours move together.
3. Switch to **Chart costs by day**, put a cost on the task and change its due day. Ask for **Track story points**. Switch back to hours using the field selector. The original `2.5` is still there.
4. **Hide time estimates** returns the chart to counting tasks. A snapshot includes the choice of layout, grouping and active field. It excludes the values typed into these fields.

### Turn your own field into a view

1. Open the task planner and type **Add a task called Buy ice due Friday**. The new card is part of this session. **Assign Buy ice to Maya** moves its workload.
2. Choose **Add a priority field**. Preview, cancel and reapply it. Give Buy ice a high priority. Try **Group tasks by Priority** and **Chart tasks by Priority**. Change the value on the card to move it between lanes and update the chart.
3. Add another control with **Add an Area dropdown with Stage, Food and Lights**. Choose Food, then try **Sort tasks by Area**. Text, number, date and time fields also support sorting. A checkbox such as **Add a checkbox called Approved** can split the board or chart into Yes and No.
4. Move between the board and the prompt with **Ctrl K** or **⌘ K**. Type **Show my open tasks on a compact calendar** and try **Show all tasks** to bring the other owners back. **Switch to dark mode** changes the design and keeps the work in place.
5. Ask for **Make it look like a terminal**, then **Undo**. Share a snapshot and open it in another profile. That profile sees the workspace definition and starter tasks. Your new task, estimates and dropdown selections are private to the first session.

Use the fields or the exact task commands above for session data. A custom field's name and dropdown choices are design content. A creative prompt can go to a provider and the resulting design can appear in a snapshot. Keep secrets and real customer data out of prompts.

## Thirteen experiments to try

Choose **Fluid → Ideas → Live apps**, or send the opening command below. Each example and the exact edits here run without a model request. A visitor can preview a change, cancel it, or apply it. Choose a section on a longer page to change that instance.

| Start | Do something first | Change the interface |
| --- | --- | --- |
| Try the live demo | Edit a deal and keep a draft | Group deals by owner |
| Try the task demo | Add a task and change its owner | Show team workload |
| Open a writing desk | Write a paragraph | Switch to focus view |
| Open a checkout preview | Change a quantity | Switch to register view |
| Open a timesheet | Log time on a project | Switch to chart view |
| Open a light switch puzzle | Make a move | Switch to windows view |
| Open a photo darkroom | Adjust the exposure | Switch to monochrome view |
| Open a drum machine | Set a beat | Switch to lanes view |
| Open a dashboard | Pick a range | Switch to line view |
| Open a crop studio | Adjust the crop | Switch to square view |
| Open a weekly planner | Move an event | Switch to columns view |
| Open a calculator | Enter 7 × | Switch to pocket view, then finish with 6 = |
| Open a spirograph | Adjust the gear ratio | Switch to rosette view |

Ask for a view that's already active and Fluid brings the section into view. Try **Make the spirograph variant rosette** twice. The second request confirms the current view. Undo still returns to the previous view and any unfinished guestbook message stays in place.

A view change preserves the section's identity. A duplicate gets a fresh identity. Each interactive section owns its local state. Some related sections work together when there is a single unambiguous partner. A coupon can discount a product bag, a checkout can display its totals and a seat picker can update a ticket. Design undo keeps the last twenty changes in memory. A task command offers its own one-step undo. Leaving the session clears runtime values. Typing in a generated control never makes a model request.

Private history retains each creation's latest design and the prompt log. A seed is a fixed copy of the design. It contains the initial example records, selected views and content you put into the design. Runtime task changes, draft text, selections and cart contents are private to that running session. Loading a seed starts a new session. Editing it creates a personal draft. The [editor guide](fluid.md) explains deletion keys, costs and retention.

### Continuing a session

A contact form can turn into a booking or signup form. Fields shared between views keep their values, and a signup uses only the email. Switch back to contact to finish an unsent message. A checklist and a shopping bag keep their selections through a reorder of the original rows. A direct edit in **Edit text** preserves each row even if two names trade places. When a generated edit rewrites the rows, the renderer matches the normalized title and its occurrence among rows with that title. An unmatched title starts clean.

Drawing tools that share parameters continue to use one document. A tool with a different drawing model, such as a fractal tree or a fern, keeps its own controls when you try another one. The first visit opens that tool. [React Activity](https://react.dev/reference/react/Activity) suspends effects for hidden drawing tools and restores the view when you return. The chord progression and fretless bass keep their settings separately from audio playback.

Task searches and selections on a workload chart stay local. Previewing **Show only my tasks** or **Clear task filters** temporarily sets them aside. Cancelling restores them. Applying changes the view. A task that stops matching a search during a rename stays put until you close the edit.

## What is counted

| Inventory | Count | How to verify |
| --- | ---: | --- |
| Components | 301 | 27 original components, 81 earlier additions and 193 further components across 13 collections |
| Component views | 907 | Named, selectable renderings for 300 components. Hero layouts have their own catalog |
| Additional variants | 607 | 907 views less one baseline view for each of the 300 components |
| Themes | 200 | 66 established designs and 134 new directions with working examples |
| Hero layouts | 75 | 24 established compositions and 51 new layouts |
| Images | 445 | 430 local photographs, 14 local illustrations and one generated cycling scene. See the [asset manifest](fluid-assets.md) |

The counts exclude differences in text, palette, photo, screen width, alignment and density. A changing number or a button's active state does not add a variant. A calendar and a task board are two views of a single workspace. The workload chart is an optional feature of that workspace. It contributes no additional component or variant to these totals.

Each of the following collections adds 16 components. Search the labels in **Explore → Elements**. Use the category filter to narrow a search. **Variants** can insert a new section in the selected view or switch an existing one.

| Collection | Examples |
| --- | --- |
| Planning & time | Live workspace, meeting agenda, weekly planner, timesheet, interval trainer |
| Sales & reporting | CRM with a live board, deal list, overview, forecasts, accounts, follow-ups and calendar |
| Navigation & inputs | Command palette, tree picker, section map, split pane, multi-step form |
| Photography | Darkroom, crop studio, magnifier, image accordion, proofing tools |
| Type & motion | Kinetic type, image text mask, monogram, word clock, split-flap display |
| Retail & services | Bundle builder, size guide, cost breakdown, availability, checkout |
| Reading & publishing | Annotated essay, chapter reader, interview, writing desk, transcript |
| Community | Notice board, questions, attendance, voting, organization chart |
| Travel & fieldwork | Metro map, flight itinerary, trail profile, daylight, field guide |
| Visualizations | Treemap, slope chart, box plot, histogram, bullet graph |
| Puzzles | Light switches, maze, nonogram, arithmetic, tangram |
| Creative coding | Spirograph, tessellation, Bézier curves, pixel editor, kaleidoscope |
| Sound studio | Guitar, theremin, harp, metronome, drum kit |

Use **Themes** on a blank canvas to open each design's example. Use it during a session to restyle your work. To compare art direction fairly, keep content and imagery fixed. **Concourse** uses a wayfinding system with condensed headings and tabular type. **Selvedge** draws on tailoring, with double panels and stitching. **Lantern Works** uses a midnight desk with warm labels. Covers such as **Open book**, **Film leader** and **Perspective tunnel** can also be chosen independently.

## Design references

The implementation is original. These resources informed the selection of patterns, their behavior and how to evaluate them.

- [GitHub Projects views](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/changing-the-layout-of-a-view) show how to keep records while changing their representation. [WordPress block transforms](https://developer.wordpress.org/block-editor/reference-guides/block-api/block-transforms/) informed the distinction between a supported conversion and a destructive replacement. Fluid changes a section's settings in place.
- [The Component Gallery](https://component.gallery/components/), [React Aria](https://react-aria.adobe.com/) and [shadcn blocks](https://ui.shadcn.com/blocks) informed component names, keyboard paths and grouping. [HyperUI](https://www.hyperui.dev/) and [21st.dev](https://21st.dev/community/components) informed the range of choices for navigation, shop controls and forms.
- [One Page Love](https://onepagelove.com/sections), [Supahero](https://supahero.io/), [Navbar Gallery](https://www.navbar.gallery/) and [Footer](https://www.footer.design/) helped separate page composition from reusable section design. [Siteinspire](https://www.siteinspire.com/), [Lapa Ninja](https://www.lapa.ninja/) and [Awwwards](https://www.awwwards.com/websites/) suggested ways to vary image scale, negative space and alignment.
- [CSS Zen Garden](https://www.csszengarden.com/) informed the fixed-content comparison. [Web Design Museum](https://www.webdesignmuseum.org/), [Typewolf](https://www.typewolf.com/), [Dark.design](https://www.dark.design/) and [Hoverstat.es](https://www.hoverstat.es/) informed typography, period details and surface treatments. Hold the copy and image constant while checking whether a theme reads differently.
- [Codrops](https://tympanus.net/codrops/), [Magic UI](https://magicui.design/docs/components) and [React Bits](https://reactbits.dev/) inspired experiments with procedural art, interactive type and motion. The recent task moves between views using [Element.animate](https://developer.mozilla.org/en-US/docs/Web/API/Element/animate). The animation respects the page and system motion settings.
- The sound tools use one lazily created audio context per instrument. They handle a [pending resume during close](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/resume) and retain visible notation while sound is unavailable. Below 225 pixels of keyboard space, the same notes become a grid of labeled pads.
- Check keyboard handling against the [ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/). Test the floating editor against [focus visibility](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) and [minimum target guidance](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). [Container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries) use the space inside a section, so the same control can adapt beside a wide sidebar.

## Verification

Run the [catalog checks](fluid.md#checks) and use the flows above. The tests in `lib/fluid/atlas.test.ts` exercise named commands for every view and cover. They compare themes using heading and body type, pattern, treatment, navigation, composition and motif with color excluded. A distinct signature is a regression check. Use real renders to evaluate visual similarity.

The preview generator captures actual controls, including open panels and sample navigation destinations. It groups 12 previews per sheet. The unit suite checks the sheet order and dimensions and compares each decoded tile against its peers in the same category. The editor fetches a sheet as its buttons approach the scroll area. A broad search ranks the full catalog and initially renders 60 matches. **Show more results** continues with keyboard focus on the next match. Normal category browsing keeps all entries reachable.

To extend the catalog, add an entry in `lib/fluid/sets`, its initial content in `samples.ts` when needed, and its renderer in the matching `components/fluid/sets` module. Check the same data in each view. Keep native control semantics, provide keyboard alternatives and avoid side effects during previews. Keep user-entered widget values out of the design, analytics, prompt context and link payload. Regenerate the preview sheets after visual changes.
