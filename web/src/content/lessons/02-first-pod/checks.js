import { applies, healthy, notLatest, kindExists, K8s, c0, IMG_ORDERS } from '../../helpers.js';
export default {
  checks: [
    kindExists('Pod', 'orders-api', 'v1'),
    { id: 'label', msg: 'Pod has label `app: orders-api`', test: ({ k }) => k.get('Pod', 'orders-api')?.metadata?.labels?.app === 'orders-api', hint: 'metadata.labels is a map: `labels:` then `app: orders-api` indented below it.' },
    { id: 'container', msg: 'Container `app` runs `devops-dojo/orders-api:1.0.0`', test: ({ k }) => { const c = c0(k.get('Pod', 'orders-api')); return c?.name === 'app' && c?.image === IMG_ORDERS ? true : `found ${c?.name}: ${c?.image}`; } },
    notLatest('Pod', 'orders-api'),
    { id: 'port', msg: 'Port 8080 is declared with name `http`', test: ({ k }) => (c0(k.get('Pod', 'orders-api'))?.ports || []).some((p) => p.containerPort === 8080 && p.name === 'http'), hint: '`ports:` is a list of objects: `- name: http` / `containerPort: 8080`.' },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: ['kubectl -n "$NS" wait --for=condition=Ready pod/orders-api --timeout=120s', 'kubectl -n "$NS" get pod orders-api -o wide'] },
};
