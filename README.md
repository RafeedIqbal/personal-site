# personal-site

Terminal-style personal portfolio built with Next.js 16, React 19, and Tailwind CSS v4. A graphite workspace pairs readable case summaries and real project previews with file-tree navigation. The optional desktop terminal (press Ctrl + backtick) and arcade load on demand. There is no animation library: the terminal help fades in with CSS `@starting-style`.

The reading view, mobile section menu, and case disclosures work without JavaScript. Screenshot previews open in a full-color dialog with JavaScript or link directly to the image without it. Capture provenance and redesign verification are recorded in [docs/portfolio-redesign.md](docs/portfolio-redesign.md).

## Fluid

Open [/fluid](https://www.rafeed.dev/fluid) and select **Try live demo**, open [Relay CRM](https://www.rafeed.dev/fluid/demo) directly, or [follow a deal through five changes](https://www.rafeed.dev/fluid/demo#tour). Select Northstar and ask “Set Northstar value to $60k”, “Calculate 8% commission” and “Chart commission by owner”. Switch from a sales rep's day to the team dashboard or finance view. The same deal now contributes $4,800 in commission. Selections and unfinished forms follow the data. Records are local examples and reset on reload. [Night Market](https://www.rafeed.dev/fluid/demo/tasks) demonstrates the same idea with tasks.

You can also start with a blank prompt and build a single-page website. This route uses JavaScript. The demo, catalog and direct edits work without provider credentials.

Try “What if Northstar closes?” to test a discount against current deals, or “Compare this quarter to last quarter” to drill into the records behind a chart. Use **Switch role** to change how you work without changing the data.

Select [**Learn More**](https://www.rafeed.dev/fluid/demo#learn) for the CRM walkthrough, a look inside the renderer, model costs and a comparison of seven tools. The [evaluation guide](docs/fluid-evaluation.md) includes the prompts, results and instructions for repeating the tests. Try both follow-up edits on [the saved cycling club demo](https://www.rafeed.dev/fluid/demo/club).

See [the interactive catalog](docs/fluid-catalog.md) for examples and design references. [Development and deployment](docs/fluid.md) covers generation, private drafts, fixed snapshots, the public service and isolated previews.

## Development

Use Node.js 24 LTS (also used in CI) and npm. No environment variables are required.

```bash
npm ci
npm run dev
```

## Scripts

- `npm run dev`: start the local dev server at `http://localhost:3000`
- `npm run build`: create the production build
- `npm run start`: serve the production build locally
- `npm run lint`: run ESLint
- `npm run test:dependencies`: check the ESLint dependency replacements (fast-glob and minimatch)
- `npm run test:fluid` checks the editor, provider routing and snapshot store offline.
- `npm run test:ui` builds the app and runs the Playwright browser and axe accessibility checks
- `npm run eval:fluid:requests` verifies 43 plain-language sales requests against a local build. `npm run eval:fluid:adaptive` measures how quickly the same deal carries across 11 interface changes. See the [local setup and timing definitions](docs/fluid-evaluation.md#changing-a-working-crm).
- `npm run typecheck`: generate route types and check TypeScript without emitting files

## Verification

Pull requests and pushes run a locked dependency install, ESLint, TypeScript, a dependency audit, a production build, and Playwright browser checks in GitHub Actions. Run the same checks locally before review:

```bash
npm run lint
npm run test:dependencies
npm run test:fluid
npm run typecheck
npm audit --audit-level=moderate
npx playwright install chromium
npm run test:ui
```

Install Chromium once per Playwright version. `test:ui` builds the production app, starts its own server on `127.0.0.1:3035`, and stops it afterward; keep that port free. After an existing build, use `npx playwright test` to run the suite without rebuilding.

For visual review, start the production server with `npm run start` and smoke-test desktop and mobile layouts, keyboard navigation, the terminal and games, résumé downloads, and external links. Check reduced-motion and JavaScript-disabled rendering after changing animations. The build downloads the Google Fonts used by `next/font` and requires network access; fonts are then served by the app.

Dependency security updates and the ESLint dependency overrides (fast-glob and minimatch) are documented in [docs/dependency-security.md](docs/dependency-security.md).

## Project Structure

- `app/`: App Router entry points, layout, and global CSS
- `components/`: reusable UI and terminal game components
- `sections/`: page-level content blocks
- `lib/`: typed content and terminal command helpers
- `public/`: static assets (including `Rafeed_Iqbal_Resume.pdf`, the downloadable résumé)

Publish the public-contact export of the general résumé at `public/Rafeed_Iqbal_Resume.pdf`. The editable master and tailoring knowledge base live in the private résumé workspace. Cover letters stay there too and are not committed to this public repo.

## Content and metadata

`lib/content.ts` is the shared source for page content, terminal commands, and profile metadata. `PROFILE.siteUrl` uses the canonical `https://www.rafeed.dev` origin, matching the hosting redirect. The sitemap omits `lastModified` until a real content-update date can be supplied. Social cards and icons are generated by the metadata routes in `app/`.

The downloadable résumé is a separate PDF. When changing roles, dates, or projects, update the source résumé and replace `public/Rafeed_Iqbal_Resume.pdf` together after confirming the facts.

Security response headers are configured in `next.config.ts`. Hosting should serve HTTPS and preserve those headers. In production the Content Security Policy limits scripts, styles, images, fonts, media and connections to the site's own origin (plus the Vercel toolbar on preview deployments), and blocks frames, plugins, `<base>` and foreign form targets. It still allows inline scripts and styles: every page is prerendered, and a nonce would force dynamic rendering. Trusted Types are not enforced because the Turbopack runtime assigns `script.src` without a policy. `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy` are `same-origin`, except that social images and icons allow cross-origin embedding.

## Retired application pages

The `/belong` and `/publicus` application pages, the Supabase backend behind `/publicus`, and their tests and docs were removed from `main`. The last version that had them is on the `archive/belong-publicus` branch.
