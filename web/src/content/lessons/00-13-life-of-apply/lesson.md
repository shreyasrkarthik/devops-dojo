---
id: life-of-apply
title: The life of a kubectl apply
module: basics
type: concept
xp: 25
summary: Put it all together. Follow one Deployment from your keyboard to a running container.
---
You now know every piece. Here's the whole journey when you run `kubectl apply -f deployment.yaml` for `orders-api` with 2 replicas:

<svg class="dg" viewBox="0 0 640 330" role="img" aria-label="Ten numbered steps from kubectl to running container">
<g class="dg-steps">
<rect class="dg-note" x="10" y="8" width="300" height="28" rx="6"/><text class="dg-s" x="20" y="27" text-anchor="start">1  kubectl sends the YAML to the API server</text>
<rect class="dg-note" x="10" y="40" width="300" height="28" rx="6"/><text class="dg-s" x="20" y="59" text-anchor="start">2  API server validates it (or rejects with an error)</text>
<rect class="dg-note" x="10" y="72" width="300" height="28" rx="6"/><text class="dg-s" x="20" y="91" text-anchor="start">3  stores the Deployment in etcd → "created"</text>
<rect class="dg-note" x="10" y="104" width="300" height="28" rx="6"/><text class="dg-s" x="20" y="123" text-anchor="start">4  Deployment controller creates a ReplicaSet</text>
<rect class="dg-note" x="10" y="136" width="300" height="28" rx="6"/><text class="dg-s" x="20" y="155" text-anchor="start">5  ReplicaSet controller creates 2 Pod objects</text>
<rect class="dg-note" x="330" y="8" width="300" height="28" rx="6"/><text class="dg-s" x="340" y="27" text-anchor="start">6  scheduler picks a node for each Pod</text>
<rect class="dg-note" x="330" y="40" width="300" height="28" rx="6"/><text class="dg-s" x="340" y="59" text-anchor="start">7  that node's kubelet sees "a Pod for me"</text>
<rect class="dg-note" x="330" y="72" width="300" height="28" rx="6"/><text class="dg-s" x="340" y="91" text-anchor="start">8  containerd pulls the image, starts the container</text>
<rect class="dg-note" x="330" y="104" width="300" height="28" rx="6"/><text class="dg-s" x="340" y="123" text-anchor="start">9  kubelet runs probes → Pod becomes Ready</text>
<rect class="dg-note" x="330" y="136" width="300" height="28" rx="6"/><text class="dg-s" x="340" y="155" text-anchor="start">10 EndpointSlice adds its IP → Service sends traffic</text>
</g>
<rect class="dg-ctrl" x="10" y="190" width="620" height="130" rx="12"/>
<text class="dg-t dg-w" x="320" y="216">Where it can fail, and how it looks</text>
<text class="dg-s dg-w" x="320" y="242">2: error printed by kubectl (invalid field, selector mismatch)   ·   6: Pending (no room)</text>
<text class="dg-s dg-w" x="320" y="266">8: ImagePullBackOff / CreateContainerConfigError   ·   8→9: CrashLoopBackOff</text>
<text class="dg-s dg-w" x="320" y="290">9: Running 0/1 (readiness failing)   ·   10: endpoints &lt;none&gt; (label typo)</text>
</svg>

Notice the pattern: **nobody calls anybody**. Every component *watches* the API server for objects it cares about and reacts. That's why the system recovers on its own when one piece restarts: it just re-reads the current state and continues.

### Your debugging map
When something is wrong, ask "which step didn't happen?" and use the matching command:

| Symptom | Step | First command |
|---|---|---|
| `kubectl apply` prints an error | 2 | read the error, then `kubectl explain <field>` |
| no pods at all | 4–5 | `kubectl describe deployment` / `kubectl get rs` / events |
| `Pending` | 6 | `kubectl describe pod` → Events (FailedScheduling) |
| `ImagePullBackOff`, `CreateContainerConfigError` | 8 | `kubectl describe pod` → Events |
| `CrashLoopBackOff` | 8–9 | `kubectl logs <pod> --previous` |
| `Running 0/1` | 9 | `kubectl describe pod` → readiness probe failures |
| Service unreachable | 10 | `kubectl get endpoints <svc>` |

Keep this table. You'll use it in every debug lesson and on every real on-call shift.

**You've finished Zero to Cluster.** Next, the Foundations module has you write these objects by hand, and the simulator (or your own KIND cluster) will tell you, step by step, whether they work.

## Task
Answer the checkpoint questions.
