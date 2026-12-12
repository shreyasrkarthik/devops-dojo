# DevOps Dojo ⎈

A hands-on course, in the spirit of boot.dev, that takes a backend engineer (Go/Java) from "I can write a Dockerfile" to confidently shipping services on Kubernetes with Helm and Terraform across **dev → test → prod**.

- **42 lessons in 11 modules.** Each one has theory, then a task you solve by writing real YAML, Helm templates, Terraform or CI pipelines in an in-browser editor.
- **A cluster simulator that talks like a real one.** Your files go to a simulated 3-node KIND cluster, which answers with real API-server errors (`selector does not match template labels`, `strict decoding error: unknown field…`), pod states (`CreateContainerConfigError`, `ImagePullBackOff`, `OOMKilled`, `Pending`…), events, endpoints, and `curl` through ingress-nginx. Helm charts render with a Go-template engine checked against real `helm template` in CI, and Terraform produces a plan.
- **Optional real cluster.** Every lesson also exists in [`lab/`](lab/) as files plus `make start / check / apply / verify`, using the same two apps on your own KIND cluster.
- **Progress, XP, levels and streaks** are saved automatically: to your account when opened as a Claude artifact, otherwise in the browser. There's export/import too.

> Honest scope: a week of focused work makes you *productive and dangerous in a good way*. Expertise still comes from running real systems. The incident lessons get you as close to that as a course can.

## The two apps you'll operate

| | Language | Shape | Used for |
|---|---|---|---|
| [`orders-api`](lab/apps/orders-api) | Go (stdlib) | stateless HTTP API: `/healthz`, `/readyz`, `/metrics`, graceful SIGTERM drain | Pods, Deployments, config, Services, Ingress, Helm, Terraform |
| [`ledger`](lab/apps/ledger) | Java 21 (no deps) | `server`: stateful append-only log on `/data`. `report`: batch job | StatefulSets, PVCs, Jobs, CronJobs, JVM memory incidents |

## Curriculum

| Module | Lessons |
|---|---|
| **Foundations** | How the cluster really works _(quiz)_ · Your first Pod · Requests, limits & QoS classes · Startup, readiness & liveness probes |
| **Deployments** | Deployments, ReplicaSets & selectors · Zero-downtime rolling updates · Debug: the Deployment that won't apply _(debug)_ · Rollout scenarios _(quiz)_ |
| **ConfigMaps & Secrets** | ConfigMaps as environment variables · Config files for the Java ledger · Secrets without fooling yourself · Debug: CreateContainerConfigError _(debug)_ |
| **Services & Ingress** | Services & endpoints · Ingress with ingress-nginx · Debug: 503 from the ingress _(debug)_ |
| **StatefulSets** | StatefulSet for the Java ledger · Operating StatefulSets _(quiz)_ · Debug: ledger-0 stuck in Pending _(debug)_ |
| **Jobs & CronJobs** | Jobs that finish (and fail) properly · CronJobs and the overlap problem · Batch patterns & migrations _(quiz)_ |
| **Production Hardening** | Locking down the pod · Autoscaling & disruption budgets · Namespaces, quotas & default limits |
| **Helm Charts** | Anatomy of a Helm chart · Templates, helpers & labels · One chart, three environments · Optional resources & toggles · Rolling pods when config changes · Helm in production _(quiz)_ |
| **Terraform & Add-ons** | Terraform basics & a KIND cluster as code · Cluster add-ons with helm_release · Variables, validation & per-environment tfvars · Modules & for_each over environments · State, drift & team workflows _(quiz)_ |
| **Dev → Test → Prod** | A dev → test → prod promotion pipeline · GitOps with Argo CD · Canary releases with Argo Rollouts |
| **Incident Day** | Incident: ledger restarts every few minutes _(debug)_ · Incident: ImagePullBackOff after a 'harmless' change _(debug)_ · Incident: new release stuck in Pending _(debug)_ · Boss fight: full outage on orders.localtest.me _(boss)_ |

## Quick start

**Use the course**: open the published web app (GitHub Pages, if enabled; see below), or build it yourself:

```bash
npm ci
npm run build          # → web/dist/index.html (one self-contained file; open it in a browser)
```

**Run lessons on a real cluster** (optional; needs Docker, kind, kubectl, helm, node, plus terraform for module 9):

```bash
cd lab
make cluster                 # KIND (1 control-plane + 2 workers) + ingress-nginx + metrics-server + app images
make start  L=02-first-pod   # copy the starter to lessons/02-first-pod/work
make check  L=02-first-pod   # the website's checks, offline
make apply  L=02-first-pod && make verify L=02-first-pod
```
See [`lab/README.md`](lab/README.md).

## How it's built

```
web/src/engine/     YAML + HCL parsers, Helm (Go template) renderer, cluster simulator, grader
web/src/content/    lessons/<NN-slug>/{lesson.md, checks.js, starter/, solution/}  ← single source of truth
web/src/app/        UI (vanilla JS + CodeMirror 6), progress storage
scripts/            build (single-file HTML), gen-lab (exports lessons to lab/), CI helpers
lab/                apps, KIND config, Makefile, generated lessons, reference Helm chart, Terraform stack
```

A lesson is a folder: `lesson.md` (frontmatter + theory + `## Task`), `starter/` and `solution/` files, and `checks.js`. Checks are small functions over the parsed objects, the simulated cluster, the rendered chart or the Terraform plan. To add a lesson, add a folder and run `npm test`.

## Testing (what "highly tested" means here)

| Layer | What runs | Where |
|---|---|---|
| Lesson consistency | every solution passes **all** checks; every starter **fails** at least one; quizzes are well-formed | `npm test` |
| Engine | parsers, Helm functions/errors, simulator behaviors (validation errors, probes, OOM, scheduling, quotas, ingress) | `npm test` |
| Browser E2E | desktop + mobile; **every code lesson's solution typed into the real editor and passing**; persistence, import/export, quiz, reveal-solution | `npm run test:e2e` (Playwright) |
| Apps | `go vet`, `go test -race`; Java tests; Docker builds | CI `apps` |
| Real tools | **in-browser Helm renderer vs real `helm template`** (object-by-object); `kubeconform -strict` on every solution manifest and rendered chart; `helm lint`; `terraform validate` on every Terraform lesson | CI `manifests`, `terraform` |
| Real cluster | every lesson solution **applied and verified on KIND** (rollouts, Ready pods, Jobs complete, PVCs bound, curl via ingress); full Terraform stack applied and curled per environment | `kind-e2e` workflow |

## GitHub Pages (optional)

Live at **https://shreyasrkarthik.github.io/devops-dojo/** (Settings → Pages → Source: **GitHub Actions**). The `pages` workflow rebuilds and publishes `web/dist/index.html` on every push to `main`. On Pages, progress is stored in the browser (use Export/Import to move it between devices).

## Limitations (on purpose, and stated plainly)

- The simulator models the behaviors these lessons teach. It isn't a full Kubernetes implementation, so for anything it doesn't model, the KIND path is the source of truth.
- The Helm renderer supports the Go-template and Sprig functions real charts use most. Unsupported functions fail with Helm's own error text.
- The Terraform "plan" is structural (references, variables, validation, providers, for_each expansion). `terraform validate` and the KIND workflow cover real provider behavior.

License: MIT
