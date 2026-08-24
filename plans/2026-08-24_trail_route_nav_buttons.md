# Trail Route Prev/Next Navigation Buttons

## Goal

On the overview screen (`#map/overview/<trailId>/<routeId>`), add left/right buttons at the bottom of the page, just above the tab bar. Left navigates to the previous route in the trail, right to the next route. When there is sufficient screen width, the button shows the neighbouring route's title; on narrow screens it falls back to icon-only.

## Background / current flow

1. `parseRoute()` (js/utils.js:55) parses `#map/overview/trail-01/route-06` into `{ screen: 'overview', trailId, routeId }`.
2. `_handleHash()` → `_resolveOverviewParams()` (js/app.js:130) looks up the route and writes a flat params object into `$store.app._routeParams`: `{ title, url, points }`. **Trail/route context is currently discarded** — the component can't know its neighbours.
3. `templates/overview.html` renders via the `clickableImage` component, whose getters reactively read `_routeParams`.
4. Layout fact that makes placement easy: `.overview-image-square` (css/styles.css:51) is sized to exactly fill the space between header and tab bar (`calc(100dvh - 56px - 56px - env(safe-area-inset-bottom))`), so the overview page never scrolls. An absolutely-positioned bar at the bottom of `#route-overview` is therefore always visible directly above the navbar — no `position: fixed` needed.
5. Route IDs are not guaranteed contiguous: `trail-03` skips `route-02` (goes 01, 03, 04…). Neighbours must be computed from a sorted list of keys, never by string/number arithmetic like `route-N ± 1`.

## Changes

### 1. `js/utils.js` — ordered route ID helper

```js
function getOrderedRouteIds(trail) {
  if (!trail || !trail.route) return [];
  return Object.keys(trail.route).sort((a, b) => {
    const na = parseInt(a.replace(/\D/g, ''), 10);
    const nb = parseInt(b.replace(/\D/g, ''), 10);
    return na - nb;
  });
}
```

Sorting by numeric suffix rather than trusting key insertion order makes this robust against future data edits.

### 2. `js/app.js` — expose neighbours in `_resolveOverviewParams()`

After resolving the current route, attach navigation context to `_routeParams`:

```js
const ids = getOrderedRouteIds(trail);
const idx = ids.indexOf(routeId);
const mkNeighbour = (id) => id
  ? { id, title: trail.route[id].title || id }
  : null;
this._routeParams = {
  title: route.title,
  url: route.imageRef,
  points: /* existing mapping */,
  trailId,
  routeId,
  prevRoute: mkNeighbour(idx > 0 ? ids[idx - 1] : null),
  nextRoute: idx !== -1 && idx < ids.length - 1 ? mkNeighbour(ids[idx + 1]) : null
};
```

Components keep reading everything from `$store.app._routeParams`, per the established data-flow pattern.

### 3. `templates/overview.html` — nav strip above the tab bar

Append inside the root `x-data="clickableImage"` div:

```html
<div class="absolute bottom-0 left-0 right-0 z-10 flex items-stretch border-t border-gray-200 bg-white/95 backdrop-blur"
     x-show="prevRoute || nextRoute">
  <button @click="goToRoute(prevRoute)" :disabled="!prevRoute"
          aria-label="Previous stop"
          class="flex-1 h-12 flex items-center justify-center gap-2 px-3 min-w-0 transition-colors"
          :class="prevRoute ? 'text-gray-700 active:bg-gray-100' : 'text-gray-300'">
    <span class="material-icons">chevron_left</span>
    <span class="hidden sm:block text-sm truncate max-w-[14rem]"
          x-text="prevRoute ? prevRoute.title : ''"></span>
  </button>
  <button @click="goToRoute(nextRoute)" :disabled="!nextRoute"
          aria-label="Next stop"
          class="flex-1 h-12 flex items-center justify-center gap-2 px-3 min-w-0 transition-colors"
          :class="nextRoute ? 'text-gray-700 active:bg-gray-100' : 'text-gray-300'">
    <span class="hidden sm:block text-sm truncate max-w-[14rem]"
          x-text="nextRoute ? nextRoute.title : ''"></span>
    <span class="material-icons">chevron_right</span>
  </button>
</div>
```

(`aria-label`s are needed because below `sm` the buttons are icon-only.)

Design notes:

- **"Sufficient space"** is handled with responsive classes (`hidden sm:block`) rather than JS width measurement: below `sm` (640px — i.e. phones) buttons are icon-only; at `sm` and up the neighbour's title appears, truncated via `truncate max-w-[14rem]` since titles like "Kong Chian Administration Centre (I)" can be long. This keeps the bar usable at every width with zero measurement code.
- **Boundaries**: disabled (greyed, non-interactive) rather than hidden — keeps both buttons present for layout stability and communicates "you're at the start/end of the trail". No wrap-around, consistent with how a physical trail walk works and with the species-image gallery convention.
- The whole strip hides when neither neighbour exists (single-route trail).

### 4. `js/components/clickable-image.js` — navigation action + reset behaviour

Add getters and method to the `clickableImage` component:

```js
get prevRoute() { return this.params.prevRoute || null; },
get nextRoute() { return this.params.nextRoute || null; },

goToRoute(neighbour) {
  if (!neighbour || !this.params.trailId) return;
  Alpine.store('app').navigate(
    'overview',
    '#map/overview/' + this.params.trailId + '/' + neighbour.id
  );
},
```

Notes:

- Uses the store's `navigate()` helper → `pushState` + `_handleHash()`, same as every other in-app link. Each hop adds a history entry; the header back arrow already calls `history.back()`, so users can retrace steps through routes. Consistent with species-detail behaviour.
- The existing `$watch('imageUrl', …)` in `init()` resets image state on URL change, so navigating to the next route correctly clears `imageLoaded`/bounds while the new image loads. No change needed there.
- Header title updates automatically because `_handleHash()` re-reads `_routeParams.title`.

### 5. `css/styles.css` — landscape clipping fix only

The strip itself uses Tailwind utilities only. `#route-overview` is already `relative`, so `absolute bottom-0` anchors to it. No ancestor applies `transform`/`filter` to this subtree, so no fixed-positioning containing-block pitfalls arise (and we're not using `fixed` anyway).

One CSS change is needed: in the landscape standalone media query (css/styles.css:129), `.overview-image-square`'s hardcoded 56px header constant must become `var(--header-h, 56px)` (the query sets it to 40px), otherwise content overflows `main` by 16px and `overflow-hidden` clips the bottom of the strip.

## Files to modify

| File | What |
|---|---|
| `js/utils.js` | Add `getOrderedRouteIds()` |
| `js/app.js` | Extend `_resolveOverviewParams()` with `trailId`, `routeId`, `prevRoute`, `nextRoute` |
| `templates/overview.html` | Bottom nav strip markup |
| `js/components/clickable-image.js` | `prevRoute`/`nextRoute` getters, `goToRoute()`, optional `_resizeObserver` disconnect fix |
| `css/styles.css` | Landscape PWA: use `--header-h` in `.overview-image-square` height so the strip isn't clipped |

No new files → service-worker precache list untouched. Script load order unchanged.

## Edge cases

- **First/last route in trail** → respective button disabled.
- **Non-contiguous route IDs** (trail-03) → handled by sorted-key lookup.
- **Garbage hash mid-session** (`#map/overview/trail-99/route-99`) → `_resolveOverviewParams()` early-returns, leaving the previous route's `_routeParams` in place. Since `parseRoute` still yields `screen: 'overview'`, the stale image *and* the nav strip stay visible with stale neighbours; tapping a button then navigates using the stale-but-valid `trailId`, silently "repairing" the URL. Cold-load garbage is fine (empty `_routeParams` → strip hidden). This pre-existing staleness quirk isn't worsened by the strip, but note that a fix (redirect to `#map` on unresolvable overview hash) would also clean up header-title staleness — optional follow-up.
- **Bottom-edge hotspots**: several routes have hotspots at `top: 0.9` with `size: 50`; on short viewports the ~48px strip can partially occlude their tap area since it overlays rather than shrinks layout. Decision: accept for v1 (hotspot remains mostly tappable above the strip; occlusion only bites on very short screens) and revisit if reported. Alternative if needed later: reduce `.overview-image-square` height when `prevRoute || nextRoute`.
- **Landscape standalone PWA** (pre-existing bug made visible): the landscape media query (css/styles.css:129) recomputes `main`'s height with a 40px header but `.overview-image-square`/`#route-overview` keep 56px constants, making content 16px taller than `main`. With `overflow-hidden`, the bottom 16px of the pinned strip gets clipped (~⅓ of the button). Fix alongside this feature by switching those two rules to use `--header-h` (already set to 40px there) instead of hardcoded 56px.
- **Rapid tapping** → each tap pushes a history entry; harmless, matches other nav links. Note the header back arrow may now walk back through several overview routes before exiting to the map — consistent with species-detail behaviour, accepted.
- **Safe areas** → strip sits inside `main`, which already ends above the tab bar incl. `env(safe-area-inset-bottom)` padding; nothing extra needed.
- **Pre-existing observer leak amplified**: `onImageLoad` registers a fresh `ResizeObserver` per image load without disconnecting the previous one (js/components/clickable-image.js:46). Route hopping multiplies loads. Not this feature's job, but cheap to fix here: keep a `_resizeObserver` property and `.disconnect()` before reassigning.

## Verification

- `python3 -m http.server 8080`, open `http://localhost:8080/#map/overview/trail-01/route-06` ("College Butterfly Garden")
- Right button shows "Outside College Reception (I)" (route-07); left shows "Central Plaza (III)" (route-05). Icon-only below ~640px (devtools responsive mode)
- Tap right → advances to route-07, header title updates, hotspots reload; tap left → back to route-05
- On `route-01` of any trail → left disabled; on last route → right disabled
- Trail-03 (skips route-02): from route-01 the right button goes to route-03
- Header back arrow still walks history through visited routes
- Hotspots near the image bottom edge still tappable on a short viewport (e.g. iPhone SE size)
- Landscape standalone PWA: strip fully visible after the `--header-h` fix
- Map tab, catalog, etc. unaffected

---

# Bonus (separate feature): swipe between routes

**Difficulty: low.** The exact gesture-recognition pattern already exists in this codebase — see `plans/2026-08-20_swipeable-species-image.md` (axis-locking touchstart/move/end, `{ passive: false }` move listener, threshold-based trigger). Swiping would reuse it nearly verbatim, swapping `imageIndex--/++` for `goToRoute(prevRoute)/goToRoute(nextRoute)`.

Sketch of what it would involve (~40–60 lines, contained to `overview.html` + `clickable-image.js`):

1. Attach touch listeners to the overview container via `x-init` + `addEventListener(..., { passive: false })`. (The species plan justified programmatic listeners by claiming Alpine registers `@touchmove` as passive by default — that's actually wrong: vendored Alpine 3.14.9 only sets `passive: true` with an explicit `.passive` modifier, and element-level touch listeners are non-passive per spec, so declarative `@touchmove.prevent` would also work. Programmatic `{ passive: false }` remains the safer habit; conclusion unchanged.)
2. Axis-lock after ~10px of movement: vertical wins (page could scroll if layout ever grows beyond the viewport), horizontal swipes over ~50px navigate to prev/next route.
3. `touch-action: pan-y; user-select: none` on the container (css already does this for species images).
4. Optional desktop nicety: `←`/`→` keyboard listeners — trivially added in the same change.

Known interactions to watch:

- **Hotspot taps**: taps must still open species. Touchmove suppresses click synthesis once movement exceeds the slop radius, but track a `_swiped` flag anyway and guard hotspot clicks (same trick as the lightbox in the species plan).
- **iOS system edge-swipe**: horizontal swipes starting within ~20px of the left/right screen edge trigger Safari's back/forward gesture and may never reach our handler — meaning "swipe back a route" from the edge silently does browser-history-back instead. Test on device; if it bites, add an inset dead-zone or accept the overlap since both actions go "back".
- **No slide animation** without dual-rendering two images and transforming a track — v1 would navigate instantly on release, matching the shipped species-image behaviour. A true sliding transition is where most of the remaining complexity would live (preloading neighbour images, transform bookkeeping); treat as a follow-up if instant-swap feels abrupt.
- **History spam**: each swipe pushes an entry (consistent with buttons). Fine, but worth noting.

Estimated effort: half a day including device testing (iOS Safari rubber-banding, Android Chrome scroll slop, and edge-swipe interception are the usual suspects). Recommend shipping the buttons first, then layering swipe on top since they share `goToRoute()` and the boundary logic.
