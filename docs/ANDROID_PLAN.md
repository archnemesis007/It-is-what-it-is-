# 📱 Android App Plan — FULLY STANDALONE (owner decision, final)

> **Locked by owner:** *"Fully standalone app."*
> **This is an Android app, NOT a web app, and there is NO server.**
> Everything — detecting links, downloading, merging, converting — runs **on the phone itself**.
> This doc **supersedes** the earlier server-backed version of this file and the
> FastAPI/backend parts of `WORKFLOW_GUIDE.md`. Backend concepts that still apply
> (extractor interface, format picking, job progress) are re-implemented inside
> the Android app in Kotlin. Design law: `POLISHED_DESIGN.md` (better than Seal).

---

## App identity (locked by owner)

- **Display name:** Lucifer
- **Package / applicationId:** `com.archnemesis007.lucifer`
- **Kotlin root package:** `com.archnemesis007.lucifer` (sub-packages: `.ui`, `.engine`, `.data`, `.download`)
- Gradle `namespace` and `applicationId` must both be exactly `com.archnemesis007.lucifer`.
- **Launcher icon:** `assets/app-icon-dark.png` (dark, default) · `assets/app-icon.png` (light) · `assets/logo.png` (in-app use)

---

## 1. What "fully standalone" means

| ✅ Standalone DOES | ❌ Standalone does NOT |
|--------------------|-------------------------|
| Install one APK, works anywhere with internet | Need any server/VPS/Docker from the owner — ever |
| Phone downloads site → phone directly (no middleman) | Pay bandwidth/storage bills when users download |
| Links/cookies/history stay on the user's phone (privacy) | Sync history across devices |
| Files save straight to Gallery/Downloads | Have an iPhone/PC version from the same install |
| Owner updates = new APK release (GitHub/F-Droid) | Instant server-side extractor fixes for all users |

**Why the owner chose it:** zero running cost forever, like Seal — but with our
own polished experience (Seal's UX was explicitly rejected).

---

## 2. Architecture (all inside the APK)

```mermaid
flowchart TB
    SHARE[Share → Lucifer / Paste URL] --> UI[Compose UI<br/>Home · Preview · Picker · History]
    UI --> DET[Detector<br/>classify URL type]
    DET --> YT[yt-dlp Engine<br/>youtubedl-android]
    DET --> DIR[Direct Engine<br/>OkHttp: file/HLS probe]
    DET --> CUS[Custom Extractors<br/>Kotlin, later phases]
    YT --> MSG[Merge / Convert<br/>bundled ffmpeg]
    DIR --> MSG
    UI --> DM[Download Manager<br/>Foreground Service + Notification]
    DM --> YT
    DM --> DIR
    DM --> STORE[(MediaStore<br/>Gallery / Downloads)]
    UI --> ROOM[(Room DB + DataStore<br/>history · presets · settings)]
    UI --> PREV[Media3 Preview Player<br/>stream URL from extract info]
```

Engine layers (our own Kotlin code orchestrates; engines are libraries/tools):

1. **yt-dlp engine (main)** — via the `youtubedl-android` library (the same base Seal credits):
   `extractInfo(url)` for formats/playlist/subtitles, then download with a format
   selector + progress callback. Supports the 1000+ yt-dlp sites, playlists,
   subtitle embedding, metadata/thumbnail embedding, MP3 extraction — most
   post-processing via yt-dlp's ffmpeg postprocessors.
2. **Direct engine (ours)** — OkHttp probe/download for direct file links
   (`.mp4/.pdf/.zip/.apk`, `.m3u8` when yt-dlp generic handling is weaker),
   with redirect/size handling and MediaStore saving.
3. **Custom extractors (later)** — pure-Kotlin per-site parsers for image
   galleries (gallery-dl does **not** run easily on a phone — see §6 limits).

The extractor **interface** from the workflow guide (§6) survives — in Kotlin:

```kotlin
interface Extractor {
    val name: String
    fun detect(url: String): Boolean
    fun extract(url: String): MediaInfo   // title, thumbnail, formats — NO download yet
}
data class FormatInfo(val formatId: String, val label: String, val ext: String,
                      val resolution: String?, val fileSize: Long?, val kind: String)
data class MediaInfo(val sourceUrl: String, val extractor: String, val title: String,
                     val thumbnail: String?, val durationSec: Int?, val uploader: String?,
                     val isPlaylist: Boolean, val entryCount: Int?, val formats: List<FormatInfo>)
```

Analyze first (fast, shows picker), download second (user's chosen format) — same rule as before.

---

## 3. Android stack (standalone)

| Layer | Choice | Notes |
|-------|--------|-------|
| Language/UI | **Kotlin + Jetpack Compose (Material 3)** | Polished standard = `POLISHED_DESIGN.md` |
| yt-dlp engine | **youtubedl-android AAR** (pin a tested version) | Bundles Python runtime + yt-dlp + ffmpeg. ⚠️ **GPL-3.0 license** — see §6 |
| Direct downloads | OkHttp | Probe + resumable-ish download, redirect handling |
| Preview | **Media3 ExoPlayer** | Plays the stream URL from extract-info (URLs expire — preview right after analyze) |
| Images | Coil | Thumbnails, palette tint |
| Local data | Room (history/presets) + DataStore (settings/theme) | All on-phone, works offline |
| Background | Foreground service (declared type) + persistent notification | Survives app close; OEM battery-killer resistant |
| Saving | MediaStore (Gallery/Downloads) + SAF for exotic files | No broad storage permission |
| Min/target SDK | Min API 26 (Android 8), target latest stable | arm64-v8a primary ABI (size!), other ABIs optional splits |

> **Phase-1 gate (do this FIRST, before building features):** spike-test the pinned
> `youtubedl-android` version on a real Android 15/16 phone — init, extract a
> YouTube/TikTok URL, download+merge 720p. This library's upstream is slow and
> its bundled ffmpeg-kit is **archived/unmaintained** (verified Dec 2026), and
> Android 16 devices require 16 KB memory-page-aligned native libs. If the spike
> fails on modern devices, stop and evaluate the fallback (Chaquopy Python +
> pip yt-dlp) before writing the app around a dead engine.

---

## 4. Screens

Defined by `POLISHED_DESIGN.md` §4 (Home → Preview+Picker → Downloading →
History → Settings/Advanced vault → Onboarding). Standalone changes nothing
visual — except: preview streams **directly from the site URL** (no server),
and Settings has **no server-URL field** (replaced by engine/storage info).

## 5. Standalone phases (these replace Workflow Guide Phases 1–9 frontend/server parts)

| Phase | Work | Done when |
|-------|------|-----------|
| **S0 Scope** | ✅ Done: Android standalone + polished design | This doc + FEATURES reviewed |
| **S1 Spike + scaffold** | Android project (Kotlin/Compose); **engine spike test on real phone** (§3 gate); hello screen showing yt-dlp version | Real YouTube URL extracts formats **on-device** |
| **S2 Direct + detector** | Direct-file probe engine (stdlib HEAD/range; OkHttp arrives with S4 downloads), URL classifier, filename sanitization, unit tests | Direct `.mp4/.pdf` link analyzes + downloads to Downloads folder |
| **S3 yt-dlp extractor** | `extractInfo` → MediaInfo/formats, playlists, subtitles list, error mapping (private/age-gate/login), missing states (private/offline/unsupported/low-storage), playlist selection, engine-updater path evaluated | Guide §10 rows 1–8, 10 pass **on phone** |
| **S4 Download manager** | Foreground service + notification, progress callback, cancel, per-item queue controls (pause/cancel/reorder), merge/MP3/subtitle-embed/metadata postprocessors, MediaStore save | 720p MP4 + MP3 end-to-end on phone, Gallery-visible; cancel cleans partials |
| **S5 Polish** | Full `POLISHED_DESIGN.md` incl. v2 rules (§9): preview player, bottom-sheet picker, queue manager + floating bar, Paste button + clipboard detection, History tap opens file (action sheet), gradient budget (CTA+ring only), single theme-token source, themes, onboarding | POLISHED_DESIGN §6 checklist on real phone |
| **S6 History/batch/cookies** | Room history + search/filters/favorites, multi-link batch (paste/share many URLs), cookies file picker → private storage, presets (D8) | Batch of 5 links queued; login-only sample works with user's own cookies |
| **S7 QA** | Real-device matrix: Android versions, OEM battery (Samsung/Xiaomi), low-RAM phone, 16 KB-page device, airplane-mode errors, **upgrade test** (old APK → downloads → update over it → data/files intact), **storage-growth test** (after 20 downloads internal data stays capped) | FEATURES + §10 rows recorded honestly |
| **S8 Hardening** | Signing keystore secured; cookies in encrypted private storage; exported share-activity validates URL; dependency pinning, checksum-verified engine updates, backup exclusion for secrets, cleartext HTTP off in release | §11-style checks adapted to on-device (no SSRF server risk; file-safety risks remain) |
| **S9 Release** | Signed APK → GitHub Releases (+ F-Droid later); source published under GPL-3.0 with notices (§6) | Stranger installs APK on their phone and downloads a video |

## 6. Honest standalone limitations (owner must know)

| # | Limitation | Detail / mitigation |
|---|-----------|---------------------|
| 1 | **GPL-3.0 engine library** | `youtubedl-android` is GPL-3.0. Distributing an APK that bundles it generally means **our app must also be GPL-3.0 open-source** (source published + license notices). This repo becoming the public source satisfies that — and matches your fair-credit rule. ⚠️ Consequence: others *can* legally fork our GPL app. If a closed/commercial app is ever required, the engine must be swapped (e.g. Chaquopy route) — decision point, not now. |
| 2 | **Big APK** | Python + ffmpeg + native libs per ABI. Ship arm64-only first; consider ABI splits later. |
| 3 | **Phone CPU/RAM/battery** | 1080p merging/converting heats low-end phones; some big AV1 files may fail. Show size before download; cap parallel jobs (1–2). |
| 4 | **ffmpeg-kit is archived** | No upstream fixes; must test Android 15/16 + 16 KB page-size devices in S1/S7 (see gate). |
| 5 | **Extractor updates = app updates** | When YouTube breaks yt-dlp, users need a new APK (fine on GitHub/F-Droid auto-update; F-Droid slower). This is the price of ₹0 server. |
| 6 | **gallery-dl/galleries not in v1** | Image boards (Pixiv/Pinterest galleries) need custom Kotlin extractors — phased later, best-effort. yt-dlp covers Instagram/TikTok/X/Reddit video well; Instagram *photos* may need user cookies. |
| 7 | **No cross-device sync, no iPhone/PC** | History lives on each phone. Accepted trade-off of standalone. |
| 8 | **Preview URLs expire** | YouTube stream URLs die in hours — preview immediately after analyze (our flow does exactly this). |

**Standalone gains (why it's worth it):** ₹0 running cost forever · private by
design (no server ever sees links/cookies) · works on any network · files land
directly in Gallery · no hosting/SSRF/abuse liability on a server.

## 7. Permissions & platform rules (unchanged from before, still vital)

- `INTERNET`; `POST_NOTIFICATIONS` runtime permission (Android 13+) with rationale
- Foreground-service **type declared** (Android 14/15 rules); never `MANAGE_EXTERNAL_STORAGE`
- MediaStore/SAF saving (scoped storage) — no all-files access
- OEM battery guidance in-app if a download gets killed (Samsung/Xiaomi/Vivo)
- Share intent-filter `ACTION_SEND text/plain` — validate shared text as a URL before use

## 8. Folder structure (standalone — no backend/, no docker)

```
all-type-downloader/
├── android/
│   ├── app/build.gradle.kts        ← deps: compose, youtubedl-android (pinned), media3, coil, room…
│   └── src/main/
│       ├── java/com/archnemesis007/lucifer/ui/            ← Home, PreviewPicker, History, Settings, Onboarding
│       ├── java/com/archnemesis007/lucifer/engine/        ← Extractor interface, yt-dlp wrapper, direct engine, detector
│       ├── java/com/archnemesis007/lucifer/download/      ← foreground service, notification, MediaStore saver
│       └── java/com/archnemesis007/lucifer/data/          ← Room DB, DataStore, cookies vault
├── docs/ (this guide set)
├── LICENSE                         ← GPL-3.0 (see §6.1) + THIRD_PARTY_NOTICES.md (Phase 1)
└── README.md
```

---

## 11. Updates, storage, security — owner rules (locked)

### Updates without data loss
- **Same package** (`com.archnemesis007.lucifer`) + **same signing key** + higher `versionCode`
  = Android updates the app in place. Room history, settings/presets, and the encrypted
  cookies vault carry over. Files in the selected folder (MediaStore/public) are **never touched** by updates.
- Database changes ship with **Room migrations** and an upgrade test (S7: install old version →
  download files → install new version over it → verify history/settings/files intact).
  No destructive migration for user data.
- ⚠️ **Signing key = the one critical secret.** Lost/changed key → Android refuses the update
  (signature mismatch) and users must uninstall/reinstall (public files survive; app-private
  data would not). Keystore is backed up offline by the owner, never in the repo (already gitignored).

### Storage rules — selected folder only, no unnecessary growth
- **Finished files go ONLY to the user-selected folder** (default `Gallery/Lucifer`-style
  MediaStore folders; user can change it anytime via the system folder picker, SAF).
  No second copy in app-private storage, no server copy (standalone).
- During a download/merge, temporary work files may exist briefly in cache — they are
  **deleted on complete, cancel, and failure**, and orphaned temps are cleaned at app start.
  Where the engine allows, downloads stream directly to the destination.
- **Caps, not accumulation:** Coil disk cache capped, logs capped/rotated, temp/cache cap
  enforced; Settings shows usage + a **Clear cache** action. The in-app engine updater swaps
  the engine atomically (current version + at most one rollback, old deleted) with checksum verification.
- History adds one small Room row per download (user can delete items / clear all).
  The app never moves or deletes user files except on the user's explicit Delete action.

### Security — honest position
No app is 100% secure. Standalone removes the biggest class of risk (no server, no accounts,
no central database to breach, links/cookies never leave the phone). Remaining controls, all required:
- URL allowlist + validation before any fetch; filename sanitization (no path traversal);
  downloaded files are **never auto-opened or executed** — opening happens only on user tap
- Cookies vault: AES-GCM with Android Keystore, app-private only, **excluded from backup**
  (no cloud/adb extraction of secrets); history/settings backup off by default
- HTTPS only (cleartext off in release), minimal permissions (internet, notifications,
  foreground service — **no broad storage access**), **no WebView**
- Share receiver treats incoming text as untrusted input and validates it like any URL
- Pinned dependencies + lint/dependency scanning (S8); engine updates checksum-verified before swap;
  signing key protected as above (see Updates)

---

**Owner picks:** (1) visual style ✅ **Premium Dark locked** (violet accent —
see the interactive preview at `preview/index.html`); (2) confirm GPL open-source
app is acceptable for the standalone engine (recommended: yes — it is also the
fair-credit model). Then **S1 spike + scaffold** can begin.
