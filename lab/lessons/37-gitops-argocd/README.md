# GitOps with Argo CD

> Git is the source of truth; the cluster pulls and self-heals.

With **GitOps**, nobody runs `kubectl apply` or `helm upgrade` against prod. A controller **inside** the cluster (Argo CD or Flux) watches a Git repo and continuously makes the cluster match it:

- **Deploy** = merge a PR that changes a tag or values. **Rollback** = `git revert`. **Audit log** = `git log`.
- **Drift** gets detected and (optionally) reverted (`selfHeal`). Somebody's `kubectl edit` in prod is undone within minutes.
- CI never holds prod credentials. The cluster pulls.

An Argo CD **Application** = *source* (repo, path, revision, Helm options) + *destination* (cluster and namespace) + *sync policy*:

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: orders-dev
  namespace: argocd                       # Applications live in Argo CD's namespace
spec:
  project: default
  source:
    repoURL: https://github.com/shreyasrkarthik/devops-dojo.git
    path: lab/charts/orders-api
    targetRevision: main                  # dev tracks the branch
    helm:
      valueFiles: [values-dev.yaml]
  destination:
    server: https://kubernetes.default.svc
    namespace: orders-dev
  syncPolicy:
    automated: { prune: true, selfHeal: true }
    syncOptions: [CreateNamespace=true]
```

#### Promotion in GitOps
A common, simple model: **dev and test track `main`** and sync automatically. **Prod tracks a release tag** (`targetRevision: v1.4.0`) and syncs **manually**, by a human or a promotion job. Promoting = changing that tag in a PR.

`prune: true` deletes objects removed from Git, which is powerful and dangerous. `selfHeal: true` reverts manual changes. At scale, an **ApplicationSet** generates these Applications from a list or a directory instead of hand-writing three.

## Task

Write three Applications in namespace `argocd`: `orders-dev`, `orders-test`, `orders-prod`.
- Source: this repo, path `lab/charts/orders-api`, `valueFiles: [values-<env>.yaml]`.
- Destination: in-cluster server, namespace `orders-<env>`, with sync option `CreateNamespace=true`.
- dev and test: `targetRevision: main`, automated sync with `prune` and `selfHeal`.
- prod: `targetRevision: v1.0.0` and **no** automated sync.

Check your work offline: `make check L=37-gitops-argocd`, then `make apply L=37-gitops-argocd && make verify L=37-gitops-argocd`.
