package dev.dojo.ledger;

import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;

/**
 * POST /events lands in a queue and one slow worker drains it.
 * QUEUE_LIMIT=0 means "no limit": the queue keeps every waiting event in memory until the pod dies.
 * With a limit, a full queue says no (HTTP 429) and the caller tries again later.
 */
final class Intake {
    private final BlockingQueue<byte[]> queue;
    private final long costMs;

    Intake(int limit, long costMs) {
        this.queue = limit > 0 ? new LinkedBlockingQueue<>(limit) : new LinkedBlockingQueue<>();
        this.costMs = costMs;
    }

    /** true = accepted, false = the queue is full. Never waits. */
    boolean offer(byte[] event) { return queue.offer(event); }

    int depth() { return queue.size(); }

    void start() {
        Thread t = new Thread(() -> {
            try {
                while (true) { queue.take(); Thread.sleep(costMs); } // pretend to call a slow database
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }, "intake");
        t.setDaemon(true);
        t.start();
    }
}
