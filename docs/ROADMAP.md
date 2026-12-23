# Build steps

Build in this order, one session at a time. Every step leaves a working app. IDs such as C7 refer to
[SPEC.md](SPEC.md).

**Next: session 4.** The app already installs on a phone from a link and updates itself; see
[RELEASES.md](RELEASES.md).

## The loop

Repeat these six moves for every session. Set aside about an hour: the AI builds for part of it, and you
spend the rest trying things and asking for fixes.

1. **Ask.** Tell your AI tool: `Do session 4 of docs/ROADMAP.md. Only that session.` The steps below hold
   the instructions, so there is nothing else to paste.
2. **Try it.** Do each step's "Check" yourself, on a phone as well as a computer.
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
| Later   | 20 to 29 | Video, store apps and payments                                    |

The later steps cannot be promised in an hour. They wait on real phones, store accounts, reviews and
decisions, so split them when you get there.

## Overview

| Milestone               | Steps    | Outcome                                                     |
| ----------------------- | -------- | ----------------------------------------------------------- |
| **M1 Foundation**       | Done     | Make and export a real carousel                             |
| **M2 Precise editing**  | 1 to 7   | Complex layouts are comfortable to arrange, even on a phone |
| **M3 Photo looks**      | 8 to 12  | Photos can be edited without leaving the app                |
| **M4 Creative library** | 13 to 19 | Enough templates, stickers and type to feel like SCRL       |
| **M5 Video & cut-outs** | 20 to 23 | Mixed video carousels, and subjects lifted out of photos    |
| **M6 Phone app**        | 24 to 27 | On the App Store and Play Store, saving to the gallery      |
| **M7 Business**         | 28 to 29 | Settings, Pro tier, watermark                               |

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

### Step 7: View and export controls (C10, E12, X5)

Add switches for cut lines, snapping and safe zones. Safe zones show the 3:4 profile crop on slide 1,
and the areas Instagram covers on 9:16. None of them export. Add an on-screen nudge pad, and let me
choose which slides to export, keeping their original numbers.

**Check:** turn safe zones on, export slides 2 and 4, and find `slide-02` and `slide-04` with no guides.

**M2 is finished when** arranging a six-slide collage on a phone never makes you wish for a computer.

## M3 Photo looks

### Step 8: Adjustment engine (P11, P12, first three)

Add exposure, contrast and saturation, following "Adjustments and filters" in ARCHITECTURE.md. Sliders
feel live, and export runs the same code on the original photo. Add a browser test comparing the editor
with the export. This is the hardest step of M3, so add only these three sliders.

**Check:** adjust a photo, export, and compare at 100%. The export is sharp and the colours match.

### Step 9: The other sliders (P11 to P13)

Add brightness, highlights, shadows, vibrance, warmth, tint, fade, grain, vignette, sharpen and blur to
the same engine. Each has a reset. Add "hold to see the original".

**Check:** grain and blur look equally strong in the editor and the export.

### Step 10: Looks (P14, P15)

Add named looks (clean, film, disposable, golden, B&W, moody, faded) as presets of those same settings,
each with an intensity slider. Add "Apply to all photos", and copy and paste style.

**Check:** apply one look to all 11 photos in "Camera roll". One undo removes it from every photo.

### Step 11: Frames and straighten (P7, P9, P4)

Add the remaining frame shapes, the dashed and double borders, and the polaroid chin. In crop mode add
straighten up to 45° either way, fit or fill, reset, and fixed crop ratios.

**Check:** straighten a photo by 10°. No empty corners show.

### Step 12: Shadows and blending (P10, P16)

Add shadow controls (colour, blur, distance, angle, opacity) and a blend mode picker for photos.

**Check:** set a photo to Multiply over a coloured background. Preview and export both match the editor.

**M3 is finished when** you no longer open another app to edit a photo first.

## M4 Creative library

### Step 13: Stickers (S3, S5)

Add a sticker element type using the recipe in AGENTS.md, and a library with categories and search.
Start with 20 bundled SVGs: tape, paper, arrows, dates. Support recolouring and flipping.

**Check:** put tape across a cut line, recolour it, and export. Both halves line up.

### Step 14: Overlays and textured backgrounds (S4, B6, B5)

Add light leaks, dust and scratches (Screen by default), and shadows and paper (Multiply by default).
Add texture backgrounds, and photo backgrounds with blur and dim.

**Check:** one light leak spans three slides, and you can still tap the photos beneath it.

### Step 15: Text styles (T5, T7)

Add bold, italic, underline, strikethrough, justify, and upper, lower and title case. Add outline and
shadow controls.

**Check:** long text with an outline keeps the same line breaks in the export.

### Step 16: Fonts and curved text (T3, T8)

Add a font browser with groups, recent, favourites and imported font files. Add curved and vertical
text, and gradient fill.

**Check:** import a font, use it, and reload. The draft still shows it.

### Step 17: Colours, shapes and photo tray (B3, B4, S2, P20)

Add a gradient editor, an eyedropper for any point on the canvas, more shapes and lines, "turn this
shape into a photo frame", and a tray of photos already imported.

**Check:** turn a circle into a frame and fill it from the tray.

### Step 18: Template tools (A4, A7, M4, M5)

Add search, favourites and New to the template home, plus shortcuts for single posts and stories. Allow
adding a template to the end of an open project, and saving a project as a template.

**Check:** save a design as a template and start a new project from it. Its photos become empty frames.

### Step 19: Templates (M3)

Aim for 30, several in every category, a few per session. This is mostly design work, and what people
will judge the app by. Ask for one at a time and describe the mood, colours, slide count and photo count.

**Check:** fill each with your own ordinary photos, not perfect ones. It should still look good.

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

### Step 24: Backup (R6)

Export and import a project file that includes its photos. People also need this to move drafts from the
installed web app to the store app, which cannot see each other's storage.

**Check:** back up a draft, delete it, and restore it with every photo.

### Step 25: Store apps for iOS and Android (X9, E13)

Wrap the same app with Capacitor, without the service worker. Add `src/platform/` with web and native versions of saving to the gallery
in order, sharing, opening Instagram, and vibration. Building for iPhone needs a Mac with Xcode, or a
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

Export defaults, snap and guide preferences, storage used, help and legal.

**Check:** settings survive closing the app.

### Step 29: Pro (A9, X10, X4)

One `can()` check for every Pro feature, store billing with restore, a watermark on free exports, and
2160 px export.

**Check:** buy with a test account, reinstall, and restore the purchase.

## Decide before you need to

| Question                              | Needed by | Suggestion                                                 |
| ------------------------------------- | --------- | ---------------------------------------------------------- |
| Who makes the templates and stickers? | Step 13   | Budget for a designer. Code cannot replace this            |
| Name and brand                        | Step 25   | Check app stores and trademarks. Do not reference SCRL     |
| Accounts and sync (R7), or device?    | Step 24   | Device only, with a backup file, until people ask          |
| What is free?                         | Step 29   | Full photo carousels free; video, cut-outs and 2160 px Pro |
