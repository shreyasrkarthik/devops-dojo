import { applies, healthy, c0, get, rollout } from '../../helpers.js';
const d = (k) => k.get('Deployment', 'orders-api');
export default {
  checks: [
    { id: 'type', msg: 'strategy.type is RollingUpdate', test: ({ k }) => get(d(k), 'spec.strategy.type') === 'RollingUpdate' },
    { id: 'mu', msg: 'maxUnavailable: 0', test: ({ k }) => [0, '0', '0%'].includes(get(d(k), 'spec.strategy.rollingUpdate.maxUnavailable')) },
    { id: 'ms', msg: 'maxSurge: 1', test: ({ k }) => [1, '1'].includes(get(d(k), 'spec.strategy.rollingUpdate.maxSurge')) },
    { id: 'mrs', msg: 'minReadySeconds: 10', test: ({ k }) => get(d(k), 'spec.minReadySeconds') === 10 },
    { id: 'pds', msg: 'progressDeadlineSeconds: 180', test: ({ k }) => get(d(k), 'spec.progressDeadlineSeconds') === 180 },
    { id: 'rhl', msg: 'revisionHistoryLimit: 5', test: ({ k }) => get(d(k), 'spec.revisionHistoryLimit') === 5 },
    { id: 'img', msg: 'Image updated to 1.1.0', test: ({ k }) => c0(d(k))?.image === 'devops-dojo/orders-api:1.1.0' },
    applies(),
    healthy(),
  ],
  local: {
    apply: [
      'sed "s#orders-api:1.1.0#orders-api:1.0.0#" "$DIR/deployment.yaml" | kubectl apply -n "$NS" -f -',
      rollout('deployment', 'orders-api'),
      'kubectl apply -n "$NS" -f "$DIR"',
    ],
    verify: [rollout('deployment', 'orders-api', 240), 'kubectl -n "$NS" rollout history deployment/orders-api', 'test "$(kubectl -n "$NS" get rs -l app=orders-api --no-headers | wc -l)" -ge 2 && echo "old ReplicaSet kept for rollback"'],
  },
};
