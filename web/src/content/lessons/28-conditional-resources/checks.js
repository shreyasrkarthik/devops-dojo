import { applies, healthy, ingressOk } from '../../helpers.js';
import { H, renders, helmCmd, get } from '../../helm-helpers.js';
const kinds = (helm, e) => H(helm, e).ok ? ['Ingress', 'HorizontalPodAutoscaler', 'PodDisruptionBudget'].filter((k) => H(helm, e).one(k)) : null;
export default {
  helm: { envs: ['dev', 'test', 'prod'], simulateEnv: 'prod' },
  checks: [
    renders(['dev', 'test', 'prod']),
    { id: 'dev', msg: 'dev: Ingress only (no HPA, no PDB)', test: ({ helm }) => JSON.stringify(kinds(helm, 'dev')) === '["Ingress"]' || `dev renders ${JSON.stringify(kinds(helm, 'dev'))}` },
    { id: 'test', msg: 'test: Ingress + PDB', test: ({ helm }) => JSON.stringify(kinds(helm, 'test')) === '["Ingress","PodDisruptionBudget"]' || `test renders ${JSON.stringify(kinds(helm, 'test'))}` },
    { id: 'prod', msg: 'prod: Ingress + HPA + PDB', test: ({ helm }) => (kinds(helm, 'prod') || []).length === 3 },
    { id: 'hosts', msg: 'Ingress hosts come from values (orders.dev / orders.test / orders.localtest.me)', test: ({ helm }) => { const h = ['dev', 'test', 'prod'].map((e) => get(H(helm, e).one('Ingress'), 'spec.rules[0].host')); return JSON.stringify(h) === '["orders.dev.localtest.me","orders.test.localtest.me","orders.localtest.me"]' || JSON.stringify(h); } },
    { id: 'noreplicas', msg: 'prod Deployment has no `replicas` (HPA owns it); dev still has replicas: 1', test: ({ helm }) => get(H(helm, 'prod').one('Deployment'), 'spec.replicas') === undefined && get(H(helm, 'dev').one('Deployment'), 'spec.replicas') === 1 },
    { id: 'hpa', msg: 'prod HPA: min 3, max 10, cpu 70%', test: ({ helm }) => { const h = H(helm, 'prod').one('HorizontalPodAutoscaler'); return get(h, 'spec.minReplicas') === 3 && get(h, 'spec.maxReplicas') === 10 && get(h, 'spec.metrics[0].resource.target.averageUtilization') === 70; } },
    applies(),
    healthy(),
    ingressOk(),
  ],
  local: { needs: ['ingress', 'metrics-server'], apply: [helmCmd('dev')], verify: ['kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s', 'for i in $(seq 1 30); do curl -sf -H "Host: orders.dev.localtest.me" http://localhost/healthz && break; sleep 2; done'] },
};
