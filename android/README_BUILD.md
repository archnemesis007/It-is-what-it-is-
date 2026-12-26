# All Is Well — S1 spike build & test

Package: `com.archnemesis007.alliswell` · Fully standalone (engine on-device) · No server.

## What S1 is

1. **Scaffold** — Kotlin + Jetpack Compose app, Premium Dark theme, Home/Picker/Download/History/Settings shells.
2. **Engine spike** — yt-dlp runs inside the app via `io.github.junkfood02.youtubedl-android:library:0.17.2`
   (+ `:ffmpeg:0.17.2`). Test: paste a link → app shows title + format list. This proves (or disproves)
   the standalone engine on a real modern Android phone before we build features on top of it.

## Easiest way: GitHub Actions APK (no Android Studio needed)

1. Push/open this repo branch → **Actions** tab → workflow **S1 spike APK**.
2. Open the latest successful run → download artifact `alliswell-s1-spike-debug-apk` (a zip).
3. Unzip → install `app-debug.apk` on your phone (allow install from browser/files if asked).
4. Open **All Is Well** → tap **Analyze** (sample YouTube link is pre-filled when empty).
5. **Pass:** Picker shows the real video title + a format list. Also try Settings → **Update engine**.
6. **Fail:** note the exact error text on the Home screen and tell the agent. Do not uninstall yet if asked.

## Local build (Android Studio / CLI)

Prerequisites: JDK 17, Android SDK platform 35 + build-tools 35.

```bash
cd android
gradle wrapper --gradle-version 8.9   # once, generates gradlew (or open in Android Studio)
./gradlew assembleDebug
# APK: app/build/outputs/apk/debug/app-debug.apk
./gradlew testDebugUnitTest           # JVM unit tests (Detector)
```

## Pass / fail criteria (spike gate)

- [ ] APK installs and launches on a real Android 15/16 phone (16 KB page-size devices included)
- [ ] Engine init succeeds (Settings shows a yt-dlp version, not "not initialized")
- [ ] Analyze returns real title + formats for the sample link
- [ ] Settings → Update engine completes or fails with a clear, reportable message

If any fail: stop. Report exact error + phone model/Android version to the agent.
Fallback evaluation (Chaquopy route) is documented in `docs/ANDROID_PLAN.md` §3/§6.
