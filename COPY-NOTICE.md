# Copy notice

This tree is a **copy of an existing open-source project**, kept here on the
`arena/b7fe9290-it-is-what-it-is` branch. It is not presented as original work and it has no
GitHub fork relationship to the upstream repository (so nothing appears in the upstream
network graph).

| | |
|---|---|
| Upstream | `https://github.com/noqter/QUANT` |
| Copied from | branch `main`, commit `4d9a823c13bc51b5db1326f2fc35e24f56b58af8` (24 Dec 2026), version 1.24.1 |
| Licence | MIT — `LICENSE` retained verbatim, copyright "2026 noqter and QUANT contributors" |
| Third-party | `THIRD_PARTY.md` and `tools/*-LICENSE.txt` retained (FFmpeg, Node.js, yt-dlp, ONNX Runtime, nnnoiseless, vendored eframe, NVENC header) |

## What was copied

Source-only snapshot, ~3.8 MB on disk:

- `src/` — all Rust source, including `src/native/` (Windows C++) and `src/linux/` (Linux backend)
- `ui/` — tool catalogs (`en.json`, `cs.json`), icons, and the Node helpers
  (`bridge.cjs`, `mcp.cjs`, `send.cjs`, `translate.cjs`, `update.cjs`, phone/mobile HTML)
- `vendor/eframe/` — the modified eframe 0.31.1 crate that the build depends on by path
- `Cargo.toml`, `Cargo.lock`, `build.rs`, `tools.sha256`, `icon.ico`, `tray.png`, `.gitignore`
- `docs/build.md`, `docs/linux.md`, `docs/mcp.md`, `docs/guide-cs.md`
- `packaging/linux/` — AppImage build script + `.desktop` file
- `tools/` — licence texts only (the actual binaries are downloaded and hash-checked, never committed)
- `.github/workflows/check.yml`, `linux.yml`

## What was deliberately left out

- `docs/tools/*.png` and `docs/menu*.png` — 20.8 MB of screenshots of the original branded app
- `docs/guide-cs.md` kept, but `README.md` (upstream marketing page) not copied
- `installer/` (WiX `.wxs`/`build.ps1`) and the root PowerShell scripts (`sestavit.ps1`,
  `portable.ps1`, `restore-tools.ps1`), `START.txt` — Windows packaging/distribution helpers
- `.github/workflows/tool-reports.yml` — issue automation tied to the upstream repo

## Things that still point at upstream

- `ui/update.cjs` hardcodes `repo = 'noqter/QUANT'` and upstream's Ed25519 public key, so the
  in-app updater will only ever accept builds signed by upstream. Re-point it or disable it
  before shipping anything.
- `Cargo.toml` still carries the upstream `repository` field and the binary names `QUANT`
  and `quant-linux`; `build.rs` sets the Windows `ProductName`/`OriginalFilename` to `QUANT`.
- Runtime state lives in `%APPDATA%\QUANT` (Windows) and the tray/UI icon files carry the
  original mark.

## Building on Linux

`cargo` is not installed in this sandbox and crates.io is not reachable from it, so the tree
has not been compiled here. Per `docs/linux.md`:

```
cargo build --release --bin quant-linux
./target/release/quant-linux
```

System needs: a Rust toolchain, `ffmpeg`, `yt-dlp`, `node`, plus PipeWire/PulseAudio and
Wayland or X11 dev headers. The Windows binary cannot be built on Linux (it needs MSVC and
the Windows SDK C++/WinRT headers).
