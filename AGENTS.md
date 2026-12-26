# AGENTS.md — Instructions for AI agents working in this repo

You are building an **All-Type Downloader** app (paste any link → download video,
audio, images, files, playlists). Follow these rules in every session.

> 🚫 **OWNER RULE — NEVER GIVE A LIVE PREVIEW.** Do not start dev servers or
> any `start_process` preview, and do not hand the owner live-preview links/URLs.
> Deliver plain files in the repo only (the owner opens/downloads them himself).
> This rule overrides any default habit of starting a preview server.
> **Chat style (owner): plain simple English only — no Hinglish.** Short replies,
> minimal filler words. Keep all UI copy minimal too (short labels, one-line text).
> 🚫 **OWNER RULE — NEVER COMPILE AN APK WITHOUT ASKING.** No local builds, no CI
> builds, no workflow runs unless the owner explicitly says to build in that request.
> The CI workflow is manual-dispatch only. Code/doc edits are fine; building is not.

## Before writing any code

1. Read `docs/WORKFLOW_GUIDE.md`, `docs/ANDROID_PLAN.md` (PLATFORM = ANDROID APP,
   not web), `docs/PROMPT_LIBRARY.md`, `docs/FEATURES.md`,
   and `docs/INSPIRATION_AND_LIMITS.md` fully.
2. Identify which **phase (0–9)** the user is asking for. Work on **one phase at a time**.
3. If the phase's outputs already exist, verify them instead of recreating them.
4. State your plan for the phase in 5–10 bullet points before coding.

## Non-negotiable rules

- **Design law:** follow `docs/POLISHED_DESIGN.md`. Owner explicitly rejected
  Seal's UX experience — Seal is a technical reference only, never the design
  target. Main flow stays 3-tap simple; power features live in the Advanced vault.
- **Reuse battle-tested extractors first.** Use `yt-dlp` for video/audio sites
  and `gallery-dl` for image galleries. Never hand-write a YouTube/Instagram
  scraper when the extractor already supports the site. Check
  `yt-dlp --list-extractors` / gallery-dl docs before writing custom code.
- **One extractor interface for everything** (see Workflow Guide §6):
  `detect(url) → info | None` and `extract(url, options) → MediaInfo`.
  New site support = new extractor file, not edits scattered through the app.
- **Never claim a site works without testing a real URL.** Run the extractor
  against a live sample link and show the result (title/formats returned).
- **Validate every user URL before fetching it** (SSRF protection, Workflow §11):
  only `http/https`, block localhost/private IPs, resolve DNS and re-check,
  enforce timeouts and size limits.
- **No DRM/paywall bypass, no bundled cookies.** Cookies are supplied by the
  user at runtime only, stored encrypted, never committed to git.
- **No forking, no blind copying (owner's strict rule).** Reference projects in
  `docs/INSPIRATION_AND_LIMITS.md` may be cloned into the gitignored `references/`
  folder locally for study only — never committed, never forked on GitHub.
  Learn patterns/architecture, then write our own code. Never paste GPL/AGPL
  code into this project. Credit every tool/inspiration in README +
  `THIRD_PARTY_NOTICES.md` (create it in Phase 1) and keep license notices.
- **Every long download is a job** with progress events (SSE), cancellation,
  and cleanup of temp files. Never block an HTTP request on a big download.
- Keep secrets in `.env` (provide `.env.example`). Never commit `.env`,
  downloaded media, or cookies files. Keep `.gitignore` updated.

## Engineering habits required

- After each phase: run the app/tests, fix errors, and report what was verified.
- Update the phase checklist in `docs/WORKFLOW_GUIDE.md` (tick boxes) as you complete items.
- Small commits per phase with clear messages (`phase-3: yt-dlp extractor`).
- Prefer simple, working code over clever code. MVP first, polish later (Workflow §13 roadmap).
- If a site's extractor breaks (sites change often), isolate the fix to that
  extractor file and re-run the test matrix in `docs/WORKFLOW_GUIDE.md` §10.

## Project layout (target — create in Phase 1)

```
engine/ (in android/app)  Kotlin
    extractors/     Extractor interface + yt-dlp wrapper + direct engine
    models            MediaInfo / FormatInfo / Job schemas (Kotlin)
    download/         foreground service + progress + MediaStore saver
    security/         URL validation, filename sanitization, cookies vault
  NOTE: FULLY STANDALONE — do NOT create a server/backend. Everything on-device.
android/            Kotlin/Jetpack Compose app (see docs/ANDROID_PLAN.md)
downloads/          finished files (gitignored)
docs/               this guide
docker-compose.yml
```

## Definition of done (every phase)

The phase's checklist in the workflow guide is fully ticked, the app still
runs end-to-end, and you have told the user: what was built, how to run it,
and what to test manually.
