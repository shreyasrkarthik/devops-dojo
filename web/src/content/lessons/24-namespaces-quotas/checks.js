import { applies, healthy, c0, get } from '../../helpers.js';
export default {
  checks: [
    { id: 'ns', msg: 'Namespace `dev` exists (and is declared before the objects in it)', test: ({ k }) => !!k.get('Namespace', 'dev') },
    { id: 'quota', msg: 'ResourceQuota `dev-quota` in dev with cpu/memory requests+limits and pods', test: ({ k }) => { const h = get(k.get('ResourceQuota', 'dev-quota'), 'spec.hard') || {}; return get(k.get('ResourceQuota', 'dev-quota'), 'metadata.namespace') === 'dev' && ['requests.cpu', 'requests.memory', 'limits.cpu', 'limits.memory', 'pods'].every((x) => x in h); } },
    { id: 'lr', msg: 'LimitRange `dev-defaults` with default + defaultRequest for Container', test: ({ k }) => { const l = (get(k.get('LimitRange', 'dev-defaults'), 'spec.limits') || []).find((x) => x.type === 'Container'); return l?.defaultRequest?.cpu === '100m' && l?.defaultRequest?.memory === '128Mi' && l?.default?.cpu === '500m' && l?.default?.memory === '256Mi'; } },
    { id: 'nores', msg: 'Deployment in `dev` has no explicit resources', test: ({ k }) => { const d = k.get('Deployment', 'orders-api'); return get(d, 'metadata.namespace') === 'dev' && !c0(d)?.resources; } },
    applies(),
    healthy(),
  ],
  local: { ownsNamespace: 'dev', apply: ['kubectl apply -f "$DIR"'], verify: ['kubectl -n dev rollout status deployment/orders-api --timeout=180s', 'kubectl -n dev describe resourcequota dev-quota | sed -n "1,20p"'] },
};
