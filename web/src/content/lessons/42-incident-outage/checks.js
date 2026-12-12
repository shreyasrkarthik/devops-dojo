import { applies, healthy, endpointsFor, curlOk, ingressOk, c0, K8s, get } from '../../helpers.js';
const d = (k) => k.get('Deployment', 'orders-api');
export default {
  checks: [
    { id: 'req', msg: 'App still requires its DB password (REQUIRE_DB_PASSWORD="true")', test: ({ k }) => k.get('ConfigMap', 'orders-config')?.data?.REQUIRE_DB_PASSWORD === 'true' },
    { id: 'nooptional', msg: 'DB_PASSWORD reference is not optional', test: ({ k }) => !K8s.env(c0(d(k))).DB_PASSWORD?.valueFrom?.secretKeyRef?.optional },
    { id: 'probes', msg: 'Liveness and readiness probes are still there', test: ({ k }) => !!(c0(d(k))?.livenessProbe && c0(d(k))?.readinessProbe) },
    { id: 'replicas', msg: '3 replicas', test: ({ k }) => get(d(k), 'spec.replicas') === 3 },
    applies(),
    healthy(),
    endpointsFor('orders-api', 3),
    curlOk('orders-api'),
    ingressOk(),
  ],
  local: { needs: ['ingress'], apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: ['kubectl -n "$NS" rollout status deployment/orders-api --timeout=240s', 'for i in $(seq 1 30); do curl -sf -H "Host: orders.localtest.me" http://localhost/ && break; sleep 2; done'] },
};
