# Stage 3: privacy controls

Stage 3 source is present on `arena/05725380-it-is-what-it-is`. This is an implementation record, **not a compilation or device-validation result**. Stage 2 also remains unvalidated.

## What is implemented in source

- **Screen-lock freezing:** the sandbox `FreezeService` stays alive while Auto freeze is enabled with a selected scope. The scope setting offers TouchGrass-launched apps, Android-labelled games plus apps marked **Auto Freeze**, or all sandbox apps except TouchGrass. The all-app choice includes Android system apps and can freeze the launcher or Android Settings; unfreeze them from the sandbox app list. **No scope is selected by default**; Auto freeze cannot be enabled until one is chosen, and an unset scope does not batch-freeze apps (including the manual **Batch Freeze** action) or keep this listener running. TouchGrass itself is excluded from the batch. A zero delay calls the freeze operation directly; a nonzero delay keeps the earlier alarm-based option. Unsaved game progress can be lost.
- **Freeze and uninstall failure handling:** every `DevicePolicyManager.setApplicationHidden` call checks its boolean result and catches OEM rejections. The sandbox binder answers install and uninstall callbacks with the existing failure code instead of leaving the main profile waiting, the screen-lock path keeps failed apps queued for a later retry, a rejected unfreeze before launching falls through to the launch-failure toast instead of crashing, and batch freeze reports a partial failure. No rejected call escapes the sandbox binder and crashes the caller; the app list re-reads the true hidden state after each action.
- **New-app permissions:** a package-added receiver and the clone/install completion path attempt to deny requested dangerous runtime permissions through `DevicePolicyManager.setPermissionGrantState`. App updates do not reset those choices. The existing system-app clone path applies the policy as well. Android can reject an operation; failures are logged, and install completion shows a warning directing the user to **Sandbox → Permissions** instead of claiming every permission was denied.
- **Per-app controls:** the sandbox app context menu opens **Permissions**. It lists dangerous runtime permissions and offers Deny, Ask/user control, and Allow. Android can reject an Allow operation, especially for restricted sensor permissions in a managed profile; the UI reports failure instead of claiming success.
- **Clipboard wall:** with sharing off (the default), the profile owner requests `DISALLOW_CROSS_PROFILE_COPY_PASTE` (API 21+) and, on Android 9+, `DISALLOW_SHARE_INTO_MANAGED_PROFILE`. Turning **Share clipboard with sandbox** on clears the restrictions supported by that Android version so Android may synchronize related-profile clips. Empty room reads the actual flags; an OEM rejection is reported as the wall being off. The flags are not a guarantee that both copy directions are blocked on every device.
- **Empty room:** the dashboard shows profile separation, clipboard-wall state, whether the sandbox primary clip contains data (without showing it), and main-side contact-search state. Clear is enabled only when all wall restrictions supported by that Android version are confirmed. It clears the sandbox primary clip and attempts to restore the main-profile clip while import is blocked. It does not wipe app data, contacts, photos, or other apps' storage.
- **Marked apps:** the main app list mirrors Auto Freeze marks into sandbox storage through `SandboxService`, so the screen-lock service can use them after a restart.
- **Settings synchronization:** after the sandbox binder connects, and after each main-profile settings change, TouchGrass sends one complete settings snapshot. A missing scope removes a stale sandbox scope instead of choosing a fallback. An older enabled-without-scope state remains a waiting state, but `FreezeService` stays stopped until a scope exists; selecting one can then activate it. The scope dropdown keeps its transient null value out of preference storage.

## Android limits and privacy cautions

- Only dangerous runtime permissions can be managed by this API. Install-time permissions such as internet access remain; a new app is not literally permission-free. Android can also lock other permissions in the same permission group when one is changed; review related permissions after editing.
- Android's game category is supplied by the app developer and is not a complete game detector. Use the **Auto Freeze** mark for apps that need it.
- Clipboard restrictions depend on Android and OEM work-profile behavior. `DISALLOW_CROSS_PROFILE_COPY_PASTE` does not itself block both directions, and `DISALLOW_SHARE_INTO_MANAGED_PROFILE` is profile-owner-only and may be incompletely supported on Samsung devices. Some devices do not fully support blocking personal-to-work clipboard import. A BYOD profile owner cannot set the parent profile's `DISALLOW_CROSS_PROFILE_COPY_PASTE` restriction through `getParentProfileInstance`; therefore, a pre-existing sandbox clip can remain until Empty room clears it. No Accessibility service, root, or keyboard modification is added.
- Clearing a primary clip is not the same as clearing a keyboard's clipboard history or an app's private paste buffer. The required keyboard test must be performed on the phone. On API 24–27, Empty room replaces the sandbox clip with an empty text value because Android's `clearPrimaryClip()` API is only available from API 28.
- The Empty room clear action attempts to preserve the main clip, but cross-profile clipboard side effects remain a device-test item. Do not use it as a guarantee of data erasure.
- Updates remain manual: **Settings → Check for updates** opens GitHub Releases. TouchGrass does not download or install update APKs itself.

## Validation status

- Java syntax parsing, XML parsing, local string/id reference checks, Python compilation, shell syntax, and `git diff --check` are static checks only. Targeted `javac` checks against an Android 35 jar with temporary stubs are not an APK build.
- **Not run:** full Android/Gradle compilation. This environment still lacks a complete JDK, Android SDK/build-tools, and Gradle distribution.
- **Not run:** emulator or real-phone screen-lock, permission, clipboard, keyboard, or work-profile tests.
- Stage 2 VPN, alarm, reboot, and real-phone checks also remain unrun.

## Phone/emulator checklist

Use a disposable test game and a test text value, not a banking app or important unsaved data.

1. Build and install the candidate APK through the normal signed-release process. Confirm that the sandbox and cloned apps remain installed.
2. Open **Settings → Freeze on screen lock** and choose a scope before enabling **Auto freeze**. Confirm that enabling Auto freeze and the manual **Batch Freeze** action are blocked while no scope is chosen. Set **Auto freeze delay** to **0 min**, then test each of the three scopes in turn.
3. Open a game labelled by Android as a game. Lock the screen. Confirm that it closes/freezes immediately and that unsaved-progress risk is understood. Repeat with a non-game marked **Auto Freeze** and with all-app scope. Confirm TouchGrass remains usable. In all-app scope, record whether the launcher and Android Settings freeze and unfreeze them through the sandbox app list.
4. Install or clone a new test app. Before opening it, open **Sandbox → app → Permissions** and confirm its dangerous runtime permissions are denied. Check location, camera, microphone, contacts, and notifications where the test app requests them. Confirm that install-time internet access remains and is described accurately. If the new-app warning appears, record the failed permission and review it here rather than treating installation as proof of denial.
5. Use **Permissions → Change** to test Deny, Ask/user control, and Allow. Confirm that Android restrictions or failures are reported and that Ask does not silently revoke an existing grant.
6. With **Share clipboard with sandbox** off, copy a unique text value in the main profile. Open a sandbox text field and try long-press paste. Confirm that the value is not pasted and that Empty room reports the wall state accurately. Also copy a value inside the sandbox first, turn the wall on, and verify whether that older clip remains pastable; Empty room's Clear action should empty it.
7. Copy text inside the sandbox and try to paste it in the main profile. Confirm the reverse direction is also blocked while the wall is on.
8. Use **Settings → Empty room → Clear sandbox clipboard**. Confirm that the sandbox primary clip is empty, the main clip is preserved when the wall is enforced, and no clipboard text is displayed by TouchGrass.
9. Turn **Share clipboard with sandbox** on. Copy main-side text and confirm whether Android synchronizes it into the sandbox. Turn it off again and confirm the wall returns. Empty room should disable sandbox-only clearing while sharing is on.
10. Test the keyboard's own clipboard list in a sandbox text field. Confirm which entries still paste and record the keyboard app and Android version. Do not claim this passes from the primary-clip test alone.
11. Reboot and repeat the screen-lock and clipboard-wall checks. Confirm that Auto freeze and the policy are reapplied.
12. Check **Settings → Check for updates → Open release page**. Download and install the APK yourself, then confirm that the sandbox, apps, settings, and frozen state remain intact.

Record the phone/model, Android version, keyboard app, each result, and any logcat errors. Do not mark Stage 3 complete until compilation and the relevant device checks pass.
