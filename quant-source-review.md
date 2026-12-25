# What is inside `noqter/QUANT` — source review

Reviewed 2026-12-25 against `main` (v1.24.1, commit from 2026-12-24). Full clone: 41 MB on disk, 243 tracked files, ~25 MB of blobs (20 MB of that is screenshots).

---

## 1. What the project is

A single Windows desktop app (Windows 10/11 x64) that bundles **103 small tools** behind one menu: game clipping/recording, on-screen OCR + live translation, phone ↔ PC tools over Wi-Fi, audio mixer/routing, media conversion, disk/file utilities, PDF, colour tools, text/dev tools.

- Marketing claim: "Record game clips, translate chat and connect your phone. 103 tools in one Windows app."
- Also ships a newer **Linux beta** (`quant-linux`) with the same tools minus *Anti screen share*.
- Written in **Rust** (~2.1 MB of Rust source) with **C++** (WinRT/Direct3D/WASAPI) and **Node.js** helper scripts.

## 2. Repo facts

| Item | Value |
|---|---|
| License | MIT (original code), third-party parts under their own licenses |
| Language mix | Rust 2.16 MB · C 291 KB · C++ 94 KB · JS 31 KB · HTML 27 KB · PowerShell 12 KB · Shell 1.7 KB |
| Source size | ~63,000 lines across `src/` + `ui/` (60.5k Rust alone) |
| Commits | ~81 |
| Contributors | noqter (48), paid4j (24), piolunson (6), AriCuteGirl (1), claude (1) |
| Created | 2026-12-15 — i.e. 10 days old, with 1.24.1 pushed 2026-12-24 |
| Activity | 226 stars, 22 forks, 18 open issues, 5 releases in the last 2 days (1.21.1 → 1.24.1) |
| Tests | 283 `#[test]` functions, CI for Windows + Linux, plus a "tool reports" issue-routing workflow |
| Bundled binaries | **Not in git.** `tools.sha256` pins hashes of ffmpeg/ffprobe, node.exe, yt-dlp.exe, onnxruntime.dll, u2netp.onnx and FFmpeg DLLs; scripts (`sestavit.ps1`, `restore-tools.ps1`) fetch/verify them at build time |

## 3. Layout

```
Cargo.toml            two binaries: QUANT (Windows GUI), quant-linux
Cargo.lock           pinned deps (~120 KB)
build.rs             compiles C++ via cc, links d3d11/dxgi/mfplat…, embeds icon + ProductName
START.txt            bilingual (CZ/EN) quick-start notes for the portable zip
icon.ico, tray.png   branding
*.ps1                build ("sestavit" = build in Czech), portable setup, tool restore
installer/           WiX (Bundle.wxs) + build.ps1  ->  QUANT-Setup.exe / .msi
packaging/linux/     AppImage build script + .desktop file
docs/                build.md, linux.md, mcp.md, Czech user guide (41 KB), menu screenshots
docs/tools/          83 PNG screenshots (20 MB) of individual tool windows
vendor/eframe/       a **modified copy of eframe 0.31.1** (egui app framework), vendored + patched
tools/               license texts only (FFmpeg, Node, yt-dlp, ONNX Runtime, nnnoiseless, U-2-Net)
```

### `src/` — the Windows app (57 files, ~60k lines)
| File | Role |
|---|---|
| `main.rs` (34 KB) | entry point, tray icon, global hotkeys, `App` state, tool catalog loader |
| `layout.rs`, `tabs.rs`, `glass.rs`, `look.rs`, `resize.rs`, `popup.rs`, `overlay.rs` | custom immediate-mode UI shell: compact/expanded layouts, glass styling, DWM rounded corners, badges |
| `capture.rs` (75 KB), `record.rs` (87 KB), `native/mod.rs` (57 KB), `native/desktop.cpp` (50 KB), `surface.cpp`, `nvEncodeAPI.h` | screen/window capture, replay "clipping" buffer, encoder pipeline |
| `mixer.rs` (68 KB), `sound.rs`, `limiter/` (`graph.rs`, `picker.rs`), `native/limiter.cpp` | per-app audio mixer, WASAPI loopback, network limiter (WinDivert) |
| `phone.rs` (44 KB), `connect.rs`, `share.rs`, `firewall.rs`, `ui/bridge.cjs` | phone pairing, Wi-Fi transfer, file links, virtual mic/camera, clipboard |
| `tools.rs` (76 KB) | the generic tool forms (convert, resize, crop, compress, speed…) |
| `engine.rs` (71 KB) + `engine/download.rs` | job runner that shells out to ffmpeg/yt-dlp/node with validation |
| `media.rs`, `mega.rs`, `frames.rs`, `split.rs`, `resize.rs`, `document.rs` | media/video/PDF pipelines |
| `storage.rs` (68 KB), `sorter.rs` (50 KB), `rescue.rs` | disk map, auto-sorter with preview+undo, restore/uninstaller |
| `vision.rs`, `vision_ui.rs`, `translator.rs`, `reader.rs`, `cover.rs`, `shot.rs` | OCR (Windows Media OCR), live translator, colour picking, anti-screen-share |
| `voice.rs`, `narration.rs`, `voice`/`mixer` panels | voice changer, mic auto-tune, denoise (nnnoiseless), source separation |
| `updates.rs`, `system.rs`, `netcheck.rs`, `suite.rs`, `deck.rs`, `symbols.rs`, `clicker.rs` | self-updater, system meters (PDH), speed test, benchmark suite, deck, clicker |
| `headless.rs` (93 KB) | **test-only** mock app that rasterises every page to PNG so UI can be checked headlessly |
| `lib.rs`, `workshop.rs`, `extras.rs`, `pictures.rs`, `flow.rs`, `cues.rs`, `welcome.rs` | shared lib + support modules |

### `src/linux/` + `linux_app.rs` (135 KB) — the Linux port
Separate implementations per backend: `screen.rs` (PipeWire/Wayland/X11 capture), `audio.rs` (PulseAudio), `input.rs`, `disk.rs`, `sorter.rs`, `vision.rs` (1.7k lines), `connect.rs`, `phone.rs`, `limiter.rs`, `narration.rs`, `share.rs`, `clicker.rs`, `colour.rs`.

### `ui/` — resources + Node helpers
- `en.json` / `cs.json` (40 KB each): the **actual tool catalog** — 108 entries, 5 flagged `disabled` (QUANT Island/Portal/Deck/Pulse/Pocket) → 103 visible tools. Each entry: id, title, subtitle, type, search tags, group, category. `icons.json` holds the vector icons.
- `bridge.cjs` — local HTTPS/HTTP server for the phone tools: random 20-byte route, per-process approval code, MJPEG frame streaming, per-tool payload size caps.
- `mcp.cjs` — an **MCP stdio server** exposing `quant_search`, `quant_color`, and (with a folder argument) `quant_files`/`quant_inspect`. No network listener, path-traversal guarded.
- `send.cjs` — streaming file PUT uploader; `translate.cjs` — Google translate endpoint wrapper that preserves chat prefixes; `update.cjs` — updater: checks `api.github.com/repos/noqter/QUANT/releases/latest`, verifies an **Ed25519 signature in the release body** plus both SHA-256 digests before running the installer.
- `mobile.html`, `phone.html` — the phone-side web UIs.

### Tool catalog (103 enabled)
- **Recording & video** (16+): Recording, Clipping, Fit, Reframe, Mega Converter, Video frame, GIF, Mute, Compress, Speed, FPS, Size, Rotate, Crop, Loop, →MP4
- **Online media** (16): YouTube / TikTok / Twitch / Kick / Instagram / X / Streamable / Dailymotion → MP4 or MP3 (yt-dlp)
- **Audio & voice** (14): Microphone, App mixer, AI Voice Changer, Voice Split, Record Voice, Volume, Extract, Normalize, Denoise, Mono, Tempo, Bass, Fade, Shorten pauses
- **Phone & sharing** (9): Phone transfer, File link, Virtual Microphone, Virtual Camera, Remote Touchpad, Universal Clipboard, Virtual Display, Wi-Fi Speaker, QR code
- **Screen & colour** (10): Screenshot, Display colour, Live OCR, Live Translator, Color Finder, Photo palette, Contrast, Shades, Gradient, Color picker
- **Photos & images** (13): Image info, Rotate, Remove background (U-2-Net ONNX), Convert, Resize, Crop, Filters, Blur, JPEG, Pixelate, Sharpen, Round avatar, Border
- **Files & automation** (8): Internet speed, Limiter, Duplicate, Restore, Disk map, Uninstaller, Auto Sorter, Auto clicker
- **Documents** (1 entry, 4 actions): Office/images ↔ PDF, OCR from scans, PDF compression
- **Text & dev** (9): word count, case, clean lines, JSON, Base64, URL encode, password, UUID, Unix time
- **Everyday** (7): Anti screen share, symbol library, data size, percentages, stopwatch, countdown, random picker

## 4. Engineering quality notes (good signs)

- No shell string interpolation for external tools — jobs are built as argument vectors and validated; `engine.rs` has unit tests per tool.
- The updater is genuinely hardened (pinned key, digest check, tag/release sanity checks) — better than most hobby apps.
- `mcp.cjs` explicitly refuses network listeners and arbitrary command execution; `send.cjs` will not outlive the parent process.
- 283 tests including pixel-exact image checks and "headless UI renders every page".
- Clear separation: `lib.rs` (portable logic, Windows-free) vs `main.rs`/`native/` (Windows-only) vs `linux/`.
- Docs are thorough: build guide, Linux guide, MCP setup, third-party license inventory.

## 5. Things that reach outside the machine

| Feature | Endpoint / component |
|---|---|
| Update check | `api.github.com/repos/noqter/QUANT/releases/latest` |
| Live Translator | `translate.googleapis.com` (text of the selected screen region is sent) |
| File link sharing | public upload host `ppng.io` |
| Network limiter | downloads WinDivert driver on first use |
| Voice Split | downloads sherpa-onnx Spleeter models on first use |
| Phone tools | LAN-only HTTP(S) served by `bridge.cjs`, TLS cert generated locally via `rcgen` |
| Restore of binary tools | ffmpeg / node / yt-dlp / onnxruntime fetched and SHA-256 verified (`tools.sha256`) |

## 6. If you copy it, these are the things that make it "theirs"

These are the identity-bearing strings/files; everything else is generic code:

1. `Cargo.toml`: package `name`, `description`, `repository`, both `[[bin]]` names.
2. `build.rs`: `winresource` `ProductName` / `FileDescription` / `OriginalFilename`.
3. `ui/update.cjs`: hardcoded `repo='noqter/QUANT'` **and the Ed25519 public key** — the updater will only accept releases signed with *their* private key, so updates must be re-pointed or disabled.
4. `installer/Bundle.wxs`, `packaging/linux/quant-linux.desktop`, `START.txt`, `README.md`.
5. Branding: `icon.ico`, `tray.png`, `ui/mark.png`, `docs/menu*.png` and 83 screenshots, all showing the QUANT name.
6. `ui/en.json`/`cs.json` titles ("QUANT Island/Portal/Deck/Pulse/Pocket"), window titles, `%APPDATA%\QUANT` config path, firewall rule names, `docs/*.md`.
7. Licence/attribution: MIT requires keeping the copyright + permission notice for their code; `THIRD_PARTY.md` and `tools/*-LICENSE.txt` must stay for FFmpeg/Node/yt-dlp/ONNX (and note the **modified vendored eframe** must keep its MIT notice, plus WinDivert/Spleeter/U-2-Net terms when redistributing).

## 7. Caveats worth knowing before you build on it

- The repo is **10 days old** and already at 60k lines with 5 contributors (one account literally named `claude`). It looks like heavily AI-assisted/rapidly generated code that is still churning — expect refactors and bugs; 18 issues are open, mostly polish requests.
- Windows build needs the Windows SDK C++/WinRT headers, MSVC, and `node`/`ffmpeg`/`yt-dlp` placed in `tools/` (or restored by the PS scripts). You cannot build the Windows target on Linux.
- The Linux binary is self-declared beta ("mostly tested on Arch").
- Features like **Anti screen share**, **Auto clicker** and the **network limiter** can violate game/anti-cheat or ISP terms in some contexts; also the app installs a WinDivert kernel driver for the limiter.
- It is a legit open-source project with an MIT licence, so copying is allowed — but attribution has to stay, and re-publishing it as an original work by someone else is where it stops being fine.
