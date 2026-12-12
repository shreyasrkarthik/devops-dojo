package dev.dojo.ledger;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** Dependency-free tests: run with `./test.sh` (exits non-zero on failure). */
public final class LedgerTest {
    static int failures = 0;

    static void check(boolean ok, String name) {
        System.out.println((ok ? "  ok   " : "  FAIL ") + name);
        if (!ok) failures++;
    }

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("ledger");
        Ledger l = new Ledger(dir, "ledger-0");
        l.append(10.5);
        l.append(4.5);
        List<String> e = l.entries();
        check(e.size() == 2, "appends two entries");
        check(Math.abs(Ledger.total(e) - 15.0) < 1e-9, "total is 15.00");
        check(e.get(0).contains("\tledger-0\t"), "entries record the pod name");
        try { l.append(Double.NaN); check(false, "rejects NaN"); } catch (IllegalArgumentException ok) { check(true, "rejects NaN"); }

        Ledger again = new Ledger(dir, "ledger-0");
        check(again.entries().size() == 2, "data survives a restart (same volume)");

        Path cfg = dir.resolve("application.properties");
        Files.writeString(cfg, "ledger.currency=EUR\nledger.flush-interval-ms=500\n");
        Settings s = Settings.load(Map.of("CONFIG_FILE", cfg.toString(), "DATA_DIR", dir.toString(), "HOSTNAME", "ledger-1"));
        check("EUR".equals(s.currency), "reads currency from the properties file");
        check(s.flushIntervalMs == 500, "reads flush interval from the properties file");
        check(s.port == 8081, "default port 8081");
        check("ledger-1".equals(s.pod), "pod name from HOSTNAME");

        Settings env = Settings.load(Map.of("CONFIG_FILE", cfg.toString(), "LEDGER_CURRENCY", "JPY", "PORT", "9000"));
        check("JPY".equals(env.currency) && env.port == 9000, "env vars override the file");

        Settings none = Settings.load(Map.of("CONFIG_FILE", dir.resolve("missing.properties").toString()));
        check("USD".equals(none.currency), "defaults when no config file is mounted");

        Path ro = dir.resolve("ro");
        Files.createDirectories(ro);
        ro.toFile().setWritable(false);
        boolean failed = false;
        try { new Ledger(ro, "x"); } catch (Exception ex) { failed = true; }
        check(failed || "root".equals(System.getProperty("user.name")), "fails fast on a read-only data dir");

        System.out.println(failures == 0 ? "ALL PASSED" : failures + " FAILED");
        System.exit(failures == 0 ? 0 : 1);
    }
}
