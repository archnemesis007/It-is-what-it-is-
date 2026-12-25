# It-is-what-it-is-

A copy of [noqter/QUANT](https://github.com/noqter/QUANT) — an MIT-licensed Windows/Linux
toolkit of 103 utilities (clipping/recording, OCR + live translation, phone over Wi-Fi, audio
mixer, media conversion, disk and file tools) — kept here so the **Linux** build can be
maintained and released from this repository.

This is not the upstream project and is not affiliated with it. `COPY-NOTICE.md` records
exactly what was copied (source commit `4d9a823`, v1.24.1), what was left out (the 20 MB of
documentation screenshots, the WiX installer and the Windows PowerShell helpers), and what
still points at upstream.

## Download

Linux AppImage:

```
https://github.com/archnemesis007/It-is-what-it-is-/releases/latest/download/QUANT-1.24.1-x86_64.AppImage
```

```sh
chmod +x QUANT-1.24.1-x86_64.AppImage
./QUANT-1.24.1-x86_64.AppImage
```

The AppImage contains the app only — `ffmpeg`, `yt-dlp` and `node` come from the system for
the media, download and phone tools.

## Build

```sh
./scripts/build-linux.sh --deps          # apt deps, release build, smoke test
./scripts/build-linux.sh --appimage      # also produce dist/QUANT-1.24.1-x86_64.AppImage
./scripts/docker-build.sh                # or build in a container
make help                                # all targets
python3 scripts/preflight.py             # offline integrity checks
```

See [`BUILD-LINUX.md`](BUILD-LINUX.md) for the full picture, what CI verifies, and how to cut
a release. The Windows binary needs MSVC and the Windows SDK; only the Linux target is built
here.

## Licence

Upstream code is MIT — see [`LICENSE`](LICENSE) (copyright 2026 noqter and QUANT
contributors). Third-party components keep their own licences:
[`THIRD_PARTY.md`](THIRD_PARTY.md) and `tools/*-LICENSE.txt`.
