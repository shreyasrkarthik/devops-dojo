# Requests, limits & QoS classes

> How the scheduler and the kernel decide who gets CPU and memory.

Every container should declare **requests** and usually **limits**:

| | What it means | Who uses it |
|---|---|---|
| `requests` | "Reserve this much for me" | **Scheduler**. A pod only fits on a node whose unreserved capacity ≥ the sum of its requests. Also used as the HPA baseline. |
| `limits` | "Never let me use more than this" | **Kernel (cgroups)**. CPU over the limit gets **throttled**. Memory over the limit gets **OOMKilled** (exit 137). |

Units: CPU in cores (`250m` = 0.25 core), memory in bytes with binary suffixes (`128Mi`, `1Gi`). Watch out: `128M` is decimal megabytes, which is a subtle difference.

#### QoS classes (decided by Kubernetes, not you)
- **Guaranteed**: every container has requests == limits for both CPU and memory. Evicted last under node pressure.
- **Burstable**: at least one request or limit is set, but not equal. The common case.
- **BestEffort**: nothing set. First to be evicted. Never do this in shared clusters.

#### Production opinions (and the debate)
- Always set **memory limits = memory requests** for predictable apps. Memory isn't compressible, so overcommitting it causes surprise OOMs on a busy node.
- **CPU limits are contentious.** Many teams set CPU requests and *no* CPU limit to avoid throttling latency spikes. Others need limits for fairness or chargeback. Know both sides; your platform team decides.
- The JVM (our `ledger` app) sizes its heap from the container memory limit. That's coming up in Incident Day.

## Task

`orders-api` is latency-sensitive, so make it **Guaranteed**:

- `requests` and `limits` both set to `cpu: 250m` and `memory: 128Mi`.

Check your work offline: `make check L=03-resources-qos`, then `make apply L=03-resources-qos && make verify L=03-resources-qos`.
