# DevOps Gambit ♚

**Live: https://shreyasrkarthik.github.io/devops-dojo/**

A game-like course, in the spirit of boot.dev, that takes a fresh graduate from "what is a container?" to shipping Go and Java services on Kubernetes with Helm and Terraform across **dev → test → prod**. Learn Kubernetes one move at a time.

The whole site is an illustrated **chess world** in Anthropic's orange, black and ivory, with a light theme (ivory paper) and a dark theme (ink). It follows your device setting; the sun/moon switch in the header overrides it. The lessons themselves stay plain, precise Kubernetes; chess is the frame around them:

| In the course | In the chess world |
|---|---|
| The course map | **The Board**: the modules sit on a knight's tour across a chessboard; filled medallions are mastered, your orange king marks where you are, and a dotted trail shows the way ahead |
| Modules | **Openings** |
| Hands-on, concept, debug lessons | **Puzzles**, **Studies**, **Blunder checks** |
| Senior and staff labs | **Master games**: predict, learn, write, run and break, explain |
| Incident Day / the boss lesson | **Time trouble** / **the Endgame** |
| XP and ranks | An **Elo rating** (everyone starts at 800) and titles: Novice → Club Player → Expert → Candidate Master → FIDE Master → International Master → **Grandmaster** |
| Daily goal | **Daily puzzle**: pick Blitz, Rapid or Classical |
| Rewards | **Prize envelopes** with **Tempo** (currency), an **Engine eval** (see a solution without losing Elo) and a **Time bonus** (2× Elo for 30 min) |
| Streak, badges, notes | **Unbeaten run**, **Brilliancies** (! and !!), the **Scoresheet** |
| Hint guide | **Your Second**: asks a guiding question first, never hands you the answer |

All artwork is hand-drawn **SVG** in code ([`web/src/app/art.js`](web/src/app/art.js)): the chess pieces, the hero board under a rising sun, the board map, the time-trouble clock, the endgame and the trophy. Every drawing takes its colors from the theme, and the whole site is one ~1 MB file with no image downloads.

- **56 lessons in 13 openings**, starting with **Zero to Cluster**: computers, containers, images, nodes, clusters, Pods, ReplicaSets, Deployments, Services, ConfigMaps, namespaces and labels, explained from nothing with diagrams.
- **A cluster simulator that talks like a real one.** Your YAML goes to a simulated 3-node KIND cluster that answers with real API-server errors, pod statuses (`CreateContainerConfigError`, `ImagePullBackOff`, `OOMKilled`, `Pending`…), events, endpoints and `curl` through ingress-nginx. Helm renders with a Go-template engine checked object-by-object against real `helm template` in CI; Terraform produces a plan.
- **Master games for senior engineers.** Predict the result, write from a blank file, run it on a real KIND cluster, break it, then explain it against a senior and a staff answer. The approach is inspired by Kelsey Hightower's [Kubernetes the Hard Way](https://github.com/kelseyhightower/kubernetes-the-hard-way); all text and code here are original.
- **Real cluster.** Every hands-on lesson also lives in [`lab/`](lab/) with `make start / check / apply / verify` on your own KIND cluster. `make broken` runs a failing version, so you see the real failure and not a simulated one.
- **Laptop and phone.** Both are first-class and tested (desktop + Pixel-class viewport).
- Progress saves automatically: to your account in the Claude-hosted copy, in the browser on GitHub Pages (with export/import). Progress from the earlier harbor version carries over.

## The two apps you'll operate

| | Language | Shape | Used for |
|---|---|---|---|
| [`orders-api`](lab/apps/orders-api) | Go (stdlib) | stateless HTTP API: `/healthz`, `/readyz`, `/metrics`, graceful SIGTERM drain. With `LAB_SWITCHES=true` it can leak memory, burn CPU or answer slowly on request. `orders-api load` is a small load generator | Pods, Deployments, config, Services, Ingress, Helm, Terraform |
| [`ledger`](lab/apps/ledger) | Java 21 (no deps) | `server`: stateful append-only log on `/data`, plus `/export` and `/events` for the memory labs. `report`: batch job | StatefulSets, PVCs, Jobs, CronJobs, JVM memory incidents |

## Curriculum

| Module | Lessons |
|---|---|
| **Zero to Cluster** | Why Kubernetes exists _(concept)_ · Processes, VMs and containers _(concept)_ · Images, tags and registries _(concept)_ · Nodes: the machines _(concept)_ · The cluster and its control plane _(concept)_ · YAML, objects and kubectl · Pods: the smallest thing Kubernetes runs _(concept)_ · ReplicaSets: keep N copies alive · Deployments: ReplicaSets that can change _(concept)_ · Services: a stable address for moving pods _(concept)_ · ConfigMaps and Secrets _(concept)_ · Namespaces and labels _(concept)_ · The life of a kubectl apply _(concept)_ |
| **Foundations** | Your first Pod · Requests, limits & QoS classes · Startup, readiness & liveness probes |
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
| **The Hard Way** | A container limit, by hand _(master game)_ · Keep it under 500 MB _(master game)_ |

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
web/src/app/        UI (vanilla JS + CodeMirror 6), game rules, progress storage
web/src/world/      the knight's tour (which square each module sits on)
scripts/            build (single-file HTML), gen-lab (exports lessons to lab/), CI helpers
lab/                apps, KIND config, Makefile, generated lessons, reference Helm chart, Terraform stack
```

A lesson is a folder: `lesson.md` (frontmatter + theory + `## Task`, and optionally `## Over the board` with real-cluster commands), `starter/` and `solution/` files, an optional `broken/` folder that must fail on a real cluster, and `checks.js`. Master games also export `predict` and `explain` from `checks.js`. Checks are small functions over the parsed objects, the simulated cluster, the rendered chart or the Terraform plan. To add a lesson, add a folder and run `npm test`.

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
- The artwork is flat illustration, not 3D. That was a deliberate choice: one consistent style, fast on any phone.
- There is no shared leaderboard. GitHub Pages has no server, so your Elo and prizes are yours alone.
- Your Second is scripted: it matches your error to a guiding question. It is not an AI chat.

License: MIT
