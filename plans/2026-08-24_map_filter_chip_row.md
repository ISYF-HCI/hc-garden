# Plan: Replace Filter Modal with Floating Chip Row on Map

## Motivation

Opening the filter modal over the map hides the map entirely (near-fullscreen `<dialog>` at z-60), so users can't see what a filter change does until they close it. Filters are most useful on a map when applied live. Replace the modal with a floating chip row pinned over the top edge of the map: the map stays visible and fully interactive while filtering.

## Current Structure

- **Gear button** in the header (`index.html:47–51`) dispatches `open-filter-modal`; gated by `$store.app.showFilter` (set in `js/app.js:91` for map/catalog routes).
- **Modal** (`index.html:107–155`) driven by the `filterModal` component (`js/components/filter-modal.js`). On the map route it exposes Type checkboxes (Flora/Fauna) + Trail radios (`trail-01/02/03/all`). Every change commits immediately and is broadcast via the `filter-changed` window event with detail `{type, trail, sortBy}`; a copy is written to `$store.app.filterSettings` but nothing reads it back.
- **Consumer**: `mapLegend` (`js/map.js:16–20`) listens for `filter-changed`, caches `_type`/`_trail`, and `_updateVisibility()` (`js/map.js:202–234`) adds/removes trail markers (flora ∧ trail match) and bird markers/habitat polygons (fauna).
- **Latent bug**: `_type`/`_trail` are hardcoded at init (`js/map.js:48–49`) instead of seeded from the store — they match defaults only by coincidence.

## Target Structure

One horizontally scrollable chip row floating over the top of `#map-container` (below the fixed header), with two groups separated by a thin divider:

```
[ Flora ] [ Fauna ] | [ All trails ] [ Jing Xian ] [ Kong Chian ] [ Kah Kee ]
```

- **Type chips** act as multi-select toggles (both on = show everything).
- **Trail chips** act as single-select radios.
- Visuals: rounded-full pills on translucent white (`bg-white/90 backdrop-blur-sm shadow-sm`); active = `bg-blue-500 text-white` (matches the segmented-control accent on catalog); inactive = white bg / gray-700 text / subtle border. Strip uses the existing `.scrollbar-hide` utility (`css/styles.css:119–126`). Roughly 40px tall; map is fully visible and interactive around and below it.
- Taps commit instantly (same live-commit semantics as today).
- Selecting a trail chip **filters only** — it does not zoom. The legend remains the zoom-to-trail affordance; keep the two concerns separate.
- State renders from `$store.app.filterSettings`, so changes made on the catalog page are reflected when returning to the map, and vice versa.

## Filter state contract (shared with the catalog plan)

Promote `$store.app.filterSettings` to the single source of truth:

- Controls **render** from the store (Alpine reactivity keeps them in sync no matter who wrote last).
- Controls **write** via one shared commit helper that lives on the store itself (`commitFilterSettings(patch)`, below) — it replaces the whole object (keeps reactivity simple) and then dispatches `filter-changed`. The event contract stays because `map.js` consumes it imperatively (Leaflet layer add/remove can't be reactive).
- Declarative consumers (chips here, catalog controls/list per the companion plan) read reactively from the store — no event round-trip needed for them.

```js
// added to the Alpine.store('app') definition in js/app.js
// (single shared writer — both pages call this; do not duplicate locally)
commitFilterSettings(patch) {
  const s = this.filterSettings;
  const next = {
    type: { ...s.type, ...(patch.type || {}) },
    trail: patch.trail !== undefined ? patch.trail : s.trail,
    sortBy: patch.sortBy !== undefined ? patch.sortBy : s.sortBy
  };
  this.filterSettings = next;
  window.dispatchEvent(new CustomEvent('filter-changed', { detail: { ...next, type: { ...next.type } } }));
}
```

The spread-copy of `type` in the event detail is load-bearing: `map.js:17` caches `e.detail.type` by reference.

## Changes Required

### `templates/map.html`

Add the chip bar inside `#map-container`, before the legend in DOM order:

```html
<div id="map-filter-bar" x-data="mapFilterBar"
     class="absolute top-2 left-3 right-3 z-20 flex items-center gap-1.5 overflow-x-auto scrollbar-hide touch-pan-x">
  <template x-for="opt in typeOptions" :key="opt.id">
    <button @click="toggleType(opt.id)" :aria-pressed="settings.type[opt.id]"
            class="flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border"
            :class="settings.type[opt.id] ? 'bg-blue-500 text-white border-blue-500' : 'bg-white/90 text-gray-700 border-gray-200'">
      <span x-text="opt.name"></span>
    </button>
  </template>
  <div class="flex-shrink-0 w-px h-5 bg-gray-300 mx-1"></div>
  <template x-for="opt in trailOptions" :key="opt.id">
    <button @click="setTrail(opt.id)"
            class="flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border whitespace-nowrap"
            :class="settings.trail === opt.id ? 'bg-blue-500 text-white border-blue-500' : 'bg-white/90 text-gray-700 border-gray-200'">
      <span x-text="opt.name"></span>
    </button>
  </template>
</div>
```

### `js/components/map-filter-bar.js` (new file)

```js
// js/components/map-filter-bar.js
document.addEventListener('alpine:init', () => {
  Alpine.data('mapFilterBar', () => ({
    get settings() { return Alpine.store('app').filterSettings; },
    typeOptions: [
      { id: 'flora', name: 'Flora' },
      { id: 'fauna', name: 'Fauna' }
    ],
    trailOptions: [
      { id: 'all', name: 'All trails' },
      { id: 'trail-01', name: 'Jing Xian' },
      { id: 'trail-02', name: 'Kong Chian' },
      { id: 'trail-03', name: 'Kah Kee' }
    ],
    toggleType(id) {
      const t = this.settings.type;
      if (t[id]) {
        // guard: never allow an empty map
        if (!t[id === 'flora' ? 'fauna' : 'flora']) return;
      }
      this._commit({ type: { [id]: !t[id] } });
    },
    setTrail(id) {
      this._commit({ trail: id });
    },
    _commit(patch) { Alpine.store('app').commitFilterSettings(patch); }
  }));
});
```

Short trail labels are hardcoded here, mirroring how `filter-modal.js` hardcoded its options (same ids, so filtering logic in `isFiltered()` / `_updateVisibility()` is untouched).

### `index.html`

Shared teardown of the modal system:

- Remove the gear button `<template x-if="$store.app.showFilter">` block (lines 47–51).
- Remove the entire FILTER MODAL block (lines 107–155).
- Scripts: replace the `js/components/filter-modal.js` include (line 162) with `js/components/map-filter-bar.js` — it MUST stay before `vendor/alpine.min.js` (line 168); load order failures are silent in this app.

### `js/app.js`

Remove `showFilter` from the store (line 9) and its assignment in `_handleHash()` (line 91). No other route logic touches it.

### `js/map.js`

Seed initial state from the store inside `_initMap()`, replacing lines 48–49:

```js
const fs = Alpine.store('app').filterSettings;
this._type = { ...fs.type };
this._trail = fs.trail;
```

This fixes the desync bug — which is worse than a mismatch: `_initMap()` runs on the *first* map visit, so filters changed on the catalog page before ever opening the map are actively clobbered today. The `filter-changed` listener at lines 16–20 stays as-is.

Also add `zoomControl: false` to the `L.map()` options (`js/map.js:31–36`). Leaflet's default +/− control renders at the top-left — exactly where the chip strip lands — and being covered by it makes the control untappable. Pinch-zoom and double-tap remain (mobile-first PWA; `maximum-scale=1.0` already set at `index.html:5`) and desktop keeps scroll-wheel/double-click zoom. If desktop +/- buttons turn out to be missed, revisit with a custom-placed control — out of scope here.

### `css/styles.css`

Remove the `.filter-dialog` and `.filter-dialog::backdrop` rules (lines 103–113).

### `js/service-worker.js`

In the precache list: replace `"js/components/filter-modal.js"` (line 97) with `"js/components/map-filter-bar.js"`. Bump `CACHE_NAME`.

## Risks / Notes

- **Empty-map guard**: refusing to turn off the last enabled type chip prevents a blank map; the old modal allowed `{flora:false, fauna:false}` (blank map). Deliberate small behavior change.
- **Landscape PWA mode**: header shrinks to 40px (`css/styles.css:129–142`); the chip row still fits below it — verify visually.
- **Stacking**: chips sit at z-20 over `#route-map` (z-0); Leaflet popups render inside the container so they'll pass under the strip — acceptable.
- **Pre-existing quirk**: legend still lists trails whose markers are filtered out. Out of scope.
- **Empty-map guard UX**: the guard is a silent no-op by design; if it feels unresponsive in testing, add a brief shake or toast later.
- **Accessibility**: chips expose state via `aria-pressed`; color alone isn't a sufficient state indicator.

## Sequencing

This plan and the companion catalog plan (`2026-08-24_catalog_filter_toolbar_pills.md`) share teardown targets (gear button, modal block, `showFilter`, script/CSS/SW entries). **Land both plans together in one PR**, performing the shared teardown once. Do NOT ship this plan alone: catalog's trail/sort UI exists only inside the modal today, so removing the modal without shipping the catalog pills would leave the catalog page filterless. Conversely, catalog-first would leave the map with no filter UI at all.

If implementing sequentially despite this, keep the modal intact until both replacement UIs exist.

## Implementation Steps

1. Add `commitFilterSettings()` to the store in `js/app.js`.
2. Add `js/components/map-filter-bar.js`.
3. Update `templates/map.html` with the chip bar.
4. Wire into `index.html` (script swap, remove gear button + modal block).
5. Clean up `js/app.js` (`showFilter`), `css/styles.css` (dialog rules), update `js/map.js` (store seeding + `zoomControl: false`).
6. Update `js/service-worker.js` precache list, bump cache version.

## Verification

- Open `http://localhost:8080/#map`
- Chip row floats below the header; map pans/zooms freely around it
- Toggle Flora off → trail markers hide, birds stay; Fauna off → birds/polygons hide, trail markers stay; guard blocks turning off both
- Trail chips filter markers per trail; "All trails" restores
- Legend taps still zoom (chips don't zoom)
- Set a filter, switch to Catalog tab and back → chip states persist
- Gear icon gone from header on map/catalog; no console errors; hard-refresh twice to confirm the SW serves the updated precache list
