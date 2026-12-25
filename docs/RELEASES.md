# Putting it on phones, and updating it

The app installs from a web link and gets its own icon. No app store is involved, so updates need no
review and no reinstalling.

## Turn it on, once

1. On GitHub, open **Settings**, then **Pages**. Under "Build and deployment", set **Source** to
   **GitHub Actions**. This makes the app public to anyone with the link.
2. Merge the pull request. When the "publish" check is green, the link appears on that same Pages screen.
3. Open the link on your phone.
   - **Android, in Chrome:** tap **Install**.
   - **iPhone:** tap **Install** and follow the three steps shown.

## Send out an update

Merge a pull request. That is the whole job.

1. GitHub runs every test. If one fails, nothing is published and people keep the working version.
2. The version number goes up by itself. It is at the bottom of the home screen.
3. Phones download the new version in the background. **Update** appears on the home screen, or the new
   version starts the next time the app is fully closed and opened.

Drafts and photos are stored separately from the app, so updates leave them alone.

## If an update is bad

Open its pull request on GitHub, press **Revert**, and merge the new pull request. The previous version
goes out as an update. If the bad version changed `SCHEMA_VERSION`, fix it with a new update instead: the
old app cannot open drafts that the new one has saved.

## Keep the same address

Drafts belong to the web address they were made on. Renaming the repository, or moving to your own
domain, leaves them behind at the old one. Settle the name and address before sharing the link widely, or
build the backup file (step 24) first.

## The Android app (APK)

GitHub makes an APK after every push that changes the app, in about 6 to 7 minutes. It appears under
**Releases** as "seamless 0.1.x". Anyone can download it, as this repository is public.

**Install:** open the release on an Android phone (Android 10 or newer), download the APK and open it. Allow
your browser to install apps if asked. If Play Protect warns about an unknown app, choose to install anyway.
The one exception is the first seamless release: it replaced Carousel Studio with a new app id, so it
installs alongside the old app instead of over it. Back up in Carousel Studio, restore in seamless, then
uninstall Carousel Studio. Every seamless release after that installs over seamless as usual.

**Update:** do the same with the newer APK. Android puts it over the old one and keeps every draft. Never
uninstall first. If you do uninstall, tick **Keep app data** when Android offers it.

### What keeps drafts safe

- **The password.** `SIGNING_PASSWORD`, a repository secret, makes the signing key, and Android refuses an
  update signed with another key. Keep the password somewhere safe and never change it. If it is lost, no new
  version can go over an installed one. The key itself is never stored or published.
- **`android/signing-certificate.crt`.** The public half, which is in every APK anyway. Never delete it.
- **The app's id and address.** A unit test fails if either changes, because drafts are kept under them.
- **The version code** always goes up.
- **The update test.** Before publishing, `scripts/android/test-update.mjs` installs the newest published
  version on an emulator, makes a draft with a photo, installs the new version over it, and compares
  everything stored. Then it makes a backup, removes the app, installs it again and restores the backup. If anything differs, nothing is published.

An older version cannot go over a newer one, so fix a bad version with a newer one.

### What it cannot do

It has no internet permission, so it cannot use mobile data or Wi-Fi at all, cannot send photos anywhere,
and cannot tell you about new versions. Look at Releases for those. The build fails if a library's merged
manifest ever adds a network permission, and cleartext (plain HTTP) traffic is refused as well; there is
nothing to fetch anyway, as fonts, templates and stickers are bundled in the app. Drafts made in the
browser do not move into the app by themselves: use **Back up** there, then **Restore** in the app.

## App Store and Play Store, later

The Play Store takes the same Android app, but signs it differently: enrol this key there, or people who
installed an APK cannot update from the store. An iPhone app needs a Mac or a cloud build. Updates there go
through each store's review.
