# Whole-code audit — bugs, optimisation, security

Date: 2026-12-22 · branch `arena/05725380-it-is-what-it-is` · covers everything through Stage 7 (0.1.34).

Method: read every file that talks to another process or to the network, grepped the
whole `app/src/main/java` tree for the usual failure classes (`http://`, custom
`TrustManager`/`HostnameVerifier`, `SecureRandom` vs `Random`, `printStackTrace`,
`System.out`, secrets in `Log.*`, `TODO/FIXME`), checked every `android:exported` /
`android:permission` declaration against what the component actually does, and ran the
resource/lint/aidl static suite (every `@drawable/@mipmap/@layout/@xml/@raw/@menu/@anim`
reference resolves, strings 255/255, aliases 8/8, prefs 29/29).

## 1. Fixed in this change

| # | File | Problem | Fix |
|---|------|---------|-----|
| F1 | `services/InternetVpnService.java` | `mUidPackages` was a plain `HashMap`, filled lazily from the connection engine's Go callback threads (it was documented as "a binder call, so cache it"). Two callbacks for different uids could race on a resize: lost entries, `null` reads, or a corrupted table — the kind of bug that shows as one app occasionally getting the wrong routing. | `ConcurrentHashMap` (no `null` values are ever stored, so the switch is a drop-in). |
| F2 | `services/InternetVpnService.java` | `mEngineBlockedApps` was a non-volatile field reassigned at setup and read from those same engine threads — no guaranteed visibility, so a freshly started engine could in theory miss the block list. | `volatile Set<String>`. |
| F3 | `util/ConnectionLog.java` | The repeat check compared the two lines with `regionMatches(9, …)`, but the body starts at index **10** (`HH:mm:ss` + two spaces). It happened to work because both strings were shifted by the same character, which is exactly the sort of thing that breaks silently later. It also built a fresh `Date` + formatted string for **every** connection, including the ones that get folded away. | `Entry` now keeps the body separately; a repeat is detected by comparing bodies (before doing any formatting), and the clock string is only built when a line is actually stored. |
| F4 | `docs/stage-6.md` | The engine section said the VPN "routes **every** sandbox app (no per-app allow list)". With no allow list it routes **every app in the work profile**, sandboxed or not. Overstating containment in the docs of a privacy feature is a real problem, even though the behaviour is the intended one. | Corrected, with the consequence spelled out. |

Nothing else in the "bugs" category turned up: no leaked streams or cursors, no
`printStackTrace`/`System.out`, no blocking calls on the main thread that were not already
on a worker, no unchecked `Intent` casts, and every `getString(R.string.x, …)` placeholder
matches its string.

## 2. Security — findings, ranked

### S1 · Medium · `DummyActivity` is exported and three actions need no signature *(not changed — needs your call)*

`ui.DummyActivity` has to be exported: it is how the main profile talks to the sandbox
(different uid, so a non-exported component cannot be reached). It is protected by
`AuthenticationUtility` — an HMAC-SHA256 over a timestamp, keyed by a per-install key that
is shared across the profile boundary once and then trusted. That is the Shelter design and
it holds up; an app without the key cannot forge a call. Two gaps remain:

1. `ACTIONS_ALLOWED_WITHOUT_SIGNATURE = {FINALIZE_PROVISION, PUBLIC_FREEZE_ALL, PUBLIC_UNFREEZE_AND_LAUNCH}`.
   Any app on the device can therefore send `PUBLIC_FREEZE_ALL` and freeze every sandboxed
   app, or `PUBLIC_UNFREEZE_AND_LAUNCH` and start them. Both are reversible and lose no
   data, and both are deliberate public API (widgets/shortcuts call them), but "any app may
   freeze all my apps on demand" is a denial-of-service surface worth knowing about.
2. The first key wins ("TouchGrass will always trust the first key it receives"). An app
   that reaches `DummyActivity` **before** TouchGrass has finished its first cross-profile
   sync could plant its own key and then impersonate the other profile. The window is the
   provisioning step, so it is small, but it is not zero.

Suggested, in increasing order of risk: require the signature for `FINALIZE_PROVISION`
only (the two `PUBLIC_*` actions are the documented public ones); optionally bind the key
during the setup wizard instead of accepting it from the first intent. Both touch the
cross-profile path, so they want a device test rather than a blind change — which is why
they are not in this commit.

### S2 · Low · `SandboxService` borrows `BIND_DEVICE_ADMIN` as its caller guard

`android:permission="android.permission.BIND_DEVICE_ADMIN"` on an exported service works
(it is signature-protected, so no ordinary app can hold it and none can bind), but it reads
as a mistake and would break if that platform permission ever changed. A permission of our
own (`protectionLevel="signature"`, declared in the manifest) would say the same thing on
purpose. No behaviour change today.

### S3 · Low · Secrets at rest are only as private as the profile

The WireGuard private key and the SOCKS5 password sit in the sandbox profile's
`SharedPreferences` in plain text. That is app-private storage, `allowBackup=false` is set,
and the same profile also holds the engine's `auth_key` — wrapping these in an
`AndroidKeyStore` key would move the cipher key into the same profile, so the practical gain
is small. Worth doing only if you ever export settings.

### S4 · Info · The release keystore is in a public repository

`signing/touchgrass.p12` is committed (by design — `scripts/ci-build.sh` creates it if it is
missing and locks it with the `SIGNING_PASSWORD` secret: 600 000 PBKDF2 iterations, ≥20
characters, ASCII only). Anyone can download the file; only someone with the secret can use
it, and brute-forcing that combination is not realistic. The one thing to protect is the
secret itself: it is what makes TouchGrass *TouchGrass* for updates, because Android only
installs an update with a matching signature.

### S5 · Info · Checked and clean

- **Exported components:** VPN (`BIND_VPN_SERVICE`), payment stub (`BIND_NFC_SERVICE`),
  boot receiver (protected broadcast), `SandboxService` (see S2). `MainActivity` is exported
  without an intent filter so the aliases can point at it — another app can open the app,
  nothing more. Only `DummyActivity` is exported without a platform permission, and it is
  the HMAC-gated one from S1.
- **IPC:** intents are signed, replays are limited by a 30 s window, the key never leaves
  private storage, and the signature check fails closed (`finish()` on failure).
- **Network:** no `http://` anywhere, no custom `TrustManager`/`HostnameVerifier`, no raw
  sockets in Java (the engine is firestack), DNS may be plain, DoH or DoT as configured.
- **Content:** the `FileProvider` is a proxy only and `file_paths.xml` exposes nothing; the
  photo export strips GPS, make and model from EXIF.
- **Logging:** no password, key, token or full URL is ever logged; the connection log lives
  in memory (300 entries) and is never written to disk.
- **Crypto:** the only secret material is the HMAC key, generated with `KeyGenerator`
  (`HmacSHA256`, 256-bit) — no `java.util.Random` anywhere.

## 3. Optimisation — what is worth doing, in order

1. **ABI split (biggest win, not done).** `libgojni.so` ships for armeabi-v7a, arm64-v8a,
   x86 and x86_64; every phone only needs one. `abiFilters 'arm64-v8a'` alone would cut the
   APK by roughly three quarters of the native payload. Held back because it would drop
   32-bit devices and x86 emulators, and because the emulator smoke test needs an x86_64
   build — so this wants a build type split (`debug` keeps all ABIs, `release` splits).
2. **Block list memory.** 49 153 domains as a `HashSet<String>` is a few MB of heap once
   loaded (already off the main thread). A hashed `long[]`/`int[]` index would cut it to
   well under a megabyte, at the cost of a rebuild step for `blocklist.gz`. Not urgent; the
   list is a static asset and the engine only consults it per DNS query.
3. **Per-connection cost.** `routingForUid` does one `getPackagesForUid` binder call the
   first time it sees a uid (now cached in a thread-safe map) and then a string compare per
   rule the user configured — negligible, and it is per connection, not per packet.
4. Done in F3: no clock formatting for folded repeats.

## 4. What to do next

- Device-check `docs/stage-4.md` … `docs/stage-7.md` when convenient (the audit changes are
  behaviour-neutral, so they do not add checks).
- Say the word on S1 if you want `FINALIZE_PROVISION` put behind the signature, and on
  ABI splits for the APK size.
