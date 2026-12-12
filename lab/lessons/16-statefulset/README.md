# StatefulSet for the Java ledger

> Stable names, stable storage, ordered startup.

`ledger` appends every entry to `/data/ledger.log`, and each replica owns its own log. That breaks the Deployment model in three ways:

| Need | Deployment | **StatefulSet** |
|---|---|---|
| Stable identity | random names (`ledger-7c9f…-x2kq`) | `ledger-0`, `ledger-1`, `ledger-2`, forever |
| Own storage per replica | all replicas share one PVC (or none) | `volumeClaimTemplates` → `data-ledger-0`, `data-ledger-1`… |
| Stable network name | only the Service name | `ledger-0.ledger.<ns>.svc.cluster.local` via a **headless** Service |
| Ordering | all at once | create 0→N, delete N→0, wait for Ready in between (default `OrderedReady`) |

```yaml
apiVersion: v1
kind: Service
metadata: { name: ledger }
spec:
  clusterIP: None              # headless → DNS A-records per pod
  selector: { app: ledger }
  ports: [{ name: http, port: 8081, targetPort: http }]
---
apiVersion: apps/v1
kind: StatefulSet
metadata: { name: ledger }
spec:
  serviceName: ledger          # the governing headless Service
  replicas: 3
  selector: { matchLabels: { app: ledger } }
  template: { ... volumeMounts: [{ name: data, mountPath: /data }] ... }
  volumeClaimTemplates:
    - metadata: { name: data }
      spec:
        accessModes: ["ReadWriteOnce"]
        storageClassName: standard   # KIND's local-path provisioner
        resources: { requests: { storage: 1Gi } }
```

**PVCs outlive pods.** Delete `ledger-1` and it comes back as `ledger-1` and reattaches `data-ledger-1`. By default, scaling down or deleting the StatefulSet **keeps** the PVCs (`persistentVolumeClaimRetentionPolicy` changes that).

**Don't run your production database like this unless you have to.** A managed DB (RDS, Cloud SQL) or a proper operator (CloudNativePG, Strimzi) handles backups, failover and upgrades that a raw StatefulSet doesn't. StatefulSets are the building block those operators use.

## Task

Run `ledger` as a StatefulSet:
1. Headless Service `ledger` (`clusterIP: None`), port 8081 → named port `http`.
2. StatefulSet `ledger`: `serviceName: ledger`, 3 replicas, `args: ["server"]`.
3. `volumeClaimTemplates` named `data`: `ReadWriteOnce`, `storageClassName: standard`, `1Gi`, mounted at `/data`.
4. readiness on `/health/ready`, liveness on `/health/live` (port `http`).

Check your work offline: `make check L=16-statefulset`, then `make apply L=16-statefulset && make verify L=16-statefulset`.
