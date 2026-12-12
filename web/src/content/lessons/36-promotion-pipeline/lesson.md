---
id: promotion-pipeline
title: A dev → test → prod promotion pipeline
module: environments
type: code
xp: 40
summary: Build once, promote the same artifact, gate prod with a human.
---
The rules of safe delivery fit on one slide:

1. **Build once.** CI builds the image *one time*, tags it immutably (git SHA or SemVer), and pushes it. Every environment deploys **that exact digest**. Rebuilding per environment means prod runs code that test never saw.
2. **Promote, don't rebuild.** dev → test → prod is a sequence of *deploys of the same tag* with different values files.
3. **Gate with evidence.** Each stage depends on the previous one succeeding (`needs:`). Smoke tests run after each deploy. Prod requires a **manual approval** (GitHub *environments* with required reviewers).
4. **Fail closed.** `helm upgrade --atomic` rolls back automatically on failure, and the pipeline goes red.
5. **Least privilege.** Use OIDC (`permissions: id-token: write`) to get short-lived cloud credentials instead of long-lived keys in secrets.

```yaml
jobs:
  build:            # test → build → push → expose the tag as an output
    outputs: { tag: ${{ steps.meta.outputs.tag }} }
  deploy-dev:
    needs: build
    environment: dev            # environment-scoped secrets + protection rules
  deploy-test:
    needs: deploy-dev
    environment: test
  deploy-prod:
    needs: deploy-test
    environment: prod           # configure "required reviewers" in repo settings
```

`concurrency: { group: deploy-${{ matrix.env }}, cancel-in-progress: false }` stops two pipelines from deploying to the same environment at once. Never cancel a deploy halfway through.

**Where does GitOps fit?** In a push-based pipeline (this lesson), CI runs `helm upgrade`. In pull-based GitOps (next lesson), CI only **commits the new tag to Git**, and Argo CD in the cluster applies it. Both are common; many companies use push for dev and GitOps for prod.

## Task
Rewrite `.github/workflows/deploy.yml`:
1. Trigger on `push` to `main` (plus `workflow_dispatch`). Top-level `permissions`: `contents: read`, `id-token: write`.
2. `build` job: runs `go test ./...`, builds and pushes `ghcr.io/${{ github.repository }}/orders-api:${{ github.sha }}`, and exposes the tag as a job **output**.
3. `deploy-dev` → `deploy-test` → `deploy-prod`, chained with `needs`, each with `environment:` set to its env name.
4. Each deploy runs `helm upgrade --install` with `--atomic`, `-f chart/values-<env>.yaml` and `--set image.tag=${{ needs.build.outputs.tag }}`. No `latest` anywhere.
5. Each deploy job sets `concurrency` with `cancel-in-progress: false`.
