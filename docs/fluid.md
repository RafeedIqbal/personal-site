
# Fluid

Open [the local editor](http://localhost:3000/fluid) and enter “Give me a ’90s college radio fan site with show artwork and a guestbook.” Type an unfinished guestbook message. Try “Add a sidebar” and “Make only the navbar navy and 64px high.” The page keeps the same artwork and message. **Edit** reopens a minimized prompt. **History** reopens a local draft.

## Run locally

Use Node 24 from `.nvmrc`. Run `npm ci` and `npm run dev` at the repository root. No provider accounts are needed for the examples.

| Mode | Configuration | Storage |
| --- | --- | --- |
| Offline | `FLUID_OFFLINE=1` forces deterministic examples and direct edits on localhost. This is also the default with no configured generation service. | Local SQLite in `.next/fluid-local.sqlite` |
| Local AI | Set `CHATGPT_API_KEY` or `CLAUDE_API_KEY` in the root `.env.local`. `JEV_API_KEY` enables bounded style selection. | The same local SQLite file |
| Hosted | Vercel gets `FLUID_WORKER_URL` and `FLUID_WORKER_KEY` on the server. The Worker gets the matching relay key, the three provider secrets and a D1 binding called `DB`. | D1 attached to that Worker |

Localhost uses HTTP. Hosted requests require HTTPS and the configured relay. The relay takes precedence if configured locally, except during forced offline runs. Keep values in ignored files or the host's secret store. Do not prefix them with `NEXT_PUBLIC_`. Deployments without a relay fail closed. A local rebuild can remove local test links. Browser drafts survive on the same origin unless site data is cleared or evicted.

## What is saved

- The editor stores one current design per creation, ordered prompts, revision and last target in IndexedDB. A conditional write catches competing tabs. A failed save leaves the design open, offers retry and disables publishing. Earlier prompts are readable. They are not restore points.
- `/fluid` starts empty each time. `/fluid/s/<id>` opens a static viewer and reads the saved design without invoking a model. Interaction state and form values live in memory only. Forms, guestbooks, polls, plans and bookings demonstrate local behavior. They do not process payments, send mail or collect submissions.
- **Share** stores a fresh random ID and a private removal credential on the creator’s device before sending the checked design and a hash. A lost reply can be retried with the same ID. An active seed has no application expiry. The first successful edit makes a separate local creation and starts its own prompt history.
- **Remove local draft** leaves the links and their management entries intact. **Delete shared link** erases the snapshot and retains a deletion record to prevent accidental republication. Existing copies remain independent. Clearing browser data removes the creator’s controls. A different browser, preview hostname or production hostname has its own local history. The preview is subject to Vercel deployment access and retention.
- The browser sends only the current request, target and design to the edit endpoint. Inference gets a relevant catalog subset and a compact view of the page. Previous prompts, deletion credentials and visitor-entered widget state stay out of generation. Visible site content is included in a shared design. Never enter private material that should not appear there.

## Implementation

`app/fluid` contains the editor and viewer. The top-level routes prerender with the portfolio’s security policy. A same-origin Next.js handler under `app/api/fluid` signs an anonymous cookie and forwards only the accepted request body, derived session ID and private relay authorization. The Worker rejects direct browser traffic. This adds a Vercel function invocation to edit and link operations. The portfolio has no dependency on the Worker.

| Request under `/api/fluid` | Behavior |
| --- | --- |
| `POST /edit` | Reserve one edit, apply direct rules or ask a model, check the entire candidate and settle the request. |
| `POST /seeds` | Save a validated fixed design. Identical retries are safe. A changed design requires a new ID. |
| `GET /seeds/<id>` | Return only the design. Deleted or missing links return 404. A temporary problem leaves a retry action. |
| `DELETE /seeds/<id>` | Require the private token in the body and clear the snapshot. Repeating the same authenticated removal is safe. |

`lib/fluid/design.ts` owns the strict v1 format. `lib/fluid/catalog.ts` provides defaults. `components/fluid/Canvas.tsx` constructs the json-render tree from stable IDs and a closed registry. All markup, URLs, state changes and handlers come from reviewed code. Model output can select local assets, settings and actions. For example, a button can open a dialog, reveal plain text or jump to a validated section. Untrusted strings render as text. Unknown programs, settings, targets and invalid asset references cannot execute.

To add a component, update the schema, catalog, model shortlist, renderer, styles and tests together. Keep old renderers and the [versioned asset manifest](fluid-assets.md) available if a change would alter existing seeds. The Night Dial fixture captures the original preview format for compatibility tests.

Precise edits bypass inference. Claude and OpenAI use the same structured operations. Routing starts with measured timings and costs, then factors in successful edits, latency, spend and remaining allocation for the task. Jev can pick a style on an existing page. A transient failure can try one alternative. A refusal stops. A missing capability can resolve to an available one with an explanation, such as a slider for 3D rotation.

The store counts 25 accepted prompts per anonymous browser session per UTC day. Restores, shares and widget clicks do not count. This is an approximate visitor allowance. The monthly provider reservations live in `lib/fluid/server/storage.ts`. Keep the grant dates and price constants in `providers.ts` aligned with the accounts. Timed-out requests retain their reservation if usage is unknown. These counters cover this service only, excluding separate evaluation scripts, other apps and provider-side billing changes.

## Checks

Run `npm run test:dependencies`, `npm run test:fluid`, `npm run lint`, `npm run typecheck`, `npm audit --audit-level=moderate` and `npm run test:ui`. The browser suite builds the site and owns port 3035. Install Chromium once with `npx playwright install chromium`. Routine tests make no AI calls.

For an explicit provider comparison using real credits, run the following with the three keys available locally.

```bash
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --env-file=.env.local scripts/fluid-eval.mts --live
```

Optional `ONLY=claude`, `ONLY=openai`, `ONLY=jev` and comma-separated `CASES=radio,coast,data` narrow the comparison. The harness writes synthetic briefs, provider responses, validated designs and timings to ignored `output/fluid/eval` files. Jev has only the restyle task. Compare the results visually and test their controls. A valid schema alone cannot establish that a page matches a brief.

## Preview deployment

The existing portfolio uses Vercel. This feature uses a separate Cloudflare Worker and D1 database named `fluid-preview`. The checked-in Worker configuration targets only that preview. No bucket, Supabase project, custom DNS route or upload service is required.

1. Install the root dependencies and run `npm ci --prefix worker --ignore-scripts`. The service pins the `cf` CLI locally. Confirm the target account with `worker/node_modules/.bin/cf --profile fluid-preview auth whoami`. Set `CLOUDFLARE_ACCOUNT_ID` for that account and `FLUID_D1_ID` to the ID of the existing preview database.
2. For a new database, the canonical schema is `initSQL` in `lib/fluid/server/storage.ts`. Initialize each statement once with the CLI. The statements are idempotent. Keep deletion records across deploys.
3. Make a short-lived, owner-only JSON secrets file outside the checkout containing just the four Worker secret names from the table above and their values. Use a random 32-byte relay key encoded as hex. Set `FLUID_SECRETS_FILE` to the absolute file path. Confirm the preview binding during the dry run.

```bash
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

Use a separate production Worker, D1 database and relay secret before releasing on the public domain. A Vercel preview with deployment protection still requires preview access, including for people opening a seed. A preview is independent of the production domain. Shared links have no built-in expiry and require the corresponding host, database, renderer and assets to stay available.

Record the source revision, Vercel deployment and Cloudflare Worker version together. For a rollback, switch traffic to compatible code versions and leave D1 in place. Never restore a database backup over newer deletion records. Test a known active link and a deleted link after changing traffic. A breaking format change must keep a reader for old versions. Recheck both the canonical portfolio and `/fluid` when production is released.
