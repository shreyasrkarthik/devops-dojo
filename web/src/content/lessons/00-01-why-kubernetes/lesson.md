---
id: why-kubernetes
title: Why Kubernetes exists
module: basics
type: concept
xp: 15
summary: The problem first. Running software for real users is hard; here's why.
---
College taught you to write a program and run it: `go run main.go`, open `localhost:8080`, done. At a company, that same program has to:

- run **all the time**, even when a machine dies at 3am;
- run as **many copies** at once, because one copy can't handle all the users;
- be **updated** several times a day **without** users noticing;
- get its **configuration** (database address, feature flags) from somewhere other than the code;
- be **reachable** by other programs at a stable address, even though the copies keep moving.

### How this used to be done
Someone SSH'd into each server, copied the new binary, restarted it, and edited config files by hand. With 3 servers that's tedious. With 300 it's impossible, and every manual step is a chance for a mistake. If a server died, a human had to notice and move the program somewhere else.

### What Kubernetes does instead
Kubernetes (often written **K8s**: K, 8 letters, s) is a program that **runs your programs for you** on a group of machines. You don't tell it *how*. You describe *what you want*:

<svg class="dg" viewBox="0 0 640 220" role="img" aria-label="You declare 3 copies; Kubernetes runs them on machines and replaces a failed one">
<rect class="dg-note" x="10" y="70" width="170" height="80" rx="10"/><text class="dg-t" x="95" y="100">You write:</text><text class="dg-c" x="95" y="124">replicas: 3</text>
<path class="dg-arrow" d="M184 110 H246"/><rect class="dg-ctrl" x="250" y="80" width="120" height="60" rx="10"/><text class="dg-t dg-w" x="310" y="115">Kubernetes</text>
<path class="dg-arrow" d="M374 110 H420"/>
<rect class="dg-node" x="425" y="14" width="200" height="56" rx="8"/><text class="dg-s" x="440" y="34">machine 1</text><rect class="dg-pod" x="530" y="26" width="80" height="32" rx="6"/><text class="dg-s dg-w" x="570" y="47">app</text>
<rect class="dg-node" x="425" y="82" width="200" height="56" rx="8"/><text class="dg-s" x="440" y="102">machine 2</text><rect class="dg-pod" x="530" y="94" width="80" height="32" rx="6"/><text class="dg-s dg-w" x="570" y="115">app</text>
<rect class="dg-node dg-dead" x="425" y="150" width="200" height="56" rx="8"/><text class="dg-s" x="440" y="170">machine 3 ✗ died</text><rect class="dg-pod dg-new" x="530" y="162" width="80" height="32" rx="6"/><text class="dg-s dg-w" x="570" y="183">moved ↑</text>
</svg>

"I want 3 copies of `orders-api` version 1.4 running, reachable at the name `orders-api`, with this configuration." Kubernetes then works **continuously** to make reality match that description. If a copy crashes, it starts a new one. If a machine dies, it moves the copies to healthy machines. If you change the version, it swaps copies over one at a time.

This idea is called **declarative** (you declare the end state) as opposed to **imperative** (you give step-by-step commands). It's the single most important idea in this whole course.

### What Kubernetes is *not*
- It doesn't build your code. You still compile Go and Java, and package the result into an **image** (next two lessons).
- It isn't a cloud. It runs **on** clouds (AWS EKS, Google GKE, Azure AKS) or on your laptop (KIND, which this course uses).
- It isn't magic. It's a set of programs following rules you can learn. By the end of this module you'll know every piece.

### The words you'll learn in this module
**Container → Image → Node → Cluster → Control plane → Pod → ReplicaSet → Deployment → Service → ConfigMap/Secret → Namespace → Label.** Each one gets its own lesson, in that order, and each builds on the one before.

## Task
Answer the checkpoint questions. You need all of them right to complete the lesson.
