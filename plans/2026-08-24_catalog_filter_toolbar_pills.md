# Plan: Inline Filter Pills in Catalog Toolbar

## Motivation

The filter modal covers the screen when opened over the catalog, and its Type section duplicates the segmented control that already sits at the top of the page. Move the remaining filters (trail, sort) inline into the page flow as compact pills — part of the layout, so nothing ever overlays the list — and drop the redundant type section.

## Current Structure

- `templates/catalog.html`: segmented control (type: All/Flora/Fauna) → search bar → scrolling list with a magic-number height (`max-height:calc(100dvh - 120px)`, line 25).
- The modal contributes trail + sortBy (and a redundant type) via the `filter-changed` event; `ffList` listens (`js/components/ff-list.js:26–30`) and copies values into local props used by `isFiltered()` (lines 104–112) and `getDisplayList()` (lines 114–122).
- Choosing "Distance" sort without a geolocation fix triggers a blocking `alert()` (`filter-modal.js:45–48`).
- Note: today the segmented control is page-local — tapping "Flora" there does **not** affect the map. This plan deliberately makes type state shared across pages (see contract below).

## Target Structure

```
┌──────────────────────────────┐
│  [ All | Flora | Fauna ]     │  ← segmented control (unchanged, sole owner of Type)
│  🔍 Search                   │  ← search bar (unchanged)
│  [Trail: All trails ▾] [A–Z|Distance] │  ← NEW filter row
│  ─────────────────────────   │
│  list (fills remaining space)│
└──────────────────────────────┘
```

- **Trail pill**: native `<select>` styled as a pill (`appearance-none` + `expand_more` chevron). Native pickers give iOS/Android sheet/wheel UX for free with zero JS. Options use short labels ("All trails", "Jing Xian", "Kong Chian", "Kah Kee") but real trail ids as values.
- **Sort toggle**: compact two-segment control ("A–Z" / "Distance"), same visual idiom as the type segmented control above it.
- Taps commit instantly; no Apply button (matches existing semantics).
- Type becomes shared state: the segmented control now writes `$store.app.filterSettings.type` and dispatches, so it stays in sync with the map chip row (companion plan).

## Filter state contract (shared with the map plan)

`$store.app.filterSettings` is the single source of truth. Declarative consumers read reactively from the store (no event round-trip); writers replace the whole object and dispatch `filter-changed` for imperative consumers (`map.js`). Alpine tracks dependencies through getter chains fine because writers always replace the entire object.

## Changes Required

### `templates/catalog.html`

- Root div: add `flex flex-col h-full` to the `x-data="ffList"` wrapper.
- Insert the filter row between search bar and list:

```html
<!-- Filter row -->
<div class="flex items-center gap-2 px-3 py-2 border-b border-gray-200">
  <div class="relative flex-1 max-w-[180px]">
    <select x-model="trail" @change="setTrail($event.target.value)"
            class="w-full appearance-none bg-gray-100 rounded-full pl-3 pr-8 py-1.5 text-sm text-gray-700 outline-none">
      <option value="all">All trails</option>
      <option value="trail-01">Jing Xian</option>
      <option value="trail-02">Kong Chian</option>
      <option value="trail-03">Kah Kee</option>
    </select>
    <span class="material-icons absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none">expand_more</span>
  </div>
  <div class="flex ml-auto rounded-full overflow-hidden border border-gray-300 text-xs font-medium">
    <button class="px-3 py-1.5 transition-colors"
            :class="sortBy === 'alphabetical' ? 'bg-blue-500 text-white' : 'bg-white text-gray-700'"
            @click="setSort('alphabetical')">A–Z</button>
    <button class="px-3 py-1.5 border-l border-gray-300 transition-colors"
            :class="sortBy === 'distance' ? 'bg-blue-500 text-white' : 'bg-white text-gray-700'"
            @click="setSort('distance')">Distance</button>
  </div>
</div>
```

- List wrapper: drop the inline `max-height` calc, use `class="flex-1 min-h-0 overflow-y-auto"`.

### `index.html`

- `#route-catalog` container (line 66): change `overflow-y-auto` → `overflow-hidden` — the inner list becomes the only scroller (removes the double-scroll-container quirk that the magic number was papering over).
- Toast markup + helper (below), replacing the geolocation `alert()`.
- If the map chip-row plan hasn't landed yet, also perform the shared teardown described there (gear button block lines 47–51, FILTER MODAL block lines 107–155, script swap of `filter-modal.js`, `showFilter` in `app.js`, `.filter-dialog` CSS, SW entry).

### `js/components/ff-list.js`

Replace local `activeType` / `trail` / `sortBy` data props with store-backed getters and commit helpers:

```js
get _fs() { return Alpine.store('app').filterSettings; },
get type() { return this._fs.type; },          // isFiltered()/type reads keep working
get activeType() {
  const t = this._fs.type;
  if (t.flora && !t.fauna) return 'flora';
  if (!t.flora && t.fauna) return 'fauna';
  return 'all';
},
get trail() { return this._fs.trail; },
get sortBy() { return this._fs.sortBy; },

_commit(patch) {
  const s = this._fs;
  const next = {
    type: { ...s.type, ...(patch.type || {}) },
    trail: patch.trail !== undefined ? patch.trail : s.trail,
    sortBy: patch.sortBy !== undefined ? patch.sortBy : s.sortBy
  };
  Alpine.store('app').filterSettings = next;
  window.dispatchEvent(new CustomEvent('filter-changed', { detail: { ...next, type: { ...next.type } } }));
},

setActiveType(label) {
  const map = {
    all:   { flora: true,  fauna: true  },
    flora: { flora: true,  fauna: false },
    fauna: { flora: false, fauna: true  }
  };
  this._commit({ type: map[label] });
},
setTrail(v)  { this._commit({ trail: v }); },
setSort(v)   {
  if (v === 'distance' && !this._hasLocation()) {
    showToast("Still finding your location — try again shortly");
    return;
  }
  this._commit({ sortBy: v });
},
_hasLocation() { return window._userLat != null && window._userLon != null; },
```

Also:

- Delete the old `type` getter/setter pair, the `filter-changed` listener in `init()` (lines 26–30 — reactive store reads make it unnecessary), and the old `setActiveType` one-liner.
- `isFiltered()`, `isSearched()`, `getDisplayList()`, `_buildLists()` need no logic changes — they read through the new getters.
- Keep `_startWatchingLocation()` unchanged (it feeds `window._userLat/_userLon`; note distance ordering only refreshes on `_buildLists()`, which the watcher already calls).

### Toast utility (replaces the geolocation alert)

`js/utils.js` — add:

```js
function showToast(message, duration = 2500) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'fixed left-1/2 bottom-20 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-gray-800 text-white text-sm shadow-lg transition-opacity duration-300 pointer-events-none';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.style.opacity = '1';
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.style.opacity = '0'; }, duration);
}
```

(No extra markup needed — created on first use. Sits above the tab bar at z-40.)

### Service worker

No precache changes for this plan alone: no files added or removed (`utils.js` is already cached). If performing the shared teardown, apply the swap/bump from the map plan.

## Risks

- **Reactivity via getters**: safe here because every write replaces the whole `filterSettings` object, firing property-level subscriptions. Don't mutate nested fields in place.
- **Scroll refactor**: making the inner list the sole scroller changes keyboard/scroll behavior slightly on iOS; test search focus doesn't cause double-jump scrolling.
- **Behavior change (intentional)**: type filter now syncs between catalog segmented control and map chips; previously each was isolated.
- **Trail select vs long names**: short labels are hardcoded, mirroring current modal options; ids are what filtering matches on (`details.locations.includes(trail)` substring check unaffected by labels).

## Implementation Steps

1. Add `showToast()` to `js/utils.js`.
2. Update `templates/catalog.html` (flex column root, filter row, list flex sizing).
3. Update `index.html` (`#route-catalog` overflow).
4. Refactor `js/components/ff-list.js` to store-backed getters + setters per above.
5. Shared teardown if not yet done by the map plan.

## Verification

- Open `http://localhost:8080/#catalog`
- Filter row shows Trail pill + A–Z/Distance toggle under the search bar; nothing overlays the list
- Trail select filters the list (e.g. Jing Xian shows only species located there); "All trails" restores
- A–Z ↔ Distance reorders; without location granted, Distance tap shows a toast (no blocking alert); after granting location, distance sort works
- Segmented control still filters types and now stays in sync with map chips (change type/trail on map → return to catalog → controls reflect it)
- List scrolls smoothly to the last entry; no double scrollbar; landscape PWA mode OK
