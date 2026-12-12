import { applies, healthy, K8s, c0, get } from '../../helpers.js';
const job = (k) => k.get('Job', 'ledger-report');
export default {
  checks: [
    { id: 'kind', msg: 'A Job `ledger-report` (batch/v1); no Deployment', test: ({ k }) => !!job(k) && job(k).apiVersion === 'batch/v1' && !k.get('Deployment') },
    { id: 'rp', msg: '`restartPolicy: Never`', test: ({ k }) => K8s.podSpec(job(k))?.restartPolicy === 'Never' },
    { id: 'limits', msg: 'backoffLimit 2, activeDeadlineSeconds 600, ttlSecondsAfterFinished 3600', test: ({ k }) => { const s = job(k)?.spec || {}; return s.backoffLimit === 2 && s.activeDeadlineSeconds === 600 && s.ttlSecondsAfterFinished === 3600 ? true : JSON.stringify({ backoffLimit: s.backoffLimit, activeDeadlineSeconds: s.activeDeadlineSeconds, ttlSecondsAfterFinished: s.ttlSecondsAfterFinished }); } },
    { id: 'args', msg: 'Runs `report`', test: ({ k }) => JSON.stringify(c0(job(k))?.args) === '["report"]' },
    { id: 'res', msg: 'Requests 200m / 384Mi, memory limit 384Mi', test: ({ k }) => { const r = c0(job(k))?.resources || {}; return r.requests?.cpu === '200m' && r.requests?.memory === '384Mi' && r.limits?.memory === '384Mi'; } },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: ['kubectl -n "$NS" wait --for=condition=complete job/ledger-report --timeout=240s', 'kubectl -n "$NS" logs job/ledger-report | tail -n 3'] },
};
