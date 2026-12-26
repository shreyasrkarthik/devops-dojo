# Keep it under 500 MB

> A Java service, a hard 500 MB budget and heavy load. Three common fixes fail before one works.

## 1. Predict

Write your answers down before you run anything.

1. The limit is `500M` and the heap is `-Xmx500m`. The load starts. What do you see?
   - OOMKilled, exit code 137
   - Java prints OutOfMemoryError and exits with code 3
   - It gets slow but stays up
   - Kubernetes adds more pods
2. You shrink only the heap, to 60% of the limit. Same load. What now?
   - It survives, because there are now about 190 MiB of headroom
   - It is still killed by the kernel with 137
   - Java exits by itself with code 3
   - Only the exports fail
3. In the version that works, 1000 events per second arrive and only about 200 can be handled. Where do the other 800 go?
   - They wait in memory
   - They are refused with 429, and the caller tries again later
   - They go to swap
   - They are saved in etcd

> **The rule from finance:** `ledger-export` may never use more than **500 MB**. It must also survive the end-of-month rush, when everyone downloads reports while new events keep pouring in.

The service does two things:
- `GET /export?rows=300000` returns a big CSV report.
- `POST /events` accepts an event. A slow worker handles about 200 of them per second.

#### A limit does not save memory
`limits.memory: 500M` doesn't make the app use less. It only decides **when the kernel kills it**. Staying under 500 MB is the application's job. The limit is the safety net underneath.

So think of it as a **budget**. Everything the process uses has to fit:

| Part | What it is | How you cap it |
|---|---|---|
| Heap | Your Java objects | `-XX:MaxRAMPercentage` or `-Xmx` |
| Direct memory | Buffers for network and file I/O, **outside** the heap | `-XX:MaxDirectMemorySize` |
| Threads | About 1 MiB of stack each, at most | Fixed thread pools |
| Classes, compiled code, GC | The JVM itself, often 50 to 100 MiB | You mostly can't. Leave room |

The one that catches people is direct memory. If you don't set it, its limit is **as big as the heap**. So a "300 MB heap" can really mean 600 MB.

#### Three rules that work in any language
1. **Bound everything that can grow.** Every queue, cache, thread pool and request body needs a maximum.
2. **Stream, don't collect.** Don't build a big answer in memory. Send it piece by piece.
3. **When full, say no.** A quick `429 Too Many Requests` beats a crash that drops everyone.

The two export versions are in [`Export.java`](https://github.com/shreyasrkarthik/devops-dojo/blob/main/lab/apps/ledger/src/main/java/dev/dojo/ledger/Export.java), side by side. Read both, they're short. The queue is in [`Intake.java`](https://github.com/shreyasrkarthik/devops-dojo/blob/main/lab/apps/ledger/src/main/java/dev/dojo/ledger/Intake.java).

#### The same idea outside Java

| Language | Tool | Watch out |
|---|---|---|
| Go | `GOMEMLIMIT`, set to about 90% of the limit | It is a **soft** goal. The garbage collector works harder near it, but it can't stop a leak |
| Python | Number of worker processes | Memory is roughly workers × memory per worker. Restarting workers after N requests hides slow leaks |

#### Settings this service understands

| Variable | Values | Default you inherited |
|---|---|---|
| `EXPORT_MODE` | `buffer` or `stream` | `buffer` |
| `QUEUE_LIMIT` | Most events allowed to wait, `0` = no limit | `0` |
| `WORKERS` | HTTP threads | `8` |

One event can be up to **64 KiB**. Larger ones are refused.

## Task

Write `ledger-export.yaml` from a blank file:

1. A Deployment `ledger-export` with **1 replica**, so one pod takes all the load. Image `devops-dojo/ledger:1.0.0`, args `["server"]`, port `8081` named `http`.
2. Memory request and limit are equal and really **at most 500 MB**. Careful: `500Mi` is 524 MB.
3. In `JAVA_TOOL_OPTIONS`: cap the heap at 40 to 70% of the limit, cap direct memory at 128 MB or less, and make Java exit when it runs out of memory.
4. Heap + direct memory + 100 MiB for the JVM itself must fit inside the limit.
5. Stream the exports, and bound the queue so that a **full queue** uses 100 MiB or less. Do the sum.
6. A readiness probe on `/health/ready` and a liveness probe on `/health/live`. Give both `timeoutSeconds: 3`.
7. A Service `ledger-export`, port `80`, pointing at the port named `http`.

Check your work offline: `make check L=44-memory-500mb`, then `make apply L=44-memory-500mb && make verify L=44-memory-500mb`.

See it fail first: `make broken L=44-memory-500mb`.

## Over the board

Lose first, on purpose. Work from the `lab` folder, and type the commands yourself.

**1. Deploy the version you inherited:**
```bash
kubectl create namespace hard
kubectl -n hard apply -f lessons/44-memory-500mb/broken/
kubectl -n hard rollout status deploy/ledger-export
```

**2. In a second terminal, watch the pod:**
```bash
kubectl -n hard get pods -l app=ledger-export --watch
```

**3. Start the end-of-month rush.** Two exports per second, plus 1000 events per second:
```bash
kubectl -n hard run exports --image=devops-dojo/orders-api:1.0.0 --restart=Never -- \
  load -url "http://ledger-export/export?rows=300000" -rps 2 -c 4 -duration 120s
kubectl -n hard run events --image=devops-dojo/orders-api:1.0.0 --restart=Never -- \
  load -url http://ledger-export/events -method POST -body-bytes 2048 -rps 1000 -duration 120s
```
Within seconds:
```text
ledger-export-...   0/1   OOMKilled   0   18s
```

**4. First fix: "the heap is too big".** Clear the old load, then shrink only the heap:
```bash
kubectl -n hard delete pod exports events
kubectl -n hard set env deploy/ledger-export JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60"
```
Run step 3 again. Were you right in your prediction? Look at how much of the 500 MB is *not* heap:
```bash
kubectl -n hard exec deploy/ledger-export -- sh -c 'cat /sys/fs/cgroup/memory.current; wget -qO- localhost:8081/memory'
```

**5. Second fix: cap the direct memory and the queue too:**
```bash
kubectl -n hard delete pod exports events
kubectl -n hard set env deploy/ledger-export QUEUE_LIMIT=1000 \
  JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60 -XX:MaxDirectMemorySize=64m -XX:+ExitOnOutOfMemoryError"
```
Run step 3 again and give it a minute. It still dies, but look at **how**:
```bash
kubectl -n hard describe pod -l app=ledger-export | grep -A4 "Last State"
```
The exit code is now **3**, not 137. Java stopped itself and printed the reason, so you have a log to read. That's real progress, but the app still tries to hold several full reports in memory at once. No setting can fix that.

**6. Now deploy yours**, and run step 3 one last time:
```bash
kubectl -n hard delete pod exports events
kubectl -n hard apply -f lessons/44-memory-500mb/work/
kubectl -n hard logs -f events      # watch 429 climb: that is the service saying no
```

**7. Prove it with the number that matters:**
```bash
kubectl -n hard exec deploy/ledger-export -- cat /sys/fs/cgroup/memory.peak
```
This is the most memory the container **ever** used, in bytes. It must be under `500000000`.

<details><summary>What I measured (open this after you have your own numbers)</summary>

Same app, same load, same 500 MB kernel limit, on a small 2-core Linux machine:

| Try | Result | Peak |
|---|---|---|
| Heap = limit (`-Xmx500m`) | Killed after 7 seconds, exit 137 | 499 MB |
| Smaller heap only | Killed after 12 seconds, exit 137 | 499 MB |
| Heap, direct memory and queue capped, still building reports in memory | Java exited by itself after 36 to 55 seconds, exit 3 | 423 to 462 MB |
| Streaming plus a bounded queue | **Survived**, no failed exports | **82 MB** |

</details>

**8. Clean up:** `kubectl delete namespace hard`

`make broken` replays steps 1 to 3 and `make verify` replays the rush against your version.

## Explain it

**Your service must never use more than 500 MB. How do you run it?** Say your answer out loud in two minutes. The model answers and the scorecard are on the website.
