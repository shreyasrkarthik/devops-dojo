---
id: welcome
title: How the cluster really works
module: foundations
type: quiz
xp: 10
summary: The mental model every later lesson builds on.
---
### What you are going to operate

Every lesson deploys one of two real services. They're in `lab/apps/` and you can run them on your own machine:

| App | Language | Shape | Port | Health endpoints |
|---|---|---|---|---|
| `orders-api` | Go | stateless HTTP API | 8080 | `/healthz`, `/readyz` |
| `ledger` | Java 21 | stateful service (`server`) **and** batch job (`report`) | 8081 | `/health/live`, `/health/ready` |

Images are `devops-dojo/orders-api:1.0.0` and `devops-dojo/ledger:1.0.0`. In KIND they are *loaded into the nodes* (`kind load docker-image`), not pulled from a registry. This detail causes a real incident later in the course.

### The cluster

The simulator models the same cluster you can create locally with `make cluster`:

- **1 control-plane node.** It runs `kube-apiserver` (the only component anything talks to), `etcd` (the database), the scheduler, and the controller-manager. It is tainted, so your pods don't land there.
- **2 worker nodes.** Each runs a `kubelet`, which watches the API server for pods assigned to its node and asks the container runtime (containerd) to start them.
- **Add-ons.** `ingress-nginx`, `metrics-server`, and the `standard` StorageClass (local-path provisioner).

### The one idea that explains everything: reconciliation

You never tell Kubernetes *do this*. You `apply` a **desired state** (YAML) to the API server, and it gets stored in etcd. **Controllers** run loops that compare desired state to actual state and act to close the gap:

```
you ──apply──▶ API server ──▶ etcd
                   ▲
   Deployment controller: "want 3 pods, see 2" → creates a Pod object
   Scheduler:             "Pod has no node"     → picks a node
   kubelet (on node):     "Pod assigned to me"  → starts containers, reports status
```

That's why `kubectl apply` returns instantly even when your app is broken. Apply only means **the API server accepted the object**. Whether it *works* shows up later in `kubectl get pods` and `kubectl get events`.

### Two kinds of failure

1. **Apply-time (validation) errors.** The API server rejects the object, e.g. `unknown field`, `selector does not match template labels`. Nothing is created.
2. **Run-time errors.** The object is accepted but the controllers or kubelet can't reach the desired state, e.g. `ImagePullBackOff`, `CrashLoopBackOff`, `Pending`.

Every exercise here shows you both, in the same format `kubectl` prints. Learn to read them; it's 80% of the job.

## Task
Answer the questions. You need all of them right to complete the lesson.
