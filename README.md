# All-Type Downloader App — AI Agent Workflow Guide

> **Purpose:** A complete, step-by-step workflow guide that tells an AI coding agent
> exactly how to build an *"all-type downloader"* app — paste any link,
> detect what it is, show available formats, and download it.

**App identity:** All Is Well · package `com.archnemesis007.alliswell` · fully standalone Android app (see `docs/ANDROID_PLAN.md`).

**"All-type" means one app that handles many kinds of links:**

| # | Type | Examples |
|---|------|----------|
| 1 | Video platforms (1000+ sites) | YouTube, Vimeo, Dailymotion, Reddit video, X/Twitter video |
| 2 | Short video / social | Instagram Reels/Posts, TikTok, Facebook, Snapchat Spotlight |
| 3 | Images & galleries | Instagram photos, Imgur, Pinterest, Pixiv, Danbooru |
| 4 | Audio / music | SoundCloud, Audiomack, Bandcamp, YouTube audio |
| 5 | Direct file links | `.mp4 .mp3 .pdf .zip .apk .png .jpg` — any direct HTTP file |
| 6 | Streaming playlists | `.m3u8` (HLS), `.mpd` (DASH) links |
| 7 | Generic webpages | A normal webpage containing images/videos |
| 8 | Playlists / batches | YouTube playlist, channel, album, gallery page (many files at once) |
| 9 | *(Optional, separate module)* Torrents | Magnet links / `.torrent` files |

---

## 📂 Files in this guide

| File | Who should read it | What it's for |
|------|--------------------|---------------|
| [`docs/WORKFLOW_GUIDE.md`](docs/WORKFLOW_GUIDE.md) | Human + AI agent | **The main guide.** Architecture, stack, and 10 phases (0–9) with tasks + "Done" checklists for each phase. |
| [`docs/PROMPT_LIBRARY.md`](docs/PROMPT_LIBRARY.md) | Human (you) | **Copy-paste prompts.** One master prompt + one prompt per phase to give to any AI agent. |
| [`docs/ANDROID_PLAN.md`](docs/ANDROID_PLAN.md) | Human + AI agent | **📱 Android plan (OWNER DECISION).** This is an Android app, NOT a web app — Kotlin/Compose app + backend, screens, permissions, APK release. Overrides web mentions. |
| [`docs/POLISHED_DESIGN.md`](docs/POLISHED_DESIGN.md) | Human + AI agent | **✨ Polished design standard.** Owner rejected Seal's experience — this defines our premium look/feel, screens, motion, and the "Polished Done" checklist. |
| [`preview/index.html`](preview/index.html) | Human (you) | **👀 Live HTML preview** of the Premium Dark app design — open it in a browser and tap through Home / Picker / Download / History / Settings. |
| [`docs/FEATURES.md`](docs/FEATURES.md) | Human (you) | **Feature review checklist.** Everything the app can do (C/S/F/D/U/O/K codes) — tick, remove, or add your ideas here. |
| [`docs/INSPIRATION_AND_LIMITS.md`](docs/INSPIRATION_AND_LIMITS.md) | Human + AI agent | **Hidden limitations** of building from scratch + **13 open-source projects** to learn from (no forking — study locally, fair credit rules in §4). |
| [`AGENTS.md`](AGENTS.md) | AI agent | Standing instructions any agent picks up automatically when working in this repo. |

## 🚀 How to use this guide (3 steps)

1. **Platform (owner decided): Android app** — read `docs/ANDROID_PLAN.md` first.
   *Fully standalone Android app — engine on the phone, NO server. Earlier web/server drafts superseded.*
2. **Open a new AI agent session** (Cursor / Claude Code / Codex / Arena / ChatGPT…)
   and paste the **Master Prompt** from `docs/PROMPT_LIBRARY.md`.
3. **Go phase by phase.** Give the agent one phase prompt at a time,
   let it finish, test it, *then* move to the next phase.
   Do **not** ask for the whole app in one message.

## 🧱 Recommended MVP stack (summary)

```
Android    : Kotlin + Jetpack Compose (Material 3) — Share-sheet receive, paste URL,
             format picker, notification progress, save to Gallery/Downloads
Engine     : On-device yt-dlp (youtubedl-android library, bundled ffmpeg) + our Kotlin
             direct-file engine — NO server, NO Docker
Media tools: bundled ffmpeg (merge video+audio, convert, extract MP3)
Downloads  : Foreground-service downloads with notification progress, saved via MediaStore
Storage    : Phone Gallery/Downloads + Room history on-device
Deploy     : Signed APK via GitHub Releases / F-Droid (GPL-3.0 — see ANDROID_PLAN §6)
```

Full reasoning, alternatives (Desktop/Android/Telegram Bot), API design,
folder structure, and security rules are in the workflow guide.

## ⚠️ Legal note (read this first)

Download only content you own, have permission for, or that is free to use.
Respect each platform's Terms of Service and copyright law.
This guide does **not** include DRM/paywall bypassing, and the app must
never bundle or share other people's login cookies — if a site needs
login, the *user* supplies their own cookies. Your responsibility =
your deployment's responsibility. See §11 of the workflow guide.

## 🙏 Credits / inspiration (fair & open)

No code is forked or copied blindly. The design takes inspiration from open-source
projects — mainly **Cobalt** (API/UX), **MeTube** (simple yt-dlp web UI), **Seal** (Android UX) —
and officially uses tools built for this purpose: **yt-dlp** (on-device via youtubedl-android), **ffmpeg** (bundled), plus our own Kotlin direct-file engine.
Full list, licenses, and rules: [`docs/INSPIRATION_AND_LIMITS.md`](docs/INSPIRATION_AND_LIMITS.md).

## ✅ MVP Definition of Done (short version)

- [ ] Paste a YouTube, TikTok, Instagram, X, Reddit, or direct-file link → app shows title, thumbnail, and format list.
- [ ] Pick a format (e.g. 720p MP4 / 360p MP4 / MP3 audio) → download starts with a live progress bar.
- [ ] Finished file downloads to the user's device.
- [ ] Bad/unsupported/private links show a clear, friendly error (no crash).
- [ ] Android APK installs and works on a real phone; backend runs via `docker compose up`.

Details: §12 of the workflow guide.
