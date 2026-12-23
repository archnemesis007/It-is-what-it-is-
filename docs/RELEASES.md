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

## App Store and Play Store, later

Step 25 wraps this same app, so nothing is built twice. The store versions add saving straight to the
gallery. Their updates go through each store's review.
