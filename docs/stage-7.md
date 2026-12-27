# Stage 7: name and icon

The workflow's Stage 7 row is "a setting to switch the app's name and icon (TouchGrass by default, plus the other meme names), and your logo — Android only allows switching between names and icons built into the app."

## What is built

**Settings → Appearance → Name and icon** offers eight entries, all backed by the names in `docs/ideas.md`:

| Shown as | Id | Icon |
|---|---|---|
| TouchGrass (default) | `touchgrass` | the app's own launcher icon |
| Area 51 | `area51` | saucer in a dark sky |
| BonkJail | `bonkjail` | bone on a cheems-brown badge |
| NoWiFi4U | `nowifi` | wifi arcs with a red slash |
| ChadBox | `chadbox` | squared jaw |
| SusBox | `susbox` | the "sus" exclamation |
| ShrekSwamp | `shrekswamp` | swamp ears |
| PepeVault | `pepevault` | frog face |

- **How Android allows this.** An app cannot rename itself at runtime, so each name/icon pair is an `<activity-alias>` declared in the manifest, all pointing at `MainActivity`. `MainActivity` no longer has a launcher entry of its own — the home screen shows whichever alias is enabled. Switching enables the chosen alias **first** and then disables the others, so the launcher never sees zero entries; a missing or locked-down alias is caught and logged instead of taking the app down.
- **The choice sticks.** It is stored in `PREF_APP_DISGUISE`, synced to the sandbox so both installed apps wear the same name and icon (otherwise the work-profile copy is the odd one out), and re-applied at process start — an update restores the manifest's default alias, and without that re-apply the user's choice would silently revert.
- **What cannot change, honestly.** Android's *app info* screen, the Settings → Apps list, notification texts and the name shown inside the app all keep using `android:label` from `<application>`, which is not changeable at runtime. The switcher changes the **launcher** name and icon — exactly what YouTube Morphe-style apps do. The settings row says so: "The name inside the app and in Android's app info stays TouchGrass."
- **The icons are placeholders.** They are hand-written vector drawables, schematic rather than real artwork, because the logo is still to come from you. When it arrives, replacing a file in `res/drawable/` (or adding one more alias) is all it takes — no code changes.

## One upgrade note

Because `MainActivity` lost its launcher intent-filter, the first install of this version changes which component the launcher points at. Android normally re-reads it during the update; on a phone where the old shortcut lingers, removing and re-adding the icon, or a reboot, fixes it. Nothing else about the app changes, and no data is affected.

## Device checks

1. Fresh start shows **TouchGrass** with the grass icon; the settings row reads "Now shown as TouchGrass".
2. Pick **BunkJail** (or any name): the home screen icon and name change to it within a few seconds, and the settings row matches. Tapping the new icon opens TouchGrass.
3. Pick another one after that: the previous name disappears from the home screen — only one entry is ever present, never two.
4. Switch back to TouchGrass: the original name and icon return.
5. Kill the app and open it again: the chosen name is still there (it is not just an in-memory flag).
6. Install an update over the top: after opening the app once, the chosen name is still in force.
7. Open the work-profile app list: the sandbox copy shows the same name and icon as the main app.
8. Android Settings → Apps still lists it by its base name, with the note in the settings row explaining why.
