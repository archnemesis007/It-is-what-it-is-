package com.archnemesis007.touchgrass.util;

// The DNS resolvers TouchGrass offers. Each preset is DNS-over-HTTPS, and each
// carries bootstrap IPs because the engine must reach the resolver by address
// while the resolver's own hostname is what it is trying to resolve.
public final class EncryptedDns {
    public static final String PROVIDER_SYSTEM = "system";
    public static final String PROVIDER_CLOUDFLARE = "cloudflare";
    public static final String PROVIDER_QUAD9 = "quad9";
    public static final String PROVIDER_ADGUARD = "adguard";
    public static final String PROVIDER_CUSTOM = "custom";

    /** A resolver as the engine wants it: an https URL plus bootstrap addresses. */
    public static final class Resolver {
        public final String url;
        public final String ips;

        Resolver(String url, String ips) {
            this.url = url;
            this.ips = ips;
        }

        public boolean isUsable() {
            return url != null && url.startsWith("https://") && ips != null && !ips.isEmpty();
        }
    }

    private EncryptedDns() {
    }

    /**
     * Resolves a provider choice into the URL and bootstrap IPs to hand the
     * engine, or null for the system resolver (the engine's own default).
     */
    public static Resolver resolve(String provider, String customUrl, String customIps) {
        if (provider == null) return null;
        switch (provider) {
            case PROVIDER_CLOUDFLARE:
                return new Resolver("https://cloudflare-dns.com/dns-query", "1.1.1.1,1.0.0.1");
            case PROVIDER_QUAD9:
                return new Resolver("https://dns.quad9.net/dns-query", "9.9.9.9,149.112.112.112");
            case PROVIDER_ADGUARD:
                return new Resolver("https://dns.adguard-dns.com/dns-query", "94.140.14.14,94.140.15.15");
            case PROVIDER_CUSTOM:
                String url = customUrl == null ? "" : customUrl.trim();
                String ips = customIps == null ? "" : customIps.trim().replace(" ", "");
                Resolver resolver = new Resolver(url, ips);
                return resolver.isUsable() ? resolver : null;
            case PROVIDER_SYSTEM:
            default:
                return null;
        }
    }
}
