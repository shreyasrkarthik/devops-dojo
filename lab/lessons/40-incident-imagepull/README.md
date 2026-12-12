# Incident: ImagePullBackOff after a 'harmless' change

> Tags, pull policies and where images actually come from.

> **Slack, 10:42.** "I just switched us to `:latest` so we always get the newest build, and now nothing starts?"

`ErrImagePull` / `ImagePullBackOff` means the kubelet couldn't get the image. The event message tells you which of these it is:
- `not found` or `manifest unknown`: the **tag doesn't exist** (typo, or CI never pushed it).
- `pull access denied` / `unauthorized`: a private registry without `imagePullSecrets`, **or** an image that only exists locally.
- `i/o timeout`: network or proxy trouble from the node to the registry.

#### Pull policy defaults (memorize this)
| Tag | Default `imagePullPolicy` |
|---|---|
| `:latest` or no tag | `Always` |
| anything else | `IfNotPresent` |

In KIND, images are side-loaded (`kind load docker-image`) and **don't exist in any registry**. So `:latest` → `Always` → a pull from Docker Hub → `pull access denied`. Cloud clusters have their own version of this when a node can't reach a private registry.

The deeper lesson: `:latest` makes deployments **non-reproducible**. Two nodes can run different code, rollbacks don't roll back, and you can't tell what's running. Pin tags; pin digests (`@sha256:…`) for maximum safety.

## Task

Both workloads are stuck pulling. Fix the images:
- `orders-api` must run `1.1.0` and must not force a registry pull.
- The `ledger-report` Job's tag doesn't exist. The only ledger tag that exists is `1.0.0`.

Check your work offline: `make check L=40-incident-imagepull`, then `make apply L=40-incident-imagepull && make verify L=40-incident-imagepull`.
