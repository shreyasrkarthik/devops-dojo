import { applies, healthy, c0, K8s, get } from '../../helpers.js';
import { parseQuantity } from '../../../engine/util.js';
const d = (k) => k.get('Deployment', 'orders-api');
export default {
  checks: [
    { id: 'cpu', msg: 'CPU request is 800m', test: ({ k }) => parseQuantity(get(c0(d(k)), 'resources.requests.cpu')) === 0.8 || `got ${get(c0(d(k)), 'resources.requests.cpu')}` },
    { id: 'sel', msg: 'No nodeSelector that KIND nodes cannot satisfy', test: ({ k }) => !('disktype' in (K8s.podSpec(d(k))?.nodeSelector || {})) },
    { id: 'sc', msg: 'PVC uses StorageClass standard', test: ({ k }) => get(k.get('PersistentVolumeClaim', 'orders-cache'), 'spec.storageClassName') === 'standard' },
    { id: 'keep', msg: 'Still mounts the cache PVC (do not just delete the volume)', test: ({ k }) => K8s.volume(d(k), 'cache')?.persistentVolumeClaim?.claimName === 'orders-cache' },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: ['kubectl -n "$NS" rollout status deployment/orders-api --timeout=240s', 'kubectl -n "$NS" get pvc orders-cache'] },
};
