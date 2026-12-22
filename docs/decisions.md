# Area51 decision board

Every idea from [your notes](notes/gemine.txt), plus some new ones.

✅ = your answer · ⬜ = not answered yet, so the [workflow](workflow.md) follows my suggestion

**Keep** = build it · **Modify** = build it a different way · **Later** = not in the first version · **Drop** = don't build it

## Board

| ID | Idea | Suggested | Your call |
|---|---|---|---|
| A1 | One combined app (not just Shelter + RethinkDNS) | Keep | ✅ Keep |
| A2 | Sandbox = Android work profile run by your app | Keep | ✅ Like Shelter |
| A3 | Shizuku "power mode" | Drop | ✅ Drop for now (ADB too), add later |
| A4 | Start from Shelter's code | Modify | ✅ Yes |
| B1 | Setup wizard that creates the sandbox | Keep | ✅ Like Shelter |
| B2 | Add apps to the sandbox | Modify | ✅ Like Shelter |
| B3 | Internet on/off per app | Modify | ✅ Yes, see B6 |
| B4 | Freeze / unfreeze apps | Keep | ✅ Like Shelter |
| B5 | One dashboard: Launch · Internet · Freeze | Keep | ⬜ |
| B6 | *Yours:* RethinkDNS-style connection proxy | Keep | ✅ Yes |
| C1 | Freeze games when the screen locks | Modify | ✅ Yes |
| C2 | Tracker and ad blocker | Later | ⬜ Comes with B6 |
| C3 | Auto-remove permissions from games | Modify | ⬜ |
| C4 | Stop your clipboard reaching the sandbox | Modify | ✅ Yes |
| C5 | Camera off switch for the sandbox | Keep | ⬜ |
| C6 | "Empty room" contacts and photos | Drop | ✅ Build it |
| C7 | Privacy tips page | Later | ⬜ |
| D1 | "Send to Area51" for work images | Keep | ⬜ |
| D2 | Remove GPS/EXIF data before sending | Keep | ⬜ |
| D3 | Auto-wipe sent images after work | Modify | ⬜ |
| D4 | Android Photo Picker / "Select photos" | Drop | ✅ Build it |
| E1 | App name: **Area51** | Keep | ⬜ |
| N1 | *New:* phone compatibility check | Keep | ⬜ |
| N2 | *New:* one-tap presets (offline game / online game / work app) | Keep | ⬜ |
| N3 | *New:* fail-safe blocking | Keep | ⬜ |
| N4 | *New:* 10-minute internet pass | Keep | ⬜ |
| N5 | *New:* "who tried to phone home" log | Later | ⬜ |
| N6 | *New:* fingerprint/PIN lock on Area51 | Later | ⬜ |
| N7 | *New:* Area 51 theme | Later | ⬜ |
| N8 | *New:* GitHub builds the APK for you | Keep | ⬜ |
| N9 | *New:* register the app with Google | Keep | ⬜ |

## Details

Sources for the technical points are in [fact-check.md](fact-check.md).

### A. Approach

**A1 · One combined app.** You want one app that works like Shelter, with more inside it.

**A2 · Work profile sandbox.** ⚠️ Games inside can't see your personal photos, contacts or files. Catches: a phone allows only **one** work profile (an office profile or some "dual apps" features conflict), and Google Play Protect may block a brand-new app from creating one. Stage 1 tests that.

**A3 · Shizuku and ADB.** Dropped for now, to add later. Without ADB, you install the APK directly on your phone (see N9).

**A4 · Starting code.** Shelter already creates the profile, freezes apps and moves files across. Catch: Shelter is GPL-3.0, so if you share your app, its source code must be open too.

### B. Core

**B1 · Setup wizard.** ✅ Standard Android setup, like Shelter. It should also have a clean "remove sandbox" button.

**B2 · Add apps.** ⚠️ Make the Play Store *inside* the sandbox the main way. APK install works, with Android's normal confirm screen. Copying an app from your main side can fail on some phones (Shelter says it does not work on Xiaomi/MIUI).

**B3 · Internet on/off.** ✅ The firewall runs *inside* the sandbox. First a simple one that drops blocked apps' traffic (Stage 2), then it moves into the proxy engine (Stage 5).

**B4 · Freeze.** ✅ Shelter already does this.

**B5 · Dashboard.** ✅ Mostly screen design.

**B6 · Connection proxy (your request).** Like RethinkDNS: per-app firewall, encrypted DNS, ad/tracker blocklists, WireGuard and SOCKS5. Built on RethinkDNS's engine (firestack), not a copy of the whole app. Stage 5.

### C. Privacy extras

**C1 · Freeze on screen lock.** ✅ Plus a "Done playing" button. No Accessibility service, because Play Protect in India blocks APKs that declare one.

**C2 · Tracker blocker.** Comes with B6. Until then, Android's Private DNS set to `dns.adguard-dns.com` works without code.

**C3 · Permissions.** The sandbox owner can deny permissions itself. Games: deny location, contacts, mic, camera, phone and so on. Work apps: ask as normal.

**C4 · Clipboard.** ✅ One setting stops your main side's clipboard from ever reaching the sandbox. Sending images (D1) still works.

**C5 · Camera off.** Affects only the sandbox. Off by default, because work apps may need the camera.

**C6 · Empty room.** ✅ You want it built. A new sandbox already starts empty, so this becomes a screen showing what sandbox apps can see, with a button to clear the inbox.

**C7 · Tips page.** Delete advertising ID, per-app data toggle, Private Space, second user (from the first part of your notes).

*Not possible in a normal app, so not listed: hardened memory, motion-sensor kill switch, fake hardware IDs, folder-by-folder storage scopes.*

### D. Work images

**D1 · Send to Area51.** Share photos from your gallery into a sandbox inbox. Note: any sandbox app with photo permission can see that inbox, so C3 should keep games out.

**D2 · Strip metadata.** Remove GPS, camera and time data, and rename the file (names often contain dates).

**D3 · Auto-wipe.** An "Exit & wipe" button, plus wipe on screen lock. It only deletes *our* copies, not copies the work app saved itself.

**D4 · Photo Picker.** ✅ You want it built: an "Add photos" button that opens Android's Photo Picker, so Area51 never needs gallery permission.

### E. Name

**E1 · Area51.** Your repo description already uses it. Other ideas from the notes: BonkJail, TouchGrass, NoWiFi4U, GigaChadWall/ChadBox, SusBox, ShrekSwamp, PepeVault. The internal app ID (e.g. `io.github.archnemesis007.area51`) is hard to change after release.

### N. New ideas (not in your notes)

**N1 · Compatibility check.** Tells you up front if your phone can't create the sandbox, and why.

**N2 · Presets.** *Offline game:* no internet, permissions denied, freeze on lock. *Online game:* internet on, permissions denied. *Work app:* internet on, asks for permissions.

**N3 · Fail-safe.** Use Android's "always-on VPN" lock so blocked apps stay offline even if the firewall crashes, and new installs start blocked. Needs testing on your phone.

**N4 · Internet pass.** Some "offline" games download levels on first launch. Allow 10 minutes, then block again automatically.

**N5 · Phone-home log.** Shows how often each blocked game tried to connect.

**N6 · App lock.** So nobody else can turn a game's internet back on.

**N7 · Theme.** Sandboxed apps as "specimens", blocked ones "contained", maybe a meme sound.

**N8 · GitHub build.** GitHub turns the code into an APK you download on your phone. The signing key goes in GitHub's secrets, **never** in this public repo.

**N9 · Google registration.** Google's app verification starts rolling out worldwide in January 2027 and will reach sideloaded APKs in stages. A free "limited distribution" account covers up to 50 devices without government ID.
