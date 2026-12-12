# Incident: ledger restarts every few minutes

> OOMKilled, exit code 137, and how the JVM sees container memory.

> **PagerDuty, 02:14.** `ledger` pods restarting. RESTARTS climbing. Last State: `OOMKilled`, exit code `137`.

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

#### And the unit trap
`200M` is **decimal** megabytes (200,000,000 bytes ≈ 190.7Mi). `200Mi` is 209,715,200 bytes. Mixing them silently shrinks your budget. Always use `Mi`/`Gi`.

## Task

Stop the OOM kills:
1. Memory request and limit `512Mi` (binary units).
2. Remove the hard-coded `-Xmx`; use `-XX:MaxRAMPercentage=75.0` in `JAVA_TOOL_OPTIONS`.
3. All 3 replicas Running and Ready.

Check your work offline: `make check L=39-incident-oom`, then `make apply L=39-incident-oom && make verify L=39-incident-oom`.
