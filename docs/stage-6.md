# Stage 6: connection proxy (RethinkDNS engine)

Stage 6 follows the workflow's "one step at a time, with a test after each" rule. This record covers **step 1**; later steps (encrypted DNS, ad/tracker blocklists, WireGuard, SOCKS5, connection log) are not implemented yet. Source is present on `arena/05725380-it-is-what-it-is`; this is an implementation record, **not a compilation or device-validation result**.

## Step 1 in source: the engine, with blocking moved into it

- **Dependency:** `com.celzero:firestack:390ee9e6a7@aar` from Maven Central — the same commit rethink-app pins. ARM-only ABIs are **not** filtered yet, so the APK carries every architecture's native library until size is tuned.
- **The switch:** Settings → **Connection proxy → Use the connection engine**, **off by default**. With it off, internet blocking uses the unchanged drop-only tunnel from Stage 2 — nothing else moves. The flag syncs to the sandbox through the existing settings snapshot, and a change restarts the sandbox VPN so the new mode applies.
- **With it on:** the sandbox VPN routes **every** sandbox app (no per-app allow list), establishes the tunnel with RethinkDNS's LAN conventions (gateway `10.111.222.1/24`, IPv6 `fd66:f83a:c650::1/128`, fake DNS `10.111.222.3` handed to both Android and the engine), and hands the TUN to `Intra.connect` with a system-DNS (UDP 53) default transport. The engine reads and writes the tunnel itself; TouchGrass no longer drains packets.
- **Blocking moved into the engine:** the `Bridge` decides per connection — `flow()` maps the connection's uid to packages and returns the engine's block destination for apps on the internet-blocked list, the exit (forward) destination otherwise; inbound connections forward. Unknown uids fail **open** so the engine never cuts off an app it cannot identify. The engine's own sockets are protected through the service. Per-app passes and the exact-alarm expiry keep working unchanged because they only edit the same blocked list.
- **Auto freeze/game mode untouched:** those use `setApplicationHidden`, not the VPN.

## Known limits and cautions for step 1

- The engine's Java API is deliberately undocumented ("APIs aren't stable"); the integration mirrors how RethinkDNS wires it, so **first-time device behavior is the real test** — compile success in CI does not prove the tunnel passes traffic.
- uid-based decisions do not see the app's *name*; apps sharing one uid (shared `sharedUserId`) block/allow together.
- The blocked set is read at VPN start; changes restart the VPN through the existing refresh flow, so mid-session rule edits apply within a restart, not instantly per packet.
- The APK grows by the engine's native libraries until ABI filtering/size tuning is done.

## Device checks for step 1

1. With the switch **off** (default): per-app internet on/off behaves exactly as in 0.1.23 — nothing regressed.
2. Turn the switch **on**, then block one sandbox app's internet: that app loses connectivity; unblocked sandbox apps keep working (they now traverse the engine).
3. Turn the switch **off** again: the tunnel returns to the drop-only form and unblocked apps are no longer routed.
4. A 10-minute internet pass still works with the engine on.
5. TouchGrass's own traffic (update page handoff) keeps working with the engine on.
