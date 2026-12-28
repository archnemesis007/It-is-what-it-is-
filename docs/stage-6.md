# Stage 6: connection proxy (RethinkDNS engine)

Stage 6 follows the workflow's "one step at a time, with a test after each" rule. This record covers **step 1**; later steps (encrypted DNS, ad/tracker blocklists, WireGuard, SOCKS5, connection log) are not implemented yet. Step 1 is on `arena/05725380-it-is-what-it-is`, **builds green in CI and passes the emulator smoke test** (release 0.1.26, `build-31057191`); the device checks below still need a phone.

## Step 1 in source: the engine, with blocking moved into it

- **Dependency:** `com.celzero:firestack:390ee9e6a7@aar` from Maven Central — the same commit rethink-app pins. ARM-only ABIs are **not** filtered yet, so the APK carries every architecture's native library until size is tuned.
- **The switch:** Settings → **Connection proxy → Use the connection engine**, **off by default**. With it off, internet blocking uses the unchanged drop-only tunnel from Stage 2 — nothing else moves. The flag syncs to the sandbox through the existing settings snapshot, and a change restarts the sandbox VPN so the new mode applies.
- **With it on:** the sandbox VPN routes **every app in the work profile** — there is no per-app allow list, so apps you did not put in the sandbox still leave through the engine while it is on (their traffic is not logged as a sandbox app, but it does traverse it), establishes the tunnel with RethinkDNS's LAN conventions (gateway `10.111.222.1/24`, IPv6 `fd66:f83a:c650::1/128`, fake DNS `10.111.222.3` handed to both Android and the engine), and hands the TUN to `Intra.connect` with a system-DNS (UDP 53) default transport. The engine reads and writes the tunnel itself; TouchGrass no longer drains packets.
- **Blocking moved into the engine:** the `Bridge` decides per connection — `flow()` maps the connection's uid to packages and returns the engine's block destination for apps on the internet-blocked list, the exit (forward) destination otherwise; inbound connections forward. Unknown uids fail **open** so the engine never cuts off an app it cannot identify. The engine's own sockets are protected through the service. Per-app passes and the exact-alarm expiry keep working unchanged because they only edit the same blocked list.
- **Auto freeze/game mode untouched:** those use `setApplicationHidden`, not the VPN.

## The engine's Java API, as the published AAR actually has it

firestack is gomobile-generated, so the Java names are the Go names — the reason the first two CI builds failed was Java-style guessing (`mark.uid`, `mark.setUid`). What the pinned `com.celzero:firestack:390ee9e6a7` exposes, verified against the AAR and the Go source at that commit:

- **`Mark`**: `setUID` / `getUID`, `setCID`, `setPIDCSV`, `setIP`. The proxy list decides the outcome: the `Backend.Block` constant blocks, `Backend.Exit` forwards.
- **`PreMark`**: `setUID`, `setIsUidSelf`. **`Tab`**: `setCID`, `setBlock`. **`FlowSummary`/`DNSSummary`/`ServerSummary`/`DomainOpts`/`DNSOpts`**: read-only, returned by the engine.
- **`Bridge`** = flow + DNS + server + proxy listener + controller, and it is entirely **abstract**: `preflow(int,int,String,String,String)`, `flow(int,int,String,String,String,String,String,String,String,boolean)`, `inflow(int,int,String,String,String)`, `flowing`, `postflow`; `onDNSAdded/onDNSRemoved/onDNSStopped`, `onPrequery(...long qtyp)`, `onQuery(...long qtyp)`, `onUpstreamAnswer(String,String,DNSSummary,DNSOpts,String)`, `onResponse`; `svcRoute(String×6)` returning `Tab`, `onSvcComplete`; `onProxyAdded/Removed/Updated/Stopped`, `onProxiesStopped`; `bind4/bind6(String,String,long)`, `protect(String,long)`.
- **`Intra.connect(fd, linkmtu, tunmtu, ifaddrs, fakedns, defaultDns, bridge)`**; `ifaddrs` is a csv of **CIDR prefixes** (`10.111.222.1/24,fd66:f83a:c650::1/120`), `fakedns` a csv of **`ip:port`** pairs, and a **null** `defaultDns` makes the engine build its own system resolver — the reason no `newDefaultDNS` call is needed yet.
- **Teardown is `Tunnel.disconnect()`**, which must run before the TUN descriptor is closed.
- Go `int`/`int32` arrive as Java `long`/`int` respectively — hence `long qtyp` but `int protocol`.

## Step 2 in source: encrypted DNS and ad/tracker blocking

Both hang off the engine, so both appear under **Settings → Connection proxy** and are only meaningful with the engine switch on (the rows disable themselves otherwise).

- **Encrypted DNS** — a preset list: System (whatever the network provides), Cloudflare, Quad9, AdGuard (which blocks ads at the resolver) and Custom. The presets become `Intra.newDefaultDNS(Backend.DOH, url, pips)`: DNS-over-HTTPS, plus bootstrap IPs because the engine has to reach the resolver by address before DNS itself works. A custom entry needs both an `https://` URL and its IP addresses; `EncryptedDns.resolve` refuses an incomplete custom entry. If the engine cannot build the chosen resolver, the tunnel **falls back to the system resolver** instead of taking DNS away from every app, and logs why.
- **Block ads and trackers** — answers for listed domains never connect. `onQuery` checks the queried name against a bundled list and replies for A/AAAA queries with the **unspecified address** (`0.0.0.0` / `::`), and for every other record type (HTTPS, SVCB…) with `Backend.BlockAll`. Because a blocked name resolves to an unusable address, `flow()` also blocks connections aimed at `0.0.0.0` or `[::]`, so an app that ignores the answer still gets nowhere.
- **The list** — 49,153 domains, generated by `scripts/build-blocklist.py` from **StevenBlack/hosts (MIT)** and committed as `res/raw/blocklist.gz` (332 KB). The generator makes the list *suffix-closed* (an entry whose parent is already blocked is dropped), so the runtime matcher is a sorted `String[]` plus a binary search over the domain and its parents — no per-entry objects, no trie, and a query for `ads.tracker.example.com` matches a listed `example.com`. Parsing happens once per process on a background thread; queries that arrive before it finishes are simply not filtered yet.
- **Restarts** — the engine reads all of these at tunnel start, so the sandbox compares a signature of the whole connection-proxy group (engine, DNS preset, custom URL, custom IPs, blocklist) on every settings sync and restarts the VPN when any of it changed. A snapshot from an older main app that carries none of the new extras leaves the existing values alone instead of clearing them.

## Step 3 in source: the connection log

Settings → Connection proxy → **Connection log** shows what the engine decided, in the format `14:02:11  BLOCK  com.example.app → ads.example.com`.

- **Where it lives.** The VPN runs in the sandbox, so the log does too, in `util/ConnectionLog` (a static, bounded ring buffer). The main app reads it over the sandbox binder that already exists (`ISandboxService.getConnectionLog` / `clearConnectionLog`), fetched on a worker thread and shown in a plain dialog; the dialog only offers Clear when the read actually succeeded, and says so plainly when the sandbox is unreachable (for example when an older sandbox app is still installed and does not have the method yet).
- **What a line means.** `BLOCK` is an outgoing connection the engine refused — either the app's internet is switched off or the destination is the unspecified address a blocked ad domain resolves to; `ALLOW` is a connection it forwarded; `DNS` is a query answered from the ad/tracker list. The app is named by package (uid when no package owns it), and the destination is the domain when the engine knows it, the address otherwise.
- **Deliberately small and private.** 300 entries, in memory only, never written to disk, cleared when the VPN service stops or the user clears it. Identical repeats within 3 seconds collapse into one line with `×n` instead of flooding the buffer. The header carries the counters (`blocked · allowed · DNS blocked`) and the active DNS choice, so a user can confirm what is actually in force.
- **Cost.** One log line per connection is the only work added to the hot path; the buffer operations are synchronized on a short critical section, and the dialog reads a copy.

## Step 4 in source: SOCKS5 proxy

Settings → Connection proxy → **Use a SOCKS5 proxy**, with host, port and optional username/password. Every sandbox app that is not switched off leaves through the proxy.

- **Registration.** After the tunnel is up, `util/Socks5Proxy` builds `socks5://user:pass@host:port` (credentials percent-encoded, IPv6 literals bracketed, a pasted `socks5://` prefix tolerated) and the service registers it with `Tunnel.getProxies().addProxy("tg-socks5", url)` — the same call shape RethinkDNS uses for its Orbot integration. `flow()` then answers with that proxy id as the connection's destination instead of `Backend.Exit`, which is exactly how the engine is told to route a connection.
- **Fails open, visibly.** A proxy that is switched on but not usable (missing host, bad port, engine rejects it) leaves traffic going out **directly** and says so in the settings summary (`Not used yet: enter a host and a valid port`) and in the log, rather than silently cutting the sandbox off. When it is in force the summary names the endpoint.
- **No credential leaks into logs.** Only `host:port` is ever logged or shown; the URL that carries the password exists only in memory for the `addProxy` call.
- **Visible in the connection log.** A connection that left through the proxy is logged as `ALLOW→P` instead of `ALLOW`, so the log still tells the truth about what happened.
- **Restart semantics.** The proxy is registered when the tunnel starts, so changing any proxy field restarts the sandbox VPN through the same settings-signature check added in step 2.

## Step 5 in source: per-app proxy rules

Long-press a sandbox app → **Proxy routing** → *Follow the global setting* / *Connect directly* / *Through the SOCKS5 proxy*. The menu entry only appears when the connection engine is on (the rules are meaningless without it).

- **Storage and travel.** Rules are a `package=mode` list in `PREF_CONN_PROXY_RULES`, so they ride the existing settings snapshot to the sandbox like every other list and are part of the connection-proxy signature — changing one restarts the tunnel, which is what makes the new routing take effect. `default` is stored as the *absence* of a rule, so old entries never accumulate.
- **Decision order in the engine.** `flow()` blocks a connection when the app's internet is off, then asks `routingForUid()`: a `direct` rule wins, then a `proxy` rule, then the global switch. With no usable proxy registered, every app goes out directly regardless of rules — the failure mode stays "open", never "silently offline".
- **Shared uids.** Apps sharing one uid are judged by the first rule found among them, because the engine decides per uid while rules are per package; that limit is inherent to uid-based routing and is worth knowing for cloned/shared-uid apps.
- **Visible.** The proxy row in settings says how many apps override the global choice, so per-app rules are never invisible, and the connection log's `ALLOW→P` marker still shows what actually left through the proxy.

## Step 6 in source: WireGuard

Settings → Connection proxy → **Use WireGuard**, plus a field to paste a configuration. While it is on it takes precedence over the SOCKS5 proxy.

- **What the engine wants.** A WireGuard proxy id must start with `wg` (`Backend.WG`), and the proxy body is the WireGuard userspace (UAPI) text with two additions of the engine's own — `address` and `dns` — and **hex** keys. Nobody types that, so `util/WireGuardConfig` parses the usual `wg-quick` paste (`[Interface]` / `[Peer]`, base64 keys, `AllowedIPs`, `Endpoint`, optional `PresharedKey`/`PersistentKeepalive`/`MTU`/`ListenPort`) and emits the engine's text, converting base64 keys to hex. A bare UAPI paste is accepted too, and a repeated `public_key` starts a new peer, so multi-peer configs survive.
- **Sensible defaults instead of invented ones.** Missing `AllowedIPs` becomes `0.0.0.0/0,::/0` (the engine needs to know which destinations belong to the tunnel), missing `DNS` becomes `1.1.1.1` (the engine's own default), and `mtu` is passed as `-1` — the engine's "not set" — rather than a number picked here.
- **Fails open, visibly.** A configuration missing its private key, `Address`, or a peer with an endpoint produces **no** proxy at all: traffic goes out exactly as it would have without WireGuard, and the settings row says `Not used yet: the configuration is missing its key, address, or a peer with an endpoint.` When it is complete the row names the endpoint (`Configured: tunnel to vpn.example.com:51820`).
- **Routing.** `routingForUid()` prefers the registered WireGuard id over the SOCKS5 id; per-app rules still apply on top (a `direct` rule still wins). The connection log marks these connections `ALLOW→WG`, so the log distinguishes direct, SOCKS5 and WireGuard traffic.
- **Keys stay local.** The pasted configuration — including the private key — lives in the app's private preferences in both profiles and is never logged; only the endpoint is ever written to the log.

## Privacy item worth knowing about the proxy password

The proxy password is stored in TouchGrass's **app-private** preferences in both profiles — not encrypted at rest. That is the same place every other setting lives, and it is not readable by other apps, but a device backup or a rooted device could expose it. Encrypted storage for this one field is a sensible follow-up (an `EncryptedSharedPreferences` dependency or a keystore-wrapped value), not something step 4 silently pretends to have solved.

## Bundled data

`app/src/main/res/raw/blocklist.gz` is generated data, not hand-written: rebuild it with `python3 scripts/build-blocklist.py <hosts-file> app/src/main/res/raw/blocklist.gz`. Source is StevenBlack/hosts, MIT licensed; the generated file keeps the source and count in its header lines.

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

## Device checks for step 2

6. Engine on, DNS on **Cloudflare**: open a site in a sandbox browser — pages load, and the connection is no longer plain DNS. Switching to **Quad9** or **AdGuard** and reloading still works (each switch restarts the tunnel).
7. Custom with a bad URL or missing IPs: the sandbox keeps working (system resolver fallback) rather than losing DNS; fixing the entry restores the encrypted path.
8. Turn **Block ads and trackers** on: a known ad/tracker host (or an ad-heavy page) stops loading its ads; ordinary sites keep working. Turn it off: the same host resolves again.
9. Sanity limits: with the blocklist on, first DNS after a VPN restart may pass unfiltered for a moment while the ~49k-domain list loads — that is expected, not a failure.
10. Combined with per-app internet blocking: a switched-off app still has no internet, and an app with a timed pass gets filtered ads but otherwise normal connectivity.

## Device checks for step 3

11. Open the connection log with the engine on: lines appear as sandbox apps make connections, with `ALLOW` for normal traffic and `BLOCK` for an app whose internet is off.
12. Block an ad domain via the list: the attempt shows as `DNS` and/or `BLOCK`, and the page's ads are gone while the rest loads.
13. Clear works, and the log is empty again; after the sandbox VPN restarts the log is empty by itself.
14. A chatty app does not fill the log with duplicates — repeats collapse into `×n`.
15. With the sandbox unreachable, the dialog explains that instead of showing an empty log.

## Device checks for step 4

16. With a working SOCKS5 proxy (for example one on the same Wi-Fi) and the engine on, a sandbox browser loads sites, and the connection log shows `ALLOW→P` lines. Turning the proxy off returns to `ALLOW` and the tunnel restarts.
17. Point the proxy at a host/port that is unreachable: pages fail while the proxy is on (that is the honest result of an unreachable proxy, not a TouchGrass failure), and switching it off restores connectivity.
18. Switch the proxy on with an empty host or a bad port: the summary says it is not used yet, and the sandbox keeps working directly.
19. Username/password proxies: authentication works, and no password appears in the connection log or in `logcat`.

## Device checks for step 5

20. Proxy on, one app set to **Connect directly**: that app's traffic loads without the proxy (the log shows `ALLOW` rather than `ALLOW→P` for it) while other apps still show `ALLOW→P`.
21. Proxy off, one app set to **Through the SOCKS5 proxy**: nothing breaks — traffic goes direct and the log shows `ALLOW`, because a rule cannot invent a proxy that is switched off.
22. Set an app back to **Follow the global setting**: it returns to the global behaviour, and the settings row's override count drops.
23. A switched-off app stays offline no matter which proxy rule it has.

## Device checks for step 6

24. Paste a working WireGuard config with WireGuard on and the engine on: a sandbox browser loads sites, and the connection log shows `ALLOW→WG` lines. Turning it off returns to `ALLOW` (or `ALLOW→P` when a SOCKS5 proxy is also on).
25. Paste a config with the private key removed: the settings row says it is not used yet, and the sandbox keeps working (direct) instead of losing the internet.
26. WireGuard and SOCKS5 both switched on: WireGuard wins (log shows `ALLOW→WG`); switching WireGuard off falls back to `ALLOW→P`.
27. One app set to **Connect directly** while WireGuard is on: that app bypasses the tunnel (`ALLOW`), the rest still show `ALLOW→WG`.
28. An unreachable endpoint: pages fail while WireGuard is on — the honest result — and switching it off restores connectivity.)
