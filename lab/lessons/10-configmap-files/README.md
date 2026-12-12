# Config files for the Java ledger

> Mount a ConfigMap as a file and learn the subPath trap.

Java and Spring apps usually want a **file** (`application.properties`, `application.yaml`), not env vars. A ConfigMap key can hold an entire file. Use a YAML block scalar (`|`) to keep the newlines:

```yaml
data:
  application.properties: |
    ledger.currency=USD
    ledger.flush-interval-ms=500
```

Mount it as a volume. **Each key becomes a file** in the mount directory:

```yaml
volumes:
  - name: config
    configMap:
      name: ledger-config
containers:
  - volumeMounts:
      - name: config
        mountPath: /config      # → /config/application.properties
        readOnly: true
```

#### The `subPath` trap
`subPath: application.properties` lets you drop a single file into an existing directory without hiding its other contents. The catch: **subPath mounts never receive ConfigMap updates.** A normal directory mount is updated by the kubelet within about a minute (through an atomic symlink swap). Prefer a dedicated directory, and point the app at it (`ledger` reads `/config/application.properties` by default).

#### Immutable ConfigMaps
`immutable: true` stops accidental edits and reduces API-server watch load in big clusters. You change config by creating `ledger-config-v2` and updating the reference, which also triggers a rollout. Helm-generated names with a hash suffix do exactly this.

## Task

The `ledger` service is currently configured with a dozen env vars. Move them into a file:

1. ConfigMap `ledger-config` with key `application.properties` containing `ledger.currency=USD` and `ledger.flush-interval-ms=500` (one per line).
2. Mount it into the `ledger` container at `/config`, **read-only**, **without** `subPath`.

Check your work offline: `make check L=10-configmap-files`, then `make apply L=10-configmap-files && make verify L=10-configmap-files`.
