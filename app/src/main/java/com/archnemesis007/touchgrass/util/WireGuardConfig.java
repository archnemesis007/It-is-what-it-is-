package com.archnemesis007.touchgrass.util;

import android.util.Base64;
import android.util.Log;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

// Turns a pasted WireGuard configuration into what the engine expects.
//
// The engine speaks the WireGuard userspace (UAPI) format with two of its own
// additions - "address" and "dns" - and it wants keys in hex, while every
// WireGuard config in the wild has base64 keys. So this class parses the usual
// wg-quick INI (either a [Interface]/[Peer] file or a bare UAPI paste) and emits
// the engine's text.
public final class WireGuardConfig {
    private static final String TAG = "WireGuardConfig";

    /** Proxy ids must start with "wg" for the engine to treat them as WireGuard. */
    public static final String PROXY_ID = "wg-touchgrass";
    private static final String DEFAULT_DNS = "1.1.1.1";

    private WireGuardConfig() {
    }

    /** The parsed pieces we care about; null values mean "not in the config". */
    private static final class Parsed {
        String privateKey;
        String address;
        String dns;
        String mtu;
        String listenPort;
        final List<String[]> peers = new ArrayList<>(); // publicKey, allowedIps, endpoint, keepalive, psk
    }

    /**
     * The engine configuration, or null when the paste is not usable. Null is
     * deliberate: a half-typed config must never take the sandbox offline.
     */
    public static String toUapi(String pasted) {
        Parsed parsed = parse(pasted);
        if (parsed == null) return null;

        String privateKey = hexKey(parsed.privateKey);
        String address = parsed.address;
        String dns = parsed.dns == null ? DEFAULT_DNS : parsed.dns;
        if (privateKey == null || address == null) return null;

        StringBuilder sb = new StringBuilder();
        sb.append("private_key=").append(privateKey).append('\n');
        if (parsed.listenPort != null) {
            sb.append("listen_port=").append(parsed.listenPort).append('\n');
        }
        sb.append("address=").append(address).append('\n');
        sb.append("dns=").append(dns).append('\n');
        // -1 is "not set", which is what the engine's own default means.
        sb.append("mtu=").append(parsed.mtu == null ? "-1" : parsed.mtu).append('\n');
        sb.append("replace_peers=true\n");

        boolean anyPeer = false;
        for (String[] peer : parsed.peers) {
            String publicKey = hexKey(peer[0]);
            if (publicKey == null || peer[2] == null) continue; // needs key and endpoint
            sb.append("public_key=").append(publicKey).append('\n');
            String allowed = peer[1] == null ? "0.0.0.0/0,::/0" : peer[1];
            for (String cidr : allowed.split(",")) {
                String trimmed = cidr.trim();
                if (!trimmed.isEmpty()) sb.append("allowed_ip=").append(trimmed).append('\n');
            }
            sb.append("endpoint=").append(peer[2]).append('\n');
            if (peer[3] != null) {
                sb.append("persistent_keepalive_interval=").append(peer[3]).append('\n');
            }
            String psk = hexKey(peer[4]);
            if (psk != null) sb.append("preshared_key=").append(psk).append('\n');
            anyPeer = true;
        }
        return anyPeer ? sb.toString() : null;
    }

    /** A short description of where the tunnel goes, for the settings summary. */
    public static String describe(String pasted) {
        Parsed parsed = parse(pasted);
        if (parsed == null) return null;
        for (String[] peer : parsed.peers) {
            if (peer[0] != null && peer[2] != null) return peer[2];
        }
        return null;
    }

    /** True when the paste would produce a usable engine configuration. */
    public static boolean isUsable(String pasted) {
        return toUapi(pasted) != null;
    }

    private static Parsed parse(String pasted) {
        if (pasted == null) return null;
        String text = pasted.trim();
        if (text.isEmpty()) return null;

        Parsed parsed = new Parsed();
        String section = null;
        boolean sawSection = false;
        String[] peer = null; // built up as the [Peer] section is read

        for (String rawLine : text.split("\n")) {
            String line = rawLine.trim();
            if (line.isEmpty() || line.startsWith("#") || line.startsWith(";")) continue;
            if (line.startsWith("[") && line.endsWith("]")) {
                sawSection = true;
                section = line.substring(1, line.length() - 1).trim().toLowerCase(Locale.ROOT);
                if (section.equals("peer") && peer != null) {
                    parsed.peers.add(peer);
                    peer = null;
                }
                if (section.equals("peer") && peer == null) {
                    peer = new String[5];
                }
                continue;
            }
            int eq = line.indexOf('=');
            if (eq <= 0) continue;
            String key = line.substring(0, eq).trim().toLowerCase(Locale.ROOT);
            String value = line.substring(eq + 1).trim();
            if (value.isEmpty()) continue;

            boolean inPeer = "peer".equals(section) || key.startsWith("public_key")
                    || key.startsWith("allowed_ip") || key.startsWith("endpoint")
                    || key.startsWith("persistent_keepalive") || key.startsWith("preshared_key")
                    || key.startsWith("replace_peers");
            if (!inPeer) {
                switch (key) {
                    case "privatekey":
                    case "private_key":
                        parsed.privateKey = value;
                        break;
                    case "address":
                        parsed.address = value;
                        break;
                    case "dns":
                        parsed.dns = value;
                        break;
                    case "mtu":
                        parsed.mtu = value;
                        break;
                    case "listenport":
                    case "listen_port":
                        parsed.listenPort = value;
                        break;
                    default:
                        break;
                }
                continue;
            }

            // Peer fields. A bare UAPI paste has no section headers, so a repeated
            // public_key also starts a new peer.
            String peerKey = key.equals("publickey") ? "public_key" : key;
            if (peer == null) peer = new String[5];
            switch (peerKey) {
                case "public_key":
                    if (peer[0] != null) {
                        parsed.peers.add(peer);
                        peer = new String[5];
                    }
                    peer[0] = value;
                    break;
                case "allowedips":
                case "allowed_ip":
                    peer[1] = peer[1] == null ? value : peer[1] + "," + value;
                    break;
                case "endpoint":
                    peer[2] = value;
                    break;
                case "persistentkeepalive":
                case "persistent_keepalive_interval":
                    peer[3] = value;
                    break;
                case "presharedkey":
                case "preshared_key":
                    peer[4] = value;
                    break;
                default:
                    break;
            }
        }
        if (peer != null) parsed.peers.add(peer);

        // A config with no section headers and no keys at all is not a config.
        if (!sawSection && parsed.privateKey == null && parsed.peers.isEmpty()) {
            Log.w(TAG, "Pasted text is not a WireGuard configuration");
            return null;
        }
        return parsed;
    }

    /** WireGuard keys are base64 in config files and hex in the engine's format. */
    private static String hexKey(String key) {
        if (key == null) return null;
        String trimmed = key.trim();
        if (trimmed.isEmpty()) return null;
        if (trimmed.length() == 64 && trimmed.matches("[0-9a-fA-F]+")) {
            return trimmed.toLowerCase(Locale.ROOT);
        }
        try {
            byte[] bytes = Base64.decode(trimmed, Base64.DEFAULT);
            if (bytes.length != 32) return null;
            StringBuilder hex = new StringBuilder(64);
            for (byte b : bytes) {
                hex.append(String.format(Locale.ROOT, "%02x", b));
            }
            return hex.toString();
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
