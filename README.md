# HC Garden — A Nature Walking Trail Guide

A static web app for exploring the rich biodiversity of Hwa Chong Institution's garden campus.

Originally built as a React Native mobile app, now converted to a pure HTML/CSS/JS site deployable on GitHub Pages.

## Features

- **Interactive map** with Leaflet — trail routes, species markers, and polygon regions
- **Flora & Fauna catalog** — searchable, filterable, sortable species list
- **Species detail pages** — image gallery, scientific name formatting, location links
- **Clickable hotspot images** — pulsing markers on trail point photos
- **Filter modal** — filter by type (flora/fauna), trail, and sort order
- **Historical photos** — archived images of the campus
- **Campus landmarks** — descriptions, credited photos when available, and links to nearby trail stops

## Tech Stack

| Layer | Library | Version |
|-------|---------|---------|
| Reactivity | Alpine.js | 3.14.9 |
| Styling | Tailwind CSS | 3.4.17 |
| Maps | Leaflet | 1.9.4 |
| Fonts | Lato, Material Icons, Precious | local |

All dependencies are vendored locally — no CDN required at runtime.

## Project Structure

```
├── index.html              # Single-page app entry point
├── data.json               # Species, campus landmarks, trails, and history
├── data.md                 # Full data model documentation
├── manifest.json           # PWA manifest
├── .nojekyll               # Disables Jekyll processing on GitHub Pages
├── css/
│   └── styles.css          # Custom styles, animations, Leaflet overrides
├── vendor/                 # Vendored third-party libraries
│   ├── alpine.min.js       # Alpine.js
│   ├── tailwind.js         # Tailwind CSS CDN build
│   ├── leaflet.js          # Leaflet JS
│   └── leaflet.css         # Leaflet styles
├── js/
│   ├── app.js              # Alpine store, routing, data loading
│   ├── utils.js            # Haversine distance, name formatting, Imgur URL sizing
│   ├── map.js              # Leaflet map initialization and markers
│   └── components/
│       ├── filter-modal.js # Type/trail/sort filters
│       ├── ff-list.js      # Flora & fauna list with search
│       ├── ff-entry.js     # Species detail with lightbox gallery
│       └── clickable-image.js  # Hotspot image with pulsing circles
├── templates/              # HTML fragments loaded at runtime via x-html
│   ├── campus.html
│   ├── catalog.html
│   ├── history.html
│   ├── info.html
│   ├── map.html
│   ├── overview.html
│   └── species.html
├── assets/
│   ├── *.jpg, *.png        # Species and trail point images
│   ├── maps/map_all.png    # Map overlay image
│   ├── fonts/              # Lato, Material Icons, Precious font files
│   ├── homeimage.jpg       # Home screen hero image
│   ├── flora.jpg           # Flora circle button image
│   └── fauna.jpg           # Fauna circle button image
├── service-worker.js       # Root-scoped offline cache for local assets
└── archive/
    └── download_images.sh  # Script to download missing Imgur images
```

## Local Development

```bash
python3 -m http.server 8080
# Open http://localhost:8080
```

## Deployment (GitHub Pages)

1. Push to a GitHub repository
2. Go to Settings → Pages → Source: Deploy from branch `main` / `/ (root)`
3. The site will be live at `https://<username>.github.io/<repo>/`

## Data

Species, campus landmarks, trails, and historical photos live in `data.json`.

For a detailed description of every field (species entries, GPS coordinates, habitat polygons, etc.), see [`data.md`](data.md).

Legacy photos load from Imgur. Add approved campus and species photos under `assets/campus/` and `assets/species/`. The web app caches the local shell and same-origin media as they load. Online map tiles and Imgur photos require a connection.

## Mobile projects

Use Node.js 22 or later. Confirm the app identifier with the school before registering a store listing or generating production projects. `sg.edu.hci.hcgarden` is provisional. Reuse the existing listing’s identifier if shipping an update.

```bash
npm ci
npm run build:mobile
npx cap add android
npx cap add ios --packagemanager SPM
npm run sync:mobile
```

Run each `cap add` once per local checkout. Open the Android project with `npx cap open android` and the iOS project on a Mac with `npx cap open ios`. The generated projects provide a starting point for device tests. Add native location support, store artwork, and signing before production builds. See the [release plan](plans/2026-12-06_campus_refresh_and_mobile_release.md) for the remaining work.

### Separate Android preview
Use a fresh checkout with Node 22+, JDK 21 and Android SDK 36. Run `npm ci`, `npm run build:mobile`, `npx cap add android`, then `node scripts/android-preview.mjs` and `cd android && ./gradlew assembleDebug`. This applies a preview label and icon to the generated Android project and adds .preview to the debug ID. Use a clean generated project for production. The debug signing key is local to the build machine.
