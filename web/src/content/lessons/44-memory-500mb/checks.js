import { applies, healthy, curlOk, c0, K8s, get, rollout, oomKilled } from '../../helpers.js';
import { parseQuantity } from '../../../engine/util.js';
const MI = 1024 * 1024, BUDGET = 500e6, JVM = 100 * MI;
const dep = (k) => k.get('Deployment', 'ledger-export');
const env = (k) => K8s.env(c0(dep(k)));
const val = (k, n) => env(k)[n]?.value;
const opts = (k) => String(val(k, 'JAVA_TOOL_OPTIONS') || '');
const limit = (k) => parseQuantity(get(c0(dep(k)), 'resources.limits.memory')) || 0;
const size = (n, u) => Number(n) * { '': 1, k: 1024, m: MI, g: 1024 * MI }[(u || '').toLowerCase()];
const heap = (k) => {
  const x = opts(k).match(/-Xmx(\d+)([kmg]?)\b/i), p = opts(k).match(/-XX:MaxRAMPercentage=(\d+(?:\.\d+)?)/);
  return x ? size(x[1], x[2]) : p ? (limit(k) * Number(p[1])) / 100 : null;
};
const direct = (k) => { const m = opts(k).match(/-XX:MaxDirectMemorySize=(\d+)([kmg]?)\b/i); return m ? size(m[1], m[2]) : null; };
const mi = (n) => `${Math.round(n / MI)} MiB`;
const probe = (k, name, path) => { const p = c0(dep(k))?.[name]; return !p ? `No ${name}` : p.httpGet?.path !== path ? `${name} path is ${p.httpGet?.path}` : p.timeoutSeconds === 3 || `${name} timeoutSeconds is ${p.timeoutSeconds ?? '1 (the default)'}`; };
const LOAD = [
  'kubectl -n "$NS" delete pod exports events --ignore-not-found >/dev/null',
  'kubectl -n "$NS" run exports --image=devops-dojo/orders-api:1.0.0 --restart=Never -- load -url "http://ledger-export/export?rows=300000" -rps 2 -c 4 -duration 60s',
  'kubectl -n "$NS" run events --image=devops-dojo/orders-api:1.0.0 --restart=Never -- load -url http://ledger-export/events -method POST -body-bytes 2048 -rps 1000 -duration 60s',
];
export default {
  checks: [
    { id: 'deploy', msg: 'Deployment `ledger-export` with 1 replica', test: ({ k }) => !dep(k) ? 'No Deployment named ledger-export yet' : get(dep(k), 'spec.replicas') === 1 || `replicas is ${get(dep(k), 'spec.replicas') ?? 'not set'}` },
    { id: 'budget', msg: 'Memory limit is really at most 500 MB', test: ({ k }) => { const l = limit(k); return !l ? 'No memory limit' : l > BUDGET ? `The limit is ${(l / 1e6).toFixed(0)} MB, over the budget` : l >= 300e6 || `Only ${(l / 1e6).toFixed(0)} MB: you gave away more than you had to`; }, hint: 'M is 1,000,000 bytes. Mi is 1,048,576 bytes. So 500 MB is `500M`, or about `476Mi`.' },
    { id: 'equal', msg: 'Memory request equals the limit', test: ({ k }) => { const r = get(c0(dep(k)), 'resources.requests.memory'); return (!!r && parseQuantity(r) === limit(k)) || `request is ${r ?? 'not set'}`; }, hint: 'If the request is lower, the node may promise the same memory to someone else.' },
    { id: 'heap', msg: 'Heap is capped at 40 to 70% of the limit', test: ({ k }) => { const h = heap(k), l = limit(k); return !h ? 'No heap limit in JAVA_TOOL_OPTIONS, so Java uses 25% of the limit' : (h / l >= 0.399 && h / l <= 0.701) || `Heap would be ${mi(h)}, ${Math.round((h / l) * 100)}% of the limit`; }, hint: '`-XX:MaxRAMPercentage=60` follows the limit when someone changes it later. `-Xmx` does not.' },
    { id: 'direct', msg: 'Direct memory is capped at 128 MiB or less', test: ({ k }) => { const d = direct(k); return !d ? 'Not set, so it can grow as big as the heap' : d <= 128 * MI || `It is ${mi(d)}`; }, hint: 'This is the part most people forget: `-XX:MaxDirectMemorySize=64m`.' },
    { id: 'sum', msg: 'Heap + direct + 100 MiB for the JVM fits in the limit', test: ({ k }) => { const h = heap(k), d = direct(k), l = limit(k); if (!h || !d || !l) return 'Set the limit, the heap and direct memory first'; const s = h + d + JVM; return s <= l || `${mi(h)} + ${mi(d)} + 100 MiB = ${mi(s)}, but the limit is ${mi(l)}`; } },
    { id: 'exit', msg: 'Java exits when it runs out of memory', test: ({ k }) => /-XX:\+(ExitOnOutOfMemoryError|CrashOnOutOfMemoryError)/.test(opts(k)) || 'Without this, one thread can die while the pod still looks healthy', hint: '`-XX:+ExitOnOutOfMemoryError`' },
    { id: 'stream', msg: 'Exports are streamed', test: ({ k }) => val(k, 'EXPORT_MODE') === 'stream' || `EXPORT_MODE is ${val(k, 'EXPORT_MODE') ?? 'not set, so it is "buffer"'}` },
    { id: 'queue', msg: 'A full queue uses 100 MiB or less', test: ({ k }) => { const n = Number(val(k, 'QUEUE_LIMIT') ?? 0); return !(n > 0) ? 'QUEUE_LIMIT is not set, so the queue can grow forever' : n * 65536 <= 100 * MI || `${n} events x 64 KiB = ${mi(n * 65536)}`; }, hint: 'Plan for the largest event, not the average one: count x 64 KiB.' },
    { id: 'probes', msg: 'Readiness and liveness probes, each with a 3 second timeout', test: ({ k }) => { const a = probe(k, 'readinessProbe', '/health/ready'); return a === true ? probe(k, 'livenessProbe', '/health/live') : a; }, hint: 'The default timeout is 1 second. A busy service can miss it and get restarted for being busy.' },
    applies(),
    healthy(),
    curlOk('ledger-export'),
  ],
  local: {
    apply: ['kubectl apply -n "$NS" -f "$DIR"'],
    broken: [rollout('deployment', 'ledger-export', 180), ...LOAD, oomKilled('app=ledger-export')],
    verify: [
      rollout('deployment', 'ledger-export', 180),
      'echo "starting the end-of-month rush (60 seconds)..."',
      ...LOAD,
      'for p in exports events; do for i in $(seq 1 60); do s=$(kubectl -n "$NS" get pod $p -o jsonpath="{.status.phase}"); case "$s" in Succeeded|Failed) break ;; esac; sleep 3; done; echo "$p:"; kubectl -n "$NS" logs $p --tail=1; done',
      'r=$(kubectl -n "$NS" get pods -l app=ledger-export -o jsonpath="{.items[0].status.containerStatuses[0].restartCount}")',
      '[ "$r" = 0 ] || { echo "the pod restarted $r time(s) during the rush"; exit 1; }',
      'kubectl -n "$NS" logs exports --tail=1 | grep " failed=0 " >/dev/null || { echo "some exports were cut off"; exit 1; }',
      'peak=$(kubectl -n "$NS" exec deploy/ledger-export -- cat /sys/fs/cgroup/memory.peak)',
      'echo "peak memory: $((peak / 1000000)) MB of 500 MB"',
      '[ "$peak" -lt 500000000 ]',
      'kubectl -n "$NS" delete pod exports events --wait=false >/dev/null',
    ],
  },
  predict: [
    { q: 'The limit is `500M` and the heap is `-Xmx500m`. The load starts. What do you see?', options: ['OOMKilled, exit code 137', 'Java prints OutOfMemoryError and exits with code 3', 'It gets slow but stays up', 'Kubernetes adds more pods'], answer: 0, explain: 'Java believes it may use 500 MiB of heap **plus** everything else. The kernel stops it before Java notices any problem, so there is no error message in the log.' },
    { q: 'You shrink only the heap, to 60% of the limit. Same load. What now?', options: ['It survives, because there are now about 190 MiB of headroom', 'It is still killed by the kernel with 137', 'Java exits by itself with code 3', 'Only the exports fail'], answer: 1, explain: 'The headroom was real, but **direct memory** filled it. Each response is copied through buffers outside the heap, and their limit is as big as the heap unless you set it.' },
    { q: 'In the version that works, 1000 events per second arrive and only about 200 can be handled. Where do the other 800 go?', options: ['They wait in memory', 'They are refused with 429, and the caller tries again later', 'They go to swap', 'They are saved in etcd'], answer: 1, explain: 'That is **backpressure**. If work keeps arriving faster than you finish it, every queue fills up in the end. You only get to choose what happens then.' },
  ],
  explain: {
    question: 'Your service must never use more than 500 MB. How do you run it?',
    senior: [
      '**Start by asking:** 500 MB per pod or in total? Is it a hard rule or a cost goal? What should happen at the edge: slow down, refuse work, or restart?',
      '**Set a budget.** Limit 500 MB, equal to the request. Heap about 60%, direct memory 64 MB, and the rest for threads and the JVM. The limit is the safety net, not the plan.',
      '**Fix the code that grows.** Stream large responses. Put a maximum on queues, caches, thread pools and request size. When full, return 429.',
      '**Prove it.** Load test above the expected peak, then read `memory.peak` and check there were no restarts. Alert at about 80%, before the kernel steps in.',
    ],
    staff: [
      '**They do the sum for concurrency.** If one request can use 40 MB and you have 200 MB to spend, you can safely run 5 at a time. That turns "memory" into a number you can enforce.',
      '**They design the refusal with the callers.** A 429 only helps if clients back off and retry with some randomness. Otherwise you have moved the outage somewhere else. Work that must not be lost belongs in a durable queue such as Pub/Sub or Kafka, not in memory.',
      '**They tell a leak from load.** Look at memory *after* garbage collection: a rising floor is a leak, a high ceiling is load. A restart hides the first one.',
      '**They question the obvious autoscaler.** Scaling on memory works badly for Java, because the heap rarely shrinks after a peak. Queue depth or requests in progress is a better signal.',
      '**They ask if 500 MB is the right number.** Smaller pods pack better on nodes, but each one repeats the fixed JVM cost. Sometimes two 800 MB pods cost less than five 500 MB ones.',
    ],
    rubric: [
      'I asked a clarifying question before answering',
      'I said a limit does not reduce memory use',
      'I split memory into heap and everything else',
      'I put a maximum on queues, caches and concurrency',
      'I suggested streaming instead of building it in memory',
      'I said what happens when the service is full',
      'I explained how I would prove it with a load test',
    ],
  },
};
