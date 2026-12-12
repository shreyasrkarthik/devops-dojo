import { applies, healthy, K8s, c0, rollout } from '../../helpers.js';
const dep = (k) => k.get('Deployment', 'ledger');
export default {
  checks: [
    { id: 'key', msg: 'ConfigMap `ledger-config` has key `application.properties`', test: ({ k }) => typeof k.get('ConfigMap', 'ledger-config')?.data?.['application.properties'] === 'string' },
    { id: 'content', msg: 'File contains both properties on separate lines', test: ({ k }) => { const f = k.get('ConfigMap', 'ledger-config')?.data?.['application.properties'] || ''; const lines = f.split('\n').map((l) => l.trim()); return lines.includes('ledger.currency=USD') && lines.includes('ledger.flush-interval-ms=500') ? true : 'Use a block scalar: `application.properties: |` then indented lines'; } },
    { id: 'mount', msg: 'Mounted at `/config` read-only', test: ({ k }) => { const m = K8s.mount(c0(dep(k)), 'config'); return m?.mountPath === '/config' && m?.readOnly === true ? true : JSON.stringify(m); } },
    { id: 'nosub', msg: 'No `subPath` (so updates propagate)', test: ({ k }) => !K8s.mount(c0(dep(k)), 'config')?.subPath },
    { id: 'vol', msg: 'Volume `config` references ConfigMap `ledger-config`', test: ({ k }) => K8s.volume(dep(k), 'config')?.configMap?.name === 'ledger-config' },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('deployment', 'ledger', 240), 'kubectl -n "$NS" exec deploy/ledger -- cat /config/application.properties | grep -q "ledger.currency=USD" && echo "config file mounted"'] },
};
