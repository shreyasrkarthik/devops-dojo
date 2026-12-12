---
id: cluster
title: The cluster and its control plane
module: basics
type: concept
xp: 20
summary: Many nodes plus one brain. Meet the API server, etcd, the scheduler and the controllers.
---
A **cluster** is a group of nodes managed together, plus a **control plane**: the brain that decides what should run where. Workers run your apps. The control plane runs Kubernetes itself.

<svg class="dg" viewBox="0 0 640 290" role="img" aria-label="Control plane components talk only through the API server; workers' kubelets talk to the API server">
<rect class="dg-note" x="10" y="10" width="300" height="270" rx="12"/><text class="dg-h" x="160" y="34">control plane</text>
<rect class="dg-ctrl" x="40" y="48" width="240" height="46" rx="8"/><text class="dg-t dg-w" x="160" y="77">kube-apiserver</text>
<rect class="dg-warn" x="40" y="110" width="110" height="46" rx="8"/><text class="dg-s" x="95" y="139">etcd</text>
<rect class="dg-node" x="170" y="110" width="110" height="46" rx="8"/><text class="dg-s" x="225" y="139">scheduler</text>
<rect class="dg-node" x="40" y="172" width="240" height="46" rx="8"/><text class="dg-s" x="160" y="201">controller-manager</text>
<text class="dg-s" x="160" y="250">everything talks only to the API server</text>
<path class="dg-arrow" d="M95 108 V96"/><path class="dg-arrow" d="M225 108 V96"/><path class="dg-arrow" d="M160 170 V96"/>
<rect class="dg-node" x="360" y="20" width="270" height="110" rx="12"/><text class="dg-h" x="495" y="44">worker 1</text><text class="dg-s" x="420" y="72">kubelet</text><rect class="dg-pod" x="470" y="58" width="60" height="28" rx="5"/><rect class="dg-pod" x="540" y="58" width="60" height="28" rx="5"/><rect class="dg-pod" x="470" y="92" width="60" height="28" rx="5"/>
<rect class="dg-node" x="360" y="160" width="270" height="110" rx="12"/><text class="dg-h" x="495" y="184">worker 2</text><text class="dg-s" x="420" y="212">kubelet</text><rect class="dg-pod" x="470" y="198" width="60" height="28" rx="5"/><rect class="dg-pod" x="540" y="198" width="60" height="28" rx="5"/>
<path class="dg-arrow" d="M358 72 H284"/><path class="dg-arrow" d="M358 212 C320 212 320 80 284 74"/>
<rect class="dg-pod" x="20" y="290" width="0" height="0"/>
</svg>

| Component | What it does | Analogy |
|---|---|---|
| **kube-apiserver** | The front door. Every read and write (yours via `kubectl`, and every other component's) goes through its REST API. It validates objects and stores them. | the only reception desk |
| **etcd** | A small, strongly consistent key-value database. It holds **the entire desired and actual state** of the cluster. Lose it without a backup and the cluster forgets everything. | the filing cabinet |
| **scheduler** | Watches for pods with no node assigned, then picks a node that has room and satisfies the pod's rules. It only *decides*; it doesn't start anything. | the person assigning desks |
| **controller-manager** | Runs dozens of **controllers**, each one a loop: *look at desired state → look at actual state → act to close the gap.* The ReplicaSet controller, Deployment controller, Job controller… | tireless robots, each with one job |

### The reconciliation loop (the core idea)
Every controller does the same thing forever:
```
loop:
  desired = what the objects in etcd say
  actual  = what is really running
  if actual != desired: take one step toward desired
```
That's why Kubernetes **self-heals**, and why `kubectl apply` returns instantly: applying only *stores your wish*. The controllers make it true a moment later.

### Two kinds of failure, forever
1. **Rejected at the door**: the API server says your YAML is invalid. Nothing is stored. You see an error immediately.
2. **Accepted but can't become true**: the object is stored, but a controller, the scheduler, or a kubelet can't achieve it (image doesn't exist, no room on any node, app crashes). You find these with `kubectl get pods` and `kubectl get events`.

Our KIND cluster has 1 control-plane node and 2 workers, and that's exactly what the simulator in this course models.

## Task
Answer the checkpoint questions.
