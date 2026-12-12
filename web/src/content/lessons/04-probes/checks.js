import { applies, healthy, c0 } from '../../helpers.js';
const probe = (k, p) => c0(k.get('Pod', 'orders-api'))?.[p];
const isGet = (pr, path) => pr?.httpGet?.path === path && (pr.httpGet.port === 'http' || pr.httpGet.port === 8080);
export default {
  checks: [
    { id: 'startup', msg: 'startupProbe: GET /healthz on port http', test: ({ k }) => isGet(probe(k, 'startupProbe'), '/healthz') },
    { id: 'budget', msg: 'Startup budget ≥ 30s (failureThreshold × periodSeconds)', test: ({ k }) => { const p = probe(k, 'startupProbe'); const b = (p?.failureThreshold ?? 3) * (p?.periodSeconds ?? 10); return b >= 30 ? true : `budget is ${b}s`; }, hint: 'Defaults are failureThreshold 3 × periodSeconds 10 = 30s. Be explicit, e.g. 30 × 2s.' },
    { id: 'ready', msg: 'readinessProbe: GET /readyz on port http', test: ({ k }) => isGet(probe(k, 'readinessProbe'), '/readyz') },
    { id: 'live', msg: 'livenessProbe: GET /healthz on port http', test: ({ k }) => isGet(probe(k, 'livenessProbe'), '/healthz'), hint: 'The starter points liveness at a port nothing listens on. That pod would be restarted forever.' },
    { id: 'named', msg: 'All probes reference the port by name (`http`)', test: ({ k }) => ['startupProbe', 'readinessProbe', 'livenessProbe'].every((p) => probe(k, p)?.httpGet?.port === 'http') },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: ['kubectl -n "$NS" wait --for=condition=Ready pod/orders-api --timeout=120s', 'test "$(kubectl -n "$NS" get pod orders-api -o jsonpath={.status.containerStatuses[0].restartCount})" = 0 && echo "no restarts"'] },
};
