# Building the Linux app

The copy in this repository builds the same two binaries as upstream: `QUANT` (Windows) and
`quant-linux` (Linux). Only the Linux binary can be built here — the Windows one needs MSVC and
the Windows SDK C++/WinRT headers.

## Released

[**v1.24.1**](https://github.com/archnemesis007/It-is-what-it-is-/releases/tag/v1.24.1) — published
by run [`51820022607`](https://github.com/archnemesis007/It-is-what-it-is-/actions/runs/51820022607).
Stable download:

```
https://github.com/archnemesis007/It-is-what-it-is-/releases/latest/download/QUANT-1.24.1-x86_64.AppImage
```

| Asset | Size |
| --- | --- |
| `QUANT-1.24.1-x86_64.AppImage` | 8.74 MB |
| `SHA256SUMS` | — |
| `LICENSE`, `COPY-NOTICE.md`, `THIRD_PARTY.md` | — |

```sh
curl -LO https://github.com/archnemesis007/It-is-what-it-is-/releases/latest/download/QUANT-1.24.1-x86_64.AppImage
chmod +x QUANT-1.24.1-x86_64.AppImage
./QUANT-1.24.1-x86_64.AppImage
```

### Cutting the next release

`.github/workflows/release-linux.yml` runs on any `v*` tag (or manually via
*Run workflow* with a tag name):

```sh
sed -i 's/^version = "1.24.1"/version = "1.24.2"/' Cargo.toml   # if the version changed
git commit -am "Bump version"
git tag -a v1.24.2 -m "Linux build"
git push origin arena/b7fe9290-it-is-what-it-is --follow-tags
```

It builds on `ubuntu-22.04`, checks the AppImage answers `--version` / `--list-tools` and
opens a window under Xvfb, then attaches the AppImage, `SHA256SUMS` and the licence files to
the release. Tag pushes no longer trigger the plain `Linux build` / `Windows` workflows.

## Status: the CI build is green

Run [`51817912634`](https://github.com/archnemesis007/It-is-what-it-is-/actions/runs/51817912634)
on this branch (`9adcd71`) completed in **6 minutes** and produced
`QUANT-linux-x86_64` (8 MB zip, AppImage inside) as an artifact — download it from the
run's **Artifacts** panel. That run did the whole chain: preflight, `cargo test --lib`,
`cargo test --bin quant-linux` (55 passed, 8 ignored), release build, AppImage via
linuxdeploy, `--version` and `--list-tools` on the AppImage, a window screenshot under
Xvfb, and a second launch on Ubuntu 24.04. The `Windows` workflow also passes on the same
commit (`cargo check --all-targets` plus four test binaries on `windows-latest`).

Building locally is still the fastest loop; the section below explains both routes.

## Why there is no compiled binary in this repo

This sandbox has no Rust toolchain and can reach only `github.com`, `api.github.com`,
`registry.npmjs.org` and `pypi.org`. `static.rust-lang.org` (rustup) and
`index.crates.io` (the 478 packages in `Cargo.lock`) are both unreachable, and
`deb.debian.org` is blocked too, so neither `rustup` nor `apt-get install rustc` works.
That means the compile itself has to run on your machine or on GitHub Actions. Everything
around it is ready:

- **verified here:** catalog/icon/resource/module integrity, the Node helpers' test suites,
  YAML/script syntax, and a full read of the Linux code paths (see `checks` below)
- **not verified here:** an actual `cargo build`

## Fastest route: let GitHub build it

Push this branch, then open **Actions → “Linux build” → Run workflow**. It runs on
`ubuntu-22.04`, so the resulting AppImage works on older glibc:

1. `python3 scripts/preflight.py` (offline checks)
2. `cargo test --lib` and `cargo test --bin quant-linux`
3. `packaging/linux/build-appimage.sh` → `dist/QUANT-<version>-x86_64.AppImage`
4. boots the AppImage under Xvfb, screenshots the window and fails if it renders nothing
5. re-tests the AppImage on Ubuntu 24.04 and uploads `QUANT-linux-x86_64` + the screenshot

Download the AppImage from the run's **Artifacts**.

## On your own Linux box

```sh
./scripts/build-linux.sh --deps          # apt deps (sudo), then release build + smoke test
./scripts/build-linux.sh --test          # also run cargo test
./scripts/build-linux.sh --appimage      # also produce dist/QUANT-<version>-x86_64.AppImage
```

or with the Makefile:

```sh
make deps build      # install + build
make run             # build and start it
make appimage        # needs linuxdeploy on PATH or $LINUXDEPLOY
```

The script checks rather than assumes: `pkg-config` modules (`alsa`, `xkbcommon`,
`wayland-client`, `x11`, `gl`, `egl`), `rustc >= 1.85` (edition 2024), and the runtime tools
`ffmpeg`, `ffprobe`, `yt-dlp`, `node`. Missing runtime tools only warn — the app starts, the
matching tools just fail at use time. After building it runs `--version` and `--list-tools`,
which is the cheapest proof the binary works without a display.

Manual equivalent:

```sh
sudo apt-get install -y pkg-config libasound2-dev libxkbcommon-dev libxkbcommon-x11-dev \
    libwayland-dev libx11-dev libxcursor-dev libxi-dev libgl1-mesa-dev libegl1-mesa-dev
cargo build --locked --release --bin quant-linux
./target/release/quant-linux
```

Always name the binary — a plain `cargo build` also tries the Windows app and fails on Linux.

## In a container (no host toolchain)

```sh
./scripts/docker-build.sh        # -> dist/quant-linux + dist/list-tools.txt
```

`Dockerfile.linux` uses `rust:1-bookworm` and compiles inside the image; the script copies the
binary out. The container has no display or sound server, so run the binary on the host.

## Checks that were run here

| Check | Result |
| --- | --- |
| `python3 scripts/preflight.py` | all pass — 103 tools in `en`/`cs`, identical ids and types, 143 icons, every tool has one, 32 `include_str!/include_bytes!` targets exist, 73 `mod` declarations resolve, manifest paths and both binaries exist |
| `node ui/mcp.test.cjs` | 2/2 pass |
| `node ui/phone.test.cjs` | 1/1 pass |
| `node ui/bridge.test.cjs` | not a standalone test — it reads a JSON config (TLS cert/key, relay, html, script) from stdin and is driven by the Rust test in `src/connect.rs` |
| Windows-API audit of the Linux closure (`linux_main.rs`, `linux_app.rs`, `symbols.rs`, `src/linux/*`, `lib.rs` + its modules) | clean — every `windows`/`windows_sys` use in `src/system.rs`, `src/document.rs` and `src/engine.rs` sits inside `#[cfg(windows)]` modules, so it cannot reach the Linux build |
| `bash -n scripts/*.sh`, workflow YAML parse | parse clean |
| `cargo build` | **not possible in the sandbox** (no toolchain, no crates.io) — done on GitHub Actions instead, see Status above |

## Two changes this copy needed to build

1. `src/linux/vision.rs` — the two tesseract tests OCR `docs/tools/ytvideo.png` and
   `unwrap()` it. This tree has no screenshots, so both panicked; they now return early when
   the image is absent. Put the file (or the whole `docs/tools/` folder) back and the tests
   run for real again.
2. `.github/workflows/linux.yml` — added the toolchain step (edition 2024 needs a recent
   stable), a cargo cache, a 60 min timeout, the preflight step, and failure annotations so
   test failures are readable from the check run; the test step uses `set +e` because
   Actions runs bash with `-e` and would otherwise exit before printing anything.

## After the first successful build

1. Run `./target/release/quant-linux`, confirm the window, then `Ctrl+K` search, one
   conversion tool, and the Disk map.
2. Decide the updater: `ui/update.cjs` still checks `noqter/QUANT` and verifies an Ed25519
   signature made with upstream's private key, so builds from this tree can never satisfy it.
   Disable the check or re-point it before shipping.
3. Runtime extras the upstream docs mention: `ffmpeg`, `yt-dlp`, `node` for media/download
   tools, `uinput` access for the auto-clicker/touchpad/global shortcuts, a PipeWire or
   PulseAudio session for audio, and a Wayland or X11 desktop for capture.
