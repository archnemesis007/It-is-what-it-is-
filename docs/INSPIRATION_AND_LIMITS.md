# Open-Source Inspiration + Hidden Limitations

> **Your rules, locked in:**
> 1. ❌ **No forking** any GitHub repo. We only *look* and learn.
> 2. ✅ You may download code **locally to study** (commands in §5) — it never gets committed/pushed.
> 3. ✅ Fair credit is fine: we will openly say which tool/project inspired us,
>    and follow each project's license if we ever reuse actual code (§4).
>
> Stars/licenses below were checked on GitHub in Dec 2026 — they change over time, always re-check the repo's `LICENSE` file before reusing code.

---

## Part A — Limitations & surprises of building this from scratch

Things nobody tells you before starting. None are deal-breakers — but each one needs a plan (already built into `WORKFLOW_GUIDE.md`).

### A1. Technical limitations

| # | Limitation | Why it happens | Our plan |
|---|-----------|----------------|----------|
| 1 | **Sites break constantly** | YouTube/Instagram change their pages weekly to stop bots | Use yt-dlp/gallery-dl (they fix it upstream), keep them auto-updated, "Update extractors" button (O3) |
| 2 | **Bot detection / captcha / IP bans** | Datacenter/VPS server IPs get blocked; YouTube asks "sign in to confirm you're not a bot" | User-supplied cookies option (K1), rate limits, expect some sites to refuse server IPs |
| 3 | **Quality is capped by the source** | If a site only gives 360p without login, we can't invent 1080p | Show the real available formats honestly (C4) |
| 4 | **Video + audio are separate files** | Modern sites (YouTube DASH) send them separately | ffmpeg merges them into one MP4 (F2) — needs CPU/RAM/time |
| 5 | **Live streams never "finish"** | A live `.m3u8` runs for hours | Cap live downloads by time/size; warn the user |
| 6 | **Huge files = huge cost** | A 4K video can be 2–5 GB; server stores it *and* re-uploads it to the user (2× bandwidth) | Max-size cap (O1), auto-delete TTL (C11), queue limits |
| 7 | **Some links need special headers** | Sites check Referer/User-Agent like a real browser | yt-dlp/gallery-dl handle this; custom extractor fallback |
| 8 | **Format conversion can fail** | Weird codecs (AV1, HDR) confuse ffmpeg/players | Fallback: offer the original file untouched |

### A2. Security limitations (the dangerous ones)

| # | Risk | Why it happens | Our plan |
|---|------|----------------|----------|
| 9 | **SSRF attack** — the #1 danger | A downloader fetches *any URL the user gives* — attackers will paste `http://169.254.169.254/` (cloud password file) or your own admin panel | SSRF guard: block private/localhost IPs, re-check after redirects (§11 checks X) |
| 10 | **Malicious files** | User downloads malware *through* your server | We never execute downloaded files; optional virus-scan step later |
| 11 | **Cookies = passwords** | An Instagram cookies file can hijack an account | User's own cookies only, deleted after job, never logged, never committed (K2) |
| 12 | **Disk-fill attack** | A loop of huge downloads fills your server disk → whole server dies | Size caps, concurrent-job caps, TTL cleanup, disk-space checks |

### A3. Legal / platform limitations

| # | Limitation | Explanation |
|---|-----------|-------------|
| 13 | **Copyright is the user's responsibility — and partly yours** | Downloading copyrighted content may break platform ToS/copyright law. A public server can receive takedown notices. We add a legal note + takedown contact and *only* download what the user has rights to. This doc is not legal advice. |
| 14 | **DRM is a hard wall** | Netflix/Prime/Hotstar encrypt video with license keys. Technically un-downloadable without breaking encryption — which we will not do (X1) |
| 15 | **Play Store / App Store may reject a downloader app** | Both stores restrict apps whose main job is downloading others' content. That's why the MVP is a **web app** (no store approval needed) |
| 16 | **Telegram bots have size limits** | If we later add a Telegram bot: ~2 GB max file, strict rate limits |
| 17 | **India/other-country rules vary** | Hosting country law applies. Keep the legal note and abuse contact visible |

### A4. Product / user-experience limitations

| # | Limitation | Explanation |
|---|-----------|-------------|
| 18 | **Browser can't save to Gallery/Photos** | Web apps save to the Downloads folder only (X5). A later Android app could fix this |
| 19 | **Closing the tab can stop the *viewing*, not the download** | Server keeps the job running (D5 idea) — we provide a history/re-download link |
| 20 | **Phone storage/network** | A 1 GB download on mobile data is slow and expensive for the user — hence showing size *before* (C4) |
| 21 | **"It worked yesterday, broken today"** | Normal for downloader apps. Budget time for monthly extractor updates forever — this app needs light maintenance, not just a one-time build |

### A5. Cost limitations

| # | Cost | Note |
|---|------|------|
| 22 | Server bandwidth (egress) is the main bill | Every video crosses your server twice (site → server → user). CDNs/storing on object storage (S3) help later |
| 23 | CPU for merging/converting | ffmpeg merge/MP3 conversion uses CPU — limit parallel jobs |

**Bottom line:** the hard part of this app is *not* the UI — it's extractor maintenance, security (SSRF), and bandwidth cost. The workflow guide's Phases 2, 3 and 8 exist exactly for these.

---

## Part B — Open-source projects to look at & learn from (no forking)

| # | Project | GitHub | Stars* | License | Stack | What to learn / take inspiration from |
|---|---------|--------|--------|---------|-------|----------------------------------------|
| 1 | **yt-dlp** | https://github.com/yt-dlp/yt-dlp | ~218k | Unlicense | Python | **The engine.** 1000+ site extractors, format selection syntax, plugin system. We *use it as a tool* — that's what it's for. Study its extractor-per-site design |
| 2 | **gallery-dl** | https://github.com/mikf/gallery-dl | ~21k | GPL-2.0 | Python | Image-board/gallery downloading patterns, per-site config files |
| 3 | **Cobalt** | https://github.com/imputnet/cobalt | ~48k | AGPL-3.0 ⚠️ | TypeScript/Svelte | **Best modern web-downloader design:** clean API (paste link → get stream), minimal UX, self-host docs. Learn the *API/UX*, don't copy the code (AGPL — see §4) |
| 4 | **MeTube** | https://github.com/alexta69/metube | ~15k | AGPL-3.0 ⚠️ | Python | **Simplest working web UI for yt-dlp** — small codebase, great to read how a tiny server wraps yt-dlp, subscriptions, custom output folders |
| 5 | **Seal** | https://github.com/JunkFood02/Seal | ~32k | GPL-3.0 ⚠️ | Kotlin/Android | **Best Android UX inspiration:** Material You design, download history, format picker, yt-dlp bundled with auto-update |
| 6 | **Motrix** | https://github.com/agalwood/Motrix | ~60k | Check repo LICENSE | Electron/TypeScript | Desktop download-manager UX: task list, speeds graph, pause/resume, categories (uses aria2 under the hood) |
| 7 | **Lux** | https://github.com/iawia002/lux | ~32k | MIT ✅ | Go | Clean, small downloader library design — how to structure site parsers in ~few files; MIT = most permissive to learn/copy patterns from |
| 8 | **you-get** | https://github.com/soimort/you-get | ~57k | Check repo LICENSE | Python | Classic simple site-scraper patterns ("dumb downloader that scrapes the web") — good for understanding situation before yt-dlp existed |
| 9 | **SpotDL** | https://github.com/spotdl/spotify-downloader | ~27k | MIT ✅ | Python | Music-download architecture: metadata matching, playlist handling, CLI + GUI structure |
| 10 | **streamrip** | https://github.com/nathom/streamrip | ~5k | GPL-3.0 ⚠️ | Python | High-quality audio downloading (Qobuz/Tidal/SoundCloud), config-driven design |
| 11 | **aria2** | https://github.com/aria2/aria2 | ~44k | GPL-2.0 ⚠️ | C++ | The download *engine* itself: multi-connection, resume, torrent+http in one tool. We invoke it as an external binary, inspiration for D4/D7 |
| 12 | **NewPipe** | https://github.com/TeamNewPipe/NewPipe | ~42k | GPL-3.0 ⚠️ | Java/Android | How an Android app extracts YouTube streams *without* official API (background-extract patterns) |
| 13 | **Spotube** | https://github.com/KRTirtho/spotube | ~52k | AGPL-3.0 ⚠️ | Kotlin/Flutter | Full cross-platform music app structure, metadata, caching, polished UX at scale |

\* Stars rounded, checked Dec 2026.

### ⭐ Recommended study order (pick your path)

| If you build… | Study first | Then |
|---------------|-------------|------|
| **Web app (our MVP)** | MeTube (small & readable) → Cobalt (modern API/UX) | Lux (parser structure) |
| **Android app later** | Seal (UX + yt-dlp on Android) | NewPipe (extraction patterns) |
| **Desktop app later** | Motrix (download-manager UX) | Lux (Go engine) |
| **Music features** | SpotDL | streamrip |

---

## Part C — How we will fairly take inspiration (the safe, honest method)

1. **Ideas, architecture, UX patterns, workflows** → free to learn from, no permission needed anywhere. We credit the project in this doc/README: *"inspired by Cobalt's API design, MeTube's simplicity"*.
2. **Using a tool as-is** (yt-dlp, gallery-dl, ffmpeg, aria2) → totally normal and intended by those projects. Keep their license/credit notices in our `THIRD_PARTY_NOTICES` file — that's the fair way.
3. **Copying actual code** → only if the license allows it, and then:
   - MIT / Unlicense / BSD ✅ → allowed; must keep the original copyright + license notice in our repo.
   - GPL / AGPL ⚠️ → copying code forces *our whole distributed app* to be GPL/AGPL too (AGPL even triggers on network use). **We will not paste GPL/AGPL code into this project.** Learn from it, then write our own version ("clean-room" style).
4. **Never** remove someone's copyright notice, never claim their code as ours.
5. Our backend/frontend code stays **our own writing**; external engines stay external tools we call.

This is also exactly how you said you're fine with it: *"no problem telling where code was taken from, fairly."* We'll put names + links in `README.md` credits and a `THIRD_PARTY_NOTICES.md` when Phase 1 is built.

---

## Part D — Download locally to study (NO fork, nothing uploaded)

Browsing on GitHub is enough for most learning. If you want the code on your machine:

```bash
# in YOUR local clone of this repo — references/ is gitignored, never pushed
mkdir -p references
git clone --depth 1 https://github.com/alexta69/metube.git   references/metube
git clone --depth 1 https://github.com/imputnet/cobalt.git   references/cobalt
git clone --depth 1 https://github.com/iawia002/lux.git      references/lux
git clone --depth 1 https://github.com/JunkFood02/Seal.git   references/seal
# study, then delete anytime:  rm -rf references/
```

- `--depth 1` = downloads only the latest snapshot (small + fast).
- No GitHub "Fork" button, no copy into our repo, no license risk from just *looking*.
- The `.gitignore` in this repo already excludes `references/` (added with this doc) so it can never be committed by accident.

---

## Part E — Our chosen inspiration combo for THIS app

| Layer | Inspired by | Our own implementation |
|-------|-------------|------------------------|
| Engine | yt-dlp + gallery-dl + ffmpeg + aria2 (used as tools) | Our extractor registry wraps them (§6 of workflow guide) |
| Web API/UX | Cobalt minimalism + MeTube simplicity | Our FastAPI + React code, written fresh |
| Android (future) | Seal's UX patterns | Future phase, fresh Kotlin/React-Native code |
| Download manager ideas | Motrix task-list UX | Our jobs + SSE progress |

**Next step:** review `docs/FEATURES.md`, tell the agent your additions/removals,
and Phase 1 scaffold can begin.

---

## Part F — Seal deep dive (asked by owner: "What about Seal?")

**Seal** ([github.com/JunkFood02/Seal](https://github.com/JunkFood02/Seal), ~32k stars,
Kotlin/Android, GPL-3.0) is a free Android video/audio downloader app. In its own
words it is *"a simple GUI of yt-dlp, based on youtubedl-android"* — the real
downloading engine (yt-dlp + ffmpeg + Python) runs **inside the phone**, and Seal
provides a beautiful Material Design 3 front-end around it. It is distributed via
GitHub releases + F-Droid (not a typical Play Store app). Available in English,
Hindi, Bengali and many other languages.

### What Seal can do (from its official README, checked Dec 2026)

- Download **videos and audio** from all platforms supported by yt-dlp (hundreds of sites)
- **Playlist**: download all videos in a playlist with one click
- **Embed metadata + thumbnail into audio files** (MP3 gets proper title/artist/cover art)
- **Embed subtitles into the downloaded video**
- Optional **aria2c** external downloader for faster/more stable downloads
- **Custom yt-dlp commands with templates** (power-user presets) + template management
- In-app **download management/history**
- Material You dynamic-color UI, pure Kotlin/Jetpack Compose codebase

### Seal's limitations vs our "all-type" goal

| Point | Seal | Our planned web app |
|-------|------|---------------------|
| Devices | Android only — no iPhone, no PC/web | Any device with a browser |
| File types | Video/audio sites via yt-dlp only | + direct files (PDF/ZIP/APK), image galleries, HLS, generic pages |
| Where engine runs | On the phone (free for owner, uses user's battery/CPU/data) | On our server (owner pays bandwidth ×2, but works everywhere) |
| Save location | Directly to phone folders/Gallery ✅ | Browser Downloads folder |
| Install | APK from GitHub/F-Droid (sideloading) | None — open a link / installable PWA |
| Maintenance | App updates ship new extractor fixes | Server-side update = instantly fixed for all users |

### ⚠️ License — why we must NOT fork/copy Seal

Seal's code is **GPL-3.0**: copying its code into our app and distributing it would
force our whole app open under GPL too. On top of that, Seal's README explicitly
**prohibits using the "Seal" name/trademark** for other downloader apps and
derivatives (including forks/unofficial builds). This matches the owner's
strict **no-fork rule** perfectly: **learn from Seal, never fork it, never reuse
its name or code.**

### ✅ Seal-inspired ideas we CAN fairly adopt (UX patterns, our own code)

These are now suggested items in `FEATURES.md` (§3/§4):

- **F12** — Embed title/artist/cover-art into downloaded MP3s (Seal's metadata feature)
- **F13** — Embed subtitles *inside* the video file (not just `.srt` download)
- **D8** — Power-user "custom command/preset templates" (advanced settings, v2) — Seal's template idea, simplified for web users
- **U7** — Share-to-app: Android "Share → All Is Well" sheet entry (future Android/PWA step)

### Seal — three possible relationships (owner to choose)

1. **Use Seal as a personal app** — free, instal today from F-Droid/GitHub. Zero building. Best if you only need Android video/audio for yourself.
2. **Inspiration only (recommended for our project)** — study its UX (format picker, history, playlist flow) and re-implement those patterns in our own web app. No code copied, credit given.
3. ~~Fork/rebrand Seal~~ — ❌ rejected: violates owner's no-fork rule + GPL/name restrictions.

**Recommendation:** Web MVP first (all devices, all file types), designed with
Seal-grade UX polish. Android companion (Seal-inspired, freshly written) only as
a later v2 if users ask for it.

> **🚨 OWNER UPDATE (supersedes the above):** Owner has decided — **Android app
> (not web)** and **Seal's experience is REJECTED** (*"I don't like Seal experience,
> I want better polished app"*). Seal now remains only a technical reference for
> on-device yt-dlp limits. Our UX target is `docs/POLISHED_DESIGN.md`; Android
> platform plan is `docs/ANDROID_PLAN.md`.
>
> **🚨 OWNER UPDATE 2 (final):** Owner chose **FULLY STANDALONE** Android app —
> no server at all (on-device yt-dlp engine, ₹0 running cost). See the rewritten
> `docs/ANDROID_PLAN.md` (incl. GPL-3.0 engine-library consequence + ffmpeg-kit
> archived risk). The server-backed recommendation above is superseded.

