import { applies, get } from '../../helpers.js';
const app = (k, e) => k.get('Application', `orders-${e}`);
export default {
  namespaces: ['argocd'],
  checks: [
    { id: 'three', msg: 'Applications orders-dev, orders-test, orders-prod in namespace argocd', test: ({ k }) => ['dev', 'test', 'prod'].every((e) => get(app(k, e), 'metadata.namespace') === 'argocd') || `found: ${k.all('Application').map((a) => a.metadata?.name).join(', ')}` },
    { id: 'source', msg: 'Source path lab/charts/orders-api with values-<env>.yaml', test: ({ k }) => ['dev', 'test', 'prod'].every((e) => get(app(k, e), 'spec.source.path') === 'lab/charts/orders-api' && (get(app(k, e), 'spec.source.helm.valueFiles') || []).includes(`values-${e}.yaml`)) },
    { id: 'dest', msg: 'Destination namespace orders-<env> with CreateNamespace=true', test: ({ k }) => ['dev', 'test', 'prod'].every((e) => get(app(k, e), 'spec.destination.namespace') === `orders-${e}` && (get(app(k, e), 'spec.syncPolicy.syncOptions') || []).includes('CreateNamespace=true')) },
    { id: 'auto', msg: 'dev & test: automated with prune + selfHeal, tracking main', test: ({ k }) => ['dev', 'test'].every((e) => get(app(k, e), 'spec.syncPolicy.automated.prune') === true && get(app(k, e), 'spec.syncPolicy.automated.selfHeal') === true && get(app(k, e), 'spec.source.targetRevision') === 'main') },
    { id: 'prod', msg: 'prod: pinned to tag v1.0.0, manual sync (no automated block)', test: ({ k }) => get(app(k, 'prod'), 'spec.source.targetRevision') === 'v1.0.0' && !get(app(k, 'prod'), 'spec.syncPolicy.automated') },
    applies(),
  ],
  local: { needs: ['argocd'], clean: ['kubectl -n argocd delete applications orders-dev orders-test orders-prod --ignore-not-found', 'kubectl delete ns orders-dev orders-test orders-prod --ignore-not-found --timeout=180s'], apply: ['kubectl apply -f "$DIR"'], verify: ['kubectl -n argocd get applications', 'kubectl -n argocd wait --for=jsonpath="{.status.sync.status}"=Synced application/orders-dev --timeout=300s || echo "If your repo is private, add it in Argo CD (argocd repo add) first."'] },
};
