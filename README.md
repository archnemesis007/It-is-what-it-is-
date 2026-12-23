# TouchGrass

Cuts off a game's internet and freezes it until it learns to behave. (Fully vibecoded.)

An Android app: run games and work apps in a separate sandbox, switch their internet off, and keep your personal files out of reach.

**Status: Stage 1.** The app is [Shelter](https://github.com/PeterCxy/Shelter) under its new name, plus updates from GitHub. The internet switch comes in Stage 2.

## What's here

| File | What it is |
|---|---|
| [docs/workflow.md](docs/workflow.md) | **Start here.** How the app works and the stages to build it |
| [docs/stage-1.md](docs/stage-1.md) | Install and check the Stage 1 app |
| [docs/ideas.md](docs/ideas.md) | Your picks from every idea in the notes |
| [docs/fact-check.md](docs/fact-check.md) | What the original notes got wrong or missed, with sources |
| [docs/notes/gemine.txt](docs/notes/gemine.txt) | The original notes, unchanged |
| `app/` | The Android app |
| `scripts/`, `.github/workflows/` | GitHub builds, tests and publishes each version |

## Next step

[Stage 1](docs/stage-1.md): set your signing password, install the app and check it.

## Credits

TouchGrass is built on [Shelter](https://github.com/PeterCxy/Shelter) by PeterCxy and its contributors. Like Shelter, it is licensed under the [GPL-3.0](LICENSE).

## Rule

This repo is public. Never commit passwords or unlocked keys. The one key kept here, `signing/touchgrass.p12` (created by the first published build), opens only with the `SIGNING_PASSWORD` secret.
