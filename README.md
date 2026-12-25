# Axon Enjin — Living network

The static homepage implements the selected black/blue Living network direction, the geometric cobalt logo with bold AXON ENJIN lettering, and the discreet company section. Open the actual homepage at `/`; `/preview/` is the earlier motion concept.

## Run locally

From the repository root:

```powershell
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/**. The site uses React, TypeScript and Vite with local CSS, fonts and artwork. Tailwind's runtime CDN is no longer needed.

`npm run build` typechecks, bundles and pre-renders the full homepage into `dist/`. `npm run preview` serves that production output at **http://127.0.0.1:4174/**. The pre-rendered page remains readable without JavaScript. Article and preview URLs are copied into the static output; `docs/` is not published.

Article pages use the homepage's local DM Sans and Instrument Serif fonts, geometric wordmark, header, footer, and coordinate-edge treatment. `assets/articles.css` adds the shared reading layout for `/articles/`, all published posts, and `articles/_template.html`. Article navigation stays visible in a second row on phones. These static routes do not require Tailwind, external font services, or JavaScript.

For Cloudflare Pages, use build command **`npm run build`**, output directory **`dist`**, and Node **22.12+** (Node 24 is used locally). Update the existing project's build settings when merging the migration; the previous static-root settings will not build the React source.

## Articles admin

Founders publish articles at `/admin`. The public pages stay the current article design. Drafts, images, and video live in Cloudflare: D1 database `axon-articles` and R2 bucket `axon-media`. Pages Functions in `functions/` serve the admin API, `/articles/`, `/media/`, and the sitemap. Until the database is set up, `/articles/` serves the static HTML. After that the CMS owns every article URL: unpublished and deleted articles return 404. Public pages may stay in the edge cache for up to a minute after a change.

`wrangler.jsonc` declares the production D1 database `axon-articles` (`DB`) and R2 bucket `axon-media` (`MEDIA`). Cloudflare Pages treats this file as the source of truth, so bindings added only in the dashboard are dropped on the next deploy. Local `npm run pages:dev` keeps its own local D1 and R2 state.

Local admin:

```powershell
copy .dev.vars.example .dev.vars
npm run build
npm run pages:dev
```

Open **http://127.0.0.1:8788/admin**. The first request creates four founder sign-ins that share `FOUNDER_PASSWORD`. Each founder should then set their own password under **Account**. Default addresses are `jerico@axonenjin.com`, `aidan@axonenjin.com`, `rhandie@axonenjin.com`, and `gerald@axonenjin.com`. Change `FOUNDER_ACCOUNTS` in `.dev.vars` before that first request if those addresses should be different. The public contact inbox stays `axonenjin@gmail.com`.

Before production:

1. Create D1 database `axon-articles` and R2 bucket `axon-media` in the Cloudflare account that owns the `axon` Pages project.
2. In Pages → Settings → Bindings, attach D1 as `DB` and R2 as `MEDIA`.
3. Apply `schema.sql` to the remote D1, or let the first request create the tables and seed the five current articles.
4. Set the Pages secret `FOUNDER_PASSWORD` before that first request. Set `FOUNDER_ACCOUNTS` first if the sign-in addresses should differ from the defaults.

`npm run blog:check` checks validation, rendering, and the schema copy. `npm run cms:check` runs the real request handlers against in-memory SQLite: sign-in, saving, redirects, restores, deletion and media. When you change the schema, edit `schema.sql` and `functions/_lib/schema.ts` together and raise `SCHEMA_VERSION`.

`_headers` sets the security headers and long-lived caching for static files. The build fills in its Content-Security-Policy from `functions/_lib/http.ts`, so inline scripts and `onclick` attributes are blocked unless the build hashes them.

## Interactions

- The intro traces the hero's nerve artwork, then reveals the live heading and controls. It plays on each load of the top of the page. Skip, scroll and keyboard input finish it immediately; deep links, Motion off and reduced motion bypass it.
- After the intro, the hero's nerve clusters sway using a small GPU pass. Without WebGL the static artwork remains.
- The manifesto pins in the viewport while scrolling reveals its words, and reverses when scrolling back.
- The contact canopy bends with light pulses, with less work on mobile.
- One shared animation scheduler sleeps when the artwork is offscreen or the document is hidden. The Motion on/off control persists its preference.
- Cmd/Ctrl+K opens quick navigation. Escape closes dialogs and mobile navigation.

## Contact

There is no contact form. The contact section opens a Gmail draft or a `mailto:` link to the public inbox.

## Files and verification

- `src/components/`: React sections, header, footer, icons and dialogs. Authored DOM-controller regions have explicit boundaries so animation/tab updates do not conflict with React-owned children.
- `src/runtime/site.js`, `src/runtime/hero-intro.js`: shared motion and interaction controllers, initialized through a layout effect with cleanup for listeners, observers, timers and animation frames. React Strict Mode is enabled in development.
- `assets/site.css`, `assets/fidelity.css`, `assets/hero.css`: preserved visual styling, bundled by Vite.
- `tools/prerender.mjs`: emits the static homepage after the Vite client and server-render builds.
- `assets/axon-mark.svg`: geometric reconstruction of the selected identity concept. DM Sans 800 approximates the selected bold wordmark; it is not a claim of an exact custom font master.
- `assets/fonts/`: self-hosted DM Sans variable and Instrument Serif italic, with their OFL licenses.
- `docs/design-concepts/living-network/implementation/`: desktop/mobile captures and browser-check report.
- `docs/design-concepts/living-network/iteration-02/`: latest section-by-section fidelity audit, mock/before/current comparison viewer, reference-size captures, and the expanded 34-check browser report. The earlier captures are retained for comparison.
- `tools/website-check.mjs`: dependency-free CDP integration checks. Start `npm run preview` and an isolated Chromium with `--headless=new --remote-debugging-port=9449 --user-data-dir=<temporary-profile>`, set `AXON_QA_URL=http://127.0.0.1:4174/`, then run `node tools/website-check.mjs`. It closes that isolated browser when done. Do not point it at your personal browsing profile.
- `tools/perf-smoke.mjs`: dependency-free checks of the shared scheduler, cached canvas paths, pause state, visibility and offscreen behavior.
- `tools/intro-check.mjs`, `tools/manifesto-check.mjs`, `tools/contact-check.mjs` and `tools/hero-motion-check.mjs`: focused browser checks using the same isolated Chromium setup. The hero check needs WebGL.

For reference-size comparison captures, set `AXON_QA_WIDTH=1672`, `AXON_QA_HEIGHT=941` and `AXON_QA_OUTPUT=../docs/design-concepts/living-network/iteration-02/after/` before running the browser check. Output paths are relative to the check script's directory.

The design detector's Instrument Serif, italic-display and chapter-label exceptions are scoped to the font/entry file because they reproduce the user's expressly selected Forma-derived mockups. Small text and wide body tracking were corrected. A file-scoped cramped-padding false positive is documented with measured browser evidence: both flagged sections have over 100px of top padding. The final detector reports no remaining findings. See `PRODUCT.md` and `DESIGN.md` for the retained product and visual decisions.
