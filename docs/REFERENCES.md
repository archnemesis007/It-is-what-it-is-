# Open-source projects to learn from

None of these is a ready-made SCRL. Each is good at one thing, so read one feature at a time, when the
roadmap reaches it. Licences marked "checked" were read in the project's own repo on 23 December 2026.

| When we build                     | Study                                                                                        | Look for                                                     | Licence                |
| --------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------- |
| M2 multi-select, groups, snapping | [Excalidraw](https://github.com/excalidraw/excalidraw)                                       | Selection boxes, equal-gap guides, touch gestures            | MIT, checked           |
| M2 dragging and transforming      | [Konva](https://github.com/konvajs/konva) and its demos at konvajs.org                       | Transformer behaviour, clipping                              | MIT, checked           |
| M3 adjustments and looks          | [Filerobot Image Editor](https://github.com/scaleflex/filerobot-image-editor) (React, Konva) | How the crop and slider tools are laid out                   | MIT, checked           |
| M3 filter maths, blend modes      | [miniPaint](https://github.com/viliusle/miniPaint)                                           | Exposure, warmth and grain formulas                          | MIT, checked           |
| M4 templates, type, stickers      | [vue-fabric-editor](https://github.com/ikuaitu/vue-fabric-editor)                            | Template loading, font picker. It uses Vue, so ideas only    | MIT, checked           |
| Layers, align and distribute      | [Penpot](https://github.com/penpot/penpot)                                                   | How the controls behave. Do not copy its code                | MPL-2.0, per GitHub    |
| Layered adjustments, later        | [Graphite](https://github.com/GraphiteEditor/Graphite)                                       | Concepts only. It is written in Rust and too complex to port | Apache-2.0, per GitHub |

## Do not copy from

- **tldraw:** its own licence. Using it in a live app needs a licence from them.
- **Polotno, Pintura, Photopea:** commercial products. Look at the design only.
- **"Canva clone" repos under GPL or AGPL:** using their code can oblige you to publish yours. Check the
  licence of any repo you find before opening its code in an AI tool.

## How to use one with an AI tool

Give it one file or folder, never the whole repo:

> Read this file for its maths and edge cases only. Do not add its dependencies or copy how it stores
> state. Re-implement the idea following AGENTS.md in this repo.

If you adapt code closely rather than just the idea, add the project's name, link and licence text to
`THIRD_PARTY_NOTICES.md` in the same change. Nothing has been copied so far, so that file does not exist.
