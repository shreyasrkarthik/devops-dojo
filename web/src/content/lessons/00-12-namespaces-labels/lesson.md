---
id: namespaces-labels
title: Namespaces and labels
module: basics
type: concept
xp: 15
summary: How objects are grouped (namespaces) and found (labels and selectors).
---
### Namespaces: folders for objects
A **namespace** is a named group of objects inside one cluster. Names only need to be unique **within** a namespace, so `orders-api` can exist in both `dev` and `prod`.

Teams use namespaces for:
- **environments or teams** on a shared cluster (`orders-dev`, `orders-prod`, `payments`);
- **access control**: "the payments team can edit only the `payments` namespace";
- **budgets**: a ResourceQuota caps total CPU and memory per namespace.

Clusters start with `default` (where things go if you don't say), `kube-system` (Kubernetes' own components), and a few others. Use `-n <namespace>` with kubectl, or set `metadata.namespace`.

A few objects aren't in any namespace because they belong to the whole cluster: **Nodes**, **Namespaces** themselves, **PersistentVolumes**, **ClusterRoles**.

### Labels: sticky notes that make everything connect
A **label** is a key/value tag on an object's metadata:
```yaml
metadata:
  labels:
    app: orders-api
    tier: backend
    env: prod
```
A **selector** is a query over labels. **This is how Kubernetes objects find each other**, not by name:

<svg class="dg" viewBox="0 0 640 170" role="img" aria-label="ReplicaSet, Service and PodDisruptionBudget all select pods by the label app=orders-api">
<rect class="dg-ctrl" x="10" y="14" width="190" height="40" rx="8"/><text class="dg-s dg-w" x="105" y="39">ReplicaSet: app=orders-api</text>
<rect class="dg-ctrl" x="10" y="66" width="190" height="40" rx="8"/><text class="dg-s dg-w" x="105" y="91">Service: app=orders-api</text>
<rect class="dg-ctrl" x="10" y="118" width="190" height="40" rx="8"/><text class="dg-s dg-w" x="105" y="143">PDB: app=orders-api</text>
<path class="dg-arrow" d="M204 34 L300 80"/><path class="dg-arrow" d="M204 86 H300"/><path class="dg-arrow" d="M204 138 L300 92"/>
<rect class="dg-pod" x="304" y="58" width="150" height="56" rx="8"/><text class="dg-s dg-w" x="379" y="82">pod</text><text class="dg-s dg-w" x="379" y="100">app=orders-api</text>
<rect class="dg-pod dg-dead" x="480" y="58" width="150" height="56" rx="8"/><text class="dg-s" x="555" y="82">pod</text><text class="dg-s" x="555" y="100">app=orders (typo!)</text>
</svg>

- A ReplicaSet/Deployment **counts** its pods by selector.
- A Service **routes to** pods by selector.
- A PodDisruptionBudget **protects** pods by selector.

So a one-character label typo silently disconnects things: the Service has no endpoints, the Deployment thinks it has 0 pods. You'll debug exactly that in the Networking module.

```bash
kubectl get pods -l app=orders-api            # filter by label
kubectl get pods --show-labels                # show all labels
```

### Annotations
Like labels, but for **non-identifying** information that tools read: build info, `kubectl.kubernetes.io/restartedAt`, Ingress controller settings. You can't select on annotations.

## Task
Answer the checkpoint questions.
