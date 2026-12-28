# Build steps

Build in this order, one session at a time. Every step leaves a working app. IDs such as C7 refer to
[SPEC.md](SPEC.md).

**Next: step 20**, the canvas-library steps 31 to 36, or more templates whenever you want them. Session 12 also brought step 24, backup, forward. The app already installs on a phone from a link and updates itself; see
[RELEASES.md](RELEASES.md).

## The loop

Repeat these six moves for every session. Set aside about an hour: the AI builds for part of it, and you
spend the rest trying things and asking for fixes.

1. **Ask.** Tell your AI tool: `Do step 20 of docs/ROADMAP.md. Only that step.` The steps below hold
   the instructions, so there is nothing else to paste.
2. **Try it.** The app runs at every stage, so you can always open it. Ask your AI tool for the live
   preview, or run `npm run dev`. Do each step's "Check" yourself, on a phone as well as a computer. [PHONE-TEST.txt](PHONE-TEST.txt) lists what to try on a phone, and
   [TODO.md](TODO.md) what is left to do.
3. **Fix.** Say what you did, what you expected and what happened. Finish this before moving on.
4. **Save.** Say `Commit this and push it to this branch`. The work stays on the branch; nothing has to be
   merged.
5. **Update your phone, when you want to.** The installed app is published from `main`, so this is the one
   move that needs a merge. Skip it for as long as you like.
6. **Move on.** Before you open a new chat, save. A new chat only sees what is on GitHub, and has to be
   told to start from this branch.

If a fix makes things worse twice in a row, say `Go back to the last commit and try a different way`.
Commit before anything risky, so there is always somewhere to go back to.

## Sessions

Each one is sized for about an hour. The rest are estimates. If one runs long, stop after a finished step and carry on next time.

| Session | Steps    | You will be able to                                               |
| ------- | -------- | ----------------------------------------------------------------- |
| 1       | 2, 3     | Drag slides to reorder, stretch strips, drag photos across slides |
| 2       | 4        | Select, group and align several things                            |
| 3       | 5, 6     | Space things evenly, flip photos, put text on a background        |
| 4       | 7        | Show guides, nudge, and export only some slides                   |
| 5       | 8        | Adjust exposure, contrast and saturation                          |
| 6       | 9        | Use every other photo slider                                      |
| 7       | 10       | Apply one-tap looks to every photo                                |
| 8       | 11       | Use new frame shapes and straighten photos                        |
| 9       | 12       | Control shadows and blending                                      |
| 10      | 13       | Add and recolour stickers                                         |
| 11      | 14       | Add light leaks and paper textures                                |
| 12      | 15       | Style text                                                        |
| 13      | 16       | Import fonts and curve text                                       |
| 14      | 17       | Pick colours from the canvas, turn shapes into frames             |
| 15      | 18       | Search templates and save your own                                |
| 16 on   | 19       | Three or four new templates per session                           |
| Later   | 30 to 36 | Home polish, then a larger canvas library made from scratch       |
| Later   | 20 to 29 | Video, store apps and payments                                    |

The later steps cannot be promised in an hour. They wait on real phones, store accounts, reviews and
decisions, so split them when you get there.

## Overview

| Milestone               | Steps    | Outcome                                                     |
| ----------------------- | -------- | ----------------------------------------------------------- |
| **M1 Foundation**       | Done     | Make and export a real carousel                             |
| **M2 Precise editing**  | Done     | Complex layouts are comfortable to arrange, even on a phone |
| **M3 Photo looks**      | Done     | Photos can be edited without leaving the app                |
| **M4 Creative library** | Done     | Enough templates, stickers and type to feel like SCRL       |
| **M5 Video & cut-outs** | 20 to 23 | Mixed video carousels, and subjects lifted out of photos    |
| **M6 Phone app**        | 24 to 27 | On the App Store and Play Store, saving to the gallery      |
| **M7 Business**         | 28 to 29 | Settings, Pro tier, watermark                               |
| **M8 Library & home**   | 30 to 36 | A large from-scratch canvas library, and a clearer home     |

Filters (M3) come before stickers and templates (M4) because they change how photos are stored and
drawn. To get people using the app sooner, do M6 straight after M4 and leave video for later.

Before starting a step, see whether [REFERENCES.md](REFERENCES.md) names a project worth studying.

## M2 Precise editing

### Step 1: Layers panel (E7). Done

### Step 2: Slides (C8, C7). Done

### Step 3: Edge auto-scroll (C9). Done

### Step 4: Select several (E8). Done

### Step 5: Equal gaps (E4). Done

### Step 6: Flip, rotate and text backgrounds (P5, T6). Done

### Step 7: View and export controls (C10, E12, X5). Done

**M2 is finished when** arranging a six-slide collage on a phone never makes you wish for a computer.

## M3 Photo looks

### Step 8: Adjustment engine (P11, P12, first three). Done

### Step 9: The other sliders (P11 to P13). Done

### Step 10: Looks (P14, P15). Done

### Step 11: Frames and straighten (P7, P9, P4). Done

### Step 12: Shadows and blending (P10, P16). Done

**M3 is finished when** you no longer open another app to edit a photo first.

## M4 Creative library

### Step 13: Stickers (S3, S5). Done

### Step 14: Overlays and textured backgrounds (S4, B6, B5). Done

### Step 15: Text styles (T5, T7). Done

### Step 16: Fonts and curved text (T3, T8). Done

### Step 17: Colours, shapes and photo tray (B3, B4, S2, P20). Done

### Step 18: Template tools (A4, A7, M4, M5). Done

### Step 19: Templates (M3). Done

**M4 is finished when** a stranger can make something they would post, using only what is in the app.

## M5 Video and cut-outs

### Step 20: Prove video works (V3, first test)

Export one slide with one clip as an MP4, following "Video" in ARCHITECTURE.md. No interface yet.

**Check:** it plays correctly from a real iPhone and a real Android phone. If not, stop and rethink.

### Step 21: Clips in frames (V1, V2)

Allow clips in any frame, with trim, mute, volume, speed, loop and cover frame.

**Check:** crop a clip in an arch frame. It plays inside the arch.

### Step 22: Video export (V3 to V5)

Export slides with video as MP4 and the rest as images, numbered together. Then add the whole carousel
as one reel, and background music with trim, fade and balance.

**Check:** post a carousel mixing photos and one video from your phone.

### Step 23: Cut-outs and faces (P17, P19)

Compare an on-device model with a paid service on hair and low light, and show me the results before
choosing. Then add cut-outs with an outline and an erase or restore brush, and centre faces when
filling frames.

**Check:** cut out someone with loose hair. No halo shows on a dark background.

## M6 Phone app

### Step 24: Backup (R6). Done

### Step 25: Store apps for iOS and Android (X9, E13)

The Android app is built: see [RELEASES.md](RELEASES.md). It saves to the gallery in order and shares. Still
to do: the iPhone app, opening Instagram directly, and the Play Store version. Building for iPhone needs a Mac with Xcode, or a
cloud build service.

**Check:** export 10 slides. They appear in the gallery in posting order.

### Step 26: Real-phone testing (X8)

Test on an older iPhone and a cheap Android with 20 large photos and 20 slides. Fix what is slow or
crashes, and try the share sheet.

**Check:** no crash and no blank slide on either phone.

### Step 27: Store listing

Final name, icon, screenshots, privacy policy and store accounts.

**Check:** five people outside the project make and post a carousel without help.

## M7 Business

### Step 28: Settings (A8)

Export defaults, snap and guide preferences, storage used, help and legal. The appearance choice
(System, Light or Dark) and storage counts are built; the rest is still to do.

**Check:** settings survive closing the app.

### Step 29: Pro (A9, X10, X4)

One `can()` check for every Pro feature, store billing with restore, a watermark on free exports, and
2160 px export.

**Check:** buy with a test account, reinstall, and restore the purchase.

## M8 Large canvas library and home

Instagram feels big because one library holds everything you can add: stickers, shapes, frames,
backgrounds, overlays, text styles and fonts, all searchable. seamless already has these as separate
pickers (steps 13 to 17). M8 makes that library large, joined up, and entirely ours.

**Rules for every item, whatever the pack:**

- Drawn from scratch in code (paths in `stickerArt.ts`, `overlayArt.ts`, `canvas/masks.ts`), the same
  way the editor, the library previews and the export draw it. No copied SCRL or Instagram artwork,
  no brand logos, no downloads: everything ships bundled and works offline.
- A stable id, search words, default size and colours, added like the items in steps 13 and 14.
  Once shipped, an id is never renamed and a drawing is never quietly changed, so old drafts and
  backups keep opening.
- Checked as a contact sheet in the editor and on a phone, in Light and Dark, before it ships.

### Step 30: Home and appearance polish (A1, A8 part). Done in 0.1.18

Sticky header, clearer draft cards with counts, a friendlier empty state, and the templates count
on the home screen. Appearance already follows System, Light or Dark from Settings (0.1.16).

**Check:** on a phone, switch Light and Dark: the home screen, cards and header follow at once.

### Step 31: Library inventory and rules (S3 to S5, B6, M1 to M5)

Count what exists today (45 stickers, 19 overlays, 23 shapes and lines, 6 textures, 25 fonts,
50 templates), note the gaps by theme, and write the rules above into ARCHITECTURE.md. Decide pack
names and search words before drawing anything.

**Check:** a table of counts and planned packs that a stranger could act on.

### Step 32: One Add library (L1, L2)

One **Add** panel in the editor with tabs for Stickers, Shapes and frames, Backgrounds, Overlays
and Text styles. Search by word, category chips, Recent and Favourites kept on the device, and
previews drawn by the same renderer as the canvas. Tapping an item adds it in the middle, ready to
move, as today.

**Check:** find a tape sticker by typing `tape`, add it, and it lands on the canvas.

### Step 33: From-scratch sticker packs (L3)

New packs drawn in code, a few per session like templates: travel and holiday (sun, palm, plane,
camera, map pin), paper and desk (scissors, ruler, mug, lamp), celebration (balloons, cake,
confetti), nature and weather, food and everyday objects. Recolourable where it helps, as today.

**Check:** each pack as a contact sheet on a phone; nothing looks broken at export size.

### Step 34: Overlays, backgrounds, shapes and frames (L4)

More overlays and background textures, gradient presets, and new shapes and frames through the same
`Mask` list, so a shape can become a frame as it does today.

**Check:** a new frame shape crops a photo in the editor and in the export file.

### Step 35: Text and font library (T2, T3)

More bundled text styles, and more licensed fonts added only with their licence files. User-added
fonts keep working as they do today.

**Check:** a new font still works with the app in aeroplane mode.

### Step 36: Template library growth (M2, M3)

Keep adding templates from your screenshots, three or four at a time, as originals in our own
style: holiday and tour posts first. Categories stay searchable and every category keeps at least
three.

**Check:** search `holiday` finds the trip templates, and each opens with empty frames.

## Decide before you need to

| Question                              | Needed by | Suggestion                                                                                            |
| ------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------- |
| Who makes the templates and stickers? | Step 18   | Budget for a designer. Code cannot replace this                                                       |
| Where do new library items come from? | Step 31   | Drawn from scratch in code and bundled. Screenshots are layout references only, never artwork to copy |
| Name and brand                        | Step 25   | Check app stores and trademarks. Do not reference SCRL                                                |
| Accounts and sync (R7), or device?    | Step 24   | Device only, with a backup file, until people ask                                                     |
| What is free?                         | Step 29   | Full photo carousels free; video, cut-outs and 2160 px Pro                                            |
