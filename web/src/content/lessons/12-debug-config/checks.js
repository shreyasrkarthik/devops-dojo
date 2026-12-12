import { applies, healthy, c0, rollout } from '../../helpers.js';
const refs = (k) => { const c = c0(k.get('Deployment', 'orders-api')) || {}; return [...(c.envFrom || []).map((e) => e.configMapRef || e.secretRef), ...(c.env || []).map((e) => e.valueFrom?.configMapKeyRef || e.valueFrom?.secretKeyRef)].filter(Boolean); };
export default {
  checks: [
    { id: 'noopt', msg: 'No reference is marked `optional: true`', test: ({ k }) => !refs(k).some((r) => r.optional) || 'optional hides the bug instead of fixing it' },
    { id: 'pw', msg: 'DB_PASSWORD still comes from Secret `orders-db`', test: ({ k }) => (c0(k.get('Deployment', 'orders-api'))?.env || []).some((e) => e.name === 'DB_PASSWORD' && e.valueFrom?.secretKeyRef?.name === 'orders-db') },
    { id: 'fmt', msg: 'LOG_FORMAT still comes from the ConfigMap', test: ({ k }) => (c0(k.get('Deployment', 'orders-api'))?.env || []).some((e) => e.name === 'LOG_FORMAT' && e.valueFrom?.configMapKeyRef) },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('deployment', 'orders-api')] },
};
