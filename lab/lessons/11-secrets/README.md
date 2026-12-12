# Secrets without fooling yourself

> What a Kubernetes Secret protects, and what it doesn't.

A **Secret** looks like a ConfigMap, but:
- Values in `data:` are **base64-encoded**. That's an *encoding*, not encryption. Anyone who can `kubectl get secret -o yaml` can read it.
- `stringData:` lets you write plain text; the API server encodes it for you. It's write-only and never shown back.
- What protection exists comes from **RBAC** (who can read Secrets), **encryption at rest** in etcd (a cluster setting), and not mounting them where they aren't needed.

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: orders-db
type: Opaque
stringData:
  DB_PASSWORD: s3cr3t-for-dev-only
```

#### The rule you must not break
**Never commit real secret values to Git**, base64 or not. Real teams use one of:
- **External Secrets Operator**: syncs from AWS Secrets Manager / GCP Secret Manager / Vault into a K8s Secret.
- **Sealed Secrets** or **SOPS**: encrypted files that are safe to commit, decrypted in-cluster.
- **CSI Secrets Store driver**: mounts secrets straight from the vault, no K8s Secret object at all.

In this course a throwaway dev password in a manifest is fine. In the lab you'll also do it the imperative way: `kubectl create secret generic orders-db --from-literal=DB_PASSWORD=...`.

#### Env var or file?
Env vars leak into crash dumps, `/proc`, and child processes, and they never rotate. Files (secret volumes) are updated live and are generally preferred for rotation. `orders-api` reads `DB_PASSWORD` from env, so we'll use `secretKeyRef`.

## Task

`orders-api` refuses to start without a DB password when `REQUIRE_DB_PASSWORD=true`. Run it once to see the crash.

1. Create Secret `orders-db` (type `Opaque`) using **`stringData`** with key `DB_PASSWORD`.
2. Inject it as env var `DB_PASSWORD` via `secretKeyRef`. Don't hard-code the value in the Deployment.

Check your work offline: `make check L=11-secrets`, then `make apply L=11-secrets && make verify L=11-secrets`.
