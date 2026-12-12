import { applies, K8s, c0, get } from '../../helpers.js';
const cj = (k) => k.get('CronJob', 'ledger-nightly-report');
export default {
  checks: [
    { id: 'sched', msg: 'Runs at 02:30 every day', test: ({ k }) => (get(cj(k), 'spec.schedule') || '').trim().split(/\s+/).join(' ') === '30 2 * * *' },
    { id: 'tz', msg: '`timeZone: America/Los_Angeles`', test: ({ k }) => get(cj(k), 'spec.timeZone') === 'America/Los_Angeles' },
    { id: 'conc', msg: '`concurrencyPolicy: Forbid` and `startingDeadlineSeconds: 600`', test: ({ k }) => get(cj(k), 'spec.concurrencyPolicy') === 'Forbid' && get(cj(k), 'spec.startingDeadlineSeconds') === 600 },
    { id: 'hist', msg: 'History limits 3 successful / 1 failed', test: ({ k }) => get(cj(k), 'spec.successfulJobsHistoryLimit') === 3 && get(cj(k), 'spec.failedJobsHistoryLimit') === 1 },
    { id: 'job', msg: 'Job: backoffLimit 2, restartPolicy Never, 384Mi memory', test: ({ k }) => get(cj(k), 'spec.jobTemplate.spec.backoffLimit') === 2 && K8s.podSpec(cj(k))?.restartPolicy === 'Never' && get(c0(cj(k)), 'resources.limits.memory') === '384Mi' && get(c0(cj(k)), 'resources.requests.memory') === '384Mi' },
    applies(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: ['kubectl -n "$NS" get cronjob ledger-nightly-report', 'kubectl -n "$NS" create job --from=cronjob/ledger-nightly-report manual-run', 'kubectl -n "$NS" wait --for=condition=complete job/manual-run --timeout=240s'] },
};
