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
