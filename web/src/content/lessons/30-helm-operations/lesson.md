---
id: helm-operations
title: Helm in production
module: helm
type: quiz
xp: 15
summary: upgrade --install, atomic, rollback, hooks, and what Helm will not do for you.
---
#### The deploy command you'll see in every pipeline
```bash
helm upgrade --install orders-api ./chart \
  --namespace prod --create-namespace \
  -f chart/values-prod.yaml \
  --set image.tag="$VERSION" \
  --atomic --timeout 5m          # --atomic implies --wait; on failure, roll back automatically
```
- `upgrade --install` is idempotent: it installs on the first run and upgrades after that.
- `--wait` waits for Deployments to be available, Jobs to complete, and so on. `--atomic` adds an automatic rollback if waiting fails or times out. **Without these, Helm reports success as soon as the API server accepts the YAML.**

#### Releases & history
Each upgrade stores a revision as a Secret (`sh.helm.release.v1.orders-api.v7`). Useful commands: `helm history orders-api`, `helm rollback orders-api 6`, `helm get manifest/values orders-api`. Install the `helm-diff` plugin and run `helm diff upgrade ...` in PRs to see the exact change.

#### Hooks
`helm.sh/hook: pre-upgrade` on a Job runs it before the upgrade (DB migrations). Hook resources aren't part of the release's normal lifecycle, so set `helm.sh/hook-delete-policy`.

#### What Helm does not do
- It doesn't detect drift. If someone runs `kubectl edit` in prod, Helm won't notice until the next upgrade overwrites it (or doesn't, depending on the field). GitOps tools (Argo CD) continuously compare and can self-heal.
- **CRDs** in `crds/` are installed once and never upgraded. Most operators ship CRDs separately for this reason.

## Task
Answer every question correctly.
