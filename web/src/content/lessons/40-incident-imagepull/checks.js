import { applies, healthy, c0 } from '../../helpers.js';
export default {
  checks: [
    { id: 'orders', msg: 'orders-api runs devops-dojo/orders-api:1.1.0', test: ({ k }) => c0(k.get('Deployment', 'orders-api'))?.image === 'devops-dojo/orders-api:1.1.0' },
    { id: 'policy', msg: 'No forced registry pull (IfNotPresent or omitted)', test: ({ k }) => (c0(k.get('Deployment', 'orders-api'))?.imagePullPolicy ?? 'IfNotPresent') === 'IfNotPresent' },
    { id: 'ledger', msg: 'Job uses an existing tag (devops-dojo/ledger:1.0.0)', test: ({ k }) => c0(k.get('Job', 'ledger-report'))?.image === 'devops-dojo/ledger:1.0.0' },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: ['kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s', 'kubectl -n "$NS" wait --for=condition=complete job/ledger-report --timeout=240s'] },
};
