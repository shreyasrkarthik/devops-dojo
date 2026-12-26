package dev.dojo.ledger;

import java.util.ArrayList;
import java.util.List;

/** Fills an in-heap cache after startup (CACHE_WARM_MB), the way many real services do. */
final class WarmCache {
    private static final int STEP_MB = 10;
    private final List<byte[]> blocks = new ArrayList<>();
    private volatile int loadedMb = 0;

    int loadedMb() { return loadedMb; }

    void start(int targetMb) {
        if (targetMb <= 0) return;
        Thread t = new Thread(() -> {
            try {
                while (loadedMb < targetMb) {
                    int mb = Math.min(STEP_MB, targetMb - loadedMb);
                    for (int i = 0; i < mb; i++) blocks.add(new byte[1024 * 1024]);
                    loadedMb += mb;
                    if (loadedMb % 50 == 0) System.out.println("ledger: cache holds " + loadedMb + " MiB");
                    Thread.sleep(1000);
                }
                System.out.println("ledger: cache is warm (" + loadedMb + " MiB)");
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }, "warm-cache");
        t.setDaemon(true);
        t.start();
    }
}
