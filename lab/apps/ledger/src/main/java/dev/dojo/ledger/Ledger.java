package dev.dojo.ledger;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Append-only ledger stored as one line per entry: <iso-time>\t<pod>\t<amount>. */
public final class Ledger {
    private final Path file;
    private final String pod;

    public Ledger(Path dataDir, String pod) throws IOException {
        Files.createDirectories(dataDir);
        this.file = dataDir.resolve("ledger.log");
        this.pod = pod;
        // Fail fast if the volume is not writable (e.g. readOnlyRootFilesystem without a mount).
        Files.writeString(file, "", StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }

    public synchronized void append(double amount) throws IOException {
        if (Double.isNaN(amount) || Double.isInfinite(amount)) throw new IllegalArgumentException("amount must be finite");
        String line = String.format(Locale.ROOT, "%s\t%s\t%.2f%n", Instant.now(), pod, amount);
        Files.writeString(file, line, StandardCharsets.UTF_8, StandardOpenOption.APPEND);
    }

    public synchronized List<String> entries() throws IOException {
        List<String> out = new ArrayList<>();
        for (String l : Files.readAllLines(file, StandardCharsets.UTF_8)) if (!l.isBlank()) out.add(l);
        return out;
    }

    public static double total(List<String> entries) {
        double sum = 0;
        for (String e : entries) {
            String[] parts = e.split("\t");
            sum += Double.parseDouble(parts[parts.length - 1]);
        }
        return sum;
    }

    public Path file() { return file; }
}
