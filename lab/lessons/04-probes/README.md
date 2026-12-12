# Startup, readiness & liveness probes

> Tell Kubernetes when your app is alive, ready and done starting.

The kubelet can't see inside your process. Probes are how you tell it what "healthy" means.

| Probe | Question | On failure |
|---|---|---|
| **startupProbe** | "Has it finished starting?" | Liveness/readiness are paused until it passes; if it never does, the container is restarted |
| **readinessProbe** | "Should it receive traffic right now?" | Pod is removed from Service **endpoints** (no restart) |
| **livenessProbe** | "Is it wedged beyond recovery?" | Container is **killed and restarted** |

`orders-api` exposes `/healthz` (process is alive) and `/readyz` (dependencies OK and not shutting down).

#### Rules that prevent outages
- **Liveness must not check dependencies.** If the database blips and liveness fails, Kubernetes restarts *every* replica at once, and you've turned a DB hiccup into a full outage. Dependencies belong in readiness.
- **Use a startupProbe for slow starters** (JVMs!) instead of a huge `initialDelaySeconds` on liveness. Startup budget = `failureThreshold × periodSeconds`.
- **Reference ports by name** (`port: http`) so a port change happens in one place.
- **readiness ≠ liveness endpoint** for anything with dependencies.

```yaml
readinessProbe:
  httpGet: { path: /readyz, port: http }
  periodSeconds: 5
  failureThreshold: 3
```

## Task

Add all three probes to the `app` container:

1. **startupProbe**: `GET /healthz` on port `http`, with a startup budget of **at least 30s** (`failureThreshold × periodSeconds ≥ 30`).
2. **readinessProbe**: `GET /readyz` on port `http`.
3. **livenessProbe**: `GET /healthz` on port `http`.

Watch the kubectl tab: a probe pointing to the wrong path or port shows up as `Unhealthy` events.

Check your work offline: `make check L=04-probes`, then `make apply L=04-probes && make verify L=04-probes`.
