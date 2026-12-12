import { applies, healthy, ingressOk } from '../../helpers.js';
import { H, renders, helmCmd, get } from '../../helm-helpers.js';
const sum = (helm, e) => get(H(helm, e).one('Deployment'), 'spec.template.metadata.annotations')?.['checksum/config'];
export default {
  helm: { envs: ['dev', 'test', 'prod'], simulateEnv: 'dev' },
  checks: [
    renders(['dev', 'test', 'prod']),
    { id: 'present', msg: 'Pod template has a `checksum/config` annotation (64 hex chars)', test: ({ helm }) => /^[0-9a-f]{64}$/.test(sum(helm, 'dev') || '') || `got ${sum(helm, 'dev')}` },
    { id: 'podlevel', msg: 'It is on the pod template, not the Deployment metadata', test: ({ helm }) => !get(H(helm, 'dev').one('Deployment'), 'metadata.annotations')?.['checksum/config'] },
    { id: 'differs', msg: 'dev and prod hashes differ (their config differs)', test: ({ helm }) => (sum(helm, 'dev') && sum(helm, 'dev') !== sum(helm, 'prod')) || 'identical hashes: are you hashing the rendered configmap?' },
    { id: 'source', msg: 'Hash is computed from the configmap template', test: ({ files }) => /include\s*\(\s*print\s+\$\.Template\.BasePath\s+"\/configmap\.yaml"\s*\)\s*\.\s*\|\s*sha256sum/.test(files['chart/templates/deployment.yaml'] || '') },
    applies(),
    healthy(),
    ingressOk(),
  ],
  local: { needs: ['ingress'], apply: [helmCmd('dev')], verify: ['kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s', 'OLD=$(kubectl -n "$NS" get rs -l app.kubernetes.io/instance=orders-api --no-headers | wc -l)', helmCmd('dev', ' --set config.logLevel=info'), 'kubectl -n "$NS" rollout status deployment/orders-api --timeout=180s', 'NEW=$(kubectl -n "$NS" get rs -l app.kubernetes.io/instance=orders-api --no-headers | wc -l); test "$NEW" -gt "$OLD" && echo "config change triggered a rollout"'] },
};
