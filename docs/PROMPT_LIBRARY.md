# Prompt Library — Copy-Paste Prompts for Your AI Agent

> **How to use:** ⚠️ **Owner final decision: FULLY STANDALONE Android app — no server.**
> Server/backend prompts below are superseded by `docs/ANDROID_PLAN.md` phases S0–S9 (ask the agent to follow those).
> Paste the **Master Prompt** first. Then send **one phase
> prompt at a time**, wait for the agent to finish + show proof it works,
> test it yourself, *then* send the next phase. Works with Arena Agent,
> Cursor, Claude Code, Codex, Windsurf, or any coding AI.
>
> Replace `[brackets]` with your choices. URLs in tests: use your own public sample links.

---

## ⭐ MASTER PROMPT (send this first, once)

```text
You are my senior developer agent. Build me an "All-Type Downloader" web app
following docs/WORKFLOW_GUIDE.md and AGENTS.md in this repository exactly.

The app: user pastes any link (YouTube, TikTok, Instagram, X, Reddit,
SoundCloud, direct file, .m3u8, playlists) -> backend detects the type ->
shows title/thumbnail/formats -> user picks a format -> background download
job with live progress (SSE) -> finished file downloads to their device.

Rules you must follow:
1. Read WORKFLOW_GUIDE.md and AGENTS.md fully before coding.
2. Work ONE phase at a time (Phases 0-9). Start with the phase I name.
3. Reuse yt-dlp and gallery-dl — never hand-scrape YouTube/Instagram.
4. All sources go through the single Extractor interface in the guide (§6).
5. Validate every URL (SSRF guard) before fetching it. No DRM/paywall bypass.
   No bundled cookies — cookies are user-supplied only, at runtime.
6. After each phase: run the app/tests, fix errors, show me the evidence,
   tick the phase checklist, and tell me exactly how to test it myself.
7. Small steps, simple code, MVP first. If reality differs from the guide,
   tell me, adapt minimally, and note it in the guide.

Platform decision: FULLY STANDALONE ANDROID APP (Kotlin + Jetpack Compose,
on-device yt-dlp engine). NO server, NO web app, NO Docker backend.
Follow docs/ANDROID_PLAN.md (phases S0-S9) + docs/POLISHED_DESIGN.md exactly.
App display name: All Is Well. Package: com.archnemesis007.alliswell.
My app name is: [e.g. All Is Well]
Start now with Phase 1 and show me your 5-10 bullet plan before coding.
```

---

## Phase prompts (send in order, one at a time)

### Phase 0 — Scope
```text
Phase 0 only. Based on WORKFLOW_GUIDE §2, confirm with me: platform
(web PWA default), MVP source list (guide §7 star rows), deployment target,
and app name. Write these decisions into README.md as a "Decisions" section.
Do not write app code yet. Give me the summary + ask me to confirm.
```

### Phase 1 — Scaffold
```text
Phase 1 only. Scaffold the project exactly per guide §5: FastAPI backend with
GET /api/health returning yt-dlp, gallery-dl and ffmpeg versions; Android
(Kotlin/Compose) app showing that health status (backend base URL in settings;
debug default emulator 10.0.2.2); .gitignore, .env.example;
docker-compose.yml so `docker compose up` runs everything.
Never hardcode localhost in the release app — base URL comes from settings.
Finish by running docker compose up, showing me the output, and telling me
how to open and verify it. Tick the Phase 1 checklist only if it truly works.
```

### Phase 2 — Security + detector + direct files
```text
Phase 2 only. Implement backend/app/security.py (SSRF guard: http/https only,
block localhost/private/link-local IPs including 169.254.169.254, DNS resolve
+ re-check, redirect limit, timeouts) and backend/app/detector.py plus
extractors/direct_ext.py which probes a direct file URL (HEAD, fallback GET
range) and returns filename, size and content-type as a single
"Original file" format. Add unit tests for: valid file URL, localhost URL,
127.0.0.1 URL, file:// URL, URL with @ credentials, empty input.
Wire POST /api/analyze to handle direct files end-to-end and show the result
in the frontend. Run the tests, show output, update the checklist.
```

### Phase 3 — Extractors (YouTube, TikTok, Instagram, X, Reddit, audio, HLS)
```text
Phase 3 only. Implement the Extractor interface (guide §6) and registry.
1) yt_dlp_ext.py using yt-dlp extract_info(download=False): build a friendly
   format list (best MP4 with merged audio, a <=720p option, audio-only/MP3
   option), thumbnail, duration, playlist detection + entry count.
2) gallery_dl_ext.py: list images/files for a gallery URL WITHOUT downloading
   (gallery-dl dump/simulate mode).
3) hls_ext.py: .m3u8/.mpd URLs via yt-dlp info extraction.
Frontend: result card (thumbnail, title, duration, uploader) + format table
(label, ext, resolution, size). Map errors to friendly messages
(private/removed/age-gated/needs-login) — never show stack traces.
Test with real public URLs I give you / the test_urls list in guide §10 rows
1-10 and show me the actual returned titles+formats as proof.
```

### Phase 4 — Download jobs + progress
```text
Phase 4 only. Implement jobs.py + download_engine.py per guide §8/§9:
POST /api/jobs creates a job; engine runs yt-dlp/gallery-dl/ffmpeg (merged
DASH via ffmpeg, MP3 conversion when audio chosen) with progress hooks;
GET /api/jobs/:id/events streams SSE {progress, speed, eta, status};
DELETE cancels and cleans temp files; GET /api/files/:job_id serves the
finished file with a sanitized filename. Auto-delete files after a TTL
(default 1h, env-configurable). Frontend: progress bar + % / speed / ETA /
Cancel, then a big Save button when done.
Proof required: complete a 720p video + an MP3 download into the Android app (notification progress) with
moving progress, and cancel one mid-download showing no leftover partials.
```

### Phase 5 — Android UX polish
```text
Phase 5 only. Polish the ANDROID app (guide Phase 5 + docs/ANDROID_PLAN.md):
paste box with paste-from-clipboard button AND a Share-intent receiver
(ACTION_SEND text/plain) so Share -> All Is Well from YouTube/TikTok opens the link
ready; detecting state; format picker with quality/size/type; foreground-
service download with notification progress + cancel; save finished media via
MediaStore to Gallery/Downloads; playlist/gallery handling with entry count
and a safe cap + warning; plain-language empty/error states; Material 3 +
dark mode; Android 13+ notification permission asked with a clear reason.
Verify on a REAL Android phone: Share from the YouTube app -> picker ->
notification progress -> file visible in Gallery. Show me what changed and
how to test it.
```

### Phase 6 — History, batch, user cookies
```text
Phase 6 only. Add: (1) history list of recent jobs; (2) batch mode — textarea
with one URL per line, queued analyzes/downloads; (3) optional USER-SUPPLIED
cookies upload for sites that need the user's own login (store outside the
repo, never commit, delete after the job, pass to yt-dlp via --cookies,
clear UI warning that they must only use their own account cookies);
(4) any extra V2 extractors from guide §7 that are now tested with real URLs.
Run the affected §10 rows and show proof. Update checklists.
```

### Phase 7 — Testing & QA
```text
Phase 7 only. Execute the FULL test matrix in guide §10 (rows 1-15) plus:
mobile viewport, cancel-cleanup, and a clean-clone `docker compose up` test.
Add automated tests for detector, security guard, and format-list building
using saved fake extractor payloads. Give me a pass/fail table with the
exact error text for any failure and your fix or honest reason it cannot pass.
Do not quietly skip rows.
```

### Phase 8 — Security hardening
```text
Phase 8 only. Work through the guide §11 checklist line by line and implement
anything missing: SSRF re-check after redirects, per-IP rate limits on
analyze/jobs, max file size + max concurrent jobs, timeouts, filename
sanitization (no ../ traversal), argument-array subprocess calls (no shell
with user input), CORS locked to my frontend origin, secrets only in .env,
download TTL cleanup, no cookies/secrets in logs.
Prove it: show me a blocked SSRF attempt (169.254.169.254 / localhost)
returning 403, and a rate-limit/size-cap hit returning a clean error.
```

### Phase 9 — Deploy & release
```text
Phase 9 only. Prepare production deployment per guide Phase 9: production
docker-compose (with HTTPS reverse-proxy notes for Caddy/Nginx), final .env
checklist, README sections for run/update-extractors/limits/legal note,
footer legal line in the app ("only download content you have rights to").
Smoke-test the PUBLIC url from a phone: analyze -> download -> save.
Then tag v1.0.0, write release notes listing exactly which sources were
tested (§7 matrix), and tick the MVP Definition of Done (§12) honestly.
```

---

## 🔧 Fix-it prompts (use anytime a site breaks)

```text
This URL stopped working: [paste URL + error].
Follow guide §14: reproduce with the extractor CLI directly (yt-dlp -F /
gallery-dl), update yt-dlp/gallery-dl first, read the error, fix ONLY that
extractor file, re-run its §10 test rows plus one row per other extractor.
Show me before/after output. If it needs login, explain the user-cookies
flow instead of scraping around it.
```

```text
Add support for this new site: [URL]. First check: does yt-dlp or gallery-dl
already support it? (run --list-extractors / check docs and show me proof).
If yes, use it via the existing extractor + a §10 test row. Only if neither
supports it, create extractors/[site]_ext.py implementing the §6 interface,
and test it with 2-3 real public URLs before declaring it supported.
```

```text
Review your last change like a security auditor: check SSRF, shell injection,
path traversal in filenames, unbounded download size/time, missing timeouts,
and secrets handling (guide §11). Fix anything you find and show me the
diff + a short explanation of each fix. Do not add new features in this pass.
```

---

## 💡 Pro tips for the human

1. **One phase per message.** Always. Big-bang prompts = broken app.
2. **Always demand proof:** "show me the test output / a real URL result" —
   agents sometimes *say* it works. The guide's ✅ checklists are your shield.
3. **Keep sample test URLs ready** (public videos/posts you can test anytime).
4. **Update yt-dlp often** — it is normal for extractors to need monthly updates.
5. **Start local, deploy later:** Phases 1–8 can all be done on your machine;
   Phase 9 is the only one that needs a public server.
