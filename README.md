# Carousel Studio

A seamless Instagram carousel maker in the style of SCRL. You design on **one continuous canvas**;
the app cuts it into 1080 px slides when you export. "Carousel Studio" is a placeholder name, set in
`src/config/app.ts`.

## Run it

Needs Node 22 or newer.

```bash
npm install
npm run dev      # opens on http://localhost:5173, and on your network IP for phone testing
```

| Command         | What it does                                                    |
| --------------- | --------------------------------------------------------------- |
| `npm run check` | Formatting, lint, types and unit tests. Run before every commit |
| `npm run e2e`   | Browser tests. First time: `npx playwright install chromium`    |
| `npm run build` | Production build in `dist/`, ready for any static host          |

## What works today

Pick one of 34 templates or a blank canvas, fill it with photos, move, resize, rotate and crop them across
cut lines, add text, shapes, light leaks, shadows and paper overlays, and stickers (tape, paper, film, arrows, dates, numbers and more, in any colour), reorder, lock and hide layers, select, group and align several things, flip and straighten photos, put them in twenty frame shapes with borders and shadows, blend them into what is behind, adjust light, colour and effects such as grain and blur, give every photo the same look, put colour behind text, set colour, photo and textured backgrounds, manage slides, undo and redo, show safe zones, preview the swipe, and
export all or some slides as numbered JPG or PNG files. Drafts save on the device. Profile grids (3×1 to 3×3) work too.

It installs on a phone from a link, works offline, and updates itself after each merge. One switch in
GitHub turns that on: see [docs/RELEASES.md](docs/RELEASES.md).

Photos never leave the device. There is no account, tracking or upload, and exported slides carry no
camera or location data.

There is an Android app too, under Releases. It saves slides to the gallery and has no internet access.
Video and the App Store and Play Store versions are planned, not built.

## Where things are

| Read this                                    | To find                                                  |
| -------------------------------------------- | -------------------------------------------------------- |
| [docs/SPEC.md](docs/SPEC.md)                 | Every feature the app should have, and what is built     |
| [docs/WORKFLOWS.md](docs/WORKFLOWS.md)       | Every user flow, step by step, with its edge cases       |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How it works, and the traps to avoid                     |
| [docs/ROADMAP.md](docs/ROADMAP.md)           | **Start here to keep building:** 29 steps, one at a time |
| [docs/RELEASES.md](docs/RELEASES.md)         | How to put it on your phone and send out updates         |
| [docs/REFERENCES.md](docs/REFERENCES.md)     | Open-source projects to learn from, and their licences   |
| [AGENTS.md](AGENTS.md)                       | Rules for AI coding tools working in this repo           |

```
src/
  core/       Document model and all the maths. Plain TypeScript, no UI. Unit tested
  canvas/     Konva drawing: elements, background, guides, photo adjustments, the editor stage
  export/     Renders slices, zips, thumbnails
  state/      Editor and photo stores (Zustand)
  storage/    Drafts and photos in IndexedDB
  data/       Fonts and template JSON files
  features/   Screens: home, editor, preview, export
  ui/         Shared buttons, sliders, dialogs, colour picker
scripts/      Offline copy and update support
e2e/          Browser tests
```
