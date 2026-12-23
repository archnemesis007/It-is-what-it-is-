# Fact-check of the notes

Checked on 22 December 2026. Android rules change often, so re-check before release.

## Right in the notes

- A work profile keeps sandbox apps away from your personal files and contacts.
- Android runs only one VPN per profile ([Android VPN guide](https://developer.android.com/develop/connectivity/vpn)).
- The Photo Picker and "Select photos" limit what an app can see.
- Shelter, NetGuard and RethinkDNS exist and are open source.

## Wrong or incomplete

| Notes say | What we found | Affects | Source |
|---|---|---|---|
| RethinkDNS/NetGuard can switch off internet for work profile apps | A VPN only covers its own profile, so the firewall must be installed **inside** the sandbox. NetGuard says it is not supported there because Android's VPN often misbehaves in work profiles. | Internet | [Android](https://developer.android.com/develop/connectivity/vpn), [NetGuard](https://github.com/M66B/NetGuard#compatibility) |
| Wrap NetGuard or tun2socks to avoid buggy packet code | Not needed for on/off blocking. Put only blocked apps in the VPN; all others bypass it. **Coding trap:** an *empty* list means *all* apps. | Internet | [Android](https://developer.android.com/develop/connectivity/vpn) |
| Blocking an app's internet cuts it off | Apps can still go through system parts such as Google Play services or Download Manager. | Internet | [NetGuard FAQ 19](https://github.com/M66B/NetGuard/blob/master/FAQ.md#user-content-faq19) |
| Enable Shizuku once | Without root it must be started again after each reboot. Android 13+ auto-start on trusted Wi-Fi exists but is not reliable everywhere. | Shizuku | [How-To Geek](https://www.howtogeek.com/shizuku-lets-apps-do-root-only-tricks-without-rooting-your-phone/), [SammyGuru](https://sammyguru.com/how-to-set-up-shizuku/) |
| With Shizuku, no work profile is needed | Shizuku can run system commands, but it does not give apps separate storage or contacts. | Shizuku | |
| Permission stripping needs Shizuku | The work profile owner can deny permissions itself. (On Android 12+ it cannot *grant* camera, mic or location, but can deny them.) | Permissions | [DevicePolicyManager](https://developer.android.com/reference/android/app/admin/DevicePolicyManager) |
| A background listener can clear the clipboard | Android 10+ stops background apps reading the clipboard. Better: the `DISALLOW_SHARE_INTO_MANAGED_PROFILE` setting (Android 9+) stops main → sandbox copying, while our own explicit share route still works. | Clipboard | [Android clipboard](https://developer.android.com/privacy-and-security/risks/secure-clipboard-handling), [AOSP UserManager](https://github.com/aosp-mirror/platform_frameworks_base/blob/main/core/java/android/os/UserManager.java), [ClipboardService](https://github.com/aosp-mirror/platform_frameworks_base/blob/main/services/core/java/com/android/server/clipboard/ClipboardService.java) |

## Missing from the notes

1. **Play Protect allowlist (biggest risk).** Google blocks unapproved device-manager apps (which includes work profile managers) during business enrolment. It is unclear whether this also hits an app you installed yourself that creates a profile from inside the app. Shelter still worked on a Galaxy S26 Ultra in November 2026. Test with a tiny prototype first. ([Google](https://developers.google.com/android/play-protect/warning-dev-guidance#android-enterprise-dpc-enrollment), [Android Police](https://www.androidpolice.com/setting-androids-work-profile-allowed-me-dump-separate-work-phone-forever/))
2. **India sideloading block.** Play Protect blocks browser/file-manager installs of apps that declare SMS, notification-listener or Accessibility access. TouchGrass should use none of them. ([Google India](https://blog.google/intl/en-in/products/launching-enhanced-fraud-protection-pilot-in-india/))
3. **Developer verification.** Enforced in four countries since September 2026. The worldwide rollout starts January 2027 and reaches sideloaded APKs in stages. Options: register (free limited account, up to 50 devices), install by ADB, or use the "advanced flow". ([Android](https://developer.android.com/developer-verification), [heise](https://www.heise.de/en/news/Starting-January-2027-Google-expands-Android-developer-verification-worldwide-11534186.html))
4. **One work profile per phone,** and some budget "Go edition" phones have none. ([Android Police](https://www.androidpolice.com/setting-androids-work-profile-allowed-me-dump-separate-work-phone-forever/), [F-Droid forum](https://forum.f-droid.org/t/open-source-cloning-dual-apps/32866))
5. **Licences.** Shelter and NetGuard are GPL-3.0; code copied from them keeps that licence. ([Shelter](https://github.com/PeterCxy/Shelter), [NetGuard](https://github.com/M66B/NetGuard))
