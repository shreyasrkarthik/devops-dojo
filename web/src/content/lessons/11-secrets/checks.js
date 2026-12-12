import { applies, healthy, K8s, c0, rollout } from '../../helpers.js';
export default {
  checks: [
    { id: 'secret', msg: 'Secret `orders-db` of type Opaque', test: ({ k }) => k.get('Secret', 'orders-db')?.type === 'Opaque' },
    { id: 'stringdata', msg: 'Uses `stringData.DB_PASSWORD` (plain text in, encoded by the API server)', test: ({ k }) => typeof k.get('Secret', 'orders-db')?.stringData?.DB_PASSWORD === 'string', hint: '`data:` requires valid base64. The starter value is not; that is what the apply error is telling you.' },
    { id: 'ref', msg: 'DB_PASSWORD comes from `secretKeyRef` orders-db/DB_PASSWORD', test: ({ k }) => { const e = K8s.env(c0(k.get('Deployment', 'orders-api'))).DB_PASSWORD; return e?.valueFrom?.secretKeyRef?.name === 'orders-db' && e.valueFrom.secretKeyRef.key === 'DB_PASSWORD'; } },
    { id: 'noplain', msg: 'Password is not hard-coded in the Deployment', test: ({ k }) => !(c0(k.get('Deployment', 'orders-api'))?.env || []).some((e) => typeof e.value === 'string' && e.value.includes('s3cr3t')) },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('deployment', 'orders-api'), 'kubectl -n "$NS" get secret orders-db -o jsonpath={.data.DB_PASSWORD} | base64 -d >/dev/null && echo "secret is base64 at rest (not encrypted!)"'] },
};
