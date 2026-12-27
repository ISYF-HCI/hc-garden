# AGENTS.md

> **Remember:** If you make a change that affects architecture, adds a new component/route, or introduces a pattern worth noting, update this file so future agents don't have to rediscover it.

## Project

HC Garden Revived — a static SPA for exploring Hwa Chong Institution's garden biodiversity. Pure HTML/CSS/JS, no build step, no transpilation. Deployed on GitHub Pages from `main` branch root.

## Local dev

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080`. No `npm install` or build step needed — all dependencies are vendored in `vendor/` and `css/`.

## Architecture

- **Entry point:** `index.html` — single page with route `<div>` blocks toggled by Alpine.js `x-show` directives.
- **Routing:** Hash-based. Parsed in `js/utils.js:parseRoute()`.
- **Data:** `data.json` (Firebase export). Fetched at startup, stored in `Alpine.store('app').data`.
- **Templates:** HTML fragments in `templates/` fetched at runtime via `x-html`. Alpine auto-initializes injected content.
- **Components:** JS files register via `Alpine.data()` in `alpine:init` listeners. Use `init()` for setup, read shared state from `$store.app.*`.
- **Styling:** The vendored Tailwind runtime processes utility classes in the browser. Custom CSS in `css/styles.css` handles layout and safe areas.

### Script load order matters

All component JS files must load **before** `vendor/alpine.min.js` (which has `defer`). Alpine auto-starts on DOMContentLoaded. Breaking load order causes silent failures — no error, components just don't work.

### Data flow

1. `app.js` fetches `data.json` + all templates in parallel via `Promise.allSettled`
2. Data stored in Alpine store; templates injected directly into route containers via `innerHTML` + `Alpine.initTree()`
3. `_handleHash()` runs after both complete, setting initial route
4. Components reactively read from the store

### Cross-component communication

- **Custom events on `window`** for decoupled signaling (e.g. `map-visible`, `filter-changed`)
- **Window globals** for shared user state (`window._userLat` / `window._userLon`)
- **Store properties** for shared app state (`$store.app._routeParams`, `$store.app.filterSettings`)

## Data model

`data.json` has four top-level sections: `flora&fauna` (species dictionary), `campus` (landmarks), `historical` (photos), and `map` (trails and routes). Species entries share common fields (`name`, `sciName`, `description`, `imageRef`, `locations`, `smallImage`); fauna entries additionally have GPS coordinates and habitat polygons for map rendering. See `data.md` for full field documentation.

## Routes

Hash-based routing. Unknown hashes fall back to `map`. Child routes (e.g. species detail) highlight their parent tab in the bottom nav.

## Key gotchas

- **`<body x-data>` in `index.html` is load-bearing.** It's the only Alpine component root for the page shell; without it, directives outside templates (`x-show` overlays, header, nav) are silently never initialized. Don't remove it as "dead code".
- **`assets/images/` is gitignored.** Species images are not in the repo. Run `archive/download_images.sh` to download from Imgur URLs in `data.json`. Locally, images load from Imgur directly.
- **The root service worker hardcodes the offline shell list.** Update `service-worker.js` when adding a shell asset or template. New owned photos can live under `assets/campus/` or `assets/species/` and are cached when loaded online. Third-party images and tiles stay network-dependent.
- **No CI/CD, no linting, no testing.** Push to `main` to deploy via GitHub Pages.
- **Planned migrations** exist in `plans/`. Check those before making major structural changes.

## Mobile packaging

`npm run build:mobile` stages the static app into `dist/` for Capacitor. Use `npm run sync:mobile` to update generated native projects after web changes. The GitHub Pages workflow still serves the repository root. See `README.md` for setup and provisional app identifier details.

## Plans

When asked to create a plan, write it to the `plans/` folder using the naming convention `YYYY-MM-DD_description.md` (e.g. `2026-08-20_pinecone_router_migration.md`).

The empty URL opens #trails (templates/trails.html). Stop sequence comes from map.route key order, including nonconsecutive IDs. js/app.js substitutes local assets/stops/{trailId}_{routeId}.jpg for the original stop URLs at startup. Preserve hotspot alignment when replacing photos. History is linked from Campus.
Catalogue thumbnails are assets/thumbs/{speciesId}.jpg with remote fallback. Full species galleries still use the original imageRef URLs.
Optional route.campusView contains a separate current view with credit. Only the original stop image has calibrated plant hotspots. Never transfer those positions to a different angle.

Trail discovery uses #trails and #trails/{trailId}. js/components/trails.js builds the walk index before Leaflet creates markers. Saved trail IDs stay in localStorage. The trail sheet and map drawer share that index. focus-trail selects a walk, filter-changed synchronises visibility and the map fits its markers after the drawer renders. Counts are unique listed flora IDs per trail, not a survey of current plantings.
