import { applies, healthy, c0, get } from '../../helpers.js';
const hpa = (k) => k.get('HorizontalPodAutoscaler', 'orders-api');
export default {
  checks: [
    { id: 'noreplicas', msg: 'Deployment does not set `replicas` (the HPA owns it)', test: ({ k }) => get(k.get('Deployment', 'orders-api'), 'spec.replicas') === undefined },
    { id: 'hpa', msg: 'HPA autoscaling/v2 targeting Deployment orders-api, min 2 / max 6', test: ({ k }) => hpa(k)?.apiVersion === 'autoscaling/v2' && get(hpa(k), 'spec.scaleTargetRef.name') === 'orders-api' && get(hpa(k), 'spec.minReplicas') === 2 && get(hpa(k), 'spec.maxReplicas') === 6 },
    { id: 'metric', msg: 'CPU averageUtilization 70', test: ({ k }) => (get(hpa(k), 'spec.metrics') || []).some((m) => m.resource?.name === 'cpu' && m.resource?.target?.averageUtilization === 70) },
    { id: 'cpu', msg: 'Container requests cpu 200m (so utilization can be computed)', test: ({ k }) => get(c0(k.get('Deployment', 'orders-api')), 'resources.requests.cpu') === '200m' },
    { id: 'pdb', msg: 'PDB with maxUnavailable: 1 (and no minAvailable)', test: ({ k }) => { const p = k.get('PodDisruptionBudget', 'orders-api'); return get(p, 'spec.maxUnavailable') === 1 && get(p, 'spec.minAvailable') === undefined; } },
    applies(),
    healthy(),
    { id: 'metrics', msg: 'HPA can read metrics (no `<unknown>` target)', test: ({ sim }) => !(sim?.events || []).some((e) => e.reason === 'FailedGetResourceMetric') || 'missing request for cpu' },
  ],
  local: { needs: ['metrics-server'], apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: ['kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s', 'for i in $(seq 1 30); do kubectl -n "$NS" get hpa orders-api -o jsonpath="{.status.currentMetrics[0].resource.current.averageUtilization}" | grep -q "[0-9]" && break; sleep 5; done; kubectl -n "$NS" get hpa,pdb'] },
};
