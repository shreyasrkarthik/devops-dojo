import { applies, healthy, K8s, c0, get, rollout } from '../../helpers.js';
const d = (k) => k.get('Deployment', 'orders-api');
const ps = (k) => K8s.podSpec(d(k)) || {};
export default {
  checks: [
    { id: 'sa', msg: 'ServiceAccount `orders-api` with automountServiceAccountToken: false, used by the pod', test: ({ k }) => k.get('ServiceAccount', 'orders-api')?.automountServiceAccountToken === false && ps(k).serviceAccountName === 'orders-api' && ps(k).automountServiceAccountToken === false },
    { id: 'nonroot', msg: 'Pod: runAsNonRoot true, runAsUser 65532', test: ({ k }) => get(ps(k), 'securityContext.runAsNonRoot') === true && get(ps(k), 'securityContext.runAsUser') === 65532 },
    { id: 'seccomp', msg: 'Pod: seccompProfile RuntimeDefault', test: ({ k }) => get(ps(k), 'securityContext.seccompProfile.type') === 'RuntimeDefault' },
    { id: 'priv', msg: 'Container: allowPrivilegeEscalation false', test: ({ k }) => get(c0(d(k)), 'securityContext.allowPrivilegeEscalation') === false },
    { id: 'ro', msg: 'Container: readOnlyRootFilesystem true', test: ({ k }) => get(c0(d(k)), 'securityContext.readOnlyRootFilesystem') === true },
    { id: 'caps', msg: 'Container: capabilities drop ALL', test: ({ k }) => (get(c0(d(k)), 'securityContext.capabilities.drop') || []).includes('ALL') },
    { id: 'tmp', msg: 'emptyDir mounted at /tmp', test: ({ k }) => { const m = (c0(d(k))?.volumeMounts || []).find((x) => x.mountPath === '/tmp'); return !!m && !!K8s.volume(d(k), m.name)?.emptyDir; } },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl label ns "$NS" pod-security.kubernetes.io/enforce=restricted --overwrite', 'kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('deployment', 'orders-api'), 'echo "namespace enforces PSS restricted and the pods were admitted"'] },
};
