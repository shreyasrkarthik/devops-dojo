# Rolling pods when config changes

> The checksum annotation pattern, and the finished production chart.

Remember the rollout table: editing a ConfigMap used via `envFrom` **doesn't restart pods**. So `helm upgrade` with a new `logLevel` updates the ConfigMap, the pods keep the old value, and nobody notices until an incident.

The standard fix is to put a hash of the rendered ConfigMap on the **pod template**:

```yaml
spec:
  template:
    metadata:
      annotations:
        checksum/config: {{ include (print $.Template.BasePath "/configmap.yaml") . | sha256sum }}
```

- `include` with a template file path renders that file.
- `$` is the root context (safe inside `with`/`range`, where `.` changes).
- If the config changes, the hash changes, the pod template changes, and you get a **normal rolling update**. If config is unchanged, the hash is stable and there's no restart.

Alternatives: hash-suffixed ConfigMap names (Kustomize `configMapGenerator` does this), or the **Reloader** controller, which watches ConfigMaps and restarts workloads. All three exist in real companies.

This lesson's solution is the **complete chart** used by the lab and by the Terraform module, so you're about to deploy your own work.

## Task

Add the `checksum/config` annotation to the Deployment's **pod template**, hashing the rendered `configmap.yaml`. Dev and prod have different config, so their hashes must differ.

Check your work offline: `make check L=29-config-checksum`, then `make apply L=29-config-checksum && make verify L=29-config-checksum`.
