package com.archnemesis007.touchgrass.util;

import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;

// Turns the proxy settings into the URL the engine registers a SOCKS5 proxy with.
//
// The engine accepts socks5://user:password@host:port, where the credentials are
// optional and are expected to be percent-encoded.
public final class Socks5Proxy {
    /** The id the engine knows this proxy by; per-app rules will extend this. */
    public static final String PROXY_ID = "tg-socks5";

    private Socks5Proxy() {
    }

    /** True when both a host and a usable port are configured. */
    public static boolean isUsable(String host, String port) {
        return !normalizeHost(host).isEmpty() && parsePort(port) > 0;
    }

    /**
     * Builds the proxy URL, or null when the settings are not usable. Returning
     * null is deliberate: an incomplete proxy must not stop traffic, it just
     * means connections go out directly until the user finishes the entry.
     */
    public static String buildUrl(String host, String port, String user, String pass) {
        String normalized = normalizeHost(host);
        int portNumber = parsePort(port);
        if (normalized.isEmpty() || portNumber <= 0) return null;

        StringBuilder url = new StringBuilder("socks5://");
        if (user != null && !user.isEmpty()) {
            url.append(encode(user));
            if (pass != null && !pass.isEmpty()) {
                url.append(':').append(encode(pass));
            }
            url.append('@');
        }
        url.append(normalized).append(':').append(portNumber);
        return url.toString();
    }

    /** What the settings screen shows, without the credentials. */
    public static String describe(String host, String port) {
        String normalized = normalizeHost(host);
        int portNumber = parsePort(port);
        if (normalized.isEmpty() || portNumber <= 0) return null;
        return normalized + ":" + portNumber;
    }

    // A bare IPv6 address has to be bracketed to be unambiguous in a URL.
    private static String normalizeHost(String host) {
        if (host == null) return "";
        String trimmed = host.trim();
        if (trimmed.isEmpty()) return "";
        // Tolerate a pasted "socks5://" prefix or trailing slash.
        int scheme = trimmed.indexOf("://");
        if (scheme >= 0) trimmed = trimmed.substring(scheme + 3);
        if (trimmed.endsWith("/")) trimmed = trimmed.substring(0, trimmed.length() - 1);
        if (trimmed.indexOf('@') >= 0) trimmed = trimmed.substring(trimmed.indexOf('@') + 1);
        if (trimmed.indexOf(':') >= 0 && trimmed.indexOf('.') < 0
                && !trimmed.startsWith("[")) {
            trimmed = "[" + trimmed + "]";
        }
        return trimmed;
    }

    private static int parsePort(String port) {
        if (port == null) return -1;
        try {
            int value = Integer.parseInt(port.trim());
            return value > 0 && value <= 65535 ? value : -1;
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    // URLEncoder turns spaces into '+', which is literal in a URL's user-info.
    private static String encode(String value) {
        try {
            return URLEncoder.encode(value, "UTF-8").replace("+", "%20");
        } catch (UnsupportedEncodingException e) {
            return value;
        }
    }
}
