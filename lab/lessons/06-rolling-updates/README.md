# Zero-downtime rolling updates

> maxSurge, maxUnavailable, minReadySeconds, and how rollbacks really work.

`strategy.rollingUpdate` controls how fast pods are replaced:

- **maxUnavailable**: how many pods below `replicas` you'll tolerate during the rollout. `0` = never drop capacity.
- **maxSurge**: how many extra pods above `replicas` may exist temporarily. Needs spare cluster capacity.
- **minReadySeconds**: a new pod must stay Ready this long before it counts as *available*. It catches apps that pass readiness and crash 3 seconds later.
- **progressDeadlineSeconds**: after this, the rollout is marked `ProgressDeadlineExceeded`, which is what `kubectl rollout status` and CD tools fail on.
- **revisionHistoryLimit**: how many old ReplicaSets to keep for `rollout undo`.

`maxUnavailable: 0, maxSurge: 1` is the classic "safe" setting: bring one new pod up, wait until it's ready and stable, kill one old pod, repeat.

`strategy.type: Recreate` kills everything first. Use it only when two versions must never run at once (e.g. a single RWO volume or an incompatible schema migration).

#### Operating a rollout
```bash
kubectl set image deploy/orders-api app=devops-dojo/orders-api:1.1.0
kubectl rollout status deploy/orders-api --timeout=3m   # blocks; non-zero exit on failure
kubectl rollout history deploy/orders-api
kubectl rollout undo deploy/orders-api [--to-revision=2]
kubectl rollout restart deploy/orders-api               # new ReplicaSet, same spec
```
`rollout restart` just stamps a `kubectl.kubernetes.io/restartedAt` annotation on the pod template. Changing the template is the only thing that triggers a rollout. Tools such as Argo Rollouts' restart work the same way.

**Critical gotcha:** a rollout only protects you if **readiness is honest**. With no readiness probe, a pod counts as ready as soon as its process starts, and a broken version rolls straight through.

## Task

Make `orders-api` roll out safely and ship version `1.1.0`:

1. `strategy: RollingUpdate` with `maxUnavailable: 0` and `maxSurge: 1`.
2. `minReadySeconds: 10`, `progressDeadlineSeconds: 180`, `revisionHistoryLimit: 5`.
3. Update the image to `devops-dojo/orders-api:1.1.0`.

Check your work offline: `make check L=06-rolling-updates`, then `make apply L=06-rolling-updates && make verify L=06-rolling-updates`.
