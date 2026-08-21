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
├── data.json               # Firebase data dump (species, trails, history)
├── data.md                 # Full data model documentation
├── manifest.json           # PWA manifest
├── .nojekyll               # Disables Jekyll processing on GitHub Pages
├── css/
│   ├── styles.css          # Custom styles, animations, Leaflet overrides
│   └── leaflet.css         # Leaflet styles (vendored)
├── vendor/                 # Vendored third-party libraries
│   ├── alpine.min.js       # Alpine.js
│   ├── tailwind.js         # Tailwind CSS CDN build
│   ├── leaflet.js          # Leaflet JS
│   └── leaflet.css         # Leaflet styles
├── js/
│   ├── app.js              # Alpine store, routing, data loading
│   ├── utils.js            # Haversine distance, name formatting, URL rewriting
│   ├── map.js              # Leaflet map initialization and markers
│   ├── service-worker.js   # Offline caching for assets and Imgur images
│   └── components/
│       ├── filter-modal.js # Type/trail/sort filters
│       ├── ff-list.js      # Flora & fauna list with search
│       ├── ff-entry.js     # Species detail with lightbox gallery
│       └── clickable-image.js  # Hotspot image with pulsing circles
├── templates/              # HTML fragments loaded at runtime via x-html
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

All species, trail, and historical data lives in `data.json` — a Firebase Realtime Database export for static hosting. The file has three top-level sections: `flora&fauna` (species dictionary), `historical` (photos), and `map` (trails and routes).

For a detailed description of every field (species entries, GPS coordinates, habitat polygons, etc.), see [`data.md`](data.md).

Images are served directly from Imgur at runtime.
