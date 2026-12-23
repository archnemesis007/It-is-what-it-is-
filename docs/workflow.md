# TouchGrass workflow

How the app will work and how we'll build it. **No code has been written yet.**

This follows your picks in the [ideas list](ideas.md). Ideas you left blank are not included yet.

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
Game panel sits at the screen edge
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

### Game panel: slides out while you play

```
▌→  🌐 Internet on/off
▌   ⏱ 10-minute internet
▌   🖼 Add a photo
▌   🔕 Do Not Disturb
▌   ⚙ App settings
▌   ❄ Close and freeze
```

You allow these once in Android settings: "Display over other apps", "Usage access" and "Do Not Disturb access".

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

## 2. Where the code comes from

| Part | Source | Licence |
|---|---|---|
| Sandbox, adding apps, freezing | [Shelter](https://github.com/PeterCxy/Shelter), about 5,000 lines | GPL-3.0 |
| Connection proxy engine | [firestack](https://github.com/celzero/firestack), RethinkDNS's engine, added as a library | MPL-2.0 |
| Proxy screens | Our own, using [RethinkDNS](https://github.com/celzero/rethink-app) as the example | Apache-2.0 |
| Game tweaks (later) | [WaffleBoost](https://github.com/WafflingNinja/waffleboost) as inspiration | MIT |

- We **don't** copy all of RethinkDNS. It is about 179,000 lines.
- We **don't** use an Accessibility service, because Play Protect in India blocks such APKs.
- Because of Shelter, TouchGrass is GPL-3.0. Friends who get the app must be able to get the code (this public repo does that).

## 3. How we work together

```
You say "start Stage N"
      ↓
I write the code on the branch
      ↓
GitHub builds the APK
      ↓
You install it and run the checks
      ↓
You send what broke (screenshot or error)
      ↓
I fix it → repeat until the checks pass → merge into main
```

You marked GitHub builds "not now", so nothing is set up until Stage 1. I can't build APKs on my side, so GitHub is how you'll get the app.

## 4. Build stages

### Stage 0 · Test your phone (you, no code)

1. Install Shelter from F-Droid and create the sandbox.
2. Inside it, get one game and RethinkDNS from the Play Store (clone the Play Store in Shelter first if it is missing).
3. In RethinkDNS, block the game and check that it goes offline.
4. Afterwards, remove Shelter's sandbox. A phone allows only one.

**Done when:** you've told me your phone model, Android version and what worked.

### Stage 1 · TouchGrass = Shelter under your name

- **I build:** Shelter renamed to TouchGrass (app ID `io.github.archnemesis007.touchgrass`), with the GitHub APK build and a signing key.
- **You check:** it installs, makes the sandbox, adds an app and freezes it. This is also the Play Protect test.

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

### Stage 5 · Game panel (your WaffleBoost idea)

- **I build:** the slide-out panel above. These buttons don't need ADB.
- **You check:** it shows over sandbox games, and each button works.

### Stage 6 · Connection proxy (RethinkDNS engine)

1. Add the engine. Internet works as before.
2. Move on/off blocking into it.
3. Add WireGuard. You paste a config from a VPN provider or your own server.

Anything you tick from ideas 12 and 14–16 is added here.

### Stage 7 · Name, logo and sharing

- **I build:** a setting to switch the app's name and icon (TouchGrass by default, plus the other meme names), and your logo.
- Android only allows switching between names and icons built into the app.

### Later (when you say) · Shizuku and ADB

They work **alongside** the sandbox, not instead of it.

- WaffleBoost-style tweaks: render scale, FPS target, refresh rate, presets, and undo when you leave the game.
- Install without pop-ups, and remove permissions or suspend apps with one tap.

## 5. Not in this version

- **Left blank (tick any time):** ad and tracker blocking, SOCKS5, encrypted DNS, connection log, camera off, phone check, presets, crash-proof blocking, PIN lock, meme theme, tips page.
- **No:** freezing 30 seconds after leaving, and registering with Google.

**About sharing with friends:** Google's new developer check starts in January 2027 and will cover APKs installed from files over several months ([Google's announcement](https://developer.android.com/blog/posts/android-developer-verification-2027)). Without registering, you and each friend will need a one-time "advanced flow" with a 24-hour wait. Free registration (up to 50 devices) would avoid that.

**Last resort if Android blocks our sandbox:** Shelter for the sandbox plus TouchGrass inside it. You want one app, so I'd ask you first.

## 6. Checks for every version

- A blocked app has no internet, including after a reboot.
- An allowed app still has internet.
- Sandbox apps cannot see main-side photos or contacts.
- Copied text doesn't reach sandbox apps unless you turn sharing on (from Stage 3).
- Sent photos carry no location data (from Stage 4).

## 7. Open questions

1. **Phone brand, model and Android version?** Needed before Stage 1.
2. **WireGuard:** you wrote "no" and also "I want this coded in my app". I've assumed you want it built in.
3. **Proxy extras:** do you want ad blocking (12), SOCKS5 (14), encrypted DNS (15) or a connection log (16)?

I'll leave out Shelter's "File Shuttle" (sandbox and main side browsing each other's files), because "Send to sandbox" replaces it. Tell me if you want it.
