# Stage 1: put TouchGrass on your phone

This version is [Shelter](https://github.com/PeterCxy/Shelter) under your name, plus updates from GitHub. Do the steps once, in order.

**Steps 1 and 2 are done:** your password works, and versions 0.1.11 and 0.1.11-2 are published. Start at step 3.

## 1. Choose a signing password

Every version of TouchGrass is signed with one key, and only your password opens it.

Make up a password of at least 20 characters, such as a few random words and a number (English letters, numbers and symbols; spaces don't count). Save it in a password manager or a private note. If you lose it, updating will mean removing the sandbox.

## 2. Give GitHub the password

1. In your phone's browser (the GitHub app can't do this), open [the secrets page](https://github.com/archnemesis007/It-is-what-it-is-/settings/secrets/actions).
2. Tap **New repository secret**. Name: `SIGNING_PASSWORD`. Secret: your password. Tap **Add secret**.
3. Open [Actions](https://github.com/archnemesis007/It-is-what-it-is-/actions/workflows/build.yml), tap the newest **Build APK** run, then **Re-run all jobs**. The first build creates the key and saves a locked copy in `signing/`. In about 15 minutes the app appears under [Releases](https://github.com/archnemesis007/It-is-what-it-is-/releases/latest).

## 3. Install it

1. If you made a Shelter sandbox, remove it first: Android Settings, search "work profile", **Remove work profile**. A phone allows only one.
2. On the phone, download [TouchGrass 0.1.11](https://github.com/archnemesis007/It-is-what-it-is-/releases/download/build-30807095/TouchGrass-0.1.11.apk) and open it. It's one version behind on purpose, so you can test updating. Let your browser install apps if asked. If Play Protect warns about an unknown app, tap **More details**, then **Install anyway**.
3. Open TouchGrass, tap **Next** through its screens, and accept Android's work profile screens. Allow notifications. If it offers an update now, tap **Later**.

## 4. Check it

- [ ] Setup finishes and you see the **Main** and **Sandbox** tabs.
- [ ] On **Main**, tap an app, then **Clone into sandbox**. The first time, Android asks you to let TouchGrass install apps: allow it, then tap **Install**.
- [ ] On **Sandbox**, tap that app, then **Freeze**. It disappears from your app list. **Unfreeze and Launch** opens it again.
- [ ] Update: tap **⋮** (top right), **Settings**, **Check for updates**, **Update**. It should find 0.1.11-2. The first time, let TouchGrass install apps.
- [ ] After the update, your sandbox is still there and the frozen app is still frozen.

If TouchGrass ever looks stuck and ignores taps, swipe it away from your recent apps and open it again. If something fails, send me a screenshot and what you tapped. If setup itself fails, your Moto Secure folder may be using the one work profile Android allows.

## For later

Each push of app code to this branch or to `main` builds, tests on an Android emulator and publishes a release. TouchGrass offers it under **Check for updates** (and once a day when you open it, unless you turn that off).
