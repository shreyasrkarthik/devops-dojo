import { applies, healthy, c0, K8s, get, rollout } from '../../helpers.js';
const sts = (k) => k.get('StatefulSet', 'ledger');
export default {
  checks: [
    { id: 'units', msg: 'Memory request and limit are exactly 512Mi (binary units)', test: ({ k }) => { const r = c0(sts(k))?.resources || {}; return r.requests?.memory === '512Mi' && r.limits?.memory === '512Mi' ? true : JSON.stringify(r); } },
    { id: 'noxmx', msg: 'No hard-coded -Xmx', test: ({ k }) => !/-Xmx/.test(JSON.stringify(c0(sts(k)) || {})) },
    { id: 'pct', msg: 'JAVA_TOOL_OPTIONS uses -XX:MaxRAMPercentage=75.0', test: ({ k }) => /-XX:MaxRAMPercentage=75(\.0)?/.test(K8s.env(c0(sts(k))).JAVA_TOOL_OPTIONS?.value || '') },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('statefulset', 'ledger', 400), 'kubectl -n "$NS" logs ledger-0 | grep -m1 "Picked up JAVA_TOOL_OPTIONS"'] },
};
