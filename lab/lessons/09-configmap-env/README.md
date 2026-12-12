# ConfigMaps as environment variables

> Separate config from the image so one build runs in every environment.

**Build once, configure per environment.** The same `orders-api:1.0.0` image runs in dev, test and prod. Only configuration changes. A **ConfigMap** holds non-secret key/value config:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-config
data:
  APP_ENV: dev
  LOG_LEVEL: debug
  FEATURE_FAST_CHECKOUT: "true"   # quote it! data values must be strings
```

Two ways to feed it into env vars:

```yaml
envFrom:                      # every key becomes an env var
  - configMapRef:
      name: orders-config
env:                          # pick one key, optionally rename it
  - name: LOG_LEVEL
    valueFrom:
      configMapKeyRef: { name: orders-config, key: LOG_LEVEL }
```

`env` entries win over `envFrom` when names collide. Keys must be valid env var names for `envFrom` (invalid ones are silently skipped and reported as an event).

#### YAML type traps
`data` values must be strings. Unquoted `true`, `8080`, `1.10` and `no` are parsed as bool or number by YAML and **rejected by the API server**. `1.10` would even become `1.1`. When in doubt, quote it.

## Task

1. Create ConfigMap `orders-config` with `APP_ENV: dev`, `LOG_LEVEL: debug`, `GREETING: "hello from dev"` and `FEATURE_FAST_CHECKOUT: "true"`.
2. Load **all** keys into the `app` container with `envFrom`.
3. Remove the hard-coded `env` entries from the Deployment.

Check your work offline: `make check L=09-configmap-env`, then `make apply L=09-configmap-env && make verify L=09-configmap-env`.
