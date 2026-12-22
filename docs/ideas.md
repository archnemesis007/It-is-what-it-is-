# My ideas: pick what you want

Everything from [your Gemini notes](notes/gemine.txt), plus a few extras from me.

**How to mark:** type inside the box.

- `[x]` = yes, I want it
- `[n]` = no, don't do it
- `[ ]` = not sure yet

Write any note at the end of a line. The boxes already filled are what you told me before, so change them if I got one wrong.

## 1. The app

- [x] **1.** One app with everything: sandbox + internet control (like Shelter, with more inside)
- [x] **2.** Start from Shelter's code
- [ ] **3.** One home screen listing sandbox apps, with Launch · Internet on/off · Freeze buttons

## 2. Sandbox (keep games away from your stuff)

- [x] **4.** Separate sandbox (work profile) that the app sets up: games can't see your photos, files, contacts or other apps *(Shelter has this)*
- [x] **5.** Play Store inside the sandbox *(Shelter has this)*
- [x] **6.** Copy an app or install an APK into the sandbox *(Shelter has this; copying can fail on Xiaomi)*
- [x] **7.** Freeze apps so they can't run in the background *(Shelter has this)*
- [x] **8.** Freeze games when the screen locks
- [n] **9.** Freeze a game 30 seconds after you leave it *(you chose screen lock instead)*

## 3. Internet (firewall and proxy, like RethinkDNS)

- [x] **10.** Turn internet off for each app (Wi-Fi and mobile data), no root
- [x] **11.** Connection proxy like RethinkDNS, using its engine *(tick the parts you want below)*
- [ ] **12.** Block ads and trackers (lists like StevenBlack, GoodbyeAds), even when a game is online
- [ ] **13.** Use your own WireGuard VPN inside the app
- [ ] **14.** Use a SOCKS5 proxy
- [ ] **15.** Encrypted DNS (your network can't see which site names apps look up)
- [ ] **16.** Log of which apps tried to connect

## 4. Permissions and privacy

- [ ] **17.** Choose what each game can use: contacts, location, camera, mic, nearby devices, photos
- [ ] **18.** Automatically remove a new game's permissions (phone info, location, Bluetooth, notifications) before you first open it
- [x] **19.** Text you copy (passwords, OTPs) can't reach the sandbox *(so you can't paste into it either. Replaces the notes' "clear clipboard after 30–60 s": apps in the background can't tell when you copy)*
- [ ] **20.** Camera off for every app in the sandbox at once
- [ ] **21.** "Empty room": no contacts and no photos in the sandbox *(a new sandbox already starts like this; we could add a screen that shows it)*

## 5. Work photos

- [ ] **22.** "Send to sandbox": share a few photos from your gallery, and only those go in
- [ ] **23.** Remove location, camera model and time from photos before sending
- [ ] **24.** Delete sent photos after work (an "Exit & wipe" button, a timer, or on screen lock)
- [ ] **25.** An "Add photos" button using Android's Photo Picker (the app sees only what you pick)

## 6. Shizuku / ADB power features

- [n] **26.** Install and uninstall apps without popups *(not now, add later)*
- [n] **27.** Remove permissions and suspend apps with one tap *(not now, add later)*
- [n] **28.** Use Shizuku instead of a sandbox *(not now; without a sandbox, games can still see your files)*

## 7. Name (pick one)

- [ ] **29.** Area51 *(your repo description uses it)*
- [ ] **30.** BonkJail (Cheems "BONK, go to jail", with a bat icon)
- [ ] **31.** TouchGrass
- [ ] **32.** NoWiFi4U
- [ ] **33.** GigaChadWall / ChadBox
- [ ] **34.** SusBox
- [ ] **35.** ShrekSwamp
- [ ] **36.** PepeVault

## 8. Extra ideas from me (not in your notes)

- [ ] **37.** Check first whether your phone can make a sandbox
- [ ] **38.** One-tap presets: Offline game / Online game / Work app
- [ ] **39.** Blocked apps stay offline even if the firewall crashes
- [ ] **40.** "10-minute internet" pass, e.g. for a game downloading levels
- [ ] **41.** PIN or fingerprint lock on the app
- [ ] **42.** Area 51 theme (and meme sounds)
- [ ] **43.** A tips page in the app for the phone settings listed below
- [ ] **44.** GitHub builds the APK for you to download
- [ ] **45.** Register the app with Google (new app verification rule from 2027)

## My own ideas (add here)

- …

## Don't do these (write anything you don't want)

- …

## Questions (answer after the arrow)

- Phone brand, model and Android version? →
- Do you use any VPN app now? →
- Is the app just for you, or will you share it? →
- Shelter's "File Shuttle" lets apps browse files on both sides. Keep or remove? →

---

## Nothing to tick

### Can't be done by a normal app

- **Hardened memory** (hardened_malloc): needs a custom ROM.
- **Turning off motion sensors** for other apps: Android doesn't allow it.
- **Fake IMEI, MAC or Android ID** for each app: needs root.
- **Folder-by-folder storage access** (GrapheneOS Storage Scopes): not possible. The sandbox walls off all your storage instead.

### Tips from your notes that need no app

Menu names vary by phone.

- Block data or Wi-Fi per app: Settings → Apps → the game → Mobile data & Wi-Fi (some phones, like Xiaomi, OnePlus or Vivo)
- Delete your advertising ID: Settings → Privacy → Ads
- Private Space (Android 15+): Settings → Security & privacy → Private space
- Samsung phones: Secure Folder
- A second "Gaming" user with no accounts: Settings → System → Multiple users
- When a permission popup appears, choose "Select photos and videos" (Android 14+)
- GrapheneOS, if you ever get a Pixel
- Use Shelter (or Insular) + RethinkDNS (or NetGuard) together, without building anything
