import { applies, healthy, c0, rollout } from '../../helpers.js';
export default {
  checks: [
    { id: 'cm', msg: 'ConfigMap `orders-config` has APP_ENV, LOG_LEVEL, GREETING, FEATURE_FAST_CHECKOUT', test: ({ k }) => { const d = k.get('ConfigMap', 'orders-config')?.data || {}; const miss = ['APP_ENV', 'LOG_LEVEL', 'GREETING', 'FEATURE_FAST_CHECKOUT'].filter((x) => !(x in d)); return miss.length ? `missing: ${miss.join(', ')}` : true; } },
    { id: 'values', msg: 'Values: dev / debug / "hello from dev" / "true"', test: ({ k }) => { const d = k.get('ConfigMap', 'orders-config')?.data || {}; return d.APP_ENV === 'dev' && d.LOG_LEVEL === 'debug' && d.GREETING === 'hello from dev' && d.FEATURE_FAST_CHECKOUT === 'true' ? true : JSON.stringify(d); }, hint: 'Unquoted `true` is a YAML boolean; the API server needs the string "true".' },
    { id: 'envfrom', msg: 'Container uses `envFrom.configMapRef: orders-config`', test: ({ k }) => (c0(k.get('Deployment', 'orders-api'))?.envFrom || []).some((e) => e.configMapRef?.name === 'orders-config') },
    { id: 'noenv', msg: 'No hard-coded APP_ENV / LOG_LEVEL left in the Deployment', test: ({ k }) => !(c0(k.get('Deployment', 'orders-api'))?.env || []).some((e) => ['APP_ENV', 'LOG_LEVEL'].includes(e.name)) || 'Explicit env entries override envFrom, which defeats the ConfigMap.' },
    applies(),
    healthy(),
  ],
  local: { apply: ['kubectl apply -n "$NS" -f "$DIR"'], verify: [rollout('deployment', 'orders-api'), 'kubectl -n "$NS" exec deploy/orders-api -- /orders-api -print-env | grep -E "LOG_LEVEL=debug"'] },
};
