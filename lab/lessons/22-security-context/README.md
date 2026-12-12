# Locking down the pod

> Non-root, read-only root filesystem, no capabilities, no stray tokens.

Most clusters enforce the **Pod Security Standards** `restricted` profile (via Pod Security Admission or Kyverno/OPA policies). If you don't comply, your pod is rejected in prod even though it worked in dev. The baseline every service should meet:

```yaml
spec:
  automountServiceAccountToken: false      # app doesn't call the K8s API → no token in the pod
  serviceAccountName: orders-api           # dedicated identity (for IRSA/Workload Identity later)
  securityContext:                         # POD level
    runAsNonRoot: true
    runAsUser: 65532                       # distroless "nonroot"
    runAsGroup: 65532
    seccompProfile: { type: RuntimeDefault }
  containers:
    - securityContext:                     # CONTAINER level
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities: { drop: ["ALL"] }
```

#### Why each line matters
- **runAsNonRoot**: the kubelet refuses to start a container that would run as UID 0. A container escape then lands as an unprivileged user.
- **readOnlyRootFilesystem**: an attacker can't drop binaries or modify the app. Apps that need scratch space get an `emptyDir` mounted at `/tmp`. **This breaks a lot of apps the first time**, so test it in dev.
- **drop ALL capabilities**: removes things like `NET_RAW` (packet spoofing). Add back only what's needed (`NET_BIND_SERVICE` to bind below port 1024).
- **automountServiceAccountToken: false**: by default every pod gets a token that can talk to the API server. If the app is compromised, so is that token.

`orders-api` is built `FROM gcr.io/distroless/static:nonroot` (UID 65532), so it passes all of this out of the box. Many off-the-shelf images don't.

## Task

Harden `orders-api` to meet the `restricted` profile:
1. Create ServiceAccount `orders-api` with `automountServiceAccountToken: false`, and use it in the pod (also set it to `false` on the pod spec).
2. Pod `securityContext`: `runAsNonRoot: true`, `runAsUser: 65532`, `seccompProfile.type: RuntimeDefault`.
3. Container `securityContext`: `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, drop `ALL` capabilities.
4. Mount an `emptyDir` at `/tmp`.

Check your work offline: `make check L=22-security-context`, then `make apply L=22-security-context && make verify L=22-security-context`.
