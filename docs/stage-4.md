# Stage 4: work photos

Stage 4 source is present on `arena/05725380-it-is-what-it-is`. This is an implementation record, **not a compilation or device-validation result**; stages 1–3 also remain device-unvalidated.

## What is implemented in source

- **Send to sandbox:** the gallery's Share sheet can send one or more images to TouchGrass (`SendPhotosActivity`, `ACTION_SEND`/`ACTION_SEND_MULTIPLE`, `image/*`). It binds the sandbox service through the existing cross-profile handshake and forwards each image over the same `UriForwardProxy` fd mechanism the APK installer uses. Nothing is displayed, and nothing is stored on the main side.
- **Add photos (Photo Picker):** the main window's menu has **Add photos to sandbox**, using Android's Photo Picker (`PickMultipleVisualMedia`, up to 10 images) with a SAF fallback. TouchGrass only sees the picked images.
- **Metadata removal:** before a photo is published inside the sandbox, its EXIF is scrubbed: GPS coordinates and timestamps, camera make/model/serial, lens identifiers, capture times, and the image description. Pixels are never re-encoded, so quality is unchanged. Formats without EXIF (or damaged EXIF) are copied as they are, and `DATE_TAKEN` is deliberately not set when storing.
- **Inbox:** photos land in the sandbox only — `Pictures/TouchGrass` in the work profile's MediaStore on Android 10+, visible to sandbox gallery apps but not to the personal side. On Android 9 and below they go to TouchGrass's own private pictures folder instead (the work profile's shared storage model differs; this limitation needs a device check on old Android).
- **Exit & wipe:** the main window's menu has **Exit & wipe photos**, with a confirmation. It deletes only photos TouchGrass sent (tracked per photo), reports the count, and keeps any entry that failed to delete for the next wipe.
- **Wipe on screen lock:** the sandbox service listens for screen-off and, by default, wipes the inbox automatically. **Settings → Privacy → Wipe work photos on screen lock** turns this off (the setting syncs to the sandbox with the existing snapshot mechanism).
- **Failures:** every path reports instead of lying — a rejected receive answers with a failure code, the share/pick UI toasts how many arrived, and the wipe reports counts or failure.

## Android limits and cautions

- EXIF removal covers JPEG/PNG/WebP/HEIF metadata that Android's ExifInterface can parse. A screenshot or a PNG has no GPS anyway; exotic metadata outside EXIF (XMP sidecars, embedded in unsupported containers) is not stripped.
- On Android 10+ the sandbox MediaStore row belongs to TouchGrass, so wiping needs no user confirmation per photo; gallery deletion of these rows from inside other sandbox apps follows Android's own rules.
- The share sheet offers TouchGrass in the sandbox as well; receiving into the sandbox from the sandbox is a no-op by design.
- Wipe-on-screen-lock deletes photos even if the user forgot to "exit"; that is the promised privacy default, and the setting exists for people who want to keep photos longer.

## Device checks (when the build is on the phone)

1. Share two photos from the main gallery with TouchGrass → both arrive in the sandbox `Pictures/TouchGrass`, and the toast counts 2.
2. Open a received photo's details in the sandbox gallery → no location, no camera model, no capture time.
3. **Add photos to sandbox** → the Photo Picker opens; only picked images cross over; the personal side never grants folder access.
4. **Exit & wipe** → confirm; the photos disappear from the sandbox gallery; a second wipe reports the inbox was empty.
5. With wipe-on-lock on (default): send a photo, lock the screen, unlock → photo is gone. Turn the setting off → photo survives the lock.
6. Turn work mode off, then share a photo → a toast explains the sandbox is unavailable; nothing crashes.
7. On an Android 9 or older device (if tested): photos land in TouchGrass's private folder; confirm the placement and the wipe still work.
