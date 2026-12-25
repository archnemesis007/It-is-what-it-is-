# TouchGrass workflow

How the app will work and how we'll build it. **Stage 1, an unvalidated Stage 2 implementation, and an unvalidated Stage 3 implementation exist; Android/device validation is still required.**

This follows your picks in the [ideas list](ideas.md). Ideas you left blank are not included yet.

The sandbox screen-time plan is recorded separately in [Screen time — planned workflow](screen-time.md). It is **documentation only for now**, not an implemented feature.

**Your phone:** Motorola Edge 60 Fusion, Android 16. Motorola lists it as [Android Enterprise Recommended](https://en-us.support.motorola.com/app/software-security-update/g_id/7112/productid/12206), so it should handle a sandbox well. Your Moto Secure folder stays as it is; Stage 0 shows whether it and our sandbox can live together.

## 1. How the app works

Everything below applies to apps **inside the sandbox**, not your main apps.

### Everyday use

```
Install TouchGrass
      ↓
Set up the sandbox once
      ↓
Add apps: sandbox Play Store, APK or copy
      ↓
Open a game from TouchGrass
      ↓
Game mode panel sits at the screen edge
      ↓
Screen locks → games close and freeze at once
```

### Home screen: small icons, not big buttons

```
TouchGrass                  ⚙
─────────────────────────────
🎮 Game A           🌐✗  ❄
🎮 Game B           🌐✓
💼 Work app         🌐✓
```

Tap an app to open it. The icons switch its internet or freeze it.

### Game mode: your Moto Gametime replacement

A panel that slides out while you play:

```
▌→  ⚡ Boost: Balanced
▌   🌐 Internet on/off
▌   ⏱ 10-minute internet
▌   📊 Screen time: 42m today
▌   🖼 Add a photo
▌   🔕 Do Not Disturb
▌   ⚙ App settings
▌   ❄ Close and freeze
```

- **Boost** is [WaffleBoost](https://github.com/WafflingNinja/waffleboost) built into TouchGrass: render scale, FPS target, highest refresh rate and more, with Extreme, Balanced, Battery or Custom presets. Everything is put back when you leave the game.
- The boost works through Android's Wireless debugging (ADB). You pair it once. It **only works on Wi-Fi**, because [Android allows Wireless debugging only on Wi-Fi](https://adbkit.com/blog/fix-wireless-debugging-turns-off). Developer options stay on, and some banking apps refuse to run while they are.
- The other buttons work without ADB, on mobile data too.
- You can move the panel's handle. You allow these once in Android settings: "Display over other apps", "Usage access" and "Do Not Disturb access".

### Screen time in game mode (planned)

The drawer will also show the current sandbox app's elapsed time and daily total. The planned behavior is:

- a silent live counter in the notification shade/status bar, following [ScreenTime](https://github.com/markusfisch/ScreenTime);
- a quiet standard system notification every **5 minutes by default** while that sandbox app is in use;
- a standard daily-limit banner, such as “You've used Game A for 15 minutes,” without automatically locking the app.

Tracking is local, offline, and limited to **sandbox apps only**. These notifications do not use “Draw over other apps”; the existing game-panel overlay is a separate feature with its own permission. See [the screen-time plan](screen-time.md) for reference notes, Android limitations, and acceptance checks. This is not implemented yet.

### Internet: each extra has its own on/off switch

```
A sandbox app wants internet
 ├─ Its internet is off → dropped
 ├─ Looks up a site name
 │    → ads and trackers blocked      [switch]
 │    → sent as encrypted DNS         [switch]
 └─ Connects
      → apps you pick: SOCKS5         [switch]
      → other apps:    WireGuard      [switch]
      → both off:      direct

Connection log: which apps tried       [switch]
```

### Permissions

```
App is added → dangerous runtime permissions are denied
      ↓
App asks for one → denied by default; ask/user control restores Android's prompt
      ↓
You choose in Permissions: Deny, Ask/user control, or Allow
```

The per-app permissions screen lets you control each dangerous runtime permission where Android permits it. Install-time permissions such as internet access cannot be revoked by this API, and Ask/user control does not revoke an existing grant. Android may also lock other permissions in the same permission group when one is changed.

### Clipboard

- With the wall on, TouchGrass requests Android's cross-profile copy/paste restriction (API 21+) and, on Android 9+, the share-into-managed-profile restriction. These flags do not guarantee both transfer directions on every Android/OEM; an older sandbox clip can remain until **Empty room** clears it.
- Your keyboard's clipboard list should still paste into sandbox apps (we'll test it; it is separate from the primary clip). On API 24–27, Empty room replaces the sandbox clip with an empty text value because `clearPrimaryClip()` requires API 28.
- **Share clipboard with sandbox** is off by default; turning it on lets Android synchronize related-profile clips.

### Work photos

```
Share from gallery, or "Add a photo" in the panel
      ↓
Location, camera and time removed
      ↓
Copied into the sandbox inbox only
      ↓
Deleted by "Exit & wipe", a timer or screen lock
```

An "Empty room" screen shows sandbox isolation, clipboard, and contact-search status, with a sandbox-primary-clip clear button. It does not wipe other apps' data.

### Updates

- Updates are manual only. **Settings → Check for updates** opens this repo's GitHub Releases; download the APK there and install it through Android yourself.
- TouchGrass does not check for updates automatically and does not download or install its own updates.
- A manual update should preserve your sandbox, apps and settings; this still needs to be checked on your phone.
- Blocked apps should stay frozen while an update installs, so nothing slips online; this also still needs device testing.
- Every version is signed with the same key. It's kept in the repo, locked with a password only you know. If you lose the password, a new version can't install over the old one, and you'd have to remove the sandbox.
- When your phone gets a newer Android, we update TouchGrass for it.

## 2. Where the code comes from

| Part | Source | Licence |
|---|---|---|
| Sandbox, adding apps, freezing | [Shelter](https://github.com/PeterCxy/Shelter), about 5,000 lines | GPL-3.0 |
| Connection proxy engine | [firestack](https://github.com/celzero/firestack), RethinkDNS's engine, added as a library | MPL-2.0 |
| Proxy screens | Our own, using [RethinkDNS](https://github.com/celzero/rethink-app) as the example | Apache-2.0 |
| Game mode boost | [WaffleBoost](https://github.com/WafflingNinja/waffleboost) code (about 2,400 lines) and its ADB library | MIT, Apache-2.0 |

- We **don't** copy all of RethinkDNS. It is about 179,000 lines.
- We **don't** use an Accessibility service, because Play Protect in India blocks such APKs.
- WaffleBoost's licence notice stays in the app. It has been [tested on only one phone](https://github.com/WafflingNinja/waffleboost/blob/main/docs/DEVICE_TESTS.md) (a Xiaomi), so we check each boost on yours.
- Because of Shelter, TouchGrass is GPL-3.0. Friends who get the app must be able to get the code (this public repo does that).

## 3. How we work together

```
You say "start Stage N"
      ↓
I write the code on the branch
      ↓
GitHub builds the APK
      ↓
You install or update it and run the checks
      ↓
You send what broke (screenshot or error)
      ↓
I fix it → repeat until the checks pass

Do not merge `arena/05725380-it-is-what-it-is` into `main`; leave `main` unchanged.
```

You marked GitHub builds "not now", so nothing is set up until Stage 1. I can't build APKs on my side, so GitHub is how you'll get the app.

## 4. Build stages

### Stage 0 · Test your phone (you, no code)

1. Install Shelter from F-Droid and create the sandbox. Keep your Moto Secure folder as it is. If setup fails, stop and tell me.
2. Inside the sandbox, get one game and RethinkDNS from the Play Store (clone the Play Store in Shelter first if it is missing).
3. In RethinkDNS, block the game and check that it goes offline.
4. Afterwards, remove Shelter's sandbox. A phone allows only one.
5. Optional: install [WaffleBoost](https://github.com/WafflingNinja/waffleboost/releases), pair it on Wi-Fi, boost a game, leave it and check everything goes back. I checked its source code, not the released APK.

**Done when:** you've told me what worked.

### Stage 1 · TouchGrass = Shelter under your name

- **I build:** Shelter renamed to TouchGrass (app ID `io.github.archnemesis007.touchgrass` — renamed again to `com.archnemesis007.touchgrass` in December 2026; the old ID cannot be updated in place), the GitHub APK build, the signing key and a manual release-download handoff.
- **You check:** it installs, makes the sandbox, adds an app and freezes it. Then you manually download and install a second test build, and check that the sandbox stays. This is also the Play Protect test; it has not passed on the real phone yet.

### Stage 2 · Home screen and internet switch

**Implementation is present on this branch; it is not validated yet.**

- **I build:** sandbox-list internet and freeze icons, internet on/off per app through a drop-only local VPN inside the work profile, Android VPN consent, a persistent 10-minute pass, reboot expiry handling, and always-on VPN with lockdown off.
- **Validation still needed:** compile the APK and run the emulator smoke test; then check on your phone that a blocked game is offline on Wi-Fi and mobile data, other apps still work, the pass expires after 10 minutes (including after reboot), and always-on behavior survives reboot.
- On Android 12+, the pass dialog offers precise **Alarms & reminders** access or Android's fallback alarm. The fallback can be late; the stored deadline is still reconciled on refresh and reboot, but precise expiry needs device testing.
- Lockdown is deliberately off. Android may allow direct traffic while the local tunnel is unavailable, so this is not an absolute fail-closed guarantee. Another active VPN in the same profile can also prevent this VPN from running.
- See [Stage 2 checks](stage-2.md) for the device checklist. Do not merge this branch into `main`.

### Stage 3 · Privacy

**Implementation is present on this branch; it is not compiled or validated yet.**

- **I build:** instant freeze on screen lock, permission controls, the clipboard wall and its setting, and the "Empty room" screen.
- "Games" means apps Android labels as games, plus any you mark. The freeze-scope setting offers TouchGrass-launched apps, games plus marked apps, or all sandbox apps except TouchGrass. The all-app choice includes Android system apps in the sandbox and can freeze the launcher or Android Settings; use the sandbox app list to unfreeze them. **No scope is selected by default**; choose one before turning on Auto freeze. Until then, neither the screen-lock service nor the manual **Batch Freeze** action batch-freezes apps or keeps the listener alive. TouchGrass itself is excluded from the batch. Unsaved game progress can be lost when the screen locks. Main-profile settings are sent to the sandbox as one snapshot after connection and after changes; a missing scope clears a stale sandbox scope rather than selecting a fallback.
- With **Auto freeze** enabled and **Auto freeze delay** at **0**, the screen-lock path freezes directly without an alarm. A nonzero delay retains the earlier delayed-freeze option. The existing auto-freeze opt-in is preserved.
- Newly installed sandbox apps have their requested **dangerous runtime permissions** denied by the profile owner where Android permits it. Failures are logged and install completion warns the user to review **Sandbox → Permissions**. Per-app **Permissions** controls offer Deny, Ask/user control, and Allow where Android permits them. Android install-time permissions such as internet access cannot be revoked by this API, so this is not a claim that every permission is removed. Ask/user control does not revoke an existing grant.
- Clipboard sharing is off by default: the profile owner requests the cross-profile copy/paste restriction (API 21+) and, on Android 9+, the share-into-managed-profile restriction. These flags do not guarantee both directions on every Android/OEM; **Share clipboard with sandbox** is off by default, and turning it on clears the supported restrictions so Android may synchronize related-profile clips. OEM clipboard behavior still needs testing.
- **Empty room** shows isolation, clipboard-wall, sandbox-clip, and contact-search status without displaying clipboard text. Its clear action empties the sandbox primary clip and attempts to preserve the main-profile clip while the wall is enforced. It does not delete other apps' data. Keyboard history and app-specific paste buffers are separate and must be tested.
- **You check:** after choosing a freeze scope and setting the delay to zero, locking closes games; new apps have no dangerous runtime permissions; long-press paste stays empty; and your keyboard's clipboard list still pastes. See [Stage 3 checks](stage-3.md) for the full checklist and limitations.

### Stage 4 · Work photos

- **I build:** "Send to sandbox", "Add a photo", location removal and wipe.
- **You check:** a sent photo arrives without location data, and wipe removes it.

### Stage 5 · Game mode

1. The slide-out panel. These buttons need no ADB.
2. The WaffleBoost boost, adapted to reach sandbox games. Shizuku stays out for now. Android blocks ADB from the sandbox by default (found in Stage 1 testing), so boosting a sandbox game means TouchGrass, as the sandbox's manager, lifts that block.
3. **Screen time (planned, docs only):** per-sandbox-app elapsed time in the drawer, a silent notification-shade counter, quiet five-minute system reminders by default, and a daily-limit banner without automatic lockout. See [the screen-time plan](screen-time.md).

- **You check:** the panel shows over sandbox games, each button works, and every boost is undone when you leave the game.
- **Screen-time checks:** only sandbox apps are counted; the counter and banners work with the intended permissions; a daily-limit banner does not lock the app; personal-profile usage is not mixed into sandbox totals.

### Stage 6 · Connection proxy (RethinkDNS engine)

One step at a time, with a test after each:

1. Add the engine and move on/off blocking into it. With every switch off, internet works as before.
2. Encrypted DNS: Cloudflare, Quad9, AdGuard or your own.
3. Ad and tracker blocking. It can't remove every ad, such as YouTube's.
4. WireGuard: import a config file from a VPN provider or your own server.
5. SOCKS5: enter a server and pick which apps use it.
6. Connection log: stays on your phone, with a clear button.

### Stage 7 · Name, logo and sharing

- **I build:** a setting to switch the app's name and icon (TouchGrass by default, plus the other meme names), and your logo.
- Android only allows switching between names and icons built into the app.

### Later (when you say) · Shizuku and more ADB features

They work **alongside** the sandbox, not instead of it.

- Install without pop-ups, and remove permissions or suspend apps with one tap.

## 5. Not in this version

- **Left blank (tick any time):** camera off, phone check, presets, crash-proof blocking, PIN lock, meme theme, tips page.
- **No:** freezing 30 seconds after leaving, and registering with Google.
- **Left out:** Shelter's "File Shuttle" (sandbox and main side browsing each other's files), because "Send to sandbox" replaces it.

**About sharing with friends:** Google's new developer check starts in January 2027 and will cover APKs installed from files over several months ([Google's announcement](https://developer.android.com/blog/posts/android-developer-verification-2027)). Without registering, you and each friend will need a one-time "advanced flow" with a 24-hour wait. Choose "allow indefinitely", because [updates fail if it is turned off](https://blog.ostorlab.co/android-requires-developer-verification-starting-from-2026.html). Free registration (up to 50 devices) would avoid all this.

**Last resort if Android blocks our sandbox:** Shelter for the sandbox plus TouchGrass inside it. You want one app, so I'd ask you first.

## 6. Checks for every version

- A new version installs over the old one, and the sandbox stays.
- A blocked app has no internet, including after a reboot.
- An allowed app still has internet.
- Sandbox apps cannot see main-side photos or contacts.
- Copied text doesn't reach sandbox apps unless you turn sharing on (from Stage 3).
- Sent photos carry no location data (from Stage 4).
- Every game boost is undone when you leave the game (from Stage 5).
- When screen time is implemented: sandbox totals stay separate from personal apps, quiet reminders use standard notifications, and a daily-limit banner does not lock the app.
- Each internet switch works on its own, and off means "as before" (Stage 6).
