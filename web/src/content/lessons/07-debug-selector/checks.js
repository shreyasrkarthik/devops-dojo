import { applies, healthy, K8s, c0, get, rollout } from '../../helpers.js';
const d = (k) => k.get('Deployment', 'orders-api');
export default {
  checks: [
    { id: 'labels', msg: 'Template labels satisfy the selector', test: ({ k }) => K8s.selectorMatches(get(d(k), 'spec.selector.matchLabels'), K8s.podLabels(d(k))) },
    { id: 'field', msg: 'No misspelled fields (`imagePullPolicy`)', test: ({ k }) => { const c = c0(d(k)) || {}; return !('imagePullpolicy' in c) || 'imagePullpolicy → imagePullPolicy (capital P)'; } },
    { id: 'string', msg: 'Env var values are strings', test: ({ k }) => (c0(d(k))?.env || []).every((e) => !('value' in e) || typeof e.value === 'string') || 'Quote it: value: "8080"' },
    { id: 'probe', msg: 'Readiness probe hits an endpoint that exists (`/readyz`)', test: ({ k }) => get(c0(d(k)), 'readinessProbe.httpGet.path') === '/readyz' },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('deployment', 'orders-api')] },
};
