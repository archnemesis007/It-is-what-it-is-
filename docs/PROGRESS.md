# Progress — Lucifer (standalone Android)

Package: `com.archnemesis007.lucifer` · Design: Premium Dark (`POLISHED_DESIGN.md`) · Plan: `ANDROID_PLAN.md`

| Phase | What | Status |
|-------|------|--------|
| S0 | Scope: standalone Android, polished design, features reviewed | ✅ Done |
| **S1** | **Spike + scaffold:** Android project created in `android/` (Kotlin/Compose, engine pinned `youtubedl-android 0.17.2`), CI builds debug APK | 🔨 Engine VERIFIED on device (build 5, run 52107101540): init ✅, Update engine ✅ DONE, yt-dlp subprocess + network ✅ — YouTube sample blocked by bot check (cookies/PO → S3/S6). Build 6 ✅ compiled (run 52135781181; v0.1.2-s1: non-YouTube sample link + friendly short errors) — build 11 phone test pending (probe chain + yt-dlp fallback; sample Analyze = spike pass) |
| S2 | Direct-file engine + detector hardening | 🔨 Build 10 ✅ compiled (run 52232944978; v0.3.0-s3, ffmpeg deferred −17.4 MB ×2): detector hardening + direct probe + unit tests pass in CI; file download execution stays in S4 — **owner phone test pending (build 10)** |
| S3 | yt-dlp extractor (formats, playlists, subtitles, missing states) | 🔨 Build 10 ✅ compiled (run 52232944978): --dump-single-json path (org.json) with legacy fallback, storyboard filter + sort + Recommended, subtitles list, playlist entries in Picker, richer error mapping — **owner phone test pending** |
| S4 | Download manager (foreground service, queue, MediaStore save) | 🔨 Step 1 code pushed (not compiled): foreground service + notification/progress, direct + extractor runners, MediaStore save into Lucifer folders, cancel with partial cleanup, real Download screen; step 2 code pushed (not compiled): pause/resume (direct Range + yt-dlp -c), queue reorder, ffmpeg merge (+bestaudio), MP3 extract, subtitle-embed toggle, playlist download-all — **build only on owner request** |
| S5 | Polish pass (preview player, picker sheet, themes, onboarding) | 🔨 Lite code pushed (not compiled): clipboard link chip, download floating bar, theme setting (System/Dark/Light), thumbnail previews in Picker; video preview player + bottom-sheet picker later — **build only on owner request** |
| S6 | History (Room), batch, cookies vault, presets | ⬜ |
| S7 | QA: device matrix, upgrade test, storage-growth test | ⬜ |
| S8 | Hardening: signing, encryption, scans, checksums | ⬜ |
| S9 | Release: signed APK (GitHub Releases / F-Droid) | ⬜ |

## S1 spike — how to run it (owner, ~5 minutes)

1. Open the successful run: https://github.com/archnemesis007/It-is-what-it-is-/actions/runs/52565913085 → scroll to **Artifacts** → download `lucifer-s1-spike-debug-apk` (zip).
2. Unzip, install `app-arm64-v8a-debug.apk` on your Android phone (package `com.archnemesis007.lucifer`, shows as **Lucifer**).
3. Open **Lucifer** → **Analyze** → Picker must show real title + formats.
4. Settings → confirm engine version shown → try **Update engine**.
5. Reply to the agent with pass, or the exact error + phone model.

Details: `android/README_BUILD.md`.

**Optimizations (builds 3–4 compiled ✅):** arm64-only APK splits, release R8 shrink, lazy format list, cached engine version, background engine init, leaner Gradle build. APK dropped 130.6 MB → 43.0 MB. Engine-init fix in build 4 (extracted native libs). Next build only on owner request.

Owner test device: Motorola Edge 60 Fusion · Android 16 (W1VC36H.14-20-19).

Update installs: builds 1–7 each carry a different per-run debug signature (fresh GitHub VM keystore) → Android refuses update-over-install; uninstall + fresh install works (owner-confirmed). Sandbox token cannot write GitHub Actions secrets (403), so no stable spike key in CI yet: spike workflow = uninstall first (no data loss pre-S4). versionCode bumps every build from build 8; stable signing key at S8/S9.

Storage on first launch (~40 MB user data, owner-observed): one-time engine unpack into noBackupFilesDir — Python stdlib tree extracted from libpython.zip.so (11.7 MB compressed in APK) + yt-dlp program file (3.0 MB). Fixed size, not growth-per-use; rebuilt only on engine/app update; self-heals after Clear storage (source files remain in APK). FFmpeg stays packed until S4 merging needs it. Installed app-size reads ~70 MB for the 43 MB APK because legacy packaging stores native libs twice (inside APK + extracted copies, ~29 MB: libpython.zip.so 11.7 MB + ffmpeg 17.4 MB). ffmpeg dep removed until S4 (−17.4 MB in both counts; extraction doesn't need it). Device note: direct probes (HEAD/range GET) got HTTP 403 from both Google sample + W3C hosts on the Motorola/Android 16 network path (builds 9–10); build 11 adds plain-GET third try + yt-dlp fallback to decide probe-vs-network. Build 15 phone test: install ✅, 85% zoom ✅; checklist items 3–4 (http://commondatastorage BigBuckBunny + sample Analyze) still HTTP 403 — root cause: network_security_config cleartextTrafficPermitted=false blocked http probes before any server response, then yt-dlp hit the legacy http host's 403. Fix pushed (not compiled): cleartext permitted for user links, probe https-upgrade retry, range-GET-first order, Accept/Language headers, yt-dlp --add-header. Items 5–9 untested. → **Build 16 ✅ compiled (run 52677257009, v0.5.2-s5, artifact 43,919,980 B)** — owner phone retest of items 3–9 pending. Build 16 retest: items 3–4 STILL yt-dlp [generic] HTTP 403 on googleapis hosts — probe (range/HEAD/plain GET + https-upgrade) and yt-dlp both refused from this device network (likely IP-reputation refusal by Google; links live elsewhere). Sample moved Google → archive.org → **build 17 ✅ compiled (run 52758754001, v0.5.3-s5, artifact 43,920,078 B)**; W3C PDF/other-host retest + Chrome-on-same-link comparison pending to confirm scope. Build 17 phone test: sample Analyze → yt-dlp [generic] HTTP 404 — guessed archive.org filename BigBuckBunny.mp4 does not exist in that item (metadata API verified: 23 files, no mp4). Sample changed to MDN flower.mp4 (verified in use; build 18 prep, not compiled). Link audit 2026-12-29 CORRECTION: googleapis gtv-videos-bucket returns 403 to ALL clients since ~2026-07 (public test-stream list verified 2026-07-11 removed it; GitHub issue confirms 403 from Mac curl + TV) — bucket retired, earlier "device network refused" diagnosis was wrong; the app behaved correctly. MDN flower.mp4 is in that verified list; W3C dummy.pdf re-fetched OK today. Only hardcoded URL in app code = SAMPLE_URL. → **Build 18 ✅ compiled (run 52974619947, v0.5.4-s5, artifact 43,920,099 B)** — owner phone test pending (sample Analyze, PDF, download items).
