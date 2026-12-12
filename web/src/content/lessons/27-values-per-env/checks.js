import { applies, healthy } from '../../helpers.js';
import { H, renders, helmCmd, K8s, get } from '../../helm-helpers.js';
import { parseDocs } from '../../../engine/yaml.js';
const cm = (helm, e) => H(helm, e).one('ConfigMap')?.data || {};
const dep = (helm, e) => H(helm, e).one('Deployment');
export default {
  helm: { envs: ['dev', 'test', 'prod'], simulateEnv: 'prod' },
  checks: [
    renders(['dev', 'test', 'prod']),
    { id: 'replicas', msg: 'Replicas: dev 1, test 2, prod 3', test: ({ helm }) => { const r = ['dev', 'test', 'prod'].map((e) => dep(helm, e)?.spec?.replicas); return JSON.stringify(r) === '[1,2,3]' || `got ${JSON.stringify(r)}`; } },
    { id: 'log', msg: 'LOG_LEVEL: dev debug, test info, prod warn', test: ({ helm }) => { const r = ['dev', 'test', 'prod'].map((e) => cm(helm, e).LOG_LEVEL); return JSON.stringify(r) === '["debug","info","warn"]' || `got ${JSON.stringify(r)}`; } },
    { id: 'env', msg: 'APP_ENV matches the environment', test: ({ helm }) => ['dev', 'test', 'prod'].every((e) => cm(helm, e).APP_ENV === e) },
    { id: 'prodres', msg: 'Prod resources: requests 250m/128Mi, limit 256Mi', test: ({ helm }) => { const r = K8s.container(dep(helm, 'prod'))?.resources || {}; return r.requests?.cpu === '250m' && r.requests?.memory === '128Mi' && r.limits?.memory === '256Mi' ? true : JSON.stringify(r); } },
    { id: 'devres', msg: 'Dev keeps the default resources (deep merge, not replaced)', test: ({ helm }) => get(K8s.container(dep(helm, 'dev')), 'resources.requests.cpu') === '100m' },
    { id: 'notag', msg: 'No env file pins `image.tag`', test: ({ files }) => ['dev', 'test', 'prod'].every((e) => !get(parseDocs(files[`chart/values-${e}.yaml`] || '').docs[0], 'image.tag')) || 'The pipeline sets the tag with --set image.tag=...' },
    applies(),
    healthy(),
  ],
  local: { apply: [helmCmd('prod')], verify: ['kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s', 'helm -n "$NS" get values orders-api --all | grep -E "logLevel: warn"'] },
};
