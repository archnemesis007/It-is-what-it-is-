# All-Type Downloader — Feature Review Checklist

> **For the owner:** Review every item below. Tick ✅ what you want,
> ❌ what you don't, and add your own ideas at the bottom.
> Tell the AI agent the feature codes (e.g. *"Add F6, F7, U1"*) and that
> becomes the final build list. Nothing in this list is built until you confirm.

**Status key:** 🟢 = in MVP plan · 🔵 = in v1.5/v2 roadmap already · ⚪ = suggested idea, not yet planned — your call

---

## 1. Core — the main thing the app does 🟢

- [ ] **C1** — Paste any link in one box (video, audio, photo, file, playlist)
- [ ] **C2** — Auto-detects *what kind* of link it is and which website it's from
- [ ] **C3** — Shows preview first: thumbnail/photo, title, duration, channel/uploader name
- [ ] **C4** — Shows all options *before* downloading, with file size (so no surprise huge downloads)
- [ ] **C5** — User picks quality/format, then taps Download
- [ ] **C6** — Live progress bar: % done, download speed, time remaining
- [ ] **C7** — Cancel button during download
- [ ] **C8** — After finish, a big **Save** button downloads the file to phone/PC
- [ ] **C9** — Friendly error message if link is wrong/private/removed (no crash)
- [ ] **C10** — No account / no signup needed to use it
- [ ] **C11** — Files live only on your phone (standalone: no server copy exists — phone storage shown in History)
- [ ] **C12** — Real Android app: installs on phone as APK, home-screen icon 🟢 *(owner decision: Android, not web)*

## 2. Which links it can download 🟢

- [ ] **S1** — YouTube videos + YouTube Shorts
- [ ] **S2** — YouTube playlists & channels (pick videos, or all as ZIP 🔵)
- [ ] **S3** — TikTok videos
- [ ] **S4** — Instagram Reels, posts, photos, carousels (may need user's own login cookies 🔵)
- [ ] **S5** — Facebook videos & Reels (may need user's own login cookies 🔵)
- [ ] **S6** — X (Twitter) videos & photos
- [ ] **S7** — Reddit videos & images
- [ ] **S8** — SoundCloud / Bandcamp audio
- [ ] **S9** — Vimeo, Dailymotion, Twitch clips + 1000 more sites (via yt-dlp)
- [ ] **S10** — Direct file links: `.mp4 .mp3 .pdf .zip .apk .jpg` — any direct file URL
- [ ] **S11** — Streaming links (`.m3u8` / `.mpd`)
- [ ] **S12** — Image galleries: Pinterest, Pixiv, Imgur, DeviantArt 🔵
- [ ] **S13** — Any normal webpage — grabs the videos/images on that page 🔵

## 3. Quality & format options 🟢

- [ ] **F1** — Choose video quality: 144p → 360p → 720p → 1080p → 4K (whatever the source offers)
- [ ] **F2** — Video + audio merged into one ready-to-play MP4 file
- [ ] **F3** — Audio-only download (extract sound from any video)
- [ ] **F4** — Convert audio to MP3 (bitrate choice: 128 / 256 / 320 kbps) ⚪
- [ ] **F5** — Download subtitles (`.srt`) for YouTube etc. ⚪
- [ ] **F6** — Download thumbnail image only ⚪
- [ ] **F7** — Convert a short clip to GIF ⚪
- [ ] **F8** — Trim: download only part of a video (set start–end time) ⚪
- [ ] **F9** — Change output format: MP4 / WebM / MKV / MOV, format converters ⚪
- [ ] **F10** — Playlist/gallery all-in-one ZIP file 🔵
- [ ] **F11** — Custom file name before downloading ⚪
- [ ] **F12** — MP3 with embedded title/artist/cover-art (Advanced vault) ⚪
- [ ] **F13** — Embed subtitles *inside* the video file (Advanced vault) ⚪

## 4. Download manager 🔵

- [ ] **D1** — Multiple downloads at the same time (queue)
- [ ] **D2** — Batch mode: paste many links at once (one per line) 🔵
- [ ] **D3** — History: list of your recent downloads, re-download from it 🔵
- [ ] **D4** — Retry automatically if a download fails mid-way ⚪
- [ ] **D5** — Continue-in-background: close the page, download keeps going on server, file waits for you ⚪
- [ ] **D6** — Notification/sound when download finishes ⚪
- [ ] **D7** — Resume a cancelled download (instead of starting from zero) ⚪
- [ ] **D8** — Saved presets ("Always MP3 320kbps", "720p only") — simplified version of Seal's custom command templates ⚪

## 5. User-friendly extras ⚪ *(suggested — your call)*

- [ ] **U1** — Language toggle: English + Hindi (+ Bengali?)
- [ ] **U2** — Dark mode / light mode
- [ ] **U3** — Android APK install via GitHub Releases/F-Droid style (Play Store later, policy caution) 🟢
- [ ] **U4** — Share-to-app: in YouTube/TikTok tap Share → open in All Is Well directly 🟢 *(core Android MVP feature)*
- [ ] **U5** — QR code: scan with phone to send the same link to PC (and vice versa)
- [ ] **U6** — Favorites/bookmarks: star important downloads
- [ ] **U7** — Android "Share → All Is Well" from YouTube/TikTok app 🟢 *(core, see U4)*

## 6. In-app settings & limits (standalone — no server/admin panel) 🔵

- [ ] **O1** — Max file-size guard setting (protects phone storage/RAM)
- [ ] **O2** — Auto-clean partial/failed downloads (no server TTL — phone temp only)
- [ ] **O3** — yt-dlp engine update path (app update via GitHub/F-Droid; in-app update if library supports it)
- [ ] **O4** — Parallel-download limit setting (1–2, protects low-end phones)
- [ ] **O5** — On-phone stats: total downloads, storage used (History header)
- [ ] **O6** — User-chosen blocked/allowed sites list (local preference)

## 7. Login / cookies feature 🔵

- [ ] **K1** — User can upload *their own* Instagram/Facebook login cookies file
      so private-to-them / age-gated / login-only content downloads
- [ ] **K2** — Cookies auto-deleted after the job, never stored/shared (safety rule)

## 8. ❌ What this app canNOT do (honest limits)

- **X1** — Paid/DRM videos: Netflix, Amazon Prime, Disney+ Hotstar — cannot and will not bypass
- **X2** — Someone else's private account content without that account's login
- **X3** — Bypass paywalls/subscriptions
- **X4** — Download faster than the user's internet/server speed allows
- **X5** — iPhone/PC versions (Android-first now): the Android app *can* save directly to Gallery/Downloads via MediaStore, but iOS/desktop apps are later phases
- **X6** — 100% guarantee every site works forever — sites change often; owner updates extractors (O3)

---

## 9. Polished experience ✨ (owner: "better than Seal" — see POLISHED_DESIGN.md)

- [ ] **P1** — Inline preview player: watch/listen before downloading (muted autoplay, tap = fullscreen) ⭐
- [ ] **P2** — ⭐ Recommended format (smart best quality/size pick) + big one-tap Download button
- [ ] **P3** — Format picker as beautiful bottom-sheet cards (icons, size, quality)
- [ ] **P4** — Floating download bar (Spotify-style mini-player) + speed graph + pause/resume
- [ ] **P5** — Shimmer skeleton loading (no plain spinners), spring animations, haptic feedback
- [ ] **P6** — Premium themes: true-black OLED dark / light / auto + 6 accent palettes
- [ ] **P7** — History grid/list toggle + search + filter chips + favorites ⭐
- [ ] **P8** — 3-screen first-run onboarding (animated Share → All Is Well demo)
- [ ] **P9** — Advanced vault: cookies/presets/custom options hidden from main flow (anti-clutter)
- [ ] **P10** — Delightful success moment: check animation + "Saved to Gallery" + Open/Share
- [ ] **P11** — One-tap **Paste** button in the input bar + clipboard link detection (chip → analyze)
- [ ] **P12** — Download tab = full **queue manager** (per-item pause/cancel/reorder); floating bar mirrors active only
- [ ] **P13** — History tap **opens the local file**; ⋮ action sheet: Share / Re-download / Favorite / Delete
- [ ] **P14** — Missing states designed: private/age-gated, offline (retry/resume), unsupported, low storage, playlist selection
- [ ] **P15** — **In-app engine updater** (Settings button, version + progress — no APK wait)
- [ ] **P16** — Gradient budget (CTA + progress ring only) + single theme-token source for every component

## 10. Updates, storage, security 🔒 (owner rules — see ANDROID_PLAN §11)

- [ ] **T1** — Updates install over the old app with **no data loss** (same package + same signing key)
- [ ] **T2** — Downloaded files go **only to your selected folder** (changeable in Settings, system picker)
- [ ] **T3** — No duplicate copies: temp files deleted after every job; nothing else stored
- [ ] **T4** — Cache/temp/log size caps + **Clear cache** + storage usage shown in Settings
- [ ] **T5** — Cookies encrypted (Android Keystore) and excluded from backup
- [ ] **T6** — HTTPS only, minimal permissions, no WebView, files never auto-opened
- [ ] **T7** — Engine updates checksum-verified; old engine version removed after swap
- [ ] **T8** — Upgrade test required: old version → update → history/settings/files intact

## ✏️ YOUR additions / changes here

_Write anything you want to add, remove, or change, in your own words:_

1.
2.
3.

## ✅ Final confirmed list (agent fills after your review)

_To be filled once you reply with your changes._
