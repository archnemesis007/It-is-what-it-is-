# All-Type Downloader App — Complete AI-Agent Workflow Guide

> **One-line goal:** User pastes *any* link → app detects the type → shows
> title/thumbnail/available qualities & formats → user picks one → file
> downloads to their device with live progress.

This guide is written so **any AI coding agent** (Arena Agent, Cursor,
Claude Code, Codex, Windsurf, Copilot…) can execute it phase by phase
without guessing. Each phase has: **Goal · Agent tasks · Files · Verify/Done when**.

> 📱 **PLATFORM DECISION (owner final): FULLY STANDALONE ANDROID app — no server, no web app.**
> Everything runs on the phone (Kotlin/Compose + on-device yt-dlp engine). The authoritative
> plan is [ANDROID_PLAN.md](ANDROID_PLAN.md) (standalone phases S0–S9) + [POLISHED_DESIGN.md](POLISHED_DESIGN.md).
> ⚠️ The FastAPI/server/API/Docker parts of this guide below are **superseded** — do NOT build a server.
> Concepts that survive, re-implemented in Kotlin inside the app: extractor interface (§6),
> format picker, job progress, testing matrix (§10), security mindset (§11 adapted on-device).

---

## Table of Contents

1. [How the agent must use this guide](#1-how-the-agent-must-use-this-guide)
2. [Step 1 — Decide what kind of app (platform choice)](#2-step-1--decide-what-kind-of-app-platform-choice)
3. [Step 2 — Recommended tech stack (MVP)](#3-step-2--recommended-tech-stack-mvp)
4. [Architecture & how a download flows](#4-architecture--how-a-download-flows)
5. [Project folder structure](#5-project-folder-structure)
6. [The Extractor Interface (core design — do not skip)](#6-the-extractor-interface-core-design--do-not-skip)
7. [Supported-source matrix ("all type" checklist)](#7-supported-source-matrix-all-type-checklist)
8. [API design](#8-api-design)
9. [Phases 0–9 — the build workflow](#9-phases-09--the-build-workflow)
10. [Testing & QA matrix](#10-testing--qa-matrix)
11. [Security, legal & abuse protection](#11-security-legal--abuse-protection)
12. [MVP Definition of Done](#12-mvp-definition-of-done)
13. [Roadmap after MVP](#13-roadmap-after-mvp-v2--v3)
14. [Troubleshooting: when a site breaks](#14-troubleshooting-when-a-site-breaks)

---

## 1. How the agent must use this guide

**For the human:** Give the agent *one phase at a time* using the prompts in
[PROMPT_LIBRARY.md](PROMPT_LIBRARY.md). Test after each phase. Never ask for
"build the full app" in a single message — quality collapses and debugging
becomes impossible.

**For the agent:**

- [ ] Read this whole guide + `AGENTS.md` before coding.
- [ ] Confirm the current phase with the user; do only that phase.
- [ ] End every phase by: running the app/tests → fixing errors → showing
      evidence (command output / screenshot / test result) → ticking the
      phase checklist → telling the user how to verify manually.
- [ ] If something in the guide conflicts with reality (a tool changed its
      API), say so, adapt with the smallest change, and note it in the guide.

**The golden rules:**

> 1. **Don't reinvent extractors.** yt-dlp already supports 1000+ sites;
>    gallery-dl covers most image boards/galleries. Custom code is the *fallback*.
> 2. **Everything goes through one interface** (§6) so adding a site = adding one file.
> 3. **A download is a background job** with progress — never one long HTTP call.
> 4. **Test with real URLs** at every step. "Should work" is not done.

---

## 2. Step 1 — Decide what kind of app (platform choice)

Ask the user (or use the recommended default). The backend/extractor engine
is the **same** in all options — only the "shell" changes.

| Option | Shell | Pros | Cons | Best for |
|--------|-------|------|------|----------|
| **A. Web app / PWA ★ default** | Browser frontend + server backend | Works on any device, no install/store approval, easiest to deploy & update | Needs a server; phone browsers can't always save straight to gallery | MVP, public link, fastest launch |
| B. Desktop (Tauri/Electron) | Local app, engine on user's PC | Fast local downloads, no server cost, direct folder save | Installers per OS, updates manual, yt-dlp/ffmpeg must be bundled | Personal tool, heavy users |
| C. Android app | Native/Kotlin or React Native shell + backend | Notification downloads, share-sheet "Download" | Play Store policy risk for downloader apps; keep engine server-side | Later, after web MVP proves demand |
| D. Telegram / Discord bot | Chat bot calls the same backend | Zero UI to build, viral-friendly | Limited formats UX, platform bot rules | Quick MVP / side channel |

**Owner decision (locked, final): FULLY STANDALONE Android app** — see [ANDROID_PLAN.md](ANDROID_PLAN.md). No server, no web shell. The table above is background only; the server/API design in §8 is superseded by on-device modules.

---

## 3. Step 2 — Recommended tech stack (MVP)

| Layer | Choice | Why / fallback |
|-------|--------|----------------|
| Android app | **Kotlin + Jetpack Compose (Material 3)** | Owner-decided platform: fully standalone. Share-intent, notification downloads, MediaStore save — engine on-device. See ANDROID_PLAN.md. |
| Engine (on-device) | **yt-dlp via youtubedl-android library** (bundled Python + ffmpeg in APK) | Fully standalone decision. GPL-3.0 — see ANDROID_PLAN §3/§6 (spike-test gate in S1). |
| Video/audio extraction | **yt-dlp** (pip `yt-dlp`, keep updated) | 1000+ sites, format merging via ffmpeg, playlist support. |
| Image/gallery extraction | **gallery-dl** (pip `gallery-dl`) | Instagram, Pixiv, Imgur, Pinterest, boards, etc. |
| Media processing | **ffmpeg + ffprobe** (system package) | Merge DASH video+audio, convert to MP3/MP4, thumbnail, duration. |
| Fast downloads (optional) | **aria2c** | Multi-connection, resumable big files. Add in Phase 4 if direct download is slow. |
| Job queue | WorkManager + foreground service (on-phone) | Notification progress, survives app close. |
| Progress streaming | **Server-Sent Events (SSE)** | Simpler than WebSockets; one-way server→client is all we need. |
| Storage | Phone MediaStore (Gallery/Downloads) via SAF/MediaStore | No server storage at all. |
| Database | Room (SQLite on phone) + DataStore settings | History/presets local, offline. |
| Deploy | Signed APK → GitHub Releases (F-Droid later) | No server to deploy. Source published GPL-3.0 (engine license). |

**Version-pinning rule for the agent:** pin versions in `requirements.txt` /
`package.json`, but schedule yt-dlp auto-update — extractors break often and
yt-dlp ships fixes weekly. A "update extractors" button/endpoint is a v2 feature.

---

## 4. Architecture & how a download flows

```mermaid
flowchart LR
    U[User pastes URL] --> F[Frontend<br/>React / PWA]
    F -->|POST /api/analyze| API[FastAPI Backend]
    API --> SEC[URL validator<br/>SSRF guard]
    SEC --> DET[Detector<br/>magic: classify URL]
    DET --> EX1[yt-dlp extractor]
    DET --> EX2[gallery-dl extractor]
    DET --> EX3[Direct-file extractor]
    DET --> EX4[HLS/DASH + generic page extractor]
    EX1 & EX2 & EX3 & EX4 --> MI[MediaInfo<br/>title, thumb, formats[]]
    MI --> F
    F -->|user picks format| JOB[POST /api/jobs<br/>Download Job]
    JOB --> ENG[Download engine<br/>yt-dlp / gallery-dl / aria2c + ffmpeg]
    ENG -->|SSE progress %| F
    ENG --> FS[(downloads folder<br/>auto-expire)]
    F -->|GET /api/files/:id| FS
```

**Flow, step by step:**

1. User pastes a URL → frontend calls `POST /api/analyze {url}`.
2. Backend validates URL (§11), detector classifies it (§6/§7).
3. Matching extractor returns `MediaInfo`: title, thumbnail, duration,
   uploader, and a **format list** (best video+audio combos, separate audio,
   MP3, images, original file…).
4. Frontend renders a picker: thumbnail, title, and rows like
   `1080p MP4 · 145 MB`, `720p MP4 · 68 MB`, `MP3 audio · 4.2 MB`.
5. User picks → `POST /api/jobs` creates a job → frontend opens an SSE
   stream `GET /api/jobs/:id/events` for live %.
6. Engine downloads (merging audio+video with ffmpeg when needed) into
   `./downloads/<job-id>/`, then frontend offers **Save / Download file**.
7. Background cleanup deletes old files (configurable TTL).

---

## 5. Project folder structure

The agent creates exactly this in Phase 1, then fills it phase by phase:

```
all-type-downloader/
├── README.md
├── AGENTS.md                  ← agent rules (already in this repo)
├── .gitignore                 ← downloads/, .env, cookies, node_modules…
├── .env.example               ← config template (no real secrets)
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt       ← fastapi, uvicorn, yt-dlp, gallery-dl, pydantic…
│   └── app/
│       ├── main.py            ← FastAPI entrypoint, CORS, routers
│       ├── config.py          ← env settings (download dir, TTL, max size…)
│       ├── models.py          ← pydantic schemas: MediaInfo, FormatInfo, Job…
│       ├── security.py        ← URL validation / SSRF guard (§11)
│       ├── detector.py        ← classify URL → extractor name
│       ├── jobs.py            ← job store, queue, SSE progress, cleanup
│       ├── download_engine.py ← runs yt-dlp/gallery-dl/aria2c, ffmpeg merge
│       └── extractors/
│           ├── __init__.py    ← registry: list of extractors in tried order
│           ├── base.py        ← Extractor interface (§6)
│           ├── yt_dlp_ext.py  ← general video/audio sites (YouTube, TikTok…)
│           ├── gallery_dl_ext.py ← images/galleries (Instagram, Pixiv…)
│           ├── direct_ext.py  ← direct file URLs (HEAD probe, ext, size)
│           ├── hls_ext.py     ← .m3u8 / .mpd handling via yt-dlp/ffmpeg
│           └── generic_ext.py ← last resort: parse page <video>/<img> tags
├── android/                   ← Kotlin/Jetpack Compose app (ANDROID_PLAN.md §8)
│   └── app/src/main/
│       ├── java/.../ui/       ← Home, FormatPicker, History, Settings screens
│       ├── java/.../data/     ← Room DB, Retrofit API client, preferences
│       └── java/.../download/ ← foreground service, MediaStore saver, SSE client
├── downloads/                 ← gitignored, created at runtime
└── docs/
    ├── WORKFLOW_GUIDE.md      ← this file
    └── PROMPT_LIBRARY.md
```

---

## 6. The Extractor Interface (core design — do not skip)

Every source type implements the same two methods. The detector tries
extractors in order; the first whose `detect()` matches wins.

```python
# backend/app/extractors/base.py
from dataclasses import dataclass

@dataclass
class FormatInfo:
    format_id: str          # "18", "137+140", "mp3", "original", img-1…
    label: str              # "720p MP4" — shown in the picker
    ext: str                # "mp4" | "mp3" | "jpg" | "zip"…
    resolution: str | None  # "1280x720"
    filesize: int | None    # bytes, may be None → frontend shows "unknown"
    kind: str               # "video" | "audio" | "image" | "file" | "archive"

@dataclass
class MediaInfo:
    source_url: str
    extractor: str          # which extractor produced this
    title: str
    thumbnail: str | None
    duration: int | None    # seconds
    uploader: str | None
    is_playlist: bool
    entry_count: int | None # for playlists/galleries
    formats: list[FormatInfo]
    raw: dict               # keep original extractor payload for debugging

class Extractor:
    name: str = "base"
    def detect(self, url: str) -> bool: ...        # cheap check: domain/path/ext
    def extract(self, url: str, opts: dict) -> MediaInfo: ...  # NO downloading yet
```

**Why this matters:** Analyze (step 1–4 in §4) must be fast and side-effect-free.
Downloading only happens later, in a job, with the single format the user picked.
The agent must resist merging these two steps.

**Reference implementations the agent should adapt (not copy blindly):**

```python
# yt_dlp_ext.py — sketch
import yt_dlp
def extract(url, opts):
    with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True,
                           "skip_download": True, "flat_playlist": True}) as ydl:
        info = ydl.extract_info(url, download=False)
    # build FormatInfo[] from info["formats"], preferring merged pairs:
    # best mp4 video+audio, <=720p safe pick, audio-only → mp3 option
    ...

# direct_ext.py — sketch
import httpx
def extract(url, opts):  # HEAD (fallback GET range) → Content-Type/Length/ext
    ...
```

For galleries, run `gallery-dl` in a subprocess with `--simulate` /
`--dump-json` to list files without downloading, then download in the job step.
For HLS/DASH, yt-dlp and ffmpeg both understand `.m3u8`/`.mpd` — route them
to the download engine, not a custom parser.

---

## 7. Supported-source matrix ("all type" checklist)

The agent ticks a row only after testing a real URL (§10). Priority order = build order.

| Priority | Type | Tool | Example domains | Phase |
|----------|------|------|-----------------|-------|
| ★ MVP | Direct file | custom `direct_ext` | any `…/file.mp4`, `.pdf`, `.zip`, `.apk` | 3 |
| ★ MVP | YouTube video/audio/playlist | yt-dlp | youtube.com, youtu.be | 3 |
| ★ MVP | TikTok | yt-dlp | tiktok.com | 3 |
| ★ MVP | Instagram (reel/post/photo) | gallery-dl (+yt-dlp try) | instagram.com | 3 |
| ★ MVP | X/Twitter video | yt-dlp | x.com, twitter.com | 3 |
| ★ MVP | Reddit video/images | yt-dlp + gallery-dl | reddit.com | 3 |
| ★ MVP | SoundCloud / Bandcamp audio | yt-dlp | soundcloud.com | 3 |
| ★ MVP | Facebook video | yt-dlp (may need user cookies) | facebook.com | 3/6 |
| ★ MVP | Vimeo / Dailymotion / Twitch clips | yt-dlp | vimeo.com… | 3 |
| ★ MVP | HLS `.m3u8` / DASH `.mpd` | yt-dlp/ffmpeg | any stream URL | 3 |
| V2 | Pinterest, Pixiv, Imgur, Danbooru, DeviantArt | gallery-dl | — | 6 |
| V2 | Generic webpage media | custom parser | any site with <video>/<img> | 6 |
| V2 | Batch: paste many URLs / playlist-as-zip | jobs + zip | — | 6 |
| Optional | Magnet/torrent | aria2c (separate module + legal flag) | magnet:… | 13 |

**Honesty rule:** The UI must never list a site as "supported" until its §10
test row passes. Unsupported/private links → friendly error, not a crash.

---

## 8. API design

Base path `/api`. All request/response bodies are JSON. Errors:
`{ "error": { "code": "...", "message": "human readable" } }` with proper HTTP status.

| Method & path | Purpose | Body / Response |
|---------------|---------|-----------------|
| `POST /api/analyze` | Classify + list formats (no download) | `{url}` → `MediaInfo` (§6) |
| `POST /api/jobs` | Start a download job | `{url, format_id, extractor}` → `{job_id}` |
| `GET /api/jobs/:id` | Job status | `{id, status: queued\|running\|done\|error, progress, ...}` |
| `GET /api/jobs/:id/events` | **SSE progress stream** | `data: {progress, speed, eta, status}` lines |
| `DELETE /api/jobs/:id` | Cancel + clean temp files | `204` |
| `GET /api/files/:job_id` | Download finished file(s) | file stream (or zip for galleries/playlists) |
| `GET /api/history` | Recent jobs (v1.5+) | `[{job_id, title, created_at}]` |
| `GET /api/health` | Liveness + tool versions | `{yt_dlp, ffmpeg, gallery_dl}` versions |

Android client rules: backend base URL from Settings/env (default = owner's server;
debug may use emulator `10.0.2.2` — never hardcode localhost in release); handle
SSE reconnect via the download service; show friendly errors from `error.message`.

---

## 9. Phases 0–9 — the build workflow

> **One phase per agent session/message.** Copy the matching prompt from
> [PROMPT_LIBRARY.md](PROMPT_LIBRARY.md). Do not start a phase until the
> previous phase's ✅ checklist passes.

### Phase 0 — Discovery & scope freeze ⏱ ~15 min

**Goal:** Decide platform + MVP scope *before* any code.

- [ ] Pick platform (§2) — default: Web PWA.
- [ ] Confirm MVP source list (§7 ★ rows) and deployment target (own server / Docker / user runs locally).
- [ ] Choose app name + folder name (e.g. `all-type-downloader`).
- [ ] Write decisions into `README.md` (short "Decisions" section).

**Done when:** platform, sources-in-MVP, and name are written down and confirmed by the user.

### Phase 1 — Scaffold & tooling

**Goal:** Empty-but-running app skeleton (backend health + Android app builds/opens).

- [ ] Create folder structure (§5), `.gitignore`, `.env.example`.
- [ ] Backend: FastAPI app with `/api/health`; verify `ffmpeg`, `yt-dlp`, `gallery-dl` installed & versions printed.
- [ ] Android: Kotlin/Jetpack Compose hello-world app screen that calls `/api/health` (base URL from settings; debug = emulator `10.0.2.2`) and displays tool versions.
- [ ] `docker-compose.yml` + backend Dockerfile; `docker compose up` runs the server (Android app runs on phone/emulator).
- [ ] README "Run locally" section with exact commands.

**Done when:** `docker compose up` → install/open the Android app (emulator or phone) → green health check showing tool versions. ✅

### Phase 2 — URL validation & detector

**Goal:** Only safe URLs reach extractors; every URL is classified.

- [ ] `security.py`: scheme allowlist (`http/https` only), block credentials-in-URL,
      resolve host → reject private/loopback/link-local IPs (SSRF guard, §11),
      length cap, timeout policy.
- [ ] `direct_ext.py`: HEAD probe gives filename, size, content-type for direct files.
- [ ] `detector.py`: order = direct-file ext → known domains (yt-dlp/gallery-dl lists)
      → `.m3u8/.mpd` → generic fallback. Log the chosen extractor.
- [ ] Unit tests: valid URL, `http://localhost/...`, `http://127.0.0.1/...`,
      `file:///etc/passwd`, URL with `@`, empty string.

**Done when:** tests pass; a `…/sample.mp4` link analyzes to a single "Original file" format with correct size/name. ✅

### Phase 3 — Extractor layer (the heart of the app)

**Goal:** `POST /api/analyze` returns real `MediaInfo` for the MVP sources.

- [ ] Implement `base.py` interface (§6) + registry tried in order.
- [ ] `yt_dlp_ext.py`: `extract_info(download=False)` → build picker-friendly
      formats: best combined MP4, ≤720p option, audio-only, MP3. Handle
      playlists (`is_playlist`, count, per-entry option). Include thumbnails.
- [ ] `gallery_dl_ext.py`: `--dump-json`-style listing → image formats; playlist→archive option later.
- [ ] `hls_ext.py`: `.m3u8/.mpd` via yt-dlp info extraction.
- [ ] Android: result screen (thumbnail, title, duration) + format list (can be basic until Phase 5 polish).
- [ ] Errors mapped to friendly messages (video private / removed / age-gated / geo-blocked / needs login).

**Done when:** §10 test rows for YouTube, TikTok, Instagram, X, Reddit, SoundCloud, direct file, and one `.m3u8` all return titles + formats. ✅

### Phase 4 — Download engine & progress

**Goal:** Pick a format → job runs → live progress → finished file.

- [ ] `jobs.py`: job store (SQLite or in-memory dict for MVP), states
      `queued→running→done/error`, cancel support, temp-dir per job.
- [ ] `download_engine.py`: run yt-dlp/gallery-dl/ffmpeg with progress hooks
      (yt-dlp `progress_hooks`; subprocess stdout parsing for gallery-dl);
      merge DASH with ffmpeg; convert audio to MP3 when chosen.
- [ ] SSE endpoint (§8) emitting `{progress, speed, eta}`; Android notification/progress UI + cancel button.
- [ ] Serve finished file via `/api/files/:job_id` with correct filename + `Content-Disposition`.
- [ ] Cleanup: delete job files after TTL (default 1 h, env-configurable); delete partials on cancel/error.

**Done when:** download a 720p YouTube video and an MP3 end-to-end — server job progresses via SSE into the Android notification; cancel mid-download leaves no partials. ✅

### Phase 5 — Android UX polish ⭐ (was "Frontend polish" — Android version)

**Goal:** Premium polished phone experience (owner rejected Seal's UX) — the part users actually touch. Full spec: [POLISHED_DESIGN.md](POLISHED_DESIGN.md) + [ANDROID_PLAN.md](ANDROID_PLAN.md) §5–§6. Phase 5 gate = POLISHED_DESIGN §6 checklist on a real phone.

- [ ] Big paste box (paste-from-clipboard button) **+ Share-intent receiver** (`ACTION_SEND` text/plain) so "Share → All Is Well" from YouTube/TikTok opens the app with the link ready. ⭐
- [ ] "Detecting…" → result screen → format list (quality · type · size) → download button per format.
- [ ] Foreground-service download with notification progress (%, speed, ETA, cancel); app can close, download continues.
- [ ] Save finished media via **MediaStore to Gallery/Downloads**; other files via Downloads/SAF picker.
- [ ] Handle playlist/gallery: entry count, "download all as ZIP" (or first-N cap with warning).
- [ ] Material 3 polish, dark mode; runtime notification permission (Android 13+) asked with a clear reason.
- [ ] Empty/error states with plain-language messages (no stack traces ever shown).

**Done when:** on a real Android phone — Share from YouTube app → format picker → notification progress → file visible in Gallery. ✅

### Phase 6 — History, batch & cookies (v1.5)

**Goal:** Power-user features, safely.

- [ ] History on the phone: Room DB list (thumbnail, title, source, time, open downloaded file, delete record); server batch stays in API.
- [ ] Batch: textarea, one URL per line → queue of analyze/jobs.
- [ ] Optional **user-supplied cookies** file upload (for their own
      Instagram/Facebook/age-gated access): store outside repo, encrypted at
      rest if possible, pass to yt-dlp via `--cookies`; auto-delete after job.
      Big warning text in UI: "only upload cookies from your own account."
- [ ] Add V2 extractors from §7 (Pinterest/Pixiv/Imgur… via gallery-dl configs).

**Done when:** history + batch work; a cookies-requiring sample works *only* with the test account's own cookies. ✅

### Phase 7 — Testing & QA

Follow §10 fully. Agent: add automated tests for detector/security/analyze-parsing
(fake extractor payloads), keep live-network tests as a separate manually-run set.

**Done when:** §10 matrix green (or failures documented with reason), no console errors, mobile viewport tested. ✅

### Phase 8 — Security & abuse hardening

Work through §11 checklist end-to-end: SSRF, rate limits, size/time caps,
concurrent-job limits, no directory traversal in filenames, CORS locked to
your frontend origin, cleanup cron, dependency updates (yt-dlp especially).

**Done when:** §11 checklist fully ticked; a deliberate SSRF attempt (`http://169.254.169.254/…`) is rejected. ✅

### Phase 9 — Deploy & release

- [ ] Production `docker-compose.yml` (or reverse-proxy notes: Caddy/Nginx HTTPS).
- [ ] Env checklist: domains, limits, TTL, log level; secrets only in `.env`.
- [ ] "Update extractors" runbook in README (one command to refresh yt-dlp).
- [ ] Smoke test on the *public* URL from a phone: analyze→download→save.
- [ ] Tag release `v1.0.0`; write release notes listing supported sources (§7).

**Done when:** a stranger can open the public link on their phone and download a video. ✅

---

## 10. Testing & QA matrix

Agent: run every row, record pass/fail + error text. Keep example URLs in
`backend/tests/test_urls.txt` (public, stable samples only).

| # | Test URL type | Expected analyze result | Expected download |
|---|---------------|-------------------------|-------------------|
| 1 | YouTube normal video | title, thumb, ≥3 formats | 720p MP4 plays; MP3 plays |
| 2 | YouTube Shorts | same as above | MP4 vertical OK |
| 3 | YouTube playlist | `is_playlist=true`, count shown | chosen entry downloads |
| 4 | TikTok video | title/author, formats | MP4 downloads |
| 5 | Instagram reel/post | media formats/thumb | file downloads (cookies only if user-supplied) |
| 6 | X/Twitter video post | formats with sizes | MP4 downloads |
| 7 | Reddit video post | formats | MP4 downloads |
| 8 | SoundCloud track | audio formats | MP3/audio file |
| 9 | Direct `.mp4`/`.pdf`/`.zip` link | single Original-file format, correct size | byte-identical file |
| 10 | `.m3u8` stream link | formats via yt-dlp/ffmpeg | merged MP4 |
| 11 | Invalid/garbage URL | 400 friendly error | — |
| 12 | `localhost`/private-IP URL | **403 rejected (SSRF)** | — |
| 13 | Private/removed video | friendly "not available" message | — |
| 14 | Huge/very long file | warning + size shown before download | respects max-size cap |
| 15 | Cancel mid-download | job cancelled, temp cleaned | no partial file served |

Also: mobile viewport (375 px), slow-network progress display, and
`docker compose up` from a clean clone (the "new machine" test).

---

## 11. Security, legal & abuse protection

**Security checklist (agent must implement, not just describe):**

- [ ] URL allowlist: `http`/`https` only; reject `file:`, `ftp:`, credentials in URL.
- [ ] SSRF guard: resolve hostname, reject loopback/private/link-local/reserved IPs
      (incl. cloud metadata `169.254.169.254`); re-check after redirects; redirect limit (≤5);
      block redirects to private IPs.
- [ ] Timeouts everywhere (connect/read), max response & max download size (env caps),
      max concurrent jobs per IP, simple rate limit on `/api/analyze` and `/api/jobs`.
- [ ] Filenames: sanitize user/server-provided names (strip path separators/`..`),
      serve from job dir only, `Content-Disposition` with sanitized name.
- [ ] No shell injection: always pass URLs/args as argument arrays (never `shell=True`
      with user input); validate format IDs against the analyzed list.
- [ ] CORS: only your frontend origin(s); no wildcard in production.
- [ ] Secrets: `.env` only, `.env.example` committed, cookies files gitignored + deleted after use.
- [ ] Auto-expire downloads (TTL) — don't become a free file host.
- [ ] Log job metadata (extractor, status, size) — never log cookies/secrets.

**Legal / ethics (put a short version in the app footer + README):**

- Download only content you own, have permission for, or that is publicly/free licensed.
- Respect platform ToS and copyright; no DRM/paywall circumvention, ever.
- If a site needs login, the user supplies *their own* cookies — the app ships none.
- Optional torrent module (§13) must be off by default with its own warning.
- For public deployments, add: rate limits, abuse contact, and a DMCA/takedown note.

---

## 12. MVP Definition of Done

The app is "MVP-complete" when **all** of these are true:

- [ ] Paste YouTube / TikTok / Instagram / X / Reddit / SoundCloud / direct-file / `.m3u8` links → correct MediaInfo + formats.
- [ ] Pick format → job with live SSE progress + cancel → correct file saved to device.
- [ ] Bad, private, removed, or SSRF URLs → clear friendly errors, zero crashes, zero leaked paths/stack traces.
- [ ] Standalone Android APK installs/works on a real phone with NO server (share-intent + save-to-gallery tested).
- [ ] §10 matrix executed and recorded; §11 checklist ticked.
- [ ] README explains: run, update extractors, limits, legal note.

---

## 13. Roadmap after MVP (v2 → v3)

| Version | Add |
|---------|-----|
| **v1.5** | History, batch URLs, playlist→ZIP, user cookies (Phase 6), more gallery-dl sites |
| **v2** | Accounts/login, PostgreSQL + Redis queue, S3 storage, aria2c engine, admin panel (limits, blocked domains), "update extractors" button, Telegram bot shell reusing the same API |
| **v2.5** | Desktop shell (Tauri) reusing the API; Android share-sheet/PWA improvements |
| **v3 (optional)** | Magnet/torrent module via aria2c — separate feature flag, default OFF, with legal warning; browser extension ("Download this page") |

---

## 14. Troubleshooting: when a site breaks

Sites change their pages constantly — this is normal, not failure.

1. **Reproduce:** run the failing URL through the extractor CLI directly
   (`yt-dlp <url> -F` or `gallery-dl <url>`) and capture the error.
2. **Update first:** `pip install -U yt-dlp` (and gallery-dl) — most breakages are fixed upstream within days.
3. **Read the error:** "Sign in to confirm you're not a bot" → user cookies flow (Phase 6)
   or lower request rate; "Unsupported URL" → add a custom extractor (last resort).
4. **Isolate:** fix only that extractor file; re-run its §10 rows + one row from each other extractor to check for regressions.
5. **Document:** note the breakage + fix in the extractor file header and README changelog.
   The agent must never silently mark a broken site as "supported".

---

*Next step for the human: open [PROMPT_LIBRARY.md](PROMPT_LIBRARY.md), copy the Master Prompt into your AI agent, then feed it Phase 1, 2, 3… one at a time.*
