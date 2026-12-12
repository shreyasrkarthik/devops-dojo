# Debug: CreateContainerConfigError

> Pods stuck before the container even starts.

`CreateContainerConfigError` means the kubelet **couldn't build the container's configuration**, so the process never ran and there are **no logs**. `kubectl logs` will just say the container is waiting to start. The answer is always in **events**:

```bash
kubectl describe pod <pod>            # scroll to Events
kubectl get events --sort-by=.lastTimestamp
```

Typical messages:
- `Error: configmap "orders-confg" not found`: a typo in the name, or the ConfigMap lives in another namespace (references are **namespace-local**).
- `Error: couldn't find key LOG_LEVEL in ConfigMap dev/orders-config`: the key doesn't exist.
- `Error: secret "orders-db" not found`: the Secret wasn't created in this namespace (common when it's created by hand in dev and forgotten in test).

A related status, **`ContainerCreating` stuck forever**, usually means a volume can't mount (`FailedMount` event): the ConfigMap/Secret behind a *volume* is missing.

`optional: true` on a reference makes it non-fatal. Use that deliberately for genuinely optional config, never to silence a typo.

## Task

Three things are wrong. Get both replicas Running and Ready **without** making any reference `optional`.

Check your work offline: `make check L=12-debug-config`, then `make apply L=12-debug-config && make verify L=12-debug-config`.
