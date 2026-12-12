import { applies, healthy, c0, get, rollout } from '../../helpers.js';
import { parseQuantity } from '../../../engine/util.js';
const sts = (k) => k.get('StatefulSet', 'ledger');
export default {
  checks: [
    { id: 'sc', msg: 'Claims use StorageClass `standard`', test: ({ k }) => (get(sts(k), 'spec.volumeClaimTemplates') || []).every((t) => t.spec?.storageClassName === 'standard') },
    { id: 'mem', msg: 'Memory limit ≥ 512Mi', test: ({ k }) => parseQuantity(get(c0(sts(k)), 'resources.limits.memory')) >= 512 * 2 ** 20 },
    { id: 'replicas', msg: 'Still 3 replicas with persistent /data', test: ({ k }) => get(sts(k), 'spec.replicas') === 3 && (c0(sts(k))?.volumeMounts || []).some((m) => m.mountPath === '/data') },
    applies(),
    healthy(),
    { id: 'pvc', msg: 'All PVCs Bound', test: ({ sim }) => (sim?.pvcs?.length && sim.pvcs.every((p) => p.status === 'Bound')) || 'Some PVCs are Pending' },
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('statefulset', 'ledger', 400)] },
};
