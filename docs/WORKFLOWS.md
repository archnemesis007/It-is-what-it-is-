# Workflows

How people move through the app. Steps marked with an ID like _(M6: R6)_ are planned; the rest work
today. IDs refer to [SPEC.md](SPEC.md).

## The whole journey

```mermaid
flowchart LR
  Home -->|Use template| Editor
  Home -->|New blank| Create[Choose type, shape, slides] --> Editor
  Home -->|Open draft| Editor
  Editor <--> Preview
  Editor --> Export
  Export -->|Share or save| Phone[Gallery or Instagram]
  Export -->|ZIP| Computer
  Editor -->|Back, auto-saved| Home
```

## 1. Start from a template

1. Swipe a template strip sideways to see every slide.
2. Tap **Use template**. A new draft is created and the editor opens. The original never changes.
3. Tap **Fill 11 frames** and choose photos. They fill frames slide by slide, top to bottom.

| If                       | Then                                                            |
| ------------------------ | --------------------------------------------------------------- |
| Fewer photos than frames | The rest stay empty. Fill them later, or export without them    |
| More photos than frames  | Extras land on the canvas, one per slide from the slide in view |
| One frame matters        | Tap it to choose its photo directly                             |
| A file cannot be read    | It is named in a message; the others are still added            |

## 2. Start blank

**New blank**, then **Carousel** (shape and 1 to 20 slides) or **Profile grid** (3×1, 3×2, 3×3).
Grids always use 3:4 tiles, because that is how Instagram shows them on a profile.

## 3. Edit

The toolbar has two states: project tools when nothing is selected, and tools for the element when
something is.

```mermaid
stateDiagram-v2
  [*] --> Nothing: project tools
  Nothing --> Selected: tap an element
  Selected --> Nothing: tap empty canvas, or Escape
  Selected --> Crop: double-tap a photo, or Crop
  Crop --> Selected: Done, tap outside, or Escape
  Selected --> Text: double-tap text
  Text --> Selected: close panel
```

**Gestures**

| Gesture                                  | On touch                     | With a mouse               |
| ---------------------------------------- | ---------------------------- | -------------------------- |
| Drag empty canvas                        | Pans                         | Pans                       |
| Drag an element that is selected         | Moves it                     | Moves it                   |
| Drag an element that is not              | Pans                         | Selects and moves it       |
| Drag a locked element                    | Pans                         | Pans                       |
| Two fingers, or wheel                    | Zooms and pans the canvas    | Zooms; sideways wheel pans |
| Two fingers, or wheel, in crop           | Zooms the photo in its frame | Same                       |
| Hold Alt while dragging                  | n/a                          | Turns snapping off         |
| Shift, or Select, then drag empty canvas | Pans                         | Draws a selection box      |

Touch needs a tap to select before dragging. Otherwise, swiping along a full-bleed photo would move
it instead of the canvas.

**Bridge two slides.** Drag a photo towards a cut line; its centre or edge catches on the line and a
pink guide shows. Zoom out to check the whole strip. Hold an element at the side of the
screen and the canvas scrolls to the next slides.

**Select several.** On touch, tap **Select**, tap each thing, then **Done**. With a mouse, Shift-click, or
Shift-drag a box from empty canvas (Shift is not needed while Select is on). Move, resize, turn,
duplicate, lock or delete them together, or open **Align** to line them up and even out the gaps.
**Group** makes them one thing from then on: a tap on any member selects them all. Double-tap a member,
or tap it in Layers, to change it alone.

**Match things up.** Drag something into a row and it catches where the gaps become equal; pink marks show
which ones match. Drag a handle and it catches at the width or height of something else. Hold Alt to
turn this off for one drag, or use **View** to turn it off until you want it back.

**Nudge.** The arrows in **Arrange** (**Align** when several things are selected) move things 1 px a tap.
Hold one to keep going; the whole hold is one undo step.

**Guides.** With nothing selected, open **View** to switch cut lines, snapping and safe zones on or off. The
choice is remembered on that device, for every draft. Guides are never exported.

| Shape      | Safe zones shade                                                          |
| ---------- | ------------------------------------------------------------------------- |
| 4:5, 1:1   | The sides of slide 1, which your profile trims to 3:4                     |
| 9:16       | The top 14% and bottom 20% of every slide, under Instagram's own controls |
| 3:4, grids | Nothing. They already fit, so the switch is off                           |

**Adjust a photo.** Tap a photo, then **Adjust**, and choose **Light**, **Colour** or **Effects**. The photo
changes as you drag. Tap a slider's number to put that one back, or **Reset all**. Keep a finger on
**Hold to see original** to compare. The original is never altered. Replacing the photo keeps the
settings.

**Give photos a look.** Tap a photo, then **Looks**. Each thumbnail is that photo in that look. Choose one and
set its **Intensity**. **Apply to all photos** gives every photo the same look, including frames that
are still empty, but not locked photos. Each photo keeps its own **Adjust** settings.

**Crop and straighten.** Double-tap a photo, or tap **Crop**. Drag to move it and pinch to zoom.
**Straighten** turns it up to 45° either way and zooms in just enough to keep the corners full. Choose a
shape such as **1:1** or **4:5** to change the frame. **Fit whole photo** shows all of it, with gaps in the
border's colour, or none if there is no border. **Reset** undoes all but the frame's shape.

**Choose a frame.** Tap a photo, then **Frame**: twelve shapes, including heart, torn paper, stamp, film and
phone. Raise **Border** for a solid, dashed or double line. On a rectangle with a solid border,
**Polaroid edge** makes the bottom thicker.

**Add a shadow.** Tap a photo or a shape, then **Shadow**, and switch it on. Set its **Strength**, **Softness**,
**Distance**, **Direction** and colour. Switching it off and on again brings back the same shadow.

**Blend a photo.** Tap a photo, then **Blend**. A line under the choices says what each one does. **Multiply**
suits photos of drawings or paper, whose white disappears. **Screen** suits lights on black. On a white
background Multiply changes nothing you can see, so give the slide a colour first.

**Copy a style.** **Copy style** takes a photo's look and **Adjust** settings together. Choose another photo and
tap **Paste style**. To paste onto several, select them first; **Paste style** is then in the toolbar.

**Flip and turn.** Both are in **Arrange**. Flipping mirrors the photo and leaves its frame as it is.

**Put colour behind text.** Open **Edit text**, scroll to **Behind the text**, and choose Box, Pill or
Each line.

**Change slides.** Open **Slides**, choose one, then add, duplicate, move or delete. An element
belongs to the slide that holds its centre, and moves, copies or goes with it. Drag the handle under a
thumbnail to reorder. Strips and photos that run behind two or more whole slides stretch and shrink
instead. A panorama photo keeps its crop when a slide is added after its end.

**Undo.** Each drag, slider movement, photo batch or crop button is one step. Moving and zooming in
crop mode count as one step together.

**Add things to the canvas.** With nothing selected, **Stickers** and **Overlays** open their
libraries; with something selected, its panel holds its frame, text style, background and shadow.
Every preview is drawn by the same code as the canvas, so what you tap is what you get.

Planned (step 32): one **Add** panel with tabs for Stickers, Shapes and frames, Backgrounds,
Overlays and Text styles; search by word (try `tape`, `sea` or `birthday`), category chips, and
Recent and Favourites kept on this device. Tapping adds the item in the middle of the canvas, ready
to move, resize and recolour as today. Like everything else, the library is bundled: it works in
aeroplane mode and downloads nothing.

## 4. Preview

Tap the eye. These are real slices from the export code, so a seam that looks clean here is clean in
the files. Grids show tiles in place, numbered in posting order.

## 5. Export and post

1. Tap **Export**. Cutting starts at once from the original photos.
2. Choose JPG (default) or PNG (sharper text, larger files).
3. To export only some slides, tap the others to leave them out. The rest keep their numbers, so slides 2
   and 4 are still `slide-02` and `slide-04`.
4. **Share or save** opens the phone's share sheet with the chosen slides, where supported. **Download ZIP**
   works everywhere: `slide-01.jpg`, `slide-02.jpg`, and so on.
5. In Instagram, select the slides in number order.

For grids, post number 1 first. It is the bottom-right tile, and the last one lands top left.

| If                              | Then                                                 |
| ------------------------------- | ---------------------------------------------------- |
| Frames are still empty          | A note says how many will be left out                |
| No slide is chosen              | Share and Download wait until one is                 |
| You close it while cutting      | It stops                                             |
| A photo is missing from storage | Export stops and says so, rather than leaving a hole |

## 6. Leave and come back

Edits save about a second after they happen, and at once when the app is hidden. Drafts live in that
browser on that device. Clearing browser data deletes them, which is why a backup file _(M6: R6)_
matters before launch.

## 7. How we build

One step at a time: ask, try, fix, save, update your phone, move on. The steps and the loop are in
[ROADMAP.md](ROADMAP.md).

**How new library items are made.** From scratch, so the app stays offline and legal:

1. Pick a pack or theme, such as travel, paper and desk, or celebration. A screenshot you send is a
   layout reference only; the drawing itself is new.
2. Draw it in code: sticker paths in `core/stickerArt.ts`, overlays in `canvas/overlayArt.ts`,
   shapes and frames in `canvas/masks.ts`. Give it a stable id, search words and sensible colours.
3. Look at it as a contact sheet, then in the editor on a phone, in Light and Dark.
4. Add it to the library and its tests (unique id, finds by search word, stays on the artboard).
5. Ship it bundled in the app. Never download, copy or trace SCRL or Instagram artwork, and never
   draw real brand logos. Fonts join the bundle only with their licence.
