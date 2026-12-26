# Stage 5: game mode

Stage 5 source is present on `arena/05725380-it-is-what-it-is`. This is an implementation record, **not a compilation or device-validation result**; earlier stages also remain device-unvalidated.

## What is implemented in source

- **The slide-out panel (no ADB):** `GameModeDrawerService` runs in the main profile and draws a small draggable handle over the sandbox game with an overlay window (the user grants **Display over other apps** once). Tapping it opens the panel: Freeze others, Internet of the game, Do not disturb, Boost, Exit & undo all. It opens automatically when a game or Auto Freeze app is launched from TouchGrass (setting under **Privacy**, on by default) or via the app context menu's **Game mode**.
- **Sandbox boost (WaffleBoost idea, owner-API adapted):** entering game mode hides every installed sandbox app except the running game (`setApplicationHidden`), blocks their internet through the existing drop-only VPN, and pauses background master sync. **Everything changed is recorded** and exactly reverted on exit — the previous frozen/internet/sync state is restored, nothing else. Shizuku/ADB stays out, as agreed.
- **Main-profile boosts:** Do not disturb through Android's policy access (granted per toggle, previous filter restored), and a refresh-rate boost that writes the device's highest supported rate to the OEM `peak_refresh_rate`/`user_refresh_rate` settings when **Modify system settings** is granted and the keys exist; unsupported devices are told instead of failing silently.
- **Auto-undo:** the screen turning off always undoes everything and closes the panel; Exit and service teardown undo too. The screen-lock freezer explicitly skips the active game so Auto freeze can never hide a game that game mode is keeping visible.
- **Screen time** stays documentation-only (see [screen-time.md](screen-time.md)); no counters or reminders are implemented in this stage.

## Android limits and cautions

- The overlay is drawn by the main profile over the shared display; whether every OEM shows parent-profile overlays above work-profile apps **must be confirmed on the phone**. If an OEM blocks it, the panel still works but only from within TouchGrass's own screens.
- The refresh-rate keys are OEM conventions (Motorola, OnePlus and others honour them); Android offers no public per-app FPS API without ADB, so unsupported devices get a clear message.
- Hiding the launcher while game mode is active means the sandbox launcher is frozen too; Exit restores it. Launching a frozen app shows the normal launch-failure toast.
- DND and the refresh-rate boost affect the whole phone, not just the sandbox; they revert on exit.
- If the system kills the drawer service without a teardown call, the sandbox state remains until the next enter/exit or the next undo (which happens on the next launch's auto-open); the sandbox record makes that revert exact.

## Device checks (when the build is on the phone)

1. Launch a marked game from TouchGrass → the drawer handle appears over the game; the panel opens.
2. **Boost** → other sandbox apps freeze and go offline, sync pauses, DND engages, refresh rate rises where the device supports it.
3. Play the game → other sandbox apps cannot start; the game keeps running; the current game is not frozen by screen lock while game mode is active.
4. **Exit & undo all** → the other apps reappear, their internet returns to its previous state, sync resumes, DND restores, refresh rate returns.
5. Lock the screen while game mode is active → everything reverts automatically.
6. Tap DND without the policy access granted → Android's grant screen opens; after granting, the toggle works.
7. Turn the auto-open setting off → launching a game no longer opens the drawer; the context-menu **Game mode** entry still opens it manually.
