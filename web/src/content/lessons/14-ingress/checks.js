import { applies, healthy, ingressOk, get, rollout } from '../../helpers.js';
const ing = (k) => k.get('Ingress', 'orders-api');
const path0 = (k) => get(ing(k), 'spec.rules[0].http.paths[0]');
export default {
  checks: [
    { id: 'class', msg: '`ingressClassName: nginx`', test: ({ k }) => get(ing(k), 'spec.ingressClassName') === 'nginx' },
    { id: 'host', msg: 'Host `orders.localtest.me`', test: ({ k }) => get(ing(k), 'spec.rules[0].host') === 'orders.localtest.me' },
    { id: 'path', msg: 'Path `/` with `pathType: Prefix`', test: ({ k }) => path0(k)?.path === '/' && path0(k)?.pathType === 'Prefix' },
    { id: 'backend', msg: 'Backend → Service `orders-api` port 80', test: ({ k }) => get(path0(k), 'backend.service.name') === 'orders-api' && get(path0(k), 'backend.service.port.number') === 80 || 'Ingress points at the Service port (80), not the container port.' },
    applies(),
    healthy(),
    ingressOk(),
  ],
  local: { needs: ['ingress'], apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('deployment', 'orders-api'), 'for i in $(seq 1 30); do curl -sf -H "Host: orders.localtest.me" http://localhost/healthz && break; sleep 2; done', 'curl -sf -H "Host: orders.localtest.me" http://localhost/ | head -c 300; echo'] },
};
