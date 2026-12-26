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
  local: {
    needs: ['argo-rollouts'],
    apply: [
      `if ! kubectl -n "$NS" get rollout orders-api >/dev/null 2>&1; then sed "s#orders-api:1.1.0#orders-api:1.0.0#" "$DIR"/rollout.yaml | kubectl apply -n "$NS" -f - && for i in $(seq 1 60); do [ "$(kubectl -n "$NS" get rollout orders-api -o jsonpath="{.status.phase}")" = Healthy ] && break; sleep 3; done; fi`,
      'kubectl apply -n "$NS" -f "$DIR"',
    ],
    verify: [
      'st() { kubectl -n "$NS" get rollout orders-api -o jsonpath="{.status.phase} step={.status.currentStepIndex} new={.status.updatedReplicas}"; }',
      'until_state() { for i in $(seq 1 "$2"); do s=$(st); [ "$s" = "$1" ] && { echo "✓ $s"; return 0; }; sleep 2; done; echo "✗ expected: $1 / got: $(st)"; return 1; }',
      'until_state "Paused step=1 new=1" 45     # 20% of 5 pods = 1 canary pod',
      'until_state "Paused step=3 new=3" 90     # 50% of 5 pods, rounded up = 3',
      'if kubectl argo rollouts version >/dev/null 2>&1; then kubectl argo rollouts -n "$NS" promote orders-api; else kubectl -n "$NS" patch rollout orders-api --subresource=status --type=merge -p "{\\"status\\":{\\"pauseConditions\\":null}}"; fi',
      'until_state "Healthy step=4 new=5" 90',
      'kubectl -n "$NS" get rollout orders-api',
    ],
  },
};
