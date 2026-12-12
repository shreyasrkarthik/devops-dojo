import { applies, get } from '../../helpers.js';
const ns = (k, n) => k.all('Namespace').find((o) => get(o, 'metadata.name') === n);
export default {
  simulateExtra: true,
  checks: [
    { id: 'two', msg: 'Two documents separated by `---`', test: ({ yaml }) => (yaml['namespaces.yaml'] || []).length === 2 || `found ${(yaml['namespaces.yaml'] || []).length} document(s)` , hint: 'Without `---`, YAML treats it as ONE map, and later keys overwrite earlier ones.' },
    { id: 'kinds', msg: 'Both are `apiVersion: v1`, `kind: Namespace` (exact capitalization)', test: ({ yaml }) => (yaml['namespaces.yaml'] || []).every((d) => d.apiVersion === 'v1' && d.kind === 'Namespace') || 'Keys and kinds are case-sensitive: apiVersion, Namespace' },
    { id: 'names', msg: 'Namespaces `payments-dev` and `payments-prod` exist', test: ({ k }) => !!ns(k, 'payments-dev') && !!ns(k, 'payments-prod') },
    { id: 'labels', msg: 'Both are labelled `team: payments` (inside metadata)', test: ({ k }) => ['payments-dev', 'payments-prod'].every((n) => get(ns(k, n), 'metadata.labels.team') === 'payments') || 'labels must be indented under metadata' },
    { id: 'tier', msg: '`payments-prod` has `tier: "1"` as a string', test: ({ k }) => get(ns(k, 'payments-prod'), 'metadata.labels.tier') === '1' || 'Label values must be strings: write tier: "1"' },
    applies(),
  ],
  local: { apply: ['kubectl apply -f "$DIR"'], verify: ['kubectl get ns payments-dev payments-prod --show-labels', 'test "$(kubectl get ns payments-prod -o jsonpath={.metadata.labels.tier})" = 1'], clean: ['kubectl delete ns payments-dev payments-prod --ignore-not-found --timeout=180s'] },
};
