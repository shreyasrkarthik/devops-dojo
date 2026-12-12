---
id: pods
title: Pods: the smallest thing Kubernetes runs
module: basics
type: concept
xp: 15
summary: Why Kubernetes runs pods, not containers, and why pods are disposable.
---
Kubernetes doesn't run containers directly. It runs **Pods**. A Pod is a small wrapper around **one or more containers** that must live together:

<svg class="dg" viewBox="0 0 640 200" role="img" aria-label="A pod with two containers sharing one IP and a volume">
<rect class="dg-node" x="20" y="14" width="440" height="172" rx="14"/><text class="dg-h" x="40" y="40" text-anchor="start">Pod  ·  IP 10.244.1.7</text>
<rect class="dg-pod" x="40" y="56" width="180" height="62" rx="8"/><text class="dg-t dg-w" x="130" y="83">app</text><text class="dg-s dg-w" x="130" y="104">listens on :8080</text>
<rect class="dg-ctrl" x="260" y="56" width="180" height="62" rx="8"/><text class="dg-t dg-w" x="350" y="83">log-shipper</text><text class="dg-s dg-w" x="350" y="104">reads localhost:8080</text>
<rect class="dg-warn" x="40" y="132" width="400" height="38" rx="8"/><text class="dg-s" x="240" y="156">shared volume (both can read/write)</text>
<text class="dg-s" x="550" y="70">same network:</text><text class="dg-s" x="550" y="92">talk over localhost</text><text class="dg-s" x="550" y="130">same lifecycle:</text><text class="dg-s" x="550" y="152">scheduled together</text>
</svg>

Containers in one Pod:
- share **one IP address** and talk to each other over `localhost`;
- can share **volumes** (folders);
- are always **scheduled to the same node**, and start and stop together.

**Most pods have exactly one container.** The second container is a **sidecar** (a log shipper, a service-mesh proxy) that helps the main one. Rule of thumb: if two things could scale or be deployed separately, they belong in separate Pods.

### Pods are disposable
A Pod is **never repaired or moved**. When its node dies, or you change its spec, it's deleted and a *new* Pod (new name, new IP) replaces it. That has big consequences:
- **Don't** rely on a Pod's IP. Use a **Service** (lesson 10).
- **Don't** store important data inside the container's filesystem. It vanishes with the Pod.
- **Don't** create bare Pods for real apps. Nothing recreates them. Use a controller (ReplicaSet/Deployment, next lessons).

### A Pod's life, as `kubectl get pods` shows it
| STATUS | Meaning |
|---|---|
| `Pending` | accepted, but not running yet (waiting for a node, or for the image to download) |
| `ContainerCreating` | assigned to a node, image pulling or volumes mounting |
| `Running` | at least one container is running; `READY 1/1` means its health checks pass too |
| `Completed` | the containers exited successfully (normal for batch jobs) |
| `CrashLoopBackOff` | it keeps crashing; Kubernetes waits longer and longer between restarts |
| `ImagePullBackOff` | the image can't be downloaded |

You'll write your first Pod by hand in the next module.

## Task
Answer the checkpoint questions.
