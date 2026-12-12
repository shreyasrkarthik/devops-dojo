# ReplicaSets: keep N copies alive

> Your first controller. Declare a count, and Kubernetes holds it there.

A **ReplicaSet** has one job: **keep exactly N Pods matching a template running at all times.** It's the reconciliation loop from the cluster lesson, made concrete.

<svg class="dg" viewBox="0 0 640 170" role="img" aria-label="ReplicaSet wants 3 pods; one dies; a new one is created">
<rect class="dg-ctrl" x="10" y="50" width="170" height="70" rx="10"/><text class="dg-t dg-w" x="95" y="80">ReplicaSet</text><text class="dg-s dg-w" x="95" y="102">want: 3</text>
<path class="dg-arrow" d="M184 85 H236"/>
<rect class="dg-pod" x="240" y="20" width="110" height="40" rx="8"/><text class="dg-s dg-w" x="295" y="45">pod-abc12</text>
<rect class="dg-pod dg-dead" x="240" y="66" width="110" height="40" rx="8"/><text class="dg-s" x="295" y="91">pod-def34 ✗</text>
<rect class="dg-pod" x="240" y="112" width="110" height="40" rx="8"/><text class="dg-s dg-w" x="295" y="137">pod-ghi56</text>
<path class="dg-arrow" d="M356 86 H420"/><text class="dg-s" x="388" y="76">sees 2</text>
<rect class="dg-pod dg-new" x="430" y="66" width="190" height="40" rx="8"/><text class="dg-s dg-w" x="525" y="91">creates pod-xyz78</text>
</svg>

```yaml
apiVersion: apps/v1          # ReplicaSets live in the "apps" API group
kind: ReplicaSet
metadata:
  name: orders-api
spec:
  replicas: 3                # desired count
  selector:                  # which pods COUNT as mine?
    matchLabels:
      app: orders-api
  template:                  # how to make a new pod when one is missing
    metadata:
      labels:
        app: orders-api      # MUST match the selector
    spec:
      containers:
        - name: app
          image: devops-dojo/orders-api:1.0.0
```

### The two halves that must agree
- **`selector`** is how the ReplicaSet *counts* its pods: "any pod with label `app=orders-api` is one of mine".
- **`template`** is the pod recipe it uses when the count is too low.

If the template's labels don't match the selector, the ReplicaSet would create pods it doesn't count, forever. The API server refuses that with `selector does not match template labels`. Labels are the glue of Kubernetes (lesson 12).

### Where you'll use this
In practice you almost never write a ReplicaSet yourself. A **Deployment** (next lesson) creates and manages ReplicaSets for you, and adds safe updates. But every Deployment you run *is* ReplicaSets underneath, so when you see `orders-api-7c9f8d6b5d` in pod names, that middle chunk is the ReplicaSet.

## Task

Write `replicaset.yaml`: a ReplicaSet named `orders-api` that keeps **3** pods of `devops-dojo/orders-api:1.0.0` running (container name `app`, port `8080` named `http`). Make sure the selector and template labels agree.

Check your work offline: `make check L=00-08-replicasets`, then `make apply L=00-08-replicasets && make verify L=00-08-replicasets`.
