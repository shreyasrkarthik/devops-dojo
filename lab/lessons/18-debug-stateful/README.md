# Debug: ledger-0 stuck in Pending

> Storage classes, mount names, and a JVM that will not fit.

`Pending` means **the scheduler couldn't place the pod**. The event says why:

- `pod has unbound immediate PersistentVolumeClaims`: check `kubectl get pvc`. A PVC stuck in `Pending` usually points to a missing StorageClass (`kubectl get storageclass`) or a provisioner that's down.
- `Insufficient cpu/memory`: requests are larger than any node's free capacity.
- `didn't match Pod's node affinity/selector`: a `nodeSelector` that no node satisfies.

Cloud clusters name their classes `gp3`, `premium-rwo` and so on, while KIND has only `standard`. Copying a prod manifest to a local cluster breaks right here, which is why the StorageClass belongs in **per-environment values** (Helm module).

After it schedules, a JVM with too little memory gets `OOMKilled` (exit 137) or fails with *Could not reserve enough space for object heap*. The JVM needs heap **plus** metaspace, thread stacks and code cache. Give the container a limit well above the heap.

## Task

Fix the StatefulSet so all 3 replicas run in the KIND cluster:
- The cluster's only StorageClass is `standard`.
- Read the apply error carefully: something about volume names.
- The JVM needs at least `512Mi`.

Check your work offline: `make check L=18-debug-stateful`, then `make apply L=18-debug-stateful && make verify L=18-debug-stateful`.
