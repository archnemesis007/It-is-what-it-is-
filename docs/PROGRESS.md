# Progress — Lucifer (standalone Android)

Package: `com.archnemesis007.lucifer` · Design: Premium Dark (`POLISHED_DESIGN.md`) · Plan: `ANDROID_PLAN.md`

| Phase | What | Status |
|-------|------|--------|
| S0 | Scope: standalone Android, polished design, features reviewed | ✅ Done |
| **S1** | **Spike + scaffold:** Android project created in `android/` (Kotlin/Compose, engine pinned `youtubedl-android 0.17.2`), CI builds debug APK | 🔨 Build 2 ✅ (run 51964995495; artifact updated) — phone test 1 found engine-init failure + icon too small; fixes pushed (init retry on IO thread + root-error shown in app, adaptive + full-bleed icon v2) — **owner retest pending** |
| S2 | Direct-file engine + detector hardening | ⬜ Not started (blocked by S1 pass) |
| S3 | yt-dlp extractor (formats, playlists, subtitles, missing states) | ⬜ |
| S4 | Download manager (foreground service, queue, MediaStore save) | ⬜ |
| S5 | Polish pass (preview player, picker sheet, themes, onboarding) | ⬜ |
| S6 | History (Room), batch, cookies vault, presets | ⬜ |
| S7 | QA: device matrix, upgrade test, storage-growth test | ⬜ |
| S8 | Hardening: signing, encryption, scans, checksums | ⬜ |
| S9 | Release: signed APK (GitHub Releases / F-Droid) | ⬜ |

## S1 spike — how to run it (owner, ~5 minutes)

1. Open the successful run: https://github.com/archnemesis007/It-is-what-it-is-/actions/runs/51964995495 → scroll to **Artifacts** → download `lucifer-s1-spike-debug-apk` (zip).
2. Unzip, install the APK on your Android phone.
3. Open **Lucifer** → **Analyze** → Picker must show real title + formats.
4. Settings → confirm engine version shown → try **Update engine**.
5. Reply to the agent with pass, or the exact error + phone model.

Details: `android/README_BUILD.md`.

**Optimizations pushed (not compiled — owner rule):** arm64-only APK splits, release R8 shrink, lazy format list, cached engine version, background engine init, leaner Gradle build. Next build only on owner request.
