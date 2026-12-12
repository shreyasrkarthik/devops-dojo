import { applies, healthy } from '../../helpers.js';
import { H, renders, helmCmd, K8s } from '../../helm-helpers.js';
import { parseDocs } from '../../../engine/yaml.js';
const chart = (files) => parseDocs(files['chart/Chart.yaml'] || '').docs[0] || {};
export default {
  helm: { envs: [null] },
  checks: [
    { id: 'v2', msg: 'Chart.yaml: apiVersion v2, name orders-api, type application', test: ({ files }) => { const c = chart(files); return c.apiVersion === 'v2' && c.name === 'orders-api' && c.type === 'application'; } },
    { id: 'ver', msg: 'Chart `version: 0.1.0` (SemVer)', test: ({ files }) => chart(files).version === '0.1.0' },
    { id: 'app', msg: '`appVersion: "1.0.0"` as a string', test: ({ files }) => chart(files).appVersion === '1.0.0' || `appVersion parsed as ${JSON.stringify(chart(files).appVersion)}` },
    renders(),
    { id: 'image', msg: 'Rendered image is `devops-dojo/orders-api:1.0.0`', test: ({ helm }) => { const i = K8s.container(H(helm).one('Deployment'))?.image; return i === 'devops-dojo/orders-api:1.0.0' || `rendered: ${i}`; } },
    applies(),
    healthy(),
  ],
  local: { apply: [helmCmd(null)], verify: ['helm -n "$NS" list', 'kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s'] },
};
