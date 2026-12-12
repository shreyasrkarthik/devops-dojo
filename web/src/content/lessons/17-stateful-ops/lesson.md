---
id: stateful-ops
title: Operating StatefulSets
module: stateful
type: quiz
xp: 15
summary: Scaling, updates and storage lifecycles. Where the data-loss bugs hide.
---
#### Updates
`updateStrategy.type: RollingUpdate` (default) replaces pods **in reverse ordinal order** (2, 1, 0), waiting for each to be Ready. `rollingUpdate.partition: N` only updates ordinals ≥ N, which gives you a built-in canary: set `partition: 2`, verify `ledger-2`, then lower it.

`OnDelete` means nothing happens until you delete pods yourself. Operators sometimes use it for manual control.

#### podManagementPolicy
`OrderedReady` (default) starts 0, waits until it's Ready, then starts 1. **If `ledger-0` never becomes Ready, `ledger-1` is never created.** `Parallel` starts all at once, which is fine when replicas don't depend on each other's startup.

#### Storage lifecycle
- `volumeClaimTemplates` are **immutable** in most fields. Changing the size means a PVC resize (if the StorageClass allows `allowVolumeExpansion`) plus recreating the StatefulSet with `--cascade=orphan`.
- `persistentVolumeClaimRetentionPolicy: { whenScaled: Retain|Delete, whenDeleted: Retain|Delete }`. The default is Retain/Retain, which is safe but leaks volumes.
- A PVC's PV has a `reclaimPolicy`. `Delete` (the default for dynamic provisioning) destroys the disk when the PVC is deleted.

#### DNS
With headless Service `ledger` in namespace `prod`: `ledger-0.ledger.prod.svc.cluster.local` resolves to that pod. `ledger.prod.svc.cluster.local` returns **all** ready pod IPs.

## Task
Answer every question correctly.
