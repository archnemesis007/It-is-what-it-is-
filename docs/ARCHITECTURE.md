# Architecture

## The idea

A project is one wide artboard. Slides are only places where it will be cut.

```mermaid
flowchart TD
  Doc["Doc (plain JSON)<br/>slides, background, elements"] --> View["ElementView + BackgroundView<br/>the only drawing code"]
  View --> Stage[Editor stage<br/>proxies, any zoom]
  View --> Slice["renderSlice(rect, scale)<br/>hidden stage"]
  Slice --> Preview
  Slice --> Thumbnails
  Slice --> Export["Export<br/>stored copies, 3x, one slide at a time"]
```

**Stack:** React, TypeScript, Vite, Tailwind, Konva (`react-konva`), Zustand, IndexedDB (`idb`), JSZip.
There is no server. TypeScript stays on 6.0 until `typescript-eslint` supports 7.

## Coordinates

- A slide is 360 logical px wide at every ratio. Export multiplies by 3, giving 1080.
- `x` runs from 0 to `slides × 360`. An element's `x`, `y` is its **centre**.
- Crop is stored as zoom, a focus point from 0 to 1, an angle, and whether to fit or fill. It holds at
  any frame or photo size.
- `elements` is in paint order. The first is at the back.

## Decisions, and why

**Snapshot undo, not commands.** Documents are immutable and share unchanged elements, so a snapshot
costs little and there is nothing to invert. `history.ts` turns a gesture into a single step.

**An element belongs to the slide holding its centre.** Slide operations need some rule for elements
that cross a cut line. This one never tears anything apart. Strips and photos behind two or more
whole slides stretch or shrink instead (`spanOf` in `slides.ts`).

**Konva owns an element while it is being dragged.** The document changes once, on release. Resizing
is different: the frame must be redrawn at each step or it would look stretched, so `EditorStage`
holds a `live` copy until release.

**A group is only a shared id.** Members keep their own positions and layers, so grouping never changes
how anything looks, and there is no nesting. `select` takes the whole group; `selectOnly` reaches one
member. Slide operations move a group as one (`ownersIn` in `slides.ts`). Copies get a new group id.

**A text background lies inside the element's box.** Padding makes the text narrower and the box taller, so
handles and snapping include the colour. Padding is a multiple of the font size, so it scales with the
text. `backgroundBlocks` in `canvas/text.ts` measures the lines with Konva, as drawing does.

**Curved and stacked text is placed letter by letter.** Konva draws only straight text, so `core/flow.ts`
works out where each letter goes and `FlowText` draws them. Such text never wraps, and its box is always
the size of its letters: `fitText` sets the width as well as the height. Scripts whose letters join up,
such as Arabic, come apart on a curve.

**Adjustments are baked, not filtered.** `bake` in `canvas/bake.ts` turns a photo and its settings into a
new canvas with one WebGL shader. `useAdjusted` calls it inside `ElementView`, so the editor, preview,
thumbnails and export all share it; the editor passes a proxy and export passes the stored copy. It redraws
only when the photo or a setting changes. Without WebGL 2 the panel says so. If a photo cannot be
baked during export, the export stops instead of leaving it unadjusted. Never use `canvas.filter`, which
Safari has long lacked.

**Grain, blur and sharpen are sized by the photo.** `canvas/shaders.ts` measures them as fractions of the
longest side, never in pixels, so a 1200 px proxy and the capped stored copy look the same. Blurs are worked
out on a smaller copy. The vignette follows the frame instead, so cropping cannot remove it.

**A look is a name and an intensity.** `settingsOf` in `core/looks.ts` adds it to the photo's own
adjustments just before drawing, so neither overwrites the other and every renderer gets the same result.
Drafts store only the name. Once the app has users, do not change a look's numbers; add a new look.

**View settings are not in the document.** Cut lines, snapping and safe zones live in `state/view.ts` and
localStorage, so they are not undoable and `renderSlice` never sees them.

**Safe zones are estimates.** `core/safeZones.ts` holds them. Instagram publishes margins only for story ads
(14% at the top, 35% at the bottom). Ordinary stories cover less at the bottom, so we shade 20%.
Correct the numbers there if a real phone disagrees.

**Every slide is cut, even when some are left out.** Choosing then takes effect at once, and file numbers
cannot shift.

**Photos are stored once and referenced.** Duplicated drafts share them. `removeUnusedAssets` clears
any that no draft uses.

## Where this differs from the original brief

| Brief                                     | Here                                   | Why                                                                                                                                                |
| ----------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Slice the visible stage with `toDataURL`  | Render each slice on a hidden stage    | The visible stage is zoomed and panned, so its coordinates are wrong, and it holds low-resolution copies                                           |
| Profile grids in the post ratio           | Always 3:4 tiles                       | Profiles [show about 3:4](https://creatorflow.so/blog/instagram-post-size-guide/). 4:5 tiles would lose about 34 px each side, breaking every seam |
| 10+ slides                                | Up to 20                               | [Instagram's limit](https://www.socialfaktory.com/blog/instagram-carousel-size)                                                                    |
| `slide-1.png`                             | `slide-01.png`                         | Otherwise slide 10 sorts before slide 2                                                                                                            |
| Open Instagram with `instagram://library` | Share sheet; native gallery save later | A web page cannot save to the gallery or pass files through that link                                                                              |
| Konva filters for adjustments             | A shared "bake" step (above)           | Konva re-filters on the CPU whenever a node changes size, and exports blurry unless every cache is rebuilt                                         |

**The app was renamed seamless in 0.1.8, with a new id.** A name and a logo are easy to change and drafts
follow. An Android id is not: `com.archnemesis007.seamless` (was `app.seamless.carouselstudio`) is a new
app to Android, so it installs alongside the old one and starts empty, and existing drafts cross only
through a backup file. `scripts/android/test-update.mjs` proves that crossing for the rename release and a
plain install-over for every release after. The signing key did not change: same password, same seed in
`key.mjs`, same certificate in `android/`. Internal storage names (the `carousel-studio` database, the
`carousel-studio-app-` cache prefix) stayed as they are; nothing is gained by renaming invisible strings,
and the database name must never change anyway. The app also cannot reach a network: no INTERNET or other
network permission in the manifest (a unit test and the build both fail if one appears, the build checking
the merged manifest of the finished APK), and cleartext traffic refused by `network_security_config.xml`.
There is nothing to fetch; fonts, templates and stickers are bundled. The WebView is also set to
`LOAD_NO_CACHE` with its HTTP cache cleared on startup (`MainActivity`): Android counts WebView caches
as user data, and they grew by megabytes merely from opening the templates, for files that are served
from inside the APK anyway. Chromium's own code and GPU caches remain in its profile directory; they
are bounded and plateau, unlike stored work.

**Photos are stored once, capped.** Each imported photo keeps a 1200 px proxy for editing and a copy
capped at a 2048 px longest edge for export, not the untouched upload: a phone photo can be several
megabytes of pixels export never draws, and the user's gallery file is never modified. Importing the same
file again reuses the stored copy, matched by the SHA-256 of the upload (records from before hashing
match on size, dimensions and hash). Copies stored full-size by older versions are shrunk once, in place,
when the home screen opens, and the same moment drops photos nothing uses that are over a day old. The
record's width and height always stay the upload's, which crop maths depends on.

**Appearance is System, Light or Dark, and Settings tidies storage.** Interface colours are tokens in
`index.css`. The choice lives in `state/theme.ts` (default System): a boot script in `index.html`
sets `data-theme` before first paint, dark tokens apply under `prefers-color-scheme: dark` unless
Light was picked, or whenever Dark was picked, and the Android system bars follow the resolved
colours. The canvas keeps the user's own colours. The Settings screen
reports space used, draft/template/photo/font counts, and can remove unused photos at once; deleting a
draft or saved template does the same straight away, rather than waiting a day. Android's size number
still lags, because the database reclaims its pages gradually.

## Traps

**Canvas size.** iOS before 18 returns a blank canvas, without an error, above
[16.7 million pixels](https://lionpuro.com/posts/canvas-is-finally-usable-on-safari/). Twenty 4:5
slides are 29 million. Never draw the whole panorama at export size.

**Memory.** A 48 MP photo is about 190 MB once decoded. Import one at a time, edit with 1200 px
proxies, and during export keep only what the current slide needs. iOS frees a canvas when its size is
set to 0, not when you drop the reference.

**Slow encoding.** Chrome runs `canvas.toBlob` only when the page is idle, so it sometimes takes seconds.
Use `canvasToBlob`, which stops waiting after 0.3 s.

**Fonts.** Canvas text drawn before its font loads uses a fallback and is never redrawn. Await
`loadDocFonts` before measuring or drawing.

**A saved template is a project in another store.** `templates` holds the same shape as `projects`, so it is
migrated the same way. Anything that asks which photos are in use has to look in both, as
`removeUnusedAssets` and `makeBackup` do. Otherwise a template loses its photos.

**Template pictures are drawn when they are nearly in view.** `useThumbnail` makes one at a time and keeps
it until the app closes. Drawing all of them at once would freeze a phone.

**The eyedropper reads the screen.** Everything in a slide is in one Konva layer and the handles are in
another, so the pixel under the finger is what will be exported, as near as the screen's size allows.

**Added fonts are files in IndexedDB.** `storage/fonts.ts` keeps them in the `fonts` store. A document holds
only the family, `added-` and an id. `readyFont` registers one with the page the first time it is needed,
and `loadDocFonts` and `loadTextFont` call it. Backups include every added font; files without a `fonts`
list are from before and still open.

**Changing the storage.** Raise the version in `storage/db.ts` and add an `if (from < n)` step. Never edit
an earlier step: phones have already run it.

**Blend modes.** Each Konva `Layer` is its own `<canvas>`. Background and elements must share one, or
Multiply and Screen have nothing to blend with. A blend mode on a `Group` works only if the group is
`isolated`, as below.

**Shrinking photos.** Browsers skip pixels by default, which makes grain look a third stronger in the editor
than in the file. `PhotoBody` sets `imageSmoothingQuality` to stop this.

**Tainted canvas.** One image from another domain without CORS headers blocks every export. Bundle
stickers and textures with the app.

**Share sheet.** Safari only opens it straight after a tap. Finish rendering first, then show the
button.

**Pinching.** Konva reports a tap for each finger that lifts. `multiTouch` in `EditorStage` ignores
them.

**HEIC.** Safari can read it; Chrome and Firefox cannot. iPhones usually convert when choosing photos
on the web. The native app should convert on import.

**Browser storage.** Safari can delete a site's data after seven days without a visit. We ask for
persistent storage, but it may be refused.

**Straightening cannot leave empty corners.** Turning a photo inside its frame is the same as turning the
frame over the photo, so `core/crop.ts` keeps the photo covering the box around the turned frame. Nothing
else may work out a photo's position.

**A frame has an outline and a window.** `canvas/masks.ts` traces the outline of every shape, and the shape
picker's icons use it too. `windowOf` in `core/frames.ts` is where the photo shows: smaller than the element
for film, phones and polaroids. Pass crop functions the window, never the element. To add a shape, add it
to `Mask`, `traceMask` and `SHAPES` in `core/shapes.ts`. Shapes and frames share the list, so either can become the other. Borders are drawn at twice their width and clipped to the
outline, so they follow any shape.

**See-through and blended elements are flattened first.** `ElementView` draws them in an `isolated` Konva
group, which fades or blends the finished picture once. Otherwise a photo would show through its own
border. Never set opacity or a blend mode on the shapes inside.

**Shadows are drawn in two ways.** A solid element casts an ordinary canvas shadow, which is quick. Canvas
shadows show through see-through elements and blend along with them, so `CastShadow` draws those
separately, from the element's real outline, and only outside it. A shadow keeps its direction on the slide
when its element turns.

**A sticker is a function, not a picture.** Each one in `core/stickerArt.ts` returns paths and text for a
given size, so tape gets longer without stretching its stripes. `stretch` says which side sets the size of
the pattern; without it the sticker keeps its proportions. Parts are painted `main` or `second`, which the
person can recolour, or `dark` or `light`, for shading. `canvas/paintSticker.ts` draws them for the canvas,
the export and the library. Sticker shadows always go through `CastShadow`, as a sticker can have
see-through parts. A `hollow` one, such as the viewfinder or a film strip, lets taps through to what is inside it. A hole in a drawing is an `opening` in the same path as the shape around it. `dated` and `numbered` stickers write a date or number the person can change. They use fonts, so `loadDocFonts` loads those too.

**Overlays and textures are drawn, not loaded.** `canvas/overlayArt.ts` and `canvas/textures.ts` work them out
from fixed random numbers, so they are the same on every device and in every export. A texture is one tile
whose edges meet. Browsers shrink patterns roughly, so `tileFor` shrinks tiles itself. Soft shadows are kept
as pictures, because blurring is slow and Safari has no `context.filter`.

**Taps go through overlays.** `EditorStage` gives an overlay no hit area until it is selected. While it is, a
tap looks beneath it, and dragging moves it. `overlayAt` finds one where there is nothing else to tap.

**A background photo is not an element.** Anything that collects the photos in use has to look at
backgrounds too: use `assetIdsIn` for a whole design, and `backdropsOf` for what is behind one slide.

**In the Android app** a page cannot download a file or open the share sheet, so `src/platform/slides.ts` hands
slides to `SlidesPlugin.java`. The service worker is off there: its files are in the APK, and a saved copy
would hide an update. The phone's Back button arrives as a `nativeback` event; anything that opens over the
editor uses `useBackButton`, which `Dialog` already does.

**Backups.** `core/backup.ts` describes the file: a list, then the photos end to end. It is not a ZIP, because
reading or writing one takes all the photos into memory at once. Old backups must always open, so a change to
its layout needs a new `BACKUP_VERSION` and code for both. Drafts inside go through `migrate.ts` like any other.

**Updates.** `scripts/sw.js` keeps the whole app on the device. A new version downloads in the background
and waits until someone taps Update on the home screen, or closes the app. It never interrupts the
editor. Service workers are off in `npm run dev`, so test updates with `e2e/updates.spec.ts`.

**Transparent photos with a shadow.** A solid photo's shadow is cast by a filled frame behind it, which
shows through transparent areas. For cut-outs (P17), draw it with `CastShadow` instead (`castsApart`).

**Clipped groups and the selection box.** Konva measures a clipped group by all of its contents, including
what the clip hides. `unmeasured` in `ElementView` keeps the hidden parts of a photo out of the box.

**Hidden elements.** They stay in the document. Anything new that walks `doc.elements` (snapping,
filling, exporting) must skip `hidden`.

**Covered elements.** One picked in Layers may sit under others. The Transformer then covers its whole
box so it can still be dragged, which means it also receives the double taps.

**Dragging several.** Konva reports a drag for every selected node, and the Transformer moves them too.
`EditorStage` follows only the one being held, the leader, and places the rest from it. Resizing several
keeps the proportions, because stretching a tilted element would slant it.

**Snapping while resizing.** It happens in the Transformer's `boundBoxFunc`, which works in screen pixels
and in the element's own axes. Only things square to the canvas take part. When a snapped side changes,
the opposite side must be put back where it was.

## Plans for the harder parts

**Video (M5).** Prefer WebCodecs with an MP4 muxer over ffmpeg.wasm, which is a large download, needs
special headers to use several threads, and carries licence questions. Render video slides frame by
frame through `renderSlice`, replacing the photo with the current frame. Prove one slide with one clip
on a real iPhone before building any interface.

**Phone app (M6).** Wrap the build with Capacitor. `base: './'` and hash routes are already set for it.
Put gallery saving, haptics and sharing behind one `src/platform/` module with web and native versions.

**Payments (M7).** Keep every Pro check in one place, for example `can('video')`. Digital features sold
inside phone apps generally have to use the stores' own billing.
