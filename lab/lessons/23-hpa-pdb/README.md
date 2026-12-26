# Autoscaling & disruption budgets

> Scale with load, and survive node drains without an outage.

#### HorizontalPodAutoscaler (autoscaling/v2)
The HPA adjusts `replicas` on a Deployment to keep a metric near a target:

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: orders-api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: orders-api }
  minReplicas: 2
  maxReplicas: 6
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: 70 }   # % of the CPU *request*
```
- Utilization is measured **against requests**. No CPU request means `<unknown>` targets and the HPA does nothing (event: `missing request for cpu`).
- It needs **metrics-server** (installed by the lab/Terraform add-ons).
- Once an HPA owns `replicas`, **remove `replicas` from your Deployment manifest** (or the Helm template). Otherwise every deploy resets it and fights the autoscaler.
- **It is slow on purpose.** Metrics are collected about every 15 seconds, then new pods must start and become Ready. Expect a minute or more. An HPA handles growth, not a sudden spike.

#### PodDisruptionBudget
Node upgrades and drains *evict* pods. A PDB limits how many can be voluntarily evicted at once:

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: orders-api }
spec:
  minAvailable: 1           # or maxUnavailable: 1. Never both.
  selector: { matchLabels: { app: orders-api } }
```
**Trap:** `minAvailable: 1` with `replicas: 1` allows **0** disruptions, so node drains hang forever and the platform team comes looking for you. Pair PDBs with ≥2 replicas.

## Task

1. Remove `replicas` from the Deployment and add an HPA `orders-api`: min 2, max 6, CPU utilization 70%.
2. Give the container a CPU request of `200m` (memory request/limit `128Mi`).
3. Add PDB `orders-api` with `maxUnavailable: 1` selecting `app: orders-api`.

Check your work offline: `make check L=23-hpa-pdb`, then `make apply L=23-hpa-pdb && make verify L=23-hpa-pdb`.

## Over the board

Run `make start` and `make apply` first. Then make the cluster work for it. Open two terminals.

**1. Watch the autoscaler** (terminal 1):
```bash
kubectl -n dojo-hpa-pdb get hpa orders-api --watch
```

**2. Send expensive requests** (terminal 2). Each one keeps a CPU core busy for 25 ms, and 40 arrive every second. That is about one full core of work:
```bash
kubectl -n dojo-hpa-pdb run load --image=devops-dojo/orders-api:1.0.0 --restart=Never -- \
  load -url "http://orders-api/lab/burn?ms=25" -rps 40 -duration 180s
kubectl -n dojo-hpa-pdb logs -f load
```

**3. Time it.** How many seconds until the first new pod is Ready? What happened to `p99` in the load output while you waited? That gap is the part an HPA cannot save you from.

**4. Stop and watch it shrink.** After the load ends, the HPA waits about 5 minutes before removing pods, so it doesn't flap:
```bash
kubectl -n dojo-hpa-pdb delete pod load
```
`make verify` does the same thing and fails if your HPA never scales up.
