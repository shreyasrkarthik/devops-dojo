import { applies, healthy, endpointsFor, curlOk, get, rollout } from '../../helpers.js';
const s = (k) => k.get('Service', 'orders-api');
export default {
  checks: [
    { id: 'sel', msg: 'Selector `app: orders-api`', test: ({ k }) => get(s(k), 'spec.selector.app') === 'orders-api' },
    { id: 'port', msg: 'Exposes port 80', test: ({ k }) => (get(s(k), 'spec.ports') || []).some((p) => p.port === 80) },
    { id: 'tp', msg: 'targetPort is the named port `http`', test: ({ k }) => (get(s(k), 'spec.ports') || []).some((p) => p.targetPort === 'http') || 'A named targetPort survives containerPort changes.' },
    applies(),
    healthy(),
    endpointsFor('orders-api', 2),
    curlOk('orders-api'),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('deployment', 'orders-api'), 'kubectl -n "$NS" get endpoints orders-api', 'kubectl -n "$NS" run curl-$RANDOM --rm -i --restart=Never --image=curlimages/curl:8.11.1 -- -sf http://orders-api/healthz'] },
};
