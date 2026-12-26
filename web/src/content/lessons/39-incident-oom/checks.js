import { applies, healthy, c0, K8s, get, rollout, oomKilled } from '../../helpers.js';
const sts = (k) => k.get('StatefulSet', 'ledger');
export default {
  checks: [
    { id: 'units', msg: 'Memory request and limit are exactly 512Mi (binary units)', test: ({ k }) => { const r = c0(sts(k))?.resources || {}; return r.requests?.memory === '512Mi' && r.limits?.memory === '512Mi' ? true : JSON.stringify(r); } },
    { id: 'noxmx', msg: 'No hard-coded -Xmx', test: ({ k }) => !/-Xmx/.test(JSON.stringify(c0(sts(k)) || {})) },
    { id: 'pct', msg: 'JAVA_TOOL_OPTIONS uses -XX:MaxRAMPercentage=75.0', test: ({ k }) => /-XX:MaxRAMPercentage=75(\.0)?/.test(K8s.env(c0(sts(k))).JAVA_TOOL_OPTIONS?.value || '') },
    { id: 'cache', msg: 'The 250 MiB cache is still there', test: ({ k }) => String(K8s.env(c0(sts(k))).CACHE_WARM_MB?.value) === '250' || 'CACHE_WARM_MB is missing or changed' },
    applies(),
    healthy(),
  ],
  local: {
    apply: ['kubectl apply -n "$NS" -f "$DIR"'],
    verify: [
      rollout('statefulset', 'ledger', 400),
      'for p in 0 1 2; do for i in $(seq 1 40); do kubectl -n "$NS" logs ledger-$p | grep "cache is warm" && break; sleep 3; done; done',
      'r=$(kubectl -n "$NS" get pods -l app=ledger -o jsonpath="{range .items[*]}{.status.containerStatuses[0].restartCount} {end}")',
      '[ "$r" = "0 0 0 " ] || { echo "restarts after warming the cache: $r"; exit 1; }',
      'echo "all three caches are warm and nothing restarted"',
    ],
    broken: [oomKilled('app=ledger')],
  },
};
