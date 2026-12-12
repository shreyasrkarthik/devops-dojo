import { applies, healthy, kindExists, K8s, c0, rollout } from '../../helpers.js';
const d = (k) => k.get('Deployment', 'orders-api');
export default {
  checks: [
    kindExists('Deployment', 'orders-api', 'apps/v1'),
    { id: 'nopod', msg: 'No bare Pod left behind', test: ({ k }) => !k.get('Pod') || 'A bare Pod still exists. Delete it; the Deployment creates pods for you.' },
    { id: 'replicas', msg: '`replicas: 3`', test: ({ k }) => d(k)?.spec?.replicas === 3 },
    { id: 'selector', msg: 'Selector is exactly `app: orders-api`', test: ({ k }) => { const s = d(k)?.spec?.selector?.matchLabels || {}; return JSON.stringify(s) === '{"app":"orders-api"}' ? true : `selector = ${JSON.stringify(s)}`; }, hint: 'Keep selectors minimal. They are immutable.' },
    { id: 'tier', msg: 'Template labels include `tier: backend` (template only)', test: ({ k }) => K8s.podLabels(d(k)).tier === 'backend' },
    { id: 'probes', msg: 'Container keeps readiness and liveness probes', test: ({ k }) => !!(c0(d(k))?.readinessProbe && c0(d(k))?.livenessProbe) },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('deployment', 'orders-api'), 'test "$(kubectl -n "$NS" get deploy orders-api -o jsonpath={.status.readyReplicas})" = 3 && echo "3/3 ready"', 'kubectl -n "$NS" get rs,pods -l app=orders-api'] },
};
