# Plan: Migrate from Vendored Dependencies to pnpm + Vite Build

> **Revised 2026-08-24** to match the current tree (deps moved to `vendor/`, filter modal replaced by `map-filter-bar`, `rewriteUrls` deleted, dead components removed) and to fold in findings from the 2026-08-24 regression hunt: the `<body x-data>` gotcha, the inert service-worker scope bug, an SW caching-strategy flaw in the original draft, automated smoke tests as a deploy gate, and `templates/` placement under `public/`. Changes are marked inline where they alter original decisions.

## Motivation

All JS/CSS dependencies (Alpine.js, Tailwind CSS, Leaflet) are currently vendored as minified copies in `vendor/`. This was done because CDN linking didn't work (likely GitHub Pages CSP or CORS issues). The result:

- **407KB** Tailwind Play CDN runtime that processes utility classes in the browser
- **44KB** Alpine.js vendored copy (`3.14.9`)
- **144KB** Leaflet JS + **14KB** Leaflet CSS vendored copies (`1.9.4`)
- No dependency management, no version pinning via lockfile, no easy updates, no integrity/provenance for the committed binaries

The goal is to use **pnpm** for dependency management and **Vite** for building, so dependencies are installed from npm and bundled at build time into optimized output.

---

## Target Architecture

```
Source (what you edit)              Build output (deployed to GitHub Pages)
─────────────────────               ─────────────────────────────────────
index.html                         dist/
src/main.js          ──Vite──►      index.html (processed, script tags injected)
src/app.js                         assets/main-[hash].js (bundled JS)
src/utils.js                       assets/style-[hash].css (built Tailwind CSS)
src/map.js                         assets/leaflet-[hash].js
src/style.css                      assets/leaflet-[hash].css
src/components/*.js                data.json
templates/*.html                   templates/*.html (copied as-is, runtime-fetched)
public/data.json                   manifest.json
public/assets/**                   sw.js (service worker, root scope)
public/sw.js
```

> **2026-08-24 addition:** `templates/*.html` stays at the repo root as *source* (it is hand-edited HTML fetched at runtime via `fetch('templates/' + name + '.html')`), and must be copied into `dist/templates/` by the build. The original plan never placed the templates — without this, every route renders blank. Put them in `public/templates/` OR add `viteStaticCopy`; either way verify `dist/templates/map.html` exists before deploying.

- **`src/`** — source JS and CSS (ES modules, Tailwind source)
- **`templates/`** — runtime-fetched HTML fragments (unchanged paths at serve time)
- **`public/`** — static assets copied as-is to `dist/`
- **`dist/`** — built output, deployed to GitHub Pages via GitHub Actions

---

## Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `alpinejs` | `^3.14.9` | Alpine.js (ES module import instead of vendored build) |
| `leaflet` | `^1.9.4` | Leaflet maps (ES module import) |
| `tailwindcss` | `^3.4` | Tailwind CSS (build-time CSS generation) |
| `postcss` | `^8` | CSS processing pipeline |
| `autoprefixer` | `^10` | Vendor prefix insertion |
| `vite` | `^6` | Build tool and dev server |
| `playwright-core` | latest | Smoke tests (dev-only, gates deploys) |

Everything is effectively a devDependency since this is a static site — nothing ships in `node_modules`.

---

## File Changes

### New Files

| File | Purpose |
|------|---------|
| `package.json` | Project metadata, scripts, dependencies |
| `pnpm-lock.yaml` | Auto-generated lockfile |
| `vite.config.js` | Vite build configuration |
| `tailwind.config.js` | Tailwind content paths and theme |
| `postcss.config.js` | PostCSS plugins (Tailwind + Autoprefixer) |
| `src/main.js` | Entry point — imports all modules, starts Alpine |
| `src/style.css` | Main CSS — Tailwind directives + custom styles |
| `src/app.js` | Alpine store (converted from `js/app.js`) |
| `src/utils.js` | Helper functions (converted from `js/utils.js`) |
| `src/map.js` | Leaflet map (converted from `js/map.js`) |
| `src/components/map-filter-bar.js` | Converted from `js/components/` |
| `src/components/ff-list.js` | Converted from `js/components/` |
| `src/components/ff-entry.js` | Converted from `js/components/` |
| `src/components/clickable-image.js` | Converted from `js/components/` |
| `public/data.json` | Moved from root |
| `public/manifest.json` | Moved from root |
| `public/.nojekyll` | Moved from root |
| `public/assets/**` | Moved from `assets/` |
| `public/templates/**` | Copied from `templates/` (runtime-fetched fragments) |
| `public/sw.js` | Simplified service worker at root level (see SW section) |
| `tests/smoke.test.js` | Automated boot/render smoke test (deploy gate) |
| `.github/workflows/deploy.yml` | GitHub Actions: test + build + deploy to Pages |

### Modified Files

| File | Changes |
|------|---------|
| `index.html` | Remove vendored `<script>`/`<link>` tags, add `<script type="module" src="/src/main.js">`, update SW registration to `/sw.js`. **Keep `<body ... x-data>` — see Risk: silent non-init** |
| `.gitignore` | Add `node_modules/`, `dist/` |
| `AGENTS.md` / `README.md` | Rewrite local-dev instructions (`pnpm i && pnpm dev`), architecture section, remove "no build step" claims |

### Removed Files

| File | Reason |
|------|--------|
| `vendor/alpine.min.js` | Replaced by `alpinejs` npm package |
| `vendor/tailwind.js` | Replaced by build-time Tailwind CSS |
| `vendor/leaflet.js`, `vendor/leaflet.css` | Replaced by `leaflet` npm package |
| `js/app.js`, `js/utils.js`, `js/map.js` | Moved to `src/` (ES modules) |
| `js/components/*.js` | Moved to `src/components/` |
| `css/styles.css` | Merged into `src/style.css` |
| `data.json`, `manifest.json`, `.nojekyll`, `assets/**` | Moved to `public/` |
| `js/service-worker.js` | Replaced by root-scope `public/sw.js` |

---

## ES Module Conversion

The biggest code change is converting from global-scope `<script>` tags to ES module `import`/`export`. Each file currently relies on globals (`Alpine`, `L`, `parseRoute`, `HEADER_TITLES`, etc.). These become explicit imports. **Side benefit:** the entire "script load order matters" failure class documented in AGENTS.md disappears — import order in `main.js` is enforced by the bundler.

### `src/utils.js` — add exports

```js
// Existing functions stay the same, just add export keyword:
export function haversineDistance(lat1, lon1, lat2, lon2) { ... }
export function formatSciName(sciname) { ... }
export function convertImgurURL(url, size) { ... }
export function getFFEntryDetails(dbName, floraFaunaData) { ... }
export function parseRoute(hash) { ... }
export const HEADER_TITLES = { ... };
```

> **2026-08-24 correction:** the original draft listed `rewriteUrls()` here with a note to keep it as dead code. It was deleted outright in commit `79c459e` — do not resurrect it. Imgur URL sizing goes through `convertImgurURL`, which components call directly.

### `src/app.js` — import from utils, register store

```js
import Alpine from 'alpinejs';
import { parseRoute, HEADER_TITLES } from './utils.js';

Alpine.store('app', {
  // ... same store definition
});
```

No more `document.addEventListener('alpine:init', ...)` wrapper — the entry point controls load order.

### `src/components/*.js` — import Alpine + utils

Each component changes from the `alpine:init` wrapper pattern to explicit imports:

```js
import Alpine from 'alpinejs';
import { parseRoute, HEADER_TITLES } from '../utils.js';

Alpine.data('ffList', () => ({ ... }));
```

Components to convert (current set): `map-filter-bar`, `ff-list`, `ff-entry`, `clickable-image`.

### `src/main.js` — entry point

```js
import Alpine from 'alpinejs';
import 'leaflet/dist/leaflet.css';
import './style.css';

import './utils.js';       // parseRoute etc. (also imported explicitly per-module)
import './app.js';
import './components/map-filter-bar.js';
import './components/ff-list.js';
import './components/ff-entry.js';
import './components/clickable-image.js';
import './map.js';

Alpine.start();            // replaces deferred auto-start; registration happens first
```

Key difference: **we call `Alpine.start()` explicitly** instead of relying on the deferred CDN auto-start.

> **2026-08-24 warning — silent non-init:** during conversion, `<body x-data>` in `index.html` is **load-bearing**: it is the only Alpine component root for everything outside `templates/` (loading/error overlays, header, nav). Removing it does not throw anywhere — directives outside any `x-data` ancestor are silently never initialized, and the error overlay renders permanently on top of the app (this exact regression shipped as `79c459e` and was fixed in `3bce9c4`). Keep `x-data` on body in the rewritten `index.html`, or give the shell wrapper its own root. The smoke test below asserts on computed DOM precisely so this class of bug cannot ship again.

---

## Tailwind CSS Build-Time Setup

### `tailwind.config.js`

```js
export default {
  content: [
    './index.html',
    './templates/*.html',        // runtime-fetched fragments carry many utility classes
    './src/**/*.{js,jsx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
```

> **2026-08-24 correction:** the original `content` array scanned only `index.html` + `src/`. Most utility classes live in `templates/*.html`; omitting them produces broken styling on every route except the shell.

### What changes for Tailwind

- **Before**: 407KB `vendor/tailwind.js` runs in the browser, processes classes at runtime (Play CDN is officially "not for production")
- **After**: `tailwindcss` scans HTML/JS for used classes, generates ~10–30KB CSS at build time
- **No functional change** — same utility classes, same output
- **Build-time scanning** picks up classes in JS template literals (e.g., legend HTML in `map.js`), so no safelist is needed

Custom styles from `css/styles.css` merge into `src/style.css` below the `@tailwind` directives; font `@font-face` URLs become absolute (`/assets/fonts/...`) since fonts live in `public/`.

---

## Vite Configuration

```js
import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative paths for GitHub Pages subdirectory deployment
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 0, // don't inline any assets as base64
  },
});
```

Vite automatically processes `index.html`, bundles the module graph, compiles Tailwind, and copies `public/` to `dist/`. Hashed filenames give cache busting for free.

---

## Service Worker

> **2026-08-24 revision — two fixes to the original draft:**

1. **Scope discovery:** today's SW lives at `js/service-worker.js`, so its default scope is `/js/`. It never controls pages at `/`, meaning the PWA offline story is currently inert (verified empirically 2026-08-24: `navigator.serviceWorker.controller === null`). Moving the SW to root (`public/sw.js`) genuinely fixes this — keep that part of the plan.
2. **Strategy flaw in the original draft:** its fetch handler was network-first only for documents and **cache-first for everything else**. At root scope that freezes `data.json` and `templates/*.html` at first-visit state forever (cache name only changes when you remember to bump it). Content updates would never reach installed PWAs. Fix: treat mutable app data as network-first.

```js
const CACHE_NAME = 'hc-garden-v5'; // bump on every deploy-affecting change

self.addEventListener('install', (e) => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  // Mutable app data: network-first (documents, JSON, templates)
  const mutable =
    (e.request.headers.get('accept') || '').includes('text/html') ||
    url.pathname.endsWith('.json') ||
    url.pathname.includes('/templates/');
  if (mutable) {
    e.respondWith(
      fetch(e.request).then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }

  // Immutable hashed/static assets: cache-first
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request).then((res) => {
      if (res.ok) {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
      }
      return res;
    }))
  );
});
```

No precache list — files populate the cache on first visit. With hashed asset filenames + network-first mutable data, staleness requires no manual cache bumps.

---

## Automated Smoke Test (new phase)

The 2026-08-24 regression (`<body x-data>` removed as "dead code") produced a healthy store with a dead DOM: no exception, correct state, invisible app. Only a test asserting on **rendered/computed DOM** catches that class — store/unit/component-level assertions all pass. This also delivers the TODO item "playwright tests".

`tests/smoke.test.js` (Node's built-in runner + playwright-core driving real Chrome):

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

test('app boots and binds the shell', async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.goto(process.env.BASE_URL || 'http://localhost:8080/');
  await page.waitForTimeout(1500);

  await expect(await page.getByText('Retry')).toBeHidden();     // error overlay not stuck
  await expect(await page.locator('header h1')).toHaveText(/./); // x-text bound
  await page.click('nav a[href="#catalog"]');
  await expect(await page.locator('#route-catalog')).toBeVisible();
  await browser.close();
});
```

Rules learned the hard way: bootstrap through the real entry point (no harness-provided Alpine roots), assert visibility/text, never store internals.

`package.json` scripts:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "serve:dist": "python3 -m http.server 8080 --directory dist",
    "test": "node --test tests/"
  }
}
```

---

## GitHub Pages Deployment

Push to `main` → Actions runs **tests → build → deploy**. Tests gate deploys: a dependency upgrade that breaks boot fails CI instead of shipping.

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm test
        env:
          BASE_URL: http://localhost:4173   # vite preview serves dist/
      - run: pnpm preview & sleep 2 && pnpm test   # or fold preview+test into one step
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

*(Final YAML needs one tidy pass: run `vite preview` as a background service, aim `BASE_URL` at it, then test — ordering shown here is indicative.)*

---

## Implementation Steps

1. **Init pnpm project** — `package.json`, `pnpm add alpinejs leaflet`, `pnpm add -D vite tailwindcss postcss autoprefixer playwright-core`
2. **Build configuration** — `vite.config.js`, `tailwind.config.js` (include `templates/*.html`), `postcss.config.js`
3. **Create `src/`** — `main.js`, `style.css` (Tailwind + merged `css/styles.css`)
4. **Convert JS to ES modules** — `utils.js` (exports, no `rewriteUrls`), `app.js`, `map.js`, components: `map-filter-bar`, `ff-list`, `ff-entry`, `clickable-image`. Remove `alpine:init` wrappers; **preserve `<body x-data>`**
5. **Create `public/`** — move `data.json`, `manifest.json`, `.nojekyll`, `assets/`; copy `templates/` → `public/templates/`; write root-scope `public/sw.js` (network-first for mutable data)
6. **Update `index.html`** — single module script, `/sw.js` registration, relative paths kept, `x-data` kept
7. **Smoke test** — `tests/smoke.test.js` per above; green locally against `pnpm preview`
8. **CI workflow** — test-gated deploy YAML
9. **Cleanup** — delete `vendor/`, old `js/`, `css/styles.css`; `.gitignore` += `node_modules/`, `dist/`
10. **Docs** — rewrite AGENTS.md (architecture, local dev, gotchas: delete script-order + SW-precache + vendoring notes; add x-data + SW-scope notes) and README
11. **Verify** — `pnpm dev` all routes; `pnpm build` → check `dist/templates/*.html` exist, asset paths relative; `pnpm preview` + `pnpm test`; SW offline re-visit; PWA install flow; map/filters/species/history/info manual pass

---

## Risk Areas

1. **Silent non-init regressions**: Alpine directives outside `x-data` roots fail invisibly (the `3bce9c4` incident). Mitigated by keeping `x-data` on body + DOM-asserting smoke test.
2. **Templates pathing**: `fetch('templates/…')` is root-relative; `public/templates/` preserves this in both dev and build. Verify `dist/templates/` before first Pages deploy.
3. **SW scope + staleness**: root scope makes the SW finally control `/` — which is exactly why mutable-data caching must be network-first, or PWA users see frozen content.
4. **Leaflet CSS assets**: marker icon images referenced by `leaflet.css` resolve correctly via Vite's `import 'leaflet/dist/leaflet.css'`.
5. **Relative base paths**: `base: './'` keeps subdirectory GH Pages URLs working; verify built HTML has no leading-`/` asset refs.
6. **Tailwind content coverage**: classes come from `index.html`, `templates/*.html`, and JS string literals; scanner covers all three once configured.
7. **`window._userLat` / `window._userLon` globals**: intentional cross-component channel; works unchanged in module context.
8. **Imgur image dependency**: pre-existing runtime dependency on imgur.com for species imagery; unaffected by this migration.

---

## Expected Outcome

- No vendored dependency blobs; npm + lockfile as source of truth (TODO: "proper dependency management" ✅)
- Build-time Tailwind: ~407KB runtime script → ~10–30KB static CSS
- Root-scoped, correctly-strategized service worker: working offline support that still receives content updates
- Test-gated deploys: dependency upgrades verified by automated smoke suite (TODO: "playwright tests" ✅)
- Same functionality, same URLs, no user-facing changes
