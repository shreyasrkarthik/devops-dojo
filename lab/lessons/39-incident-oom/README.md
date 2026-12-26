# Incident: ledger restarts every few minutes

> OOMKilled, exit code 137, and how the JVM sees container memory.

> **PagerDuty, 02:14.** `ledger` pods start fine, turn Ready, then die seconds later. RESTARTS climbing. Last State: `OOMKilled`, exit code `137`. The team added a 250 MiB in-memory cache yesterday.

**Exit 137** = 128 + signal 9 (SIGKILL). For a container, that's almost always the **kernel OOM killer** enforcing `limits.memory`. Confirm it with:
```bash
kubectl describe pod ledger-0 | grep -A5 "Last State"     # Reason: OOMKilled
kubectl top pod ledger-0                                  # needs metrics-server
```

#### Why JVMs get OOMKilled
Java memory = **heap** + metaspace + thread stacks + code cache + direct buffers + GC overhead. Setting `-Xmx` equal to (or above) the container limit guarantees a kill under load. Modern JVMs (≥ 10) are container-aware, so prefer **percentages** and let the heap follow the limit:

```yaml
env:
  - name: JAVA_TOOL_OPTIONS
    value: "-XX:MaxRAMPercentage=75.0"   # heap = 75% of the limit, the rest is headroom
resources:
  requests: { memory: 512Mi }
  limits:   { memory: 512Mi }           # requests == limits for memory: predictable
```

#### A quieter way to fail
What if you raise the limit but leave the heap at its default? The JVM takes only **25%** of the limit. Our 250 MiB cache doesn't fit in that, so Java throws `OutOfMemoryError` in one background thread, and **the pod still says Running and Ready**. No restart, no alert, half a cache. That is why many teams add `-XX:+ExitOnOutOfMemoryError`: a clean crash is easier to see than a broken pod that looks healthy.

#### And the unit trap
`200M` is **decimal** megabytes (200,000,000 bytes ≈ 190.7Mi). `200Mi` is 209,715,200 bytes. Mixing them silently shrinks your budget. Always use `Mi`/`Gi`.

## Task

Stop the OOM kills:
1. Memory request and limit `512Mi` (binary units).
2. Remove the hard-coded `-Xmx`; use `-XX:MaxRAMPercentage=75.0` in `JAVA_TOOL_OPTIONS`.
3. Keep the 250 MiB cache. The service needs it, so removing it is not a fix.
4. All 3 replicas Running and Ready.

Check your work offline: `make check L=39-incident-oom`, then `make apply L=39-incident-oom && make verify L=39-incident-oom`.

See it fail first: `make broken L=39-incident-oom`.

## Over the board

**1. See the real failure first:**
```bash
make broken L=39-incident-oom
kubectl -n dojo-incident-oom-broken get pods --watch
```
The pod turns Ready, the cache fills at 10 MiB per second, and the kernel kills it. Read the evidence in the order you would at 02:14:
```bash
kubectl -n dojo-incident-oom-broken describe pod ledger-0 | grep -A4 "Last State"
kubectl -n dojo-incident-oom-broken logs ledger-0 --previous | tail -3
```
Notice what the log does **not** say. The process never got a chance to print an error. A log that simply stops is a clue in itself.

**2. Apply your fix and watch the cache finish:**
```bash
make apply L=39-incident-oom
kubectl -n dojo-incident-oom logs -f ledger-0
kubectl -n dojo-incident-oom top pod
```

**3. Try the quiet failure.** Delete the `JAVA_TOOL_OPTIONS` entry from your file and apply again. The pod stays Ready. How would you ever find out?
