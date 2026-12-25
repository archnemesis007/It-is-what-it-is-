# Stage 2: sandbox internet and freeze controls

Stage 2 was approved for implementation on `arena/05725380-it-is-what-it-is`. This is an implementation record, not a pass result.

## What is implemented in source

- The Sandbox app list has internet and freeze icon buttons, with the same operations in the app context menu.
- Internet policy is stored in the work profile. The personal profile talks to the work-profile `SandboxService`; it does not store or enforce the sandbox VPN policy itself.
- `InternetVpnService` is a local, drop-only `VpnService`. Selected blocked apps are placed on the tunnel and their packets are discarded. Unlisted apps use normal networking; no external VPN server is used.
- The first new block requests Android's VPN consent through the existing signed cross-profile activity flow. Denied or unavailable consent returns an error instead of saving a false success.
- A 10-minute pass temporarily removes one blocked app from the VPN's selected list. Its absolute deadline is persisted, and alarms are rescheduled on refresh and boot. On Android 12+, the pass dialog can open the sandbox's **Alarms & reminders** settings for precise expiry; choosing the fallback keeps the pass but Android may deliver it late. The deadline is still reconciled when the app or VPN refreshes.
- While a pass is the only active policy, the VPN keeps a placeholder tunnel for TouchGrass itself so always-on mode and reboot expiry can continue; other apps still bypass it.
- Boot, package-change, and TouchGrass package-replacement receivers refresh policy only when running in the profile-owning sandbox. The VPN service also refuses to start in the personal profile.
- Always-on VPN is requested with lockdown off. This is not a fail-closed guarantee: Android can permit direct traffic while the tunnel is disconnected, and another VPN in the same profile can conflict with it.

The existing sandbox cloning/install flow, work profile, and manual GitHub Releases handoff are unchanged. Updates remain manual: **Settings → Check for updates** opens the release page; TouchGrass does not download or install its own APK.

**Install storage hygiene:** a killed install used to leak its staged `PackageInstaller` session (holding the whole APK) and the badging copy in the cache. Sessions are now tracked and abandoned when staging fails or the process dies (a sweep runs at process start and before each install), and the badging copy is swept when stale. The progress dialog now closes and its session callback unregisters on every completion path.

## Validation status

- Changed Java sources pass a Java syntax parse; XML resources, resource/manifest references, Python compilation, shell syntax, and `git diff --check` pass.
- **Not run:** Android/Gradle compilation. This environment has no JDK, Android SDK, `adb`, or Gradle installation.
- **Not run:** emulator VPN consent, packet dropping, alarm expiry, or reboot tests.
- **Not run:** real-phone work-profile VPN compatibility, consent, reboot persistence, or behavior while another VPN is active.

## Phone/emulator checklist

Use a test app, not a banking app or an app with important unsaved data.

1. Build and install the candidate APK using the normal signed-release process. Confirm that the work profile and cloned apps remain installed.
2. Open **Sandbox**. Confirm that each row has internet and freeze icons and that frozen rows still show the frozen state.
3. Turn internet off for the test app. Accept Android's VPN consent prompt. Confirm that the icon changes to internet-off and that the VPN notification appears.
4. On Wi-Fi and mobile data, confirm that the test app cannot load a site or complete a network request. Confirm that an unblocked sandbox app and a personal-profile app still have internet.
5. Use **Allow internet for 10 minutes**. Confirm that the test app works during the pass and that other blocked apps remain offline.
6. Wait for the deadline. Confirm that the test app is blocked again. If exact-alarm access was not granted, record any delay rather than treating the fallback as precise. Test both **Allow precise expiry** and **Use fallback** in the pass dialog.
7. Reboot before the pass expires. Confirm that the deadline is still honored and that blocked apps are blocked again after the pass.
8. Reboot with blocked apps and no active pass. Confirm that Android restores the always-on VPN and that blocking returns after the tunnel reconnects.
9. Revoke VPN consent or stop the VPN from Android settings. Confirm that TouchGrass reports the failure and does not claim that blocking is guaranteed.
10. Install another VPN in the sandbox profile. Confirm the one-VPN-per-profile conflict is understood; do not expect both VPNs to run simultaneously.
11. Check that freezing still works independently and that cloning/installing an app still preserves the existing sandbox behavior.
12. Check the manual update screen: **Settings → Check for updates → Open release page**. Download and install the APK yourself, then confirm that the sandbox and frozen state remain intact.

Record the Android version, phone/model, Wi-Fi/mobile-data result, consent result, pass timing, reboot result, and any logcat errors. Do not mark Stage 2 complete until the relevant checks pass.
