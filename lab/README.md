# DevOps Gambit lab kit (optional, runs on your machine)

The same lessons as the web app, as files, so you can run them against a **real** Kubernetes cluster in Docker (KIND).

## Prerequisites
Docker, [kind](https://kind.sigs.k8s.io/) ≥ 0.33, kubectl, helm ≥ 3.14, node ≥ 20 (for offline checks). Terraform ≥ 1.6 for module 9. Check with `make prereqs`.

## One-time setup
```bash
make cluster     # creates kind cluster "dojo": 1 control-plane + 2 workers
                 # installs ingress-nginx 4.15.1 + metrics-server 3.14.0 (scripts/addons.sh)
                 # builds devops-dojo/orders-api:{1.0.0,1.1.0} and devops-dojo/ledger:1.0.0 and loads them into the nodes
```
Ports 80/443 on your machine are mapped to ingress-nginx, so `curl -H 'Host: orders.localtest.me' http://localhost/` works. (`*.localtest.me` resolves to 127.0.0.1.)

## Per lesson
```bash
ls lessons                     # 01-welcome … 42-incident-outage
make start  L=13-services      # copies starter/ → lessons/13-services/work
$EDITOR lessons/13-services/work/service.yaml
make check  L=13-services      # same checks + simulated kubectl as the website (offline)
make apply  L=13-services      # kubectl/helm against the real cluster, namespace dojo-13
make verify L=13-services      # rollout status / endpoints / curl / job completion
make clean  L=13-services
make solution L=13-services    # apply + verify the reference solution
```
In the web app, **"Copy my current files as a script"** writes your editor files into `work/` for you.

Some lessons can also fail for real: `make broken L=39-incident-oom` or `make broken L=44-memory-500mb`. They run in their own namespace, and `make clean` removes both.

**Upgrading from an older cluster?** The node image, the add-ons and both apps changed, so recreate it once: `make down && make cluster`.

**Kubernetes 1.37 needs cgroup v2.** `make prereqs` tells you if your Docker has it. Current Docker Desktop does.

Extras: `make argocd` (lesson 37) and `make argo-rollouts` (lesson 38).

## Terraform track
`terraform/` is the reference stack from lessons 32–34: add-ons plus `orders-dev|test|prod` namespaces with quotas and the Helm chart. Run it on a cluster **without** the helm-installed add-ons:
```bash
make down && make cluster-bare images && make tf-up
curl -H 'Host: orders.dev.localtest.me' http://localhost/
make tf-down
```

## What's here
| Path | What |
|---|---|
| `apps/orders-api` | Go service + tests + distroless Dockerfile |
| `apps/ledger` | Java 21 service/batch + tests + Dockerfile |
| `charts/orders-api` | reference Helm chart (lesson 29 solution) with dev/test/prod values |
| `terraform/` | reference Terraform stack (lesson 34 solution) |
| `lessons/` | generated from `web/src/content/lessons`. **Don't edit here**; run `npm run lab` at the repo root |
| `tools/grade.mjs` | offline grader (bundled; no `npm install` needed) |
| `kind/cluster.yaml` | cluster definition |
