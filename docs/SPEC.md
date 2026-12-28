# Feature spec

Everything the app should have. IDs are stable, so refer to them in issues, prompts and commits.

**Status:** _Built_, _Partial_ (the note says what is missing), or the
[milestone](ROADMAP.md) that will add it (_M2_ to _M8_). **Pro** marks features to consider charging
for; nothing is gated today.

## 1. App shell

| ID  | Feature                                                                                                               | Status                                             |
| --- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| A1  | Home with templates and drafts                                                                                        | Built                                              |
| A2  | Template strips showing the whole panorama, swipeable before choosing                                                 | Built                                              |
| A3  | Template categories                                                                                                   | Built                                              |
| A4  | Template search, favourites, New, and Picks. Picks are chosen by hand: with no server, nothing knows what is trending | Built                                              |
| A5  | Drafts: thumbnail, ratio, slide count, last edited, rename, duplicate, delete                                         | Built                                              |
| A6  | Create: blank carousel (ratio, 1 to 20 slides) or profile grid                                                        | Built                                              |
| A7  | Create: single post and story shortcuts                                                                               | Built                                              |
| A8  | Settings: appearance (System, Light, Dark), storage used; export defaults, snap and grid preferences, help, legal     | Partial: appearance and storage built; the rest M7 |
| A9  | Paywall, restore purchases, manage subscription                                                                       | M7                                                 |

## 2. Canvas and slides

| ID  | Feature                                                                                       | Status |
| --- | --------------------------------------------------------------------------------------------- | ------ |
| C1  | One continuous canvas; elements cross cut lines freely                                        | Built  |
| C2  | Ratios 4:5, 3:4, 1:1 and 9:16, switchable mid-project                                         | Built  |
| C3  | Profile grids 3×1, 3×2, 3×3 with 3:4 tiles                                                    | Built  |
| C4  | Cut lines and slide numbers that never export                                                 | Built  |
| C5  | Pan, pinch zoom, wheel zoom, fit one slide or all                                             | Built  |
| C6  | Slides: add, duplicate, delete, move left and right                                           | Built  |
| C7  | Slides: thumbnails with drag to reorder                                                       | Built  |
| C8  | Panorama-length elements stretch when slides are added or removed                             | Built  |
| C9  | Edge auto-scroll while dragging                                                               | Built  |
| C10 | Toggles for cut lines, snapping and safe zones (stories, and the 3:4 profile crop on slide 1) | Built  |

## 3. Selecting, moving and arranging

| ID  | Feature                                                                                         | Status                                     |
| --- | ----------------------------------------------------------------------------------------------- | ------------------------------------------ |
| E1  | Drag, resize and rotate anything                                                                | Built                                      |
| E2  | Snap to slide edges and centres, canvas middle, and other elements                              | Built                                      |
| E3  | Rotation catches at every 45°                                                                   | Built                                      |
| E4  | Snap to equal gaps and matching sizes                                                           | Built                                      |
| E5  | Forward, backward, front, back                                                                  | Built                                      |
| E6  | Lock and unlock                                                                                 | Built                                      |
| E7  | Layers panel: thumbnails, drag to reorder, lock, hide, delete                                   | Built                                      |
| E8  | Select several; group; align and distribute                                                     | Built                                      |
| E9  | Duplicate, delete, opacity                                                                      | Built                                      |
| E10 | Undo and redo, one step per gesture                                                             | Built                                      |
| E11 | Keyboard: undo, redo, duplicate, delete, select all, group, arrows (1 px, Shift for 10), Escape | Built                                      |
| E12 | On-screen nudge pad                                                                             | Built                                      |
| E13 | Vibration when something snaps                                                                  | Partial: Android web only. iPhone needs M6 |

## 4. Photos

| ID  | Feature                                                                           | Status |
| --- | --------------------------------------------------------------------------------- | ------ |
| P1  | Add many at once, filling empty frames in reading order, extras placed freely     | Built  |
| P2  | Replace, keeping frame, border and position                                       | Built  |
| P3  | Crop mode: pan and zoom inside the frame                                          | Built  |
| P4  | Straighten ±45°, fit or fill, reset, fixed crop ratios                            | Built  |
| P5  | Flip and rotate 90°                                                               | Built  |
| P6  | Frame shapes: rectangle, rounded, oval, arch                                      | Built  |
| P7  | Frame shapes: diamond, hexagon, star, heart, blob, torn paper, stamp, film, phone | Built  |
| P8  | Border width and colour                                                           | Built  |
| P9  | Border styles (dashed, double); polaroid chin                                     | Built  |
| P10 | Shadow                                                                            | Built  |
| P11 | Adjust: exposure, brightness, contrast, highlights, shadows                       | Built  |
| P12 | Adjust: saturation, vibrance, warmth, tint                                        | Built  |
| P13 | Adjust: fade, grain, vignette, sharpen, blur                                      | Built  |
| P14 | One-tap looks with intensity: clean, film, disposable, golden, B&W, moody, faded  | Built  |
| P15 | Apply look to all photos; copy and paste style                                    | Built  |
| P16 | Blend modes                                                                       | Built  |
| P17 | Cut out the subject, with sticker outline and erase/restore brush (Pro)           | M5     |
| P18 | Main colours pulled from each photo into every colour picker                      | Built  |
| P19 | Face-aware centring when auto-filling                                             | M5     |
| P20 | Photo tray: reuse any photo already in a draft                                    | Built  |

## 5. Text

| ID  | Feature                                                                 | Status |
| --- | ----------------------------------------------------------------------- | ------ |
| T1  | Add and edit; double-tap to edit                                        | Built  |
| T2  | 25 fonts: serif, sans, poster, handwriting, typewriter                  | Built  |
| T3  | Font browser with groups, recent, favourites, and your own font files   | Built  |
| T4  | Size, alignment, letter spacing, line height, colour                    | Built  |
| T5  | Bold, italic, underline, strikethrough, justify, upper/lower/title case | Built  |
| T6  | Background: box, pill, per-line highlight                               | Built  |
| T7  | Outline and shadow controls                                             | Built  |
| T8  | Curved and vertical text; gradient fill                                 | Built  |

## 6. Backgrounds, shapes and stickers

| ID  | Feature                                                                                                       | Status |
| --- | ------------------------------------------------------------------------------------------------------------- | ------ |
| B1  | Solid colour, for all slides or just one                                                                      | Built  |
| B2  | Gradient presets                                                                                              | Built  |
| B3  | Gradient editor: two to six colours, their places, direction, round (Pro)                                     | Built  |
| B4  | Eyedropper that samples any point on the canvas                                                               | Built  |
| B5  | Photo background with blur and dim, across all slides or on each                                              | Built  |
| B6  | Textures over any background: paper, linen, concrete, grain, notebook, crumpled                               | Built  |
| S1  | Shapes: colour, corners, opacity                                                                              | Built  |
| S2  | 18 shapes and 5 lines, with outlines; turn any shape into a photo frame                                       | Built  |
| S3  | Stickers: tape, paper, film, dates and numbers, arrows, doodles, camera and interface bits. A first set of 45 | Built  |
| S4  | Overlays: light leaks, dust, scratches (Screen); shadows, paper (Multiply). A first set of 19                 | Built  |
| S5  | Recolour and flip stickers                                                                                    | Built  |
| L1  | One Add library for canvas items: stickers, shapes and frames, backgrounds, overlays, text styles             | M8     |
| L2  | Library search, categories, Recent and Favourites for canvas items, kept on the device                        | M8     |
| L3  | Larger from-scratch sticker packs (travel, paper and desk, celebration, nature, food and objects), bundled    | M8     |
| L4  | More overlays, background textures, gradient presets, shapes and frames, all drawn from scratch and bundled   | M8     |

## 7. Templates

| ID  | Feature                                                                                          | Status |
| --- | ------------------------------------------------------------------------------------------------ | ------ |
| M1  | Templates are JSON files, fully editable once opened                                             | Built  |
| M2  | 50 templates, at least three in every category                                                   | Built  |
| M3  | Categories: photo dump, minimal, film, editorial, scrapbook, travel, love, stories, profile grid | Built  |
| M4  | Add a template after the last slide of a draft                                                   | Built  |
| M5  | Save your own project as a template, with or without its photos                                  | Built  |

## 8. Video

All M5, and a natural Pro feature.

| ID  | Feature                                                           |
| --- | ----------------------------------------------------------------- |
| V1  | Clips in any frame, with the same crop, mask and border as photos |
| V2  | Trim, mute, volume, speed, loop, cover frame                      |
| V3  | Slides with video export as MP4; the rest stay images             |
| V4  | Whole carousel as one MP4 reel                                    |
| V5  | Background music with trim, fade and balance                      |

## 9. Preview and export

| ID  | Feature                                                        | Status                                                                          |
| --- | -------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| X1  | Swipe preview with counter and dots, using real export slices  | Built                                                                           |
| X2  | Profile grid preview with posting order                        | Built                                                                           |
| X3  | JPG or PNG at 1080 px wide                                     | Built                                                                           |
| X4  | 2160 px export (Pro)                                           | M7                                                                              |
| X5  | Export selected slides only                                    | Built                                                                           |
| X6  | Progress while cutting                                         | Built                                                                           |
| X7  | Numbered ZIP                                                   | Built                                                                           |
| X8  | Share sheet where the browser supports it                      | Built, not yet tried on a real phone                                            |
| X9  | Save straight to the phone's gallery, in order; open Instagram | Partial: the Android app saves and shares. Opening Instagram and iPhone need M6 |
| X10 | Watermark on free exports                                      | M7                                                                              |

## 10. Saving and reliability

| ID  | Feature                                                              | Status                               |
| --- | -------------------------------------------------------------------- | ------------------------------------ |
| R1  | Auto-save after each edit and when the app is hidden                 | Built                                |
| R2  | Small working copies while editing, capped copies on export          | Built                                |
| R3  | Old drafts keep opening after updates                                | Built                                |
| R4  | Clear message for files that cannot be read, or when storage is full | Built                                |
| R5  | Installs from a link, works offline, updates itself                  | Built, not yet tried on a real phone |
| R6  | Export and import a project file as a backup                         | Built                                |
| R7  | Accounts and cloud sync                                              | Undecided                            |

## Not copying

The features are fair game; SCRL's name, logo, templates, artwork and wording are not. Make or license
every template, sticker, texture and font. Avoid real brand marks in stickers, such as film makers'
logos.
