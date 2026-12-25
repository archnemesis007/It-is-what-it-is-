# Working in this repo

Instructions for AI coding tools and people. Read `docs/ARCHITECTURE.md` before touching the canvas,
export or data model.

## The five rules

1. **One canvas.** Elements use global coordinates and never store a slide number. Work out the slide
   from `x` with `slideIndexAt` when you need it.
2. **One renderer.** `src/canvas/ElementView.tsx` draws elements for the editor, preview, thumbnails
   and export. Never write a second drawing path; it will drift and exports will stop matching.
3. **The document is plain JSON.** No Blobs, DOM or Konva nodes, or functions in `Doc`. Photos are
   referenced by `assetId`.
4. **`src/core` stays pure.** No React, Konva, browser globals or imports from other folders. ESLint
   enforces it.
5. **One gesture, one undo.** Continuous changes call `previewEdit`/`previewPatch`, then `settle`
   once. Single changes call `apply` or `patch`. Never edit the document any other way.

## When asked for a step

"Do step N" means that step in `docs/ROADMAP.md`, and nothing after it. "Do session N" means the steps
listed for it, in order, each one tested before the next is started. Finish by listing what the
person should try, in plain language. Commit or push only when they ask.

## Privacy

This repository is public, and so is everything ever committed to it, even after deletion.

- Never commit passwords, keys, tokens, email addresses, phone numbers, locations, real people's photos,
  chat logs, or details about the owner or their devices. Scratch files go in `private/`, which Git
  ignores.
- The app sends nothing anywhere: no analytics, remote fonts or uploads. Photos stay on the device, and
  exports carry no camera or location data. `e2e/privacy.spec.ts` checks this. Ask before changing it.

## Before you finish

- `npm run check` passes, and `npm run e2e` passes if you touched canvas, export, storage or gestures.
- Try the change with touch emulation at 390 px wide, not only with a mouse.
- New logic in `src/core` has a unit test.
- Update the feature's status in `docs/SPEC.md`. Mark the step done in `docs/ROADMAP.md` and move its
  "Next" line on.

## Recipes

**Add a template.** Create `src/data/templates/<id>.json` (copy an existing one), list it first in
`index.ts`. `x`/`y` are the _centre_ of each layer. Slides are 360 wide; heights are in
`SLIDE_HEIGHT`. Only list fields that differ from the defaults in `core/factory.ts`. Tests validate it. `rows`
makes it a profile grid. Give it `tags` to be found by. Look at the finished picture on the home screen: text
wraps when it is wider than its box, and a long word can hide behind a photo. Draw your own designs; do not
copy a paid template or another creator's.

**Add a property to an element** (for example `flipX`).

1. Add it to the type in `core/types.ts` and its default in `core/factory.ts`.
2. Bump `SCHEMA_VERSION` and add a step in `core/migrate.ts`, so existing drafts still open.
3. Draw it in `ElementView.tsx`. Preview and export then work with no further changes.
4. Add the control in `features/editor/panels/ElementPanels.tsx`.

**Add an element type** (for example `sticker`). As above, plus: a case in `Body` in
`ElementView.tsx`, a case in `core/templates.ts`, an entry in `PANELS_FOR` in `Dock.tsx`, its panel,
and its keys in `templates.test.ts`. TypeScript points out most of what you miss.

**Add a look.** Add its name to `LookName` in `core/types.ts`, its numbers to `LOOKS` in `core/looks.ts`, and
its label to `CHOICES` in `LooksPanel.tsx`. Never rename a shipped look; saved drafts depend on it.

**Add a sticker.** Add it to `STICKERS` in `core/stickerArt.ts`; the library, search and tests pick it up.
Draw it ourselves or check its licence. Never rename the `id` of a shipped sticker or change its
drawing; saved drafts store only the `id`.

**Add an overlay or a texture.** Overlays: `OverlayId` in `core/types.ts`, `OVERLAYS` in `core/overlays.ts`
and its drawing in `canvas/overlayArt.ts`. Textures: `TextureName`, `canvas/textures.ts` and `TEXTURES` in
`BackgroundPanel.tsx`. Check that it still looks right three slides wide. The rule for stickers about ids
and drawings applies here too.

**Make a list reorderable.** Use `useReorder` from `src/ui`, as the Layers and Slides panels do.

**Add a font.** Install its Fontsource package, import it and list it in `data/fonts.ts`. Check its
licence is OFL, Apache or similar. Each one makes the app bigger. Never rename a shipped `family`; saved drafts depend on it.

**Borrow an idea from another project.** Follow `docs/REFERENCES.md`: licence first, one feature at a
time, re-implement rather than paste.

**Release.** Merging to `main` publishes to everyone. Never edit version numbers for a release, and never
change a project's shape without a migration: people's drafts go through it. See `docs/RELEASES.md`.

**Android.** `android/` is a small shell around the same app. Never change its `applicationId` again (it
became `com.archnemesis007.seamless` in the 0.1.8 rename to seamless, and that change stranded the old
app's drafts except through a backup), the
`server` part of `capacitor.config.json`, `scripts/android/key.mjs` or `android/signing-certificate.crt`:
installed apps would lose their drafts or refuse updates. Never add the INTERNET permission or any other network permission, and never weaken
`res/xml/network_security_config.xml`: the app works fully offline. Releases must
keep `--latest=false`, as another app looks for its updates at the latest release. What only the app can do
is in `src/platform/`.

## Style

- British spelling in the interface. Short, plain sentences. Errors say what to do next.
- Accent green is for selection, cut lines and the main action only.
- Comments explain why, not what.
- Ask before adding a dependency.
