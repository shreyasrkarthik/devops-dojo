# Namespaces, quotas & default limits

> Give each environment a fenced-off budget.

On a shared cluster, environments and teams are usually separated by **namespace**. Namespaces scope names, RBAC, NetworkPolicies, and resource budgets:

- **ResourceQuota** caps the *total* a namespace may request or limit (`requests.cpu`, `limits.memory`, `pods`, `persistentvolumeclaims`…).
- **LimitRange** sets *per-container* defaults and min/max values.

They interact in a way that surprises everyone once: **when a quota covers `requests.cpu`, every new pod MUST specify a CPU request**, or creation is rejected:

```
Error creating: pods "orders-api-…" is forbidden: failed quota: dev-quota:
  must specify limits.cpu,limits.memory,requests.cpu,requests.memory
```
Look carefully: the Deployment applies *fine*. The error appears on the **ReplicaSet** as a `FailedCreate` event, and the Deployment just sits at `0/2`. A LimitRange with `default`/`defaultRequest` fixes that by filling in values.

For dev/test/prod on one cluster (our KIND setup), namespaces + quotas are your blast-radius control. For real prod, most companies use **separate clusters** (and accounts/projects) per environment, which the Terraform module covers.

## Task

Create the `dev` environment:
1. Namespace `dev`.
2. ResourceQuota `dev-quota` in `dev`: `requests.cpu: "2"`, `requests.memory: 2Gi`, `limits.cpu: "4"`, `limits.memory: 4Gi`, `pods: "20"`.
3. LimitRange `dev-defaults` in `dev`, type `Container`: `defaultRequest` cpu `100m`/memory `128Mi`, `default` cpu `500m`/memory `256Mi`.
4. Deployment `orders-api` (2 replicas) in `dev` **without** a resources block. It must still start.

Check your work offline: `make check L=24-namespaces-quotas`, then `make apply L=24-namespaces-quotas && make verify L=24-namespaces-quotas`.
