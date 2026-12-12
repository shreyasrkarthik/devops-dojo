---
id: rollout-scenarios
title: Rollout scenarios
module: deployments
type: quiz
xp: 15
summary: Predict what the controller does before you press enter.
---
Senior engineers are fast at incidents because they can **predict** controller behavior. Before you run a command, say out loud what you expect to see in `kubectl get rs,pods`. If reality differs, that difference is your clue.

Recap of what triggers what:

| Change | New ReplicaSet? | Pods replaced? |
|---|---|---|
| `spec.replicas` | No | No, just scaled |
| Anything in `spec.template` (image, env, resources, labels, annotations) | Yes | Yes, rolling |
| A ConfigMap the pods use via `envFrom` | **No** | **No** (env vars are read only at container start) |
| `kubectl rollout restart` | Yes (adds `restartedAt` annotation) | Yes |
| `kubectl rollout undo` | Reuses the old ReplicaSet | Yes, rolling back |

That ConfigMap row explains why Helm charts add a `checksum/config` annotation (Helm module) and why tools like Reloader exist.

## Task
Answer every question correctly.
