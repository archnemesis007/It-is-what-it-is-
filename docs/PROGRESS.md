# Progress — Lucifer (standalone Android)

Package: `com.archnemesis007.lucifer` · Design: Premium Dark (`POLISHED_DESIGN.md`) · Plan: `ANDROID_PLAN.md`

| Phase | What | Status |
|-------|------|--------|
| S0 | Scope: standalone Android, polished design, features reviewed | ✅ Done |
| **S1** | **Spike + scaffold:** Android project created in `android/` (Kotlin/Compose, engine pinned `youtubedl-android 0.17.2`), CI builds debug APK | 🔨 Build 5 ✅ (run 52107101540; v0.1.1-s1 diagnostics build) — builds 1–3 phone tests: engine init failed (`failed to initialize`; root cause for 1–3 = native libs packed in APK, library needs real files on disk); build 4 fix `e857de3` (extracted libs + cause chain) unconfirmed on phone (reported error text identical to build 3); build 5 adds preflight file checks + Settings App-build label — **owner phone test pending** |
| S2 | Direct-file engine + detector hardening | ⬜ Not started (blocked by S1 pass) |
| S3 | yt-dlp extractor (formats, playlists, subtitles, missing states) | ⬜ |
| S4 | Download manager (foreground service, queue, MediaStore save) | ⬜ |
| S5 | Polish pass (preview player, picker sheet, themes, onboarding) | ⬜ |
| S6 | History (Room), batch, cookies vault, presets | ⬜ |
| S7 | QA: device matrix, upgrade test, storage-growth test | ⬜ |
| S8 | Hardening: signing, encryption, scans, checksums | ⬜ |
| S9 | Release: signed APK (GitHub Releases / F-Droid) | ⬜ |

## S1 spike — how to run it (owner, ~5 minutes)

1. Open the successful run: https://github.com/archnemesis007/It-is-what-it-is-/actions/runs/52107101540 → scroll to **Artifacts** → download `lucifer-s1-spike-debug-apk` (zip).
2. Unzip, install `app-arm64-v8a-debug.apk` on your Android phone (package `com.archnemesis007.lucifer`, shows as **Lucifer**).
3. Open **Lucifer** → **Analyze** → Picker must show real title + formats.
4. Settings → confirm engine version shown → try **Update engine**.
5. Reply to the agent with pass, or the exact error + phone model.

Details: `android/README_BUILD.md`.

**Optimizations (builds 3–4 compiled ✅):** arm64-only APK splits, release R8 shrink, lazy format list, cached engine version, background engine init, leaner Gradle build. APK dropped 130.6 MB → 43.0 MB. Engine-init fix in build 4 (extracted native libs). Next build only on owner request.

Owner test device: Motorola Edge 60 Fusion · Android 16 (W1VC36H.14-20-19).
