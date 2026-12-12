---
id: deployments-intro
title: Deployments: ReplicaSets that can change
module: basics
type: concept
xp: 15
summary: How Kubernetes ships a new version without downtime.
---
A ReplicaSet keeps N copies of **one** pod template. But you ship new versions all the time. How do you get from v1 to v2 without a moment where nothing is running?

A **Deployment** manages ReplicaSets for you. Change anything in its pod template (usually the image tag) and it:

1. creates a **new** ReplicaSet for the new template,
2. scales the new one **up** a little and the old one **down** a little,
3. repeats until the new one has all the replicas,
4. keeps the old ReplicaSet (at 0) so you can **roll back** instantly.

<svg class="dg" viewBox="0 0 640 200" role="img" aria-label="Deployment shifting pods from ReplicaSet v1 to v2">
<rect class="dg-ctrl" x="10" y="74" width="140" height="52" rx="10"/><text class="dg-t dg-w" x="80" y="105">Deployment</text>
<path class="dg-arrow" d="M154 92 L212 52"/><path class="dg-arrow" d="M154 108 L212 148"/>
<rect class="dg-node" x="216" y="22" width="150" height="58" rx="10"/><text class="dg-s" x="291" y="46">ReplicaSet v1</text><text class="dg-s" x="291" y="66">3 → 2 → 1 → 0</text>
<rect class="dg-node" x="216" y="120" width="150" height="58" rx="10"/><text class="dg-s" x="291" y="144">ReplicaSet v2</text><text class="dg-s" x="291" y="164">0 → 1 → 2 → 3</text>
<rect class="dg-pod dg-dead" x="400" y="30" width="60" height="40" rx="6"/><text class="dg-s" x="430" y="55">v1</text>
<rect class="dg-pod" x="470" y="30" width="60" height="40" rx="6"/><text class="dg-s dg-w" x="500" y="55">v1</text>
<rect class="dg-pod dg-new" x="400" y="128" width="60" height="40" rx="6"/><text class="dg-s dg-w" x="430" y="153">v2</text>
<rect class="dg-pod dg-new" x="470" y="128" width="60" height="40" rx="6"/><text class="dg-s dg-w" x="500" y="153">v2</text>
<text class="dg-s" x="590" y="100">mid-rollout:</text><text class="dg-s" x="590" y="120">both versions live</text>
</svg>

This is a **rolling update**. Combined with **readiness checks** (the app says "I'm ready for traffic"), users never hit a pod that isn't ready.

### The everyday commands
```bash
kubectl set image deployment/orders-api app=devops-dojo/orders-api:1.1.0
kubectl rollout status deployment/orders-api     # wait until it finishes (or fails)
kubectl rollout undo deployment/orders-api       # back to the previous ReplicaSet
kubectl get rs                                   # see old and new ReplicaSets
```

### The ownership chain
**Deployment → owns → ReplicaSets → own → Pods.** Delete a pod: the ReplicaSet replaces it. Edit a ReplicaSet directly: the Deployment changes it back. Always change the **top** object (the Deployment), never the ones it manages.

Real apps use Deployments for anything **stateless** (like `orders-api`). Things with their own data use StatefulSets, and run-to-completion work uses Jobs. Both get their own modules later.

## Task
Answer the checkpoint questions.
