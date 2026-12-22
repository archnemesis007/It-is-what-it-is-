# App outline (draft)

This assumes the suggested choices on the [decision board](decisions.md). It will change after you decide.

**Area51:** a sandbox on your phone for shady offline games and for work images. Separate space, internet off per app, none of your personal stuff inside.

## How it fits together

```
Your phone
├── Main side (your normal apps and photos)
│     └── Area51: dashboard + "Send to Area51" share button
│
└── Sandbox (Android work profile)
      ├── Area51: freeze, permissions, clipboard wall, camera switch
      ├── Area51 firewall: local VPN that swallows blocked apps' traffic
      └── Your games and work apps
```

## Screens

1. **Setup:** compatibility check, then create the sandbox
2. **Home:** sandboxed apps, each with Launch · Internet · Freeze
3. **App page:** preset, permissions, 10-minute internet pass
4. **Add app:** sandbox Play Store, APK file, copy from main
5. **Inbox:** images you sent in, "Exit & wipe"
6. **Settings:** freeze on lock, camera off, strict mode, tips

## Build order

| Phase | What happens | Done when |
|---|---|---|
| **0. Test your phone** (no code) | Install Shelter from F-Droid, then one game and RethinkDNS from the sandbox's Play Store | A sandbox is created and a game is blocked |
| **1. Tiny prototype** | Smallest possible APK, built by GitHub (N8) | *Our* app creates a sandbox **and** *our* firewall blocks a game |
| **2. Core** | B1–B5, N1–N4 | You can use it daily for games |
| **3. Privacy and work images** | C1, C3–C5, D1–D3 | An image arrives in the sandbox without GPS data |
| **4. Polish and release** | Theme, app lock, log, Google registration | Installs and updates cleanly |

Remove Shelter's sandbox before Phase 1, because only one work profile is allowed.

**Fallback if Play Protect blocks our app in Phase 1:** keep Shelter as the sandbox manager and make Area51 a companion installed inside it (firewall and image inbox). Permission removal, fail-safe blocking, the clipboard wall and the camera switch would be lost.

## Checks before calling a version "working"

- A blocked app has no internet on Wi-Fi or mobile data, including after a reboot.
- An allowed app still has internet.
- Sandbox apps cannot see main-side photos or contacts.
- Text copied on the main side cannot be pasted in the sandbox.
- Sent images carry no location data.

## Questions for you

1. Which phone (brand and model) and Android version?
2. Do you already have a work profile, "dual apps" or a second space?
3. Do you have a computer, or only the phone?
4. Which work apps need the images, and do they need internet?
5. Is the app just for you, or will you share it?
