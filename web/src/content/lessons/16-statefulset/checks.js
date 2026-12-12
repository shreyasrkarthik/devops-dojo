import { applies, healthy, K8s, c0, get, rollout } from '../../helpers.js';
const sts = (k) => k.get('StatefulSet', 'ledger');
export default {
  checks: [
    { id: 'nodeploy', msg: 'ledger is no longer a Deployment', test: ({ k }) => !k.get('Deployment', 'ledger') },
    { id: 'headless', msg: 'Headless Service `ledger` (clusterIP: None) on port 8081', test: ({ k }) => { const s = k.get('Service', 'ledger'); return get(s, 'spec.clusterIP') === 'None' && (get(s, 'spec.ports') || []).some((p) => p.port === 8081); } },
    { id: 'sts', msg: 'StatefulSet `ledger` with serviceName `ledger` and 3 replicas', test: ({ k }) => get(sts(k), 'spec.serviceName') === 'ledger' && get(sts(k), 'spec.replicas') === 3 },
    { id: 'vct', msg: 'volumeClaimTemplate `data`: RWO, standard, 1Gi', test: ({ k }) => { const t = (get(sts(k), 'spec.volumeClaimTemplates') || []).find((v) => v.metadata?.name === 'data'); return !!t && (t.spec?.accessModes || []).includes('ReadWriteOnce') && t.spec?.storageClassName === 'standard' && get(t, 'spec.resources.requests.storage') === '1Gi'; } },
    { id: 'mount', msg: '`data` mounted at /data', test: ({ k }) => K8s.mount(c0(sts(k)), 'data')?.mountPath === '/data' },
    { id: 'probes', msg: 'readiness /health/ready and liveness /health/live', test: ({ k }) => get(c0(sts(k)), 'readinessProbe.httpGet.path') === '/health/ready' && get(c0(sts(k)), 'livenessProbe.httpGet.path') === '/health/live' },
    applies(),
    healthy(),
    { id: 'pvcs', msg: '3 PVCs (data-ledger-0..2) are Bound', test: ({ sim }) => { const b = (sim?.pvcs || []).filter((p) => p.name.startsWith('data-ledger-') && p.status === 'Bound').length; return b === 3 ? true : `${b}/3 bound`; } },
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('statefulset', 'ledger', 400), 'kubectl -n "$NS" get pvc', 'kubectl -n "$NS" run dns-$RANDOM --rm -i --restart=Never --image=curlimages/curl:8.11.1 -- -sf http://ledger-1.ledger:8081/health/ready'] },
};
