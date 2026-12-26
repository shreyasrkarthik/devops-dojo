package dev.dojo.ledger;

import java.io.BufferedWriter;
import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * GET /export?rows=N, written two ways. Same answer, very different memory.
 * EXPORT_MODE picks one, so you can compare them on a real cluster.
 */
final class Export {
    static final int MAX_ROWS = 5_000_000;

    private Export() {}

    static String row(int i) {
        return String.format(Locale.ROOT, "%08d,2026-12-25T00:00:00Z,settled,%d.%02d,order payment%n", i, i % 900, i % 100);
    }

    /** The naive way: build every row in memory, then send. Memory grows with rows x callers. */
    static byte[] buffer(int rows) {
        List<String> all = new ArrayList<>();
        for (int i = 0; i < rows; i++) all.add(row(i));
        return String.join("", all).getBytes(StandardCharsets.UTF_8);
    }

    /** The steady way: write each row and forget it. Memory stays flat however many rows you ask for. */
    static void stream(int rows, OutputStream out) throws IOException {
        try (BufferedWriter w = new BufferedWriter(new OutputStreamWriter(out, StandardCharsets.UTF_8), 64 * 1024)) {
            for (int i = 0; i < rows; i++) w.write(row(i));
        }
    }
}
