# Incident: new release stuck in Pending

> The scheduler is telling you exactly why. Read the whole message.

> **Deploy channel, 15:03.** "Release is stuck at 0/3 for 20 minutes. Old pods are fine. Nothing in the logs."

There are no logs because **the containers never started**. The pods are `Pending`, so the scheduler couldn't place them. Its explanation is in the events:
```
0/3 nodes are available: 1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: },
2 Insufficient cpu. preemption: 0/3 nodes are available: ...
```
Read it as a **tally over all nodes**: every node is listed once with the first reason it was rejected.

| Reason | Usual cause |
|---|---|
| `Insufficient cpu/memory` | requests larger than any node's free allocatable. Often a unit typo: `cpu: 8` instead of `800m` |
| `didn't match Pod's node affinity/selector` | a `nodeSelector` or affinity copied from another cluster (`disktype: ssd`) |
| `had untolerated taint` | dedicated or control-plane nodes; you need a toleration (only if that's intended) |
| `unbound immediate PersistentVolumeClaims` | PVC Pending: wrong StorageClass, or a zone mismatch |

`kubectl describe node` shows *Allocatable* vs *Allocated resources*. That's the ground truth for "Insufficient".

## Task

The manifest came from the prod cluster's repo. Make it schedulable on the KIND cluster:
- The intended CPU request was **800 millicores**.
- KIND nodes have no `disktype` label.
- The only StorageClass is `standard`.

Check your work offline: `make check L=41-incident-pending`, then `make apply L=41-incident-pending && make verify L=41-incident-pending`.
