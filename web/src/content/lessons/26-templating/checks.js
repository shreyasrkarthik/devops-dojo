import { applies, healthy, endpointsFor } from '../../helpers.js';
import { H, renders, helmCmd, K8s, get } from '../../helm-helpers.js';
const SEL = { 'app.kubernetes.io/name': 'orders-api', 'app.kubernetes.io/instance': 'orders-api' };
const eq = (a, b) => JSON.stringify(Object.entries(a || {}).sort()) === JSON.stringify(Object.entries(b).sort());
export default {
  helm: { envs: [null] },
  checks: [
    { id: 'defines', msg: '_helpers.tpl defines fullname, selectorLabels and labels', test: ({ files }) => { const t = files['chart/templates/_helpers.tpl'] || ''; const miss = ['orders-api.fullname', 'orders-api.selectorLabels', 'orders-api.labels'].filter((n) => !t.includes(`define "${n}"`)); return miss.length ? `missing: ${miss.join(', ')}` : true; } },
    { id: 'include', msg: 'Templates use `include` (no hard-coded names/labels)', test: ({ files }) => { const d = files['chart/templates/deployment.yaml'] || ''; const s = files['chart/templates/service.yaml'] || ''; return d.includes('include "orders-api.selectorLabels"') && s.includes('include "orders-api.selectorLabels"') && d.includes('include "orders-api.fullname"'); } },
    renders(),
    { id: 'selector', msg: 'Deployment selector = exactly the two selector labels', test: ({ helm }) => eq(get(H(helm).one('Deployment'), 'spec.selector.matchLabels'), SEL) || JSON.stringify(get(H(helm).one('Deployment'), 'spec.selector.matchLabels')) },
    { id: 'svcsel', msg: 'Service selector = the same selector labels', test: ({ helm }) => eq(get(H(helm).one('Service'), 'spec.selector'), SEL) },
    { id: 'labels', msg: 'Objects carry managed-by and helm.sh/chart labels', test: ({ helm }) => ['Deployment', 'Service'].every((k) => { const l = get(H(helm).one(k), 'metadata.labels') || {}; return l['app.kubernetes.io/managed-by'] === 'Helm' && l['helm.sh/chart'] === 'orders-api-0.1.0'; }) },
    { id: 'values', msg: 'replicas, image and resources come from values', test: ({ helm }) => { const d = H(helm).one('Deployment'); const c = K8s.container(d); return d?.spec?.replicas === 2 && c?.image === 'devops-dojo/orders-api:1.0.0' && c?.resources?.limits?.memory === '128Mi' && c?.resources?.requests?.memory === '64Mi'; } },
    applies(),
    healthy(),
    endpointsFor('orders-api', 2),
  ],
  local: { apply: [helmCmd(null)], verify: ['kubectl -n "$NS" get deploy,svc -l app.kubernetes.io/instance=orders-api', 'kubectl -n "$NS" get endpoints orders-api'] },
};
