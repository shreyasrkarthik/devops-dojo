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

    private Settings(int port, Path dataDir, String currency, long flushIntervalMs, String pod) {
        this.port = port; this.dataDir = dataDir; this.currency = currency; this.flushIntervalMs = flushIntervalMs; this.pod = pod;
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
        return new Settings(port, dataDir, currency, flush, pod);
    }
}
