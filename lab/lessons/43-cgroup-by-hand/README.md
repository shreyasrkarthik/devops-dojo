# A container limit, by hand

> Build limits.memory and limits.cpu yourself, with nothing but files, then find Kubernetes doing the same thing.

## 1. Predict

Write your answers down before you run anything.

1. A process in a group with `memory.max` = 100 MiB asks for 300 MiB. There is no swap. What happens?
   - It waits until memory is free
   - It is slowed down
   - The kernel kills it
   - The request returns an error and the process carries on
2. A process may use 20 ms of CPU in every 100 ms, but it wants 100 ms. What happens?
   - The kernel kills it
   - It is paused until the next period starts
   - It moves to another CPU core
   - It gets less memory
3. Where does Kubernetes put the `limits` from your YAML?
   - Only in etcd; the scheduler enforces them
   - In environment variables that the app reads
   - In cgroup files on the node, the same files you are about to write
   - In iptables rules

You have written `limits: { memory: 100Mi, cpu: 200m }` many times. What does it actually **do**?

There is no "container" inside Linux. There are only processes, plus two kernel features:

| Feature | Question it answers | Example |
|---|---|---|
| **Namespaces** | What can this process **see**? | Its own process list, network and hostname |
| **cgroups** (control groups) | How much can this process **use**? | 100 MiB of memory, a fifth of a CPU |

This lesson is about the second one. When someone asks how you keep a service under a memory limit, the real answer starts here.

#### A cgroup is a folder
The kernel shows cgroups as folders under `/sys/fs/cgroup`. You control them by reading and writing small files:

| File | What it does |
|---|---|
| `memory.max` | Hard limit. If the group needs more and nothing can be freed, the kernel **kills** a process in it |
| `memory.current` | Memory used right now |
| `memory.peak` | The most it has ever used |
| `memory.events` | Counters. `oom_kill` goes up by one for each kill |
| `cpu.max` | Two numbers: `quota period`, in microseconds. `50000 100000` means 50 ms of CPU in every 100 ms |
| `cpu.stat` | `nr_throttled` counts how often the group was **paused** for using up its quota |
| `cgroup.procs` | Write a process ID here to move that process into the group |

A child process always starts in its parent's cgroup. That is why containing one process contains everything it launches.

#### Memory and CPU fail differently
- **CPU can be shared over time.** Go over, and you are paused until the next period. You get *slow*.
- **Memory cannot.** The kernel can't take back memory a process is using. Go over, and you get *killed*.

Remember this pair. It explains most resource incidents you will ever see.

## Task

Write `cage.sh`, starting from an almost empty file. When you run `./cage.sh some-command`, it must:

1. Make a new cgroup at `/sys/fs/cgroup/cage`. Running the script twice must not fail.
2. Set a hard memory limit of **100 MiB**.
3. Allow **20 ms** of CPU in every **100 ms**.
4. Move **itself** into the group. In bash, `$$` is the ID of the current process.
5. Replace itself with the command it was given, using `exec "$@"`.

One more line you'll need on many laptops: if the file `memory.swap.max` exists, write `0` to it. Otherwise the process quietly spills into swap instead of being killed.

Check your work offline: `make check L=43-cgroup-by-hand`, then `make apply L=43-cgroup-by-hand && make verify L=43-cgroup-by-hand`.

## Over the board

You need the cluster (`make cluster`), because its nodes are small Linux machines you can break safely. Type these yourself. Look at each result before you go on.

**1. Get your script onto a node and step inside:**
```bash
docker cp lessons/43-cgroup-by-hand/work/cage.sh dojo-worker:/root/cage.sh
docker exec -it dojo-worker bash
```
Everything below runs **inside the node**, until step 5.

**2. Try to use 300 MiB inside a 100 MiB cage.** `tail` has to remember its whole input, so it makes an easy memory hog:
```bash
bash /root/cage.sh bash -c 'head -c 300M /dev/zero | tail > /dev/null'
echo "exit code: $?"
```
```text
exit code: 137
```
That is the famous **137**: 128 + 9, where 9 is the kill signal. No Kubernetes was involved.

**3. Read the kernel's own record:**
```bash
grep oom_kill /sys/fs/cgroup/cage/memory.events
cat /sys/fs/cgroup/cage/memory.peak
```
You should see `oom_kill 1` or more, and a peak of about `104857600`. That is exactly 100 MiB: it hit the wall and never passed it.

**4. Now be greedy with CPU instead:**
```bash
bash /root/cage.sh timeout 5 bash -c 'while :; do :; done'
grep -E 'nr_periods|nr_throttled' /sys/fs/cgroup/cage/cpu.stat
```
It was paused in almost every period, but **not killed**. A web server in this cage would still answer, just with terrible p99 latency. This is what CPU throttling looks like from the inside.

**5. The reveal.** Leave the node with `exit`. Ask Kubernetes for the same limits, then look for its files:
```bash
kubectl create namespace dojo-cgroup-by-hand
kubectl -n dojo-cgroup-by-hand apply -f - <<'YAML'
apiVersion: v1
kind: Pod
metadata: { name: caged }
spec:
  nodeName: dojo-worker
  containers:
    - name: app
      image: devops-dojo/orders-api:1.0.0
      resources: { limits: { memory: 100Mi, cpu: 200m } }
YAML
docker exec dojo-worker bash -c \
  'for f in $(grep -lx 104857600 $(find /sys/fs/cgroup -name memory.max)); do echo "$f"; cat "$(dirname "$f")/cpu.max"; done'
```
You'll see your own `cage`, and next to it folders with `kubepods` in the name. They hold **the same two numbers you wrote by hand**: `104857600` and `20000 100000`. That is all `limits` is.

**6. Look at the other half: what can it see?**
```bash
docker exec -it dojo-worker unshare --pid --fork --mount-proc --net bash -c 'echo "I am process $$"; ls /sys/class/net'
```
It believes it is process 1, alone, with only a loopback network. Put this together with your cage and you have the core of a container.

**7. Clean up:**
```bash
docker exec dojo-worker rmdir /sys/fs/cgroup/cage
kubectl delete namespace dojo-cgroup-by-hand
```
`make apply` and `make verify` repeat steps 1 to 5 for you. Use them at the end, as the judge.

## Explain it

**What really happens when a container goes over its memory limit? And its CPU limit?** Say your answer out loud in two minutes. The model answers and the scorecard are on the website.
