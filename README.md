# TouchGrass

Cuts off a game's internet and freezes it until it learns to behave. (Fully vibecoded.)

An Android app: run games and work apps in a separate sandbox, switch their internet off, and keep your personal files out of reach.

**Status: Stage 1 plus unvalidated Stage 2 and Stage 3 implementations.** The app is [Shelter](https://github.com/PeterCxy/Shelter) under its new name. Automatic update checks and in-app installation are disabled: use **Settings → Check for updates** to open GitHub Releases, then download and install the APK yourself. Stage 2 adds sandbox internet/freeze icons and a local per-app VPN; Stage 3 adds privacy controls, but both still need Android compilation, emulator testing, and real-phone validation.

## What's here

| File | What it is |
|---|---|
| [docs/workflow.md](docs/workflow.md) | **Start here.** How the app works and the stages to build it |
| [docs/screen-time.md](docs/screen-time.md) | Planned sandbox screen-time counter, quiet reminders, and daily-limit banners — docs only |
| [docs/stage-1.md](docs/stage-1.md) | Install and check the Stage 1 app |
| [docs/stage-2.md](docs/stage-2.md) | Stage 2 implementation record and unvalidated device checklist |
| [docs/stage-3.md](docs/stage-3.md) | Stage 3 privacy implementation record, limits, and unvalidated checks |
| [docs/ideas.md](docs/ideas.md) | Your picks from every idea in the notes |
| [docs/fact-check.md](docs/fact-check.md) | What the original notes got wrong or missed, with sources |
| [docs/notes/gemine.txt](docs/notes/gemine.txt) | The original notes, unchanged |
| `app/` | The Android app |
| `scripts/`, `.github/workflows/` | GitHub builds, tests and publishes each version |

## Next step

Finish the build and device checks in [docs/stage-2.md](docs/stage-2.md) and [docs/stage-3.md](docs/stage-3.md) before calling either stage complete. The screen-time workflow in [docs/screen-time.md](docs/screen-time.md) is docs-only and is not implemented. The current branch must remain unmerged into `main`.

## Credits

TouchGrass is built on [Shelter](https://github.com/PeterCxy/Shelter) by PeterCxy and its contributors. Like Shelter, it is licensed under the [GPL-3.0](LICENSE).

## Rule

This repo is public. Never commit passwords or unlocked keys. The one key kept here, `signing/touchgrass.p12` (created by the first published build), opens only with the `SIGNING_PASSWORD` secret.
