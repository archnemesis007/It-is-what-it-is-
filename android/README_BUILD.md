# Lucifer — S1 spike build & test

Package: `com.archnemesis007.lucifer` · Fully standalone (engine on-device) · No server.

## What S1 is

1. **Scaffold** — Kotlin + Jetpack Compose app, Premium Dark theme, Home/Picker/Download/History/Settings shells.
2. **Engine spike** — yt-dlp runs inside the app via `io.github.junkfood02.youtubedl-android:library:0.17.2`
   (+ `:ffmpeg:0.17.2`). Test: paste a link → app shows title + format list. This proves (or disproves)
   the standalone engine on a real modern Android phone before we build features on top of it.

## Easiest way: GitHub Actions APK (no Android Studio needed)

1. Push/open this repo branch → **Actions** tab → workflow **S1 spike APK**.
2. Open the latest successful run → download artifact `lucifer-s1-spike-debug-apk` (a zip).
3. Unzip → install `app-arm64-v8a-debug.apk` on your phone (allow install from browser/files if asked).
4. Open **Lucifer** → tap **Analyze** (sample video link is pre-filled when empty).
5. **Pass:** Picker shows the real video title + a format list. Also try Settings → **Update engine**.
6. **Fail:** note the exact error text on the Home screen and tell the agent. Do not uninstall yet if asked.

## Local build (Android Studio / CLI)

Prerequisites: JDK 17, Android SDK platform 35 + build-tools 35.

```bash
cd android
gradle wrapper --gradle-version 8.9   # once, generates gradlew (or open in Android Studio)
./gradlew assembleDebug
# APK: app/build/outputs/apk/debug/app-arm64-v8a-debug.apk
./gradlew testDebugUnitTest           # JVM unit tests (Detector)
```

## Optimizations (applied; first build only on owner request)

- **ABI split, arm64-v8a only** — one small APK instead of a ~130 MB universal APK (Python/yt-dlp/ffmpeg native libs per ABI were the size).
- **Release shrink** — R8 minify + resource shrinking on release builds; debug spike builds stay unminified for safe testing.
- **Lazy format list** — Picker composes only visible format cards (a link can return 30–60 formats).
- **Cached engine version + background init** — no native/Python call during UI recomposition; engine warms up off the main thread.
- **Leaner build** — removed unused Compose `ui-tooling-preview`; Gradle parallel/cache/incremental on.

Your phone must be arm64 (almost every Android phone since ~2018). If install says "not compatible", tell the agent your phone model.

## Installing a new spike build (read this)

GitHub build machines create a **new random debug signature for every build**. Android blocks update-over-install when the signature differs (vague "something went wrong"), so for spike builds: **uninstall the old Lucifer first, then install the new APK**. No data loss at this stage (no downloads/history yet; the engine re-sets itself on first launch, a few seconds). Smooth in-place updates come with one stable release signing key at S8/S9. versionCode now bumps every build (rule from build 8).

## Pass / fail criteria (spike gate)

- [ ] APK installs and launches on a real Android 15/16 phone (16 KB page-size devices included)
- [ ] Engine init succeeds (Settings shows a yt-dlp version, not "not initialized")
- [ ] Analyze returns real title + formats for the sample link
- [ ] Settings → Update engine completes or fails with a clear, reportable message
- [x] Device result (2026-12-27): engine init + update + subprocess verified on Motorola Edge 60 Fusion (Android 16). YouTube sample hit YouTube's sign-in bot check — known limitation; cookies/PO-token handling is planned for S3/S6, so the spike sample link is non-YouTube.

If any fail: stop. Report exact error + phone model/Android version to the agent.
Fallback evaluation (Chaquopy route) is documented in `docs/ANDROID_PLAN.md` §3/§6.
