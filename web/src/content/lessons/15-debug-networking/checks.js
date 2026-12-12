import { applies, healthy, endpointsFor, curlOk, ingressOk, c0, rollout } from '../../helpers.js';
export default {
  checks: [
    { id: 'container', msg: 'Container is unchanged (image + port 8080)', test: ({ k }) => { const c = c0(k.get('Deployment', 'orders-api')); return c?.image === 'devops-dojo/orders-api:1.0.0' && c?.ports?.[0]?.containerPort === 8080; } },
    applies(),
    healthy(),
    endpointsFor('orders-api', 2),
    curlOk('orders-api'),
    ingressOk(),
  ],
  local: { needs: ['ingress'], apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('deployment', 'orders-api'), 'for i in $(seq 1 30); do curl -sf -H "Host: shop.localtest.me" http://localhost/orders && break; sleep 2; done'] },
};
