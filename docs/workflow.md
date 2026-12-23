# TouchGrass workflow

How the app will work and how we'll build it. **No code has been written yet.**

This follows your picks in the [ideas list](ideas.md). Ideas you left blank are not included yet.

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
▌   🖼 Add a photo
▌   🔕 Do Not Disturb
▌   ⚙ App settings
▌   ❄ Close and freeze
```

- **Boost** is [WaffleBoost](https://github.com/WafflingNinja/waffleboost) built into TouchGrass: render scale, FPS target, highest refresh rate and more, with Extreme, Balanced, Battery or Custom presets. Everything is put back when you leave the game.
- The boost works through Android's Wireless debugging (ADB). You pair it once. It **only works on Wi-Fi**, because [Android allows Wireless debugging only on Wi-Fi](https://adbkit.com/blog/fix-wireless-debugging-turns-off). Developer options stay on, and some banking apps refuse to run while they are.
- The other buttons work without ADB, on mobile data too.
- You can move the panel's handle. You allow these once in Android settings: "Display over other apps", "Usage access" and "Do Not Disturb access".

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
App is added → starts with no permissions
      ↓
App asks for one → Android pop-up names the app
      ↓
You choose: Allow or Don't allow
```

A permissions screen lets you block any of them for good.

### Clipboard

- Text you copy outside is hidden from sandbox apps.
- Your keyboard's clipboard list should still paste into them (we'll test it).
- A setting, off by default, shares your clipboard with the sandbox.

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

An "Empty room" screen shows what sandbox apps can see, with a clear button.

### Updates

- Each new version installs over the old one. Your sandbox, apps and settings stay.
- Settings has "Check for updates", plus an automatic check you can switch off. It gets new versions from this repo's GitHub Releases, and Android asks you to confirm.
- Blocked apps stay frozen while an update installs, so nothing slips online.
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
I fix it → repeat until the checks pass → merge into main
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

- **I build:** Shelter renamed to TouchGrass (app ID `io.github.archnemesis007.touchgrass`), the GitHub APK build, the signing key and "Check for updates".
- **You check:** it installs, makes the sandbox, adds an app and freezes it. Then you update to a second test build, and the sandbox stays. This is also the Play Protect test.

### Stage 2 · Home screen and internet switch

- **I build:** the home screen with small icons, internet on/off per app, and the 10-minute pass.
- **You check:** a blocked game is offline on Wi-Fi and mobile data, also after a reboot. Other apps still work.

### Stage 3 · Privacy

- **I build:** instant freeze on screen lock, permission controls, the clipboard wall and its setting, and the "Empty room" screen.
- "Games" means apps Android labels as games, plus any you mark.
- Unsaved game progress can be lost when the screen locks.
- **You check:** locking closes games, new apps have no permissions, long-press paste stays empty, and your keyboard's clipboard list still pastes.

### Stage 4 · Work photos

- **I build:** "Send to sandbox", "Add a photo", location removal and wipe.
- **You check:** a sent photo arrives without location data, and wipe removes it.

### Stage 5 · Game mode

1. The slide-out panel. These buttons need no ADB.
2. The WaffleBoost boost, adapted to reach sandbox games. Shizuku stays out for now. Android blocks ADB from the sandbox by default (found in Stage 1 testing), so boosting a sandbox game means TouchGrass, as the sandbox's manager, lifts that block.

- **You check:** the panel shows over sandbox games, each button works, and every boost is undone when you leave the game.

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
- Each internet switch works on its own, and off means "as before" (Stage 6).
