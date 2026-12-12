---
id: containers
title: Processes, VMs and containers
module: basics
type: concept
xp: 15
summary: What a container actually is, and why everyone ships software in them.
---
### Start with a process
When you run `./orders-api`, the operating system creates a **process**: your program loaded into memory, with an ID (PID), some CPU time, open files and network ports. Processes on the same machine share everything else: the same filesystem, the same installed libraries, the same `/etc` config.

That sharing causes the classic bug: **"it works on my machine."** Your laptop has Java 21, the server has Java 17. Your app needs `libssl 3`, the server has `1.1`. Two apps on one server want different versions of the same library.

### Fix #1: virtual machines (heavy)
A **VM** pretends to be a whole computer: virtual CPU, memory, disk, and its **own full operating system**. Each app gets its own VM, so nothing is shared. It works, but every VM boots a full OS (gigabytes of disk, a minute to start, lots of memory).

### Fix #2: containers (light)
A **container** is just a normal process that the Linux kernel **fences off** so it *thinks* it's alone:

- **namespaces** give it its own view of the filesystem, process list, network interfaces and hostname;
- **cgroups** cap how much CPU and memory it may use (remember this; it comes back as `resources.limits`).

There's no second operating system. Containers share the host's **kernel**, so they start in milliseconds and use only the memory the app needs.

<svg class="dg" viewBox="0 0 640 230" role="img" aria-label="VMs each have a guest OS; containers share the host kernel">
<text class="dg-h" x="150" y="20">Virtual machines</text><text class="dg-h" x="480" y="20">Containers</text>
<rect class="dg-pod" x="20" y="34" width="80" height="34" rx="6"/><text class="dg-s dg-w" x="60" y="56">app A</text><rect class="dg-pod" x="110" y="34" width="80" height="34" rx="6"/><text class="dg-s dg-w" x="150" y="56">app B</text><rect class="dg-pod" x="200" y="34" width="80" height="34" rx="6"/><text class="dg-s dg-w" x="240" y="56">app C</text>
<rect class="dg-warn" x="20" y="72" width="80" height="34" rx="6"/><text class="dg-s" x="60" y="94">guest OS</text><rect class="dg-warn" x="110" y="72" width="80" height="34" rx="6"/><text class="dg-s" x="150" y="94">guest OS</text><rect class="dg-warn" x="200" y="72" width="80" height="34" rx="6"/><text class="dg-s" x="240" y="94">guest OS</text>
<rect class="dg-node" x="20" y="112" width="260" height="34" rx="6"/><text class="dg-s" x="150" y="134">hypervisor</text>
<rect class="dg-node" x="20" y="150" width="260" height="34" rx="6"/><text class="dg-s" x="150" y="172">host OS + kernel</text>
<rect class="dg-ctrl" x="20" y="188" width="260" height="34" rx="6"/><text class="dg-s dg-w" x="150" y="210">hardware</text>
<rect class="dg-pod" x="360" y="110" width="80" height="34" rx="6"/><text class="dg-s dg-w" x="400" y="132">app A</text><rect class="dg-pod" x="450" y="110" width="80" height="34" rx="6"/><text class="dg-s dg-w" x="490" y="132">app B</text><rect class="dg-pod" x="540" y="110" width="80" height="34" rx="6"/><text class="dg-s dg-w" x="580" y="132">app C</text>
<rect class="dg-node" x="360" y="150" width="260" height="34" rx="6"/><text class="dg-s" x="490" y="172">host OS + shared kernel</text>
<rect class="dg-ctrl" x="360" y="188" width="260" height="34" rx="6"/><text class="dg-s dg-w" x="490" y="210">hardware</text>
</svg>

### Why the shipping-container analogy is real
Before standard shipping containers, every cargo (barrels, crates, sacks) needed different handling. A standard box means any crane and any ship can move any cargo. A software container means any machine running a container runtime can run any app, Go or Java, without caring what's inside.

### What's inside a container
Your app **plus everything it needs to run**: the Java runtime for `ledger`, CA certificates, timezone data. For our Go `orders-api` that's almost nothing. Go compiles to one static binary, which is why its image is a few MB, while the Java one is ~200 MB (it carries a JRE).

### The container runtime
A program on each machine actually starts and stops containers. Docker is the famous one. Kubernetes nodes usually use **containerd** (what Docker itself uses underneath). You'll see that name in error messages.

## Task
Answer the checkpoint questions.
