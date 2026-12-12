import { applies, healthy, endpointsFor, get } from '../../helpers.js';
const ro = (k) => k.get('Rollout', 'orders-api');
const steps = (k) => get(ro(k), 'spec.strategy.canary.steps') || [];
export default {
  checks: [
    { id: 'kind', msg: 'Rollout `orders-api` (argoproj.io/v1alpha1) replaces the Deployment', test: ({ k }) => !!ro(k) && ro(k).apiVersion === 'argoproj.io/v1alpha1' && !k.get('Deployment') },
    { id: 'replicas', msg: '5 replicas, revisionHistoryLimit 3', test: ({ k }) => get(ro(k), 'spec.replicas') === 5 && get(ro(k), 'spec.revisionHistoryLimit') === 3 },
    { id: 'steps', msg: 'Steps: setWeight 20 → pause 60s → setWeight 50 → pause {}', test: ({ k }) => { const s = steps(k); return s.length === 4 && s[0].setWeight === 20 && s[1].pause?.duration === '60s' && s[2].setWeight === 50 && s[3].pause && !s[3].pause.duration ? true : JSON.stringify(s); } },
    { id: 'tpl', msg: 'Pod template unchanged (image 1.1.0, readiness probe)', test: ({ k }) => get(ro(k), 'spec.template.spec.containers[0].image') === 'devops-dojo/orders-api:1.1.0' && !!get(ro(k), 'spec.template.spec.containers[0].readinessProbe') },
    applies(),
    healthy(),
    endpointsFor('orders-api', 5),
  ],
  local: { needs: ['argo-rollouts'], apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: ['for i in $(seq 1 60); do [ "$(kubectl -n "$NS" get rollout orders-api -o jsonpath={.status.phase})" = Healthy ] && break; sleep 3; done', 'kubectl -n "$NS" get rollout orders-api'] },
};
