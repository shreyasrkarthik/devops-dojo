const code = (files) => (files['cage.sh'] || '').split('\n').map((l) => l.replace(/(^|\s)#.*$/, '')).join('\n');
/** The value written to a cgroup file, for `echo VALUE > path/file` or `printf`. */
const written = (files, file) => {
  const m = code(files).match(new RegExp(`(?:echo|printf)\\s+(.+?)\\s*>\\s*"?[^\\s"]*/?${file.replace('.', '\\.')}"?`));
  return m ? m[1].replace(/["']/g, '').replace(/\\n$/, '').trim() : null;
};
const MIB100 = ['100M', '100m', '104857600', '102400K', '102400k'];
const at = (files, re) => code(files).search(re);
export default {
  simulate: false,
  checks: [
    { id: 'mkdir', msg: 'Makes the cgroup `/sys/fs/cgroup/cage`, and can run twice', test: ({ files }) => { const c = code(files); return !/sys\/fs\/cgroup\/cage/.test(c) || !/mkdir/.test(c) ? 'No mkdir for /sys/fs/cgroup/cage yet' : /mkdir\s+-p/.test(c) || 'The second run would fail: the folder already exists'; }, hint: 'A cgroup is created by creating a folder. `mkdir -p` does not complain when it is already there.' },
    { id: 'mem', msg: '`memory.max` is 100 MiB', test: ({ files }) => { const v = written(files, 'memory.max'); return !v ? 'Nothing is written to memory.max' : MIB100.includes(v) || `memory.max would be "${v}"`; }, hint: 'The kernel accepts K, M and G here, and they are binary: 100M means 100 MiB.' },
    { id: 'swap', msg: 'Swap is closed, but only if `memory.swap.max` exists', test: ({ files }) => written(files, 'memory.swap.max') !== '0' ? 'memory.swap.max is not set to 0' : /(-[few]\s+"?[^\s"]*memory\.swap\.max)/.test(code(files)) || 'On a machine without swap accounting this line would stop the script. Test for the file first.', hint: '`if [ -f path ]; then ...; fi`' },
    { id: 'cpu', msg: '`cpu.max` allows 20 ms in every 100 ms', test: ({ files }) => { const v = written(files, 'cpu.max'); return !v ? 'Nothing is written to cpu.max' : v.replace(/\s+/g, ' ') === '20000 100000' || `cpu.max would be "${v}"`; }, hint: 'Two numbers, quota then period, both in microseconds. 1 ms = 1000 microseconds.' },
    { id: 'enter', msg: 'The script moves itself into the group', test: ({ files }) => written(files, 'cgroup.procs') === '$$' || 'cgroup.procs never receives $$', hint: 'Write your own process ID to cgroup.procs. Children inherit the group.' },
    { id: 'order', msg: 'Limits are set before stepping in, and `exec "$@"` comes last', test: ({ files }) => { const enter = at(files, /cgroup\.procs/), ex = at(files, /exec\s+"\$@"/); if (ex < 0) return 'The command is never run with exec "$@"'; return (at(files, /memory\.max/) < enter && at(files, /cpu\.max/) < enter && enter < ex) || 'Order matters: limits, then step in, then exec'; }, hint: 'If you enter first, the command could run for a moment with no limits.' },
  ],
  local: {
    apply: ['docker cp "$DIR"/cage.sh "${CLUSTER:-dojo}-worker:/root/cage.sh"'],
    verify: [
      'NODE="${CLUSTER:-dojo}-worker"; C=/sys/fs/cgroup/cage',
      'docker exec "$NODE" bash -c "rmdir $C 2>/dev/null || true"',
      `code=0; docker exec "$NODE" bash /root/cage.sh bash -c 'head -c 300M /dev/zero | tail > /dev/null' || code=$?`,
      '[ "$code" = 137 ] || { echo "expected exit code 137 from the memory hog, got $code"; exit 1; }',
      'docker exec "$NODE" grep -E "^oom_kill [1-9]" "$C/memory.events"',
      `docker exec "$NODE" bash /root/cage.sh timeout 5 bash -c 'while :; do :; done' || true`,
      'docker exec "$NODE" grep -E "^nr_throttled [1-9]" "$C/cpu.stat"',
      'echo "the hog was killed and the busy loop was only slowed down"',
      'kubectl -n "$NS" delete pod caged --ignore-not-found >/dev/null',
      `kubectl -n "$NS" run caged --image=devops-dojo/orders-api:1.0.0 --overrides="{\\"spec\\":{\\"nodeName\\":\\"$NODE\\",\\"containers\\":[{\\"name\\":\\"caged\\",\\"image\\":\\"devops-dojo/orders-api:1.0.0\\",\\"resources\\":{\\"limits\\":{\\"memory\\":\\"100Mi\\",\\"cpu\\":\\"200m\\"}}}]}}"`,
      'kubectl -n "$NS" wait --for=condition=Ready pod/caged --timeout=90s',
      `docker exec "$NODE" bash -c 'for f in $(grep -lx 104857600 $(find /sys/fs/cgroup -name memory.max)); do echo "$f $(cat $(dirname $f)/cpu.max)"; done' | grep kubepods | grep "20000 100000"`,
      'echo "Kubernetes wrote the same two numbers you did"',
    ],
    clean: ['docker exec "${CLUSTER:-dojo}-worker" bash -c "rmdir /sys/fs/cgroup/cage 2>/dev/null || true"', 'kubectl delete namespace "$NS" --ignore-not-found --timeout=180s'],
  },
  predict: [
    { q: 'A process in a group with `memory.max` = 100 MiB asks for 300 MiB. There is no swap. What happens?', options: ['It waits until memory is free', 'It is slowed down', 'The kernel kills it', 'The request returns an error and the process carries on'], answer: 2, explain: 'Memory is promised first and charged when it is touched, so there is no polite error to return. When the group is full and nothing can be freed, the only option left is to kill.' },
    { q: 'A process may use 20 ms of CPU in every 100 ms, but it wants 100 ms. What happens?', options: ['The kernel kills it', 'It is paused until the next period starts', 'It moves to another CPU core', 'It gets less memory'], answer: 1, explain: 'This is throttling. Nothing crashes and nothing restarts, so it hides well. You see it as high p99 latency and a rising `nr_throttled`.' },
    { q: 'Where does Kubernetes put the `limits` from your YAML?', options: ['Only in etcd; the scheduler enforces them', 'In environment variables that the app reads', 'In cgroup files on the node, the same files you are about to write', 'In iptables rules'], answer: 2, explain: 'The kubelet passes the limits to the container runtime, and they end up as `memory.max` and `cpu.max` on the node. The scheduler looks at **requests**, never at actual use.' },
  ],
  explain: {
    question: 'What really happens when a container goes over its memory limit? And its CPU limit?',
    senior: [
      'A container is a normal process. **Namespaces** limit what it sees, and **cgroups** limit what it uses.',
      '`limits.memory` becomes `memory.max`. Go over it and the kernel kills a process in the group. Kubernetes reports **OOMKilled, exit code 137** and restarts the container.',
      '`limits.cpu` becomes `cpu.max`, a quota per 100 ms. Go over it and the process is **paused**, not killed. You see slow requests, not restarts.',
      'To prove which one it is: `describe pod` for OOMKilled, and `nr_throttled` in `cpu.stat` for throttling.',
    ],
    staff: [
      'They connect it to **policy**. Many platforms set memory limit = request, because memory cannot be shared, and set CPU **requests** without CPU limits for services that care about latency. They can also argue the other side: CPU limits give fairness and predictable cost.',
      'They know the trap with **thread counts**. A runtime that sees 32 cores on the node may start 32 busy threads, burn a small quota in a few milliseconds, then sit paused for the rest of the period.',
      'They separate a **container** OOM (its own limit) from a **node** OOM (the whole machine ran out), because the second one can kill a well-behaved neighbor.',
      'They ask what the platform should do so that no team has to learn this at 2 AM: sensible defaults, a throttling alert, and usage shown next to requests.',
    ],
    rubric: [
      'I said a container is a process, not a small virtual machine',
      'I named cgroups and at least one real file',
      'I said memory kills and CPU slows',
      'I explained exit code 137',
      'I said how to prove it on a live system',
      'I gave an opinion on CPU limits, and the other side of it',
    ],
  },
};
