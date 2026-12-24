# Screen time — planned workflow

**Status: selected for the workflow, documentation only. Not implemented.**

This step does not change the app code or claim that Stage 2 is validated. The primary reference is [ScreenTime](https://github.com/markusfisch/ScreenTime), with the other apps below kept as research references rather than copied feature sets.

## Selected behavior

Everything in this plan applies to apps **inside the TouchGrass sandbox/work profile**, not to personal-profile apps.

- **Game-time drawer:** show the current sandbox app's elapsed time and its daily total alongside the existing game controls.
- **Live counter:** keep a silent, ongoing counter in Android's notification shade/status bar so the elapsed time can be seen without opening TouchGrass.
- **Quiet reminders:** while the selected sandbox app is in use, show a standard heads-up-capable system notification every **5 minutes by default**. These are reminders, not a screen overlay.
- **Daily-limit banner:** when a chosen sandbox app reaches its daily limit, show a standard system notification such as “You've used Game A for 15 minutes.” A banner is awareness only; it does not lock the app or change its internet/freeze state by itself.
- **Local and offline:** keep usage data and settings on the device. Do not add accounts, analytics, or network sync.

The existing internet switch and freeze control remain separate operations. Screen time does not automatically block an app after a limit is reached.

## Permissions and Android limits

- Use Android UsageStats/usage events for tracking and the existing notification permission for banners. The sandbox profile's Usage access and UsageStats visibility must be tested on the phone; if Android does not expose the required sandbox events, the feature must report that limitation rather than silently tracking personal apps.
- The live counter should be a quiet ongoing notification. Periodic reminders and limit banners should be standard notifications whose heads-up presentation is controlled by Android and the user's notification settings.
- These screen-time notifications do **not** need `SYSTEM_ALERT_WINDOW` / “Draw over other apps.” The existing game-mode drawer is a separate overlay feature; this plan does not claim to remove that drawer's permission requirement.
- Background tracking, screen-off time, reboot recovery, notification permissions, and work-profile behavior all need device tests before implementation is called complete.

## Reference notes

| Reference | What it contributes to this plan | What is not included |
|---|---|---|
| [ScreenTime](https://github.com/markusfisch/ScreenTime) — primary reference | Permanent notification-shade screen-time counter and glanceable awareness | No copying of its code or interface |
| [Daily Screen Time on F-Droid](https://f-droid.org/packages/com.soberdigital.screentimetracker/) | Offline local tracking and quiet alerts every 5 minutes by default | Its F-Droid listing also declares `SYSTEM_ALERT_WINDOW`; TouchGrass will not copy that overlay approach |
| [Normal](https://github.com/normalengineering/normal) | iOS `DeviceActivity` threshold-event concept for a banner such as “You've used [App] for 15 minutes” | iOS APIs are not an Android dependency; its blocking features are not selected here |
| [Mindful](https://github.com/akaMrNagar/Mindful) | General usage-stats and wellbeing reference | Focus modes, bedtime schedules, parental controls, and blockers are not part of this step |
| [SelfLock](https://github.com/EtashTyagi/SelfLock) | Local daily-limit concept | Password lockout, website blocking, schedules, and full-screen blocking are not selected |
| [Blockfy](https://github.com/buenotty/Blockfy) | Short-form-feed limit and warning concept | Accessibility-based Reels/Shorts blocking and lockout behavior are not selected |

No source code from these apps is imported by this documentation-only step.

## Acceptance checks for a later implementation

1. Only sandbox apps appear in the counter and totals; personal-profile usage is not mixed in.
2. The game-time drawer shows the current app's elapsed time and daily total.
3. The notification-shade counter updates quietly while the selected app is in use.
4. A standard heads-up-capable reminder appears every 5 minutes by default while that app is in use, without an overlay permission prompt for the reminder.
5. Reaching a chosen daily limit produces a standard banner, not an automatic lockout.
6. Internet blocking and freezing still work independently of screen-time banners.
7. Usage-access denial, notification denial, screen-off/background use, reboot, and Android 16 work-profile behavior are tested and any limitations are shown honestly.

Until those checks and an Android build pass, this remains a plan rather than a shipped feature.
