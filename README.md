# Marvel Master List — Watch Tracker

A dark, cinematic watch-list tracker for every Marvel film, series, special and one-shot in `all_marvels.txt`. Built with Next.js, React and Tailwind CSS.

## Features

- All 246 titles across 17 collections, in the source list's order
- Search, category filtering, sort by list order / release year / A–Z
- Mark titles or entire collections as watched, with per-collection progress
- "Surprise me" random pick that jumps to a title
- Progress ring, remaining count and upcoming count
- Watched state persisted in `localStorage`, synced across tabs
- Hide-watched filter, collapsible sections and reset-with-confirm
- Responsive layout: sticky sidebar on desktop, scrollable category chips on mobile
- Keyboard shortcut: press `/` to focus search

## Getting started

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Data

The app reads `app/_lib/marvels.json`, generated from `all_marvels.txt`:

```bash
npm run data
```

The generator (`scripts/generate-marvel-data.mjs`) preserves source order, derives slugs, parses release years and flags upcoming titles. Re-run it whenever the source list changes.

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — production build
- `npm run start` — serve the production build
- `npm run lint` — run ESLint
- `npm run data` — regenerate the title data from `all_marvels.txt`
