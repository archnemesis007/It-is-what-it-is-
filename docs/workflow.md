# Area51 workflow

How the app will work, and how we'll build it step by step. **No code has been written yet.**

Choices come from the [decision board](decisions.md). Where you haven't answered, this follows my suggestion.

## 1. How the app works

### Everyday use

```
Install Area51
      ↓
Set up the sandbox (one time)
      ↓
Add apps: sandbox Play Store or APK
      ↓
Pick a preset: Offline game / Online game / Work
      ↓
Open apps from Area51
      ↓
Screen locks → games freeze
```

### Internet (once Stage 5 is done)

```
A sandbox app tries to connect
      ↓
Area51 checks that app's rule
      ├─ Blocked → dropped
      ├─ Allowed → ads/trackers filtered → internet
      └─ Proxy   → WireGuard or SOCKS5 → internet
```

### Work images

```
Share from gallery, or tap "Add photos"
      ↓
Area51 removes location data and renames
      ↓
Sandbox inbox → your work app uses it
      ↓
"Exit & wipe" or screen lock → deleted
```

### Where each part runs

```
Your phone
├── Main side (your normal apps and photos)
│     └── Area51: home screen + "Send to Area51"
│
└── Sandbox (Android work profile)
      ├── Area51: freeze, permissions, clipboard wall
      ├── Area51 firewall and proxy
      └── Your games and work apps
```

## 2. Where the code comes from

| Part | Source | Licence |
|---|---|---|
| Sandbox, adding apps, freezing | [Shelter](https://github.com/PeterCxy/Shelter) source, about 5,000 lines | GPL-3.0 |
| Connection proxy engine | [firestack](https://github.com/celzero/firestack), RethinkDNS's engine, added as a library | MPL-2.0 |
| Proxy screens and settings | Our own, using [RethinkDNS](https://github.com/celzero/rethink-app) as the example | Apache-2.0 |

- We **don't** copy all of RethinkDNS. It is about 179,000 lines, too big to merge and maintain.
- firestack's API is undocumented and can change, so we lock one version.
- We **don't** copy RethinkDNS's Accessibility service, because Play Protect in India blocks such APKs.
- Because of Shelter, Area51 is GPL-3.0. If you share the app, you share the code too (this public repo does that).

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
I fix it → repeat until the checks pass
      ↓
It gets merged into main
```

## 4. Build stages

### Stage 0 · Test your phone (you, no code)

1. Install Shelter from F-Droid and create the sandbox.
2. Inside it, get one game and RethinkDNS from the Play Store (clone the Play Store in Shelter first if it is missing).
3. In RethinkDNS, block the game, then turn on an ad blocklist.
4. Afterwards, remove Shelter's sandbox. A phone allows only one.

**Done when:** you've told me your phone model, Android version and what worked.

### Stage 1 · Area51 = Shelter under our name (B1, B2, B4, E1, N8)

- **I build:** Shelter's code renamed to Area51, a GitHub build and a signing key.
- **You check:** it installs, creates the sandbox, adds an app and freezes it.

**Done when:** it works like Shelter. This is also the Play Protect test.

### Stage 2 · Internet switch (B3, B5, N3, N4)

- **I build:** a simple firewall, an on/off switch per app on the home screen, fail-safe blocking and the 10-minute pass.
- **You check:** a blocked game is offline on Wi-Fi and mobile data, also after a reboot. Other apps still work.

### Stage 3 · Privacy rules (C1, C3–C6, N1, N2)

- **I build:** presets, permission blocking, clipboard wall, camera switch, freeze on screen lock, empty-room screen and compatibility check.
- **You check:** games have no permissions, copied text can't be pasted inside, and locking the screen freezes games.

### Stage 4 · Work images (D1–D4)

- **I build:** "Send to Area51", "Add photos", location removal and wipe.
- **You check:** a sent photo arrives without location data, and wipe removes it.

### Stage 5 · RethinkDNS-style proxy (B6, C2, N5)

The biggest stage, done in four steps with a test after each:

1. Add the engine. Internet works as before.
2. Move blocking into the engine and add the connection log.
3. Add encrypted DNS and ad/tracker blocklists.
4. Add WireGuard and SOCKS5 proxies.

### Stage 6 · Polish and release (N6, N7, N9)

App lock, Area 51 theme, Google registration and a backup of the signing key.

### Later (when you say)

Shizuku and ADB features, and the privacy tips page (C7).

### Backup plan if Stage 1 is blocked

Keep Shelter for the sandbox and install Area51 inside it, for internet rules and work images only. Permission blocking, fail-safe blocking, the clipboard wall and the camera switch would be lost.

## 5. Checks for every version

- A blocked app has no internet, including after a reboot.
- An allowed app still has internet.
- Sandbox apps cannot see main-side photos or contacts.
- Text copied on the main side cannot be pasted in the sandbox (from Stage 3).
- Sent images carry no location data (from Stage 4).

## 6. Questions before Stage 1

1. Which phone (brand and model) and Android version?
2. Which proxy features matter most: ad blocking, WireGuard or SOCKS5?
3. Shelter's "File Shuttle" lets apps browse files across both sides. Remove it? (I suggest yes. "Send to Area51" is safer.)
4. Is the app just for you, or will you share it?
