# ✨ Polished Design Standard — "Better than Seal" (owner requirement)

> **Owner instruction:** *"I don't like Seal experience, I want a better polished app."*
> ✅ Seal is **removed as UX/design target** (it stays only as a technical reference
> for on-device yt-dlp limits — see `INSPIRATION_AND_LIMITS.md` Part F).
> This doc is the **design law** for our Android app. Every screen must pass §6.

**Our design north star (one line):** *Spotify/YouTube-Music-level smoothness,
Cobalt-level simplicity, Seal-level power — hidden until needed.*

> **🔒 Owner-locked style (v1): Premium Dark** — true-black background, **violet
> accent (`#8B5CF6 → #D946EF`)**, Spotify / YouTube Music feel. Light mode and
> alternate accents remain available in Settings, but Premium Dark + Violet is
> the default first impression. App: **All Is Well** (`com.archnemesis007.alliswell`). **Live clickable preview: [`preview/index.html`](../preview/index.html)**

---

## 1. Seal experience vs our polished target

| Aspect | Seal (rejected feel) | ✅ Our app (this standard) |
|--------|----------------------|----------------------------|
| First impression | Functional, settings-heavy, technical | Premium dark, big preview, calm & friendly |
| Main flow | Paste → list of technical options → download | Share/Paste → **watch preview** → pick from beautiful cards → done |
| Format picking | Plain option list | **Bottom-sheet cards** with quality, size, device icons + ⭐ "Recommended" smart pick |
| Power features | Custom yt-dlp commands shown to everyone (clutter) | Hidden in an **Advanced vault** — normal users never see scary options |
| Downloading | Progress screen/notification (functional) | **Floating download bar** (like Spotify mini-player) + notification with speed graph |
| History | Simple list | Beautiful **grid/list with search, filters, favorites**, storage size |
| Motion | Basic screen changes | Springs, shared-thumbnail transitions, shimmer skeletons, haptics |
| Errors | Technical messages can leak through | Friendly card + one-tap retry, human language |

## 2. Design principles (non-negotiable)

1. **3 taps to download:** Share/Paste → tap format → done. Anything more is a design bug.
2. **Preview before you commit:** user *sees/hears* what they're downloading (inline Media3 player, muted autoplay, tap to expand).
3. **Smart defaults:** app remembers last choice; ⭐ Recommended = best quality-per-MB balance.
4. **Hide power, don't remove it:** cookies/presets/custom options live in Advanced — one clear door, never in the main flow.
5. **48dp touch, thumb-friendly:** primary buttons in bottom half; bottom sheets over top toolbars.
6. **Motion with meaning:** animate state changes (loading→preview, queued→downloading→done), never decoration for its own sake. Respect "remove animations" accessibility setting.
7. **Dark-first, OLED-friendly:** true-black background option saves battery on AMOLED (most Indian phones) + light theme also perfected, not an afterthought.
8. **No ugly states:** every empty/loading/error/offline screen is designed (illustration/icon + friendly copy + one action).

## 3. Visual system

| Element | Standard |
|---------|----------|
| Theme modes | Dark (true black `#000000` bg option) / Light / Auto (system) — Settings + quick toggle |
| Accent | **6 curated palettes** (e.g. Electric Violet, Ocean, Emerald, Sunset, Rose, Amber) + optional Android dynamic color; accent also tints from video thumbnail (subtle) |
| Corners | Cards 24dp, sheets 28dp top corners, buttons pill/full-round |
| Typography | Platform font scale honored; Display 28 / Title 20 / Body 16 / Label 13 hierarchy, bold only for primary actions |
| Icons | Material Symbols (rounded) consistently; format rows use device icons (phone/TV/headphones) |
| Thumbnails | 16:9 cards, 12dp radius, duration badge, subtle gradient scrims for text legibility |
| Spacing | 8dp grid; screen padding 20dp; generous whitespace = premium feel |

## 4. Screens (v1 polished spec)

### 4.1 Home
- Top: greeting header with accent gradient wash + theme toggle
- Big rounded paste field + Paste button; hint chip: *"Tip: in YouTube tap Share → All Is Well"*
- "Recent downloads" horizontal cards (thumbnail, title, quality badge) if history exists
- Empty state: friendly illustration + *"Paste a link to get started"*

### 4.2 Preview + format picker ⭐ (the money screen)
- Shared-element transition: thumbnail grows into **inline player** (Media3/ExoPlayer, muted autoplay, tap = fullscreen)
- Title (2-line), uploader/channel, duration, source badge (YouTube/TikTok/… icon)
- Formats open as **bottom sheet** cards: `[▶ icon] 720p · MP4 · 68 MB` / `[🎧] MP3 · 320kbps · 4.2 MB` — ⭐ Recommended highlighted, one is pre-selected
- Big primary button: **Download 720p** (updates with selection) → haptic tap → sheet closes into floating bar

### 4.3 Downloading
- **Floating download bar** above bottom nav (Spotify-style mini-player): thumbnail, title, animated progress ring/%, speed, pause/cancel
- Tap bar → full download sheet: progress bar, speed graph (last 60s), ETA, file size, pause/resume (D7), cancel
- Android notification mirrors the same (foreground service) — closing app never kills it
- Done: success check animation + haptic + *"Saved to Gallery"* with **Open / Share** actions

### 4.4 History / Library
- Grid ↔ List toggle; search box; filter chips (All / Videos / Audio / Images / Files / Favorites ⭐)
- Each item: thumbnail, title, "720p · 68 MB · 2 days ago", swipe-to-delete, tap = open file
- Storage header: *"247 MB on phone"* (standalone: no server copy — capacity clarity)

### 4.5 Settings (simple surface, advanced vault inside)
- Visible: Theme/palette, Language (EN/हिंदी/বাংলা), Default quality preset (D8), Downloads folder info
- **Advanced vault** (separate screen, lock-icon): server URL, cookies upload (K1), custom presets/templates, subtitle embed (F13), MP3 metadata embed (F12) — power features, zero clutter up top

### 4.6 First-run onboarding (3 screens, skippable)
1. *"Share → All Is Well"* animated demo (YouTube → share sheet → app)
2. *"Pick quality, watch preview"* demo card
3. *"Files save to your Gallery"* + notification permission rationale (Android 13+)

## 5. Motion & micro-interactions

- Springs (no linear/bouncy-cheap animations); 200–350ms screen transitions
- Shimmer skeleton cards while analyzing (never bare spinners)
- Progress ring animates smoothly from SSE ticks (interpolate, don't jump)
- Haptics: light on download start, success pattern on completion (respect system haptics off)
- Pull-to-refresh on History; swipe actions with icon reveals
- Reduce-motion honored from system accessibility settings

## 6. "Polished Done" acceptance checklist (Phase 5 gate)

The agent may **not** tick Phase 5 until every box is demonstrated on a real phone:

- [ ] Share from YouTube app → preview plays inline → picker sheet → download → Gallery file, all within ~1 minute
- [ ] Floating download bar + notification both live; closing app mid-download keeps BOTH progressing (OEM battery test: Samsung/Xiaomi)
- [ ] Loading = shimmer skeletons; error = friendly card + retry (airplane-mode test)
- [ ] Dark OLED + light + all 6 accent palettes checked for contrast/readability
- [ ] History grid/list/search/filters smooth at 60fps with 100+ items (scroll test)
- [ ] Advanced vault contains cookies/presets; main flow has zero technical jargon
- [ ] TalkBack labels on primary actions; font-size 1.3× doesn't break layouts
- [ ] No screen shows a raw exception, stack trace, URL debug text, or unstyled default Android widget

## 7. Tech to achieve polish (Android stack additions)

| Need | Tool |
|------|------|
| UI/animation | Jetpack Compose Material 3, `animate*` spring APIs, shared-element transitions |
| Preview playback | **Media3 ExoPlayer** (muted inline preview; plays the stream URL from on-device extract-info, never a full download first) |
| Images | Coil (thumbnails/posters) with palette extraction for accent tint |
| Dynamic color | `dynamicLight/DarkColorScheme` (Android 12+) + curated palettes fallback |
| Icons | Material Symbols Rounded via Compose vector drawables |
| State/data | Room (history), DataStore (settings/theme/presets), WorkManager + foreground service |

**Performance budget:** cold start < 2s on a mid-range phone; picker open < 300ms;
APK (server-mode) target **< 25 MB**.

## 8. Design inspiration (look only — own code, fair credit)

Study the *feel*, never copy code/assets: Spotify & YouTube Music (mini-player/downloads),
Cobalt (simplicity), InnerTune/ViMusic + Spotube (open-source Android polish),
LibreTube (Material You video UI), Motrix/1DM (download-manager clarity).
Licenses/credit rules: `INSPIRATION_AND_LIMITS.md` §4. Seal remains a *technical*
reference only — its UX is explicitly **not** our target per owner decision.

---

## 9. Refinement round v2 — external review (8/10) applied 🔒

Feedback received and locked into the standard (prototype `preview/index.html` updated to match):

- **Gradient budget:** the violet→fuchsia gradient is allowed on **only two things** —
  the primary CTA button and the progress ring. Everything else (nav selection, chips,
  switches, badges, avatars, storage bar, quick tiles) uses **flat accent tint/solid**.
  Media thumbnails/previews are content, not chrome, and are exempt.
- **No repeated jobs:** storage bar lives **only in History** (removed from Home).
  The Download tab is a **full queue manager** (per-item pause/cancel/reorder/remove);
  the floating bar only mirrors the active download and hides on the Download tab.
- **Paste speed:** a **Paste button inside the input field** + clipboard-link detection
  on focus (a "Link detected" chip, one tap to analyze).
- **History tap rule:** tapping an item **opens the local file**. A bottom action sheet
  offers Open / Share / Re-download / Favorite / Delete. The format picker opens only via Re-download.
- **Missing states designed before Compose:** private/age-gated (→ cookies path),
  offline (Retry/Resume), unsupported URL, low storage (→ free space in History),
  and playlist/batch selection (checkbox list with count). Demo triggers live in the prototype side panel.
- **One theme-token source:** in Compose, every component — progress ring, storage bar,
  switches, badges — binds to `MaterialTheme` color tokens. **No hardcoded accent hex in
  components.** (Prototype now binds SVG ring stops + storage bar to the accent too.)
- **Engine updater in-app:** Settings → *Update engine* button with version + progress,
  independent of APK updates. S1 spike must verify what the youtubedl-android library
  supports for updating its bundled yt-dlp; if self-update is not supported, the updater
  downloads a new engine bundle (or falls back to a clear APK-update prompt) — decision recorded in S1.
- **Minimal copy rule (owner):** short labels, one-line descriptions, no repeated info
  across screens, **no emoji in product UI** (icons/symbols only).

**Owner review:** tell the agent your picks in the chat — visual style (Premium Dark /
Minimal Light / Colorful Playful) and any P-features to add/remove in `FEATURES.md` §9.
