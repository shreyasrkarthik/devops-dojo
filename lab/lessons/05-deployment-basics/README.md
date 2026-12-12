# Deployments, ReplicaSets & selectors

> Turn one fragile Pod into a self-healing fleet.

A **Deployment** manages **ReplicaSets**, which manage **Pods**:

```
Deployment orders-api          (desired: 3 replicas of template T2)
 ├── ReplicaSet orders-api-7c9f…  template T2 → 3 pods   ← current
 └── ReplicaSet orders-api-5d4b…  template T1 → 0 pods   ← kept for rollback
```

Change anything in `spec.template` (image, env, resources…) and the Deployment creates a **new ReplicaSet** and shifts pods over (that's the rollout). Change only `replicas` and the existing ReplicaSet scales; no rollout happens.

#### The selector contract
- `spec.selector.matchLabels` says *which pods this Deployment owns*.
- `spec.template.metadata.labels` are the labels new pods get.
- The template labels **must include** every selector label, or the API server rejects the object.
- `selector` is **immutable** after creation. Changing it means delete and recreate, so get it right once. Keep it minimal (`app: orders-api`) and put extra labels (version, team) only on the template.

#### Pod name anatomy
`orders-api-7c9f8d6b5d-x2kqp` = deployment name + **pod-template-hash** (the ReplicaSet) + random suffix. When you see two hashes in `kubectl get pods`, a rollout is in progress.

## Task

Convert the bare Pod into a Deployment named `orders-api`:

1. `apiVersion: apps/v1`, `replicas: 3`.
2. `selector.matchLabels: { app: orders-api }`.
3. Pod template labels include `app: orders-api` plus `tier: backend` (template only, **not** in the selector).
4. Keep the container, resources and probes from the previous lessons.

Check your work offline: `make check L=05-deployment-basics`, then `make apply L=05-deployment-basics && make verify L=05-deployment-basics`.
