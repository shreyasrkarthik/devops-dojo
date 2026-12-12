---
id: nodes
title: Nodes: the machines
module: basics
type: concept
xp: 15
summary: A node is one machine that runs your containers, and it has a budget.
---
A **node** is one machine in Kubernetes: a cloud VM (an EC2 instance, a GCE VM), a physical server, or, in KIND, a Docker container pretending to be a machine. Nodes are where your containers actually run.

Every worker node runs three Kubernetes programs:

<svg class="dg" viewBox="0 0 640 210" role="img" aria-label="A node runs kubelet, container runtime and kube-proxy, and hosts pods">
<rect class="dg-node" x="10" y="10" width="620" height="190" rx="12"/><text class="dg-h" x="30" y="36" text-anchor="start">node: worker-1 · 4 CPU · 8 GiB</text>
<rect class="dg-ctrl" x="30" y="52" width="170" height="44" rx="8"/><text class="dg-s dg-w" x="115" y="79">kubelet</text>
<rect class="dg-ctrl" x="230" y="52" width="170" height="44" rx="8"/><text class="dg-s dg-w" x="315" y="79">containerd</text>
<rect class="dg-ctrl" x="430" y="52" width="180" height="44" rx="8"/><text class="dg-s dg-w" x="520" y="79">kube-proxy</text>
<rect class="dg-pod" x="30" y="118" width="130" height="60" rx="8"/><text class="dg-s dg-w" x="95" y="152">pod</text>
<rect class="dg-pod" x="175" y="118" width="130" height="60" rx="8"/><text class="dg-s dg-w" x="240" y="152">pod</text>
<rect class="dg-pod" x="320" y="118" width="130" height="60" rx="8"/><text class="dg-s dg-w" x="385" y="152">pod</text>
<rect class="dg-free" x="465" y="118" width="145" height="60" rx="8"/><text class="dg-s" x="537" y="152">free capacity</text>
</svg>

- **kubelet**: the node's agent. It watches the control plane for "pods assigned to me", tells the runtime to start them, runs their health checks, and reports status back.
- **container runtime** (containerd): actually pulls images and runs containers.
- **kube-proxy**: programs the node's networking so Service addresses work (lesson 10).

### Nodes have a budget
Each node advertises **allocatable** CPU and memory: its capacity minus what the OS and Kubernetes itself need. When your container asks for resources (`requests: cpu: 250m, memory: 128Mi`), that much is reserved on a node. A container that can't fit anywhere stays **Pending**. You'll debug exactly that in Incident Day.

CPU is measured in **cores**: `1` = one core, `250m` = 250 **milli**cores = a quarter core. Memory is in bytes: `128Mi` = 128 mebibytes.

### Nodes are cattle, not pets
A node can disappear at any time: hardware failure, a cloud spot instance being reclaimed, or a planned upgrade (a "drain"). Never assume your container stays on a particular node, and never store important data on a node's local disk (StatefulSets and volumes handle that later).

### Try it (optional, on KIND)
```bash
kubectl get nodes -o wide          # list machines, their roles, versions, IPs
kubectl describe node dojo-worker  # capacity, allocatable, the pods on it
```

## Task
Answer the checkpoint questions.
