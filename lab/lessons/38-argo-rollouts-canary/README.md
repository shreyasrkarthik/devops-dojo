# Canary releases with Argo Rollouts

> Shift traffic gradually, pause, and abort before users notice.

A Deployment's rolling update has two problems for risky releases: it can't **pause partway** on purpose, and it can't **roll back on metrics**. **Argo Rollouts** replaces the Deployment with a `Rollout` CRD (same pod template) that adds canary and blue-green strategies:

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata: { name: orders-api }
spec:
  replicas: 5
  selector: { matchLabels: { app: orders-api } }
  template: { ...exactly like a Deployment... }
  strategy:
    canary:
      steps:
        - setWeight: 20          # ~20% of pods (or traffic, with a mesh/ingress integration) on v2
        - pause: { duration: 60s }
        - setWeight: 50
        - pause: {}              # wait for a human: kubectl argo rollouts promote orders-api
        # after the last step → 100%
```
#### Day-2 commands
```bash
kubectl argo rollouts get rollout orders-api --watch
kubectl argo rollouts promote orders-api      # continue past a pause
kubectl argo rollouts abort orders-api        # back to stable immediately
kubectl argo rollouts restart orders-api      # sets spec.restartAt → pods recycled, respecting maxUnavailable
```
`restart` doesn't create a new revision. It recycles pods of the current version, which is useful after rotating a mounted secret. Automating it across many teams' Rollouts is a common platform task; watch out for `maxUnavailable` and PDBs so you don't take a service below capacity.

Without a traffic router (Istio, NGINX, ALB…), weights are approximated with **pod ratios**: `setWeight: 20` with 5 replicas means 1 canary pod. Add an `AnalysisTemplate` (a Prometheus query) to abort automatically when the error rate rises. That's "progressive delivery".

## Task

Convert the Deployment into an Argo `Rollout` named `orders-api` (5 replicas, `revisionHistoryLimit: 3`) with canary steps: **20% → pause 60s → 50% → manual pause (no duration)**. Keep the pod template and the Service unchanged.

Check your work offline: `make check L=38-argo-rollouts-canary`, then `make apply L=38-argo-rollouts-canary && make verify L=38-argo-rollouts-canary`.
