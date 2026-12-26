// Reusable check builders so lessons stay short and consistent.
import { K8s } from '../engine/k8s.js';
import { get } from '../engine/util.js';

export const IMG_ORDERS = 'devops-dojo/orders-api:1.0.0';
export const IMG_LEDGER = 'devops-dojo/ledger:1.0.0';

/** check: everything applied without API errors */
export const applies = () => ({
  id: 'applies',
  msg: '`kubectl apply` succeeds with no API-server errors',
  test: ({ sim }) => (!sim ? 'Nothing was applied' : sim.applyErrors.length ? sim.applyErrors[0] : true),
  hint: 'Read the first error in the kubectl tab — it is the exact text the API server returns.',
});

/** check: every pod Running+Ready (or Completed for Jobs) */
export const healthy = () => ({
  id: 'healthy',
  msg: 'All pods end up Running and Ready (or Completed for batch work)',
  test: ({ sim }) => {
    if (!sim) return 'Nothing was applied';
    if (sim.applyErrors.length) return 'Apply failed, so nothing is running';
    if (!sim.pods.length) return 'No pods were created';
    const bad = sim.pods.find((p) => !((p.status === 'Running' && p.ready === p.total) || p.status === 'Completed'));
    return bad ? `${bad.name} is ${bad.status} (${bad.ready}/${bad.total} ready) — check events in the kubectl tab` : true;
  },
  hint: 'Look at STATUS in `kubectl get pods`, then the events table at the bottom of the kubectl tab.',
});

export const endpointsFor = (svc, min = 1) => ({
  id: `endpoints-${svc}`,
  msg: `Service \`${svc}\` has at least ${min} ready endpoint${min > 1 ? 's' : ''}`,
  test: ({ sim }) => {
    const s = sim?.services?.[svc];
    if (!s) return `Service ${svc} was not created`;
    if (!s.matching) return 'Selector matches no pods';
    return s.endpoints.length >= min ? true : `Only ${s.endpoints.length} endpoint(s) — pods are not Ready or targetPort does not resolve`;
  },
  hint: '`kubectl get endpoints` is empty when the selector matches nothing, pods are not Ready, or a named targetPort does not exist on the container.',
});

export const curlOk = (svc) => ({
  id: `curl-${svc}`,
  msg: `\`curl http://${svc}\` from inside the cluster returns 200`,
  test: ({ sim }) => {
    const c = sim?.curls?.find((x) => x.svc === svc);
    return c ? (c.ok ? true : c.out) : `Service ${svc} not found`;
  },
  hint: 'Service port → targetPort → containerPort must line up with the port the app actually listens on.',
});

export const ingressOk = () => ({
  id: 'ingress-curl',
  msg: 'Traffic through ingress-nginx reaches the app (HTTP 200)',
  test: ({ sim }) => {
    const r = sim?.ingresses?.flatMap((g) => g.routes) || [];
    if (!r.length) return 'No Ingress routes found';
    const bad = r.find((x) => !x.ok);
    return bad ? bad.out : true;
  },
  hint: 'Ingress → Service (name + port) → endpoints. Each hop must match.',
});

export const notLatest = (kind, name) => ({
  id: 'pinned',
  msg: 'Image is pinned to an explicit version tag (never `:latest`)',
  test: ({ k }) => {
    const img = K8s.container(k.get(kind, name))?.image || '';
    return /:[\w.-]+$/.test(img) && !/:latest$/.test(img) ? true : `image is "${img}"`;
  },
  hint: 'Use `devops-dojo/orders-api:1.0.0`. Pinned tags make rollbacks and audits possible.',
});

export const kindExists = (kind, name, apiVersion) => ({
  id: `${kind}-${name}`.toLowerCase(),
  msg: `A ${kind} named \`${name}\` exists${apiVersion ? ` (apiVersion \`${apiVersion}\`)` : ''}`,
  test: ({ k }) => {
    const o = k.get(kind, name);
    if (!o) {
      const other = k.all(kind)[0];
      return other ? `Found ${kind} "${other.metadata?.name}" — expected "${name}"` : `No ${kind} found`;
    }
    return !apiVersion || o.apiVersion === apiVersion ? true : `apiVersion is ${o.apiVersion}`;
  },
});

export const c0 = (o) => K8s.container(o);
export { K8s, get };

/** Standard local commands */
export const LOCAL_APPLY = ['kubectl apply -n "$NS" -f "$DIR"'];
export const rollout = (kind, name, t = 180) => `kubectl -n "$NS" rollout status ${kind}/${name} --timeout=${t}s`;
/** For `make broken`: succeeds once a pod with this label was really killed by the kernel for memory. */
export const oomKilled = (label, tries = 60) => `ok=; for i in $(seq 1 ${tries}); do r=$(kubectl -n "$NS" get pods -l ${label} -o jsonpath="{range .items[*]}{.status.containerStatuses[0].state.terminated.reason} {.status.containerStatuses[0].lastState.terminated.reason} {end}"); case "$r" in *OOMKilled*) ok=1; break ;; esac; sleep 3; done; kubectl -n "$NS" get pods; [ -n "$ok" ] || { echo "nothing was OOMKilled"; exit 1; }; echo "OOMKilled, as promised"`;
