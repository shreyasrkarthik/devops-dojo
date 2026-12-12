import { applies, healthy, c0, get } from '../../helpers.js';
import { parseQuantity } from '../../../engine/util.js';
const res = (k) => c0(k.get('Pod', 'orders-api'))?.resources || {};
export default {
  checks: [
    { id: 'req', msg: 'Requests: cpu 250m, memory 128Mi', test: ({ k }) => { const r = res(k).requests || {}; return parseQuantity(r.cpu) === 0.25 && parseQuantity(r.memory) === 128 * 2 ** 20 ? true : `requests = ${JSON.stringify(r)}`; }, hint: '`250m` and `128Mi` (capital M, lowercase i).' },
    { id: 'lim', msg: 'Limits: cpu 250m, memory 128Mi', test: ({ k }) => { const r = res(k).limits || {}; return parseQuantity(r.cpu) === 0.25 && parseQuantity(r.memory) === 128 * 2 ** 20 ? true : `limits = ${JSON.stringify(r)}`; } },
    { id: 'qos', msg: 'QoS class is Guaranteed (requests == limits for cpu and memory)', test: ({ k }) => { const { requests: q = {}, limits: l = {} } = res(k); return ['cpu', 'memory'].every((x) => q[x] != null && parseQuantity(q[x]) === parseQuantity(l[x])) ? true : 'requests and limits differ'; } },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: ['kubectl -n "$NS" wait --for=condition=Ready pod/orders-api --timeout=120s', 'test "$(kubectl -n "$NS" get pod orders-api -o jsonpath={.status.qosClass})" = Guaranteed && echo "qosClass=Guaranteed"'] },
};
