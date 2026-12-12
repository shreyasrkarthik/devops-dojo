import { applies, healthy, kindExists, K8s, c0, get } from '../../helpers.js';
const rs = (k) => k.get('ReplicaSet', 'orders-api');
export default {
  checks: [
    kindExists('ReplicaSet', 'orders-api', 'apps/v1'),
    { id: 'replicas', msg: '`replicas: 3`', test: ({ k }) => get(rs(k), 'spec.replicas') === 3 },
    { id: 'match', msg: 'Selector matches the template labels', test: ({ k }) => K8s.selectorMatches(get(rs(k), 'spec.selector.matchLabels'), K8s.podLabels(rs(k))) || 'selector app=orders vs template app=orders-api' },
    { id: 'port', msg: 'Container `app` exposes 8080 named `http`', test: ({ k }) => c0(rs(k))?.name === 'app' && (c0(rs(k))?.ports || []).some((p) => p.containerPort === 8080 && p.name === 'http') },
    applies(),
    healthy(),
    { id: 'three', msg: '3 pods are running', test: ({ sim }) => (sim?.pods || []).filter((p) => p.status === 'Running').length === 3 },
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: ['kubectl -n "$NS" wait --for=jsonpath={.status.readyReplicas}=3 rs/orders-api --timeout=120s', 'P=$(kubectl -n "$NS" get pods -l app=orders-api -o name | head -1); kubectl -n "$NS" delete "$P" --wait=false; sleep 3', 'kubectl -n "$NS" wait --for=jsonpath={.status.readyReplicas}=3 rs/orders-api --timeout=120s && echo "deleted a pod: the ReplicaSet replaced it"'] },
};
