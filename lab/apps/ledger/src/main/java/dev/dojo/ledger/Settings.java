package dev.dojo.ledger;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Properties;

/** Configuration: application.properties file (mounted ConfigMap) overridden by env vars. */
public final class Settings {
    public final int port;
    public final Path dataDir;
    public final String currency;
    public final long flushIntervalMs;
    public final String pod;
    /** HTTP worker threads. */
    public final int workers;
    /** "buffer" builds an export in memory first; "stream" sends it row by row. */
    public final String exportMode;
    /** Most events allowed to wait in memory; 0 = no limit. */
    public final int queueLimit;
    /** Size of the in-heap cache that fills after startup; 0 = no cache. */
    public final int cacheWarmMb;

    private Settings(int port, Path dataDir, String currency, long flushIntervalMs, String pod, Map<String, String> env) {
        this.port = port; this.dataDir = dataDir; this.currency = currency; this.flushIntervalMs = flushIntervalMs; this.pod = pod;
        this.workers = positive(env, "WORKERS", 8, 1);
        this.queueLimit = positive(env, "QUEUE_LIMIT", 0, 0);
        this.cacheWarmMb = positive(env, "CACHE_WARM_MB", 0, 0);
        this.exportMode = env.getOrDefault("EXPORT_MODE", "buffer");
        if (!exportMode.equals("buffer") && !exportMode.equals("stream")) throw new IllegalArgumentException("EXPORT_MODE must be buffer or stream, got " + exportMode);
    }

    private static int positive(Map<String, String> env, String key, int def, int min) {
        int n = Integer.parseInt(env.getOrDefault(key, String.valueOf(def)));
        if (n < min) throw new IllegalArgumentException(key + " must be at least " + min);
        return n;
    }

    public static Settings load(Map<String, String> env) throws IOException {
        Properties p = new Properties();
        Path file = Path.of(env.getOrDefault("CONFIG_FILE", "/config/application.properties"));
        if (Files.isReadable(file)) {
            try (Reader r = Files.newBufferedReader(file, StandardCharsets.UTF_8)) { p.load(r); }
        }
        int port = Integer.parseInt(env.getOrDefault("PORT", p.getProperty("server.port", "8081")));
        Path dataDir = Path.of(env.getOrDefault("DATA_DIR", p.getProperty("ledger.data-dir", "/data")));
        String currency = env.getOrDefault("LEDGER_CURRENCY", p.getProperty("ledger.currency", "USD"));
        long flush = Long.parseLong(p.getProperty("ledger.flush-interval-ms", "1000"));
        String pod = env.getOrDefault("HOSTNAME", "local");
        return new Settings(port, dataDir, currency, flush, pod, env);
    }
}
