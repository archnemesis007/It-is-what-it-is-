# Progress — Lucifer (standalone Android)

Package: `com.archnemesis007.lucifer` · Design: Premium Dark (`POLISHED_DESIGN.md`) · Plan: `ANDROID_PLAN.md`

| Phase | What | Status |
|-------|------|--------|
| S0 | Scope: standalone Android, polished design, features reviewed | ✅ Done |
| **S1** | **Spike + scaffold:** Android project created in `android/` (Kotlin/Compose, engine pinned `youtubedl-android 0.17.2`), CI builds debug APK | 🔨 Build 3 ✅ (run 52060414575; Lucifer rename + optimizations, arm64 APK 42,988,896 bytes) — phone test 1 found engine-init failure + icon too small; engine-init fix from build 2 + optimizations in build 3 (arm64-only splits, lazy picker list, cached engine version, background init) — **owner phone test pending** |
| S2 | Direct-file engine + detector hardening | ⬜ Not started (blocked by S1 pass) |
| S3 | yt-dlp extractor (formats, playlists, subtitles, missing states) | ⬜ |
| S4 | Download manager (foreground service, queue, MediaStore save) | ⬜ |
| S5 | Polish pass (preview player, picker sheet, themes, onboarding) | ⬜ |
| S6 | History (Room), batch, cookies vault, presets | ⬜ |
| S7 | QA: device matrix, upgrade test, storage-growth test | ⬜ |
| S8 | Hardening: signing, encryption, scans, checksums | ⬜ |
| S9 | Release: signed APK (GitHub Releases / F-Droid) | ⬜ |

## S1 spike — how to run it (owner, ~5 minutes)

1. Open the successful run: https://github.com/archnemesis007/It-is-what-it-is-/actions/runs/52060414575 → scroll to **Artifacts** → download `lucifer-s1-spike-debug-apk` (zip).
2. Unzip, install `app-arm64-v8a-debug.apk` on your Android phone (package `com.archnemesis007.lucifer`, shows as **Lucifer**).
3. Open **Lucifer** → **Analyze** → Picker must show real title + formats.
4. Settings → confirm engine version shown → try **Update engine**.
5. Reply to the agent with pass, or the exact error + phone model.

Details: `android/README_BUILD.md`.

**Optimizations (build 3 compiled ✅ run 52060414575):** arm64-only APK splits, release R8 shrink, lazy format list, cached engine version, background engine init, leaner Gradle build. APK dropped 130.6 MB → 43.0 MB (42,988,896 bytes). Next build only on owner request.
