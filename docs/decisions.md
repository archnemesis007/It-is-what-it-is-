# Area51 decision board

Every idea from [your notes](notes/gemine.txt), plus some new ones. **Nothing is decided until you say so.**

Reply in chat with something like: `ok all, but drop C5, change D3 to: ...`

**Keep** = build it · **Modify** = build it a different way · **Later** = not in the first version · **Drop** = don't build it

## Board

| ID | Idea | Suggested | Your call |
|---|---|---|---|
| A1 | One combined app (not just Shelter + RethinkDNS) | Keep | ⬜ |
| A2 | Sandbox = Android work profile run by your app | Keep | ⬜ |
| A3 | Shizuku "power mode" | Drop | ⬜ |
| A4 | Start from Shelter's code, write our own small firewall | Modify | ⬜ |
| B1 | Setup wizard that creates the sandbox | Keep | ⬜ |
| B2 | Add apps to the sandbox | Modify | ⬜ |
| B3 | Internet on/off per app | Modify | ⬜ |
| B4 | Freeze / unfreeze apps | Keep | ⬜ |
| B5 | One dashboard: Launch · Internet · Freeze | Keep | ⬜ |
| C1 | Auto-freeze when you leave a game | Modify | ⬜ |
| C2 | Tracker and ad blocker | Later | ⬜ |
| C3 | Auto-remove permissions from games | Modify | ⬜ |
| C4 | Clipboard protection | Modify | ⬜ |
| C5 | Camera off switch for the sandbox | Keep | ⬜ |
| C6 | "Empty room" contacts and photos | Drop | ⬜ |
| C7 | Privacy tips page | Later | ⬜ |
| D1 | "Send to Area51" for work images | Keep | ⬜ |
| D2 | Remove GPS/EXIF data before sending | Keep | ⬜ |
| D3 | Auto-wipe sent images after work | Modify | ⬜ |
| D4 | Android Photo Picker / "Select photos" | Drop | ⬜ |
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

**A1 · One combined app.** Your notes also suggest just pairing Shelter and RethinkDNS. Those two are a good free test of your phone (Phase 0 in the [outline](outline.md)), and building your own app is still worth it for one screen and automatic rules.

**A2 · Work profile sandbox.** ⚠️ Games inside can't see your personal photos, contacts or files. Catches: a phone allows only **one** work profile (an office profile or some "dual apps" features conflict), and Google Play Protect may block a brand-new app from creating one. We test that first.

**A3 · Shizuku.** ⚠️ It has to be restarted after every reboot (auto-start exists on Android 13+, but is unreliable for some people). On its own it does **not** hide your files. The sandbox can do most of what you wanted it for without it.

**A4 · Starting code.** Shelter (about 5,000 lines) already creates the profile, freezes apps and moves files across. NetGuard is bigger and we don't need it (see B3). Catch: Shelter is GPL-3.0, so if you share your app, its source code must be open too.

### B. Core

**B1 · Setup wizard.** ✅ Standard Android setup. It should also have a clean "remove sandbox" button.

**B2 · Add apps.** ⚠️ Make the Play Store *inside* the sandbox the main way. APK install works, with Android's normal confirm screen. Copying an app from your main side is extra: it can fail on some phones (Shelter says it does not work on Xiaomi/MIUI).

**B3 · Internet on/off.** ✅ The firewall runs *inside* the sandbox. Change from the notes: send **only blocked apps** into the local VPN and throw their traffic away. No packet-forwarding code, so fewer bugs and less battery; allowed apps use the internet normally. Optional "strict mode" also blocks Google Play services and Download Manager, which can carry data for a blocked game.

**B4 · Freeze.** ✅ Shelter already does this.

**B5 · Dashboard.** ✅ This is mostly screen design.

### C. Privacy extras

**C1 · Auto-freeze.** ⚠️ Modify: freeze when the screen locks, plus a "Done playing" button. Do **not** use an Accessibility service to detect leaving a game: in India, Play Protect blocks APKs that declare one when installed from a browser or file manager.

**C2 · Tracker blocker.** ⚠️ With the simple firewall in B3, allowed apps skip our VPN, so filtering them needs a much bigger engine. For now: set Android's Private DNS to `dns.adguard-dns.com` (no code, affects the whole phone).

**C3 · Permissions.** ✅ No Shizuku needed: the sandbox owner can deny permissions itself. Games: deny location, contacts, mic, camera, phone and so on. Work apps: ask as normal.

**C4 · Clipboard.** ❌ The notes' "wipe it in the background" idea won't work as written. Modify: one setting stops your main side's clipboard from ever reaching the sandbox. Sending images (D1) still works.

**C5 · Camera off.** ✅ Affects only the sandbox. Off by default, because work apps may need the camera.

**C6 · Empty contacts and photos.** ✅ A new sandbox is already empty. Nothing to build.

**C7 · Tips page.** Delete advertising ID, per-app data toggle, Private Space, second user (from the first part of your notes).

*Not possible in a normal app, so not listed: hardened memory, motion-sensor kill switch, fake hardware IDs, folder-by-folder storage scopes.*

### D. Work images

**D1 · Send to Area51.** ✅ Share photos from your gallery into a sandbox inbox. Note: any sandbox app with photo permission can see that inbox, so C3 should keep games out.

**D2 · Strip metadata.** ✅ Remove GPS, camera and time data, and rename the file (names often contain dates).

**D3 · Auto-wipe.** ⚠️ Modify: an "Exit & wipe" button, plus wipe on screen lock. It only deletes *our* copies, not copies the work app saved itself.

**D4 · Photo Picker.** ✅ Already built into Android. Mention it in the tips page instead.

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
