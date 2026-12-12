import { K8s } from '../engine/k8s.js';
import { get } from '../engine/util.js';
export const H = (helm, env = 'default') => {
  const r = helm?.[env];
  const objs = r?.objects || [];
  return {
    ok: !!r && !r.error,
    error: r?.error,
    all: (kind) => objs.filter((o) => o.kind === kind),
    one: (kind) => objs.find((o) => o.kind === kind),
    values: r?.values || {},
  };
};
export const renders = (envs) => ({
  id: 'renders',
  msg: `\`helm template\` renders cleanly${envs ? ` for ${envs.join(', ')}` : ''}`,
  test: ({ helm }) => {
    for (const e of envs || ['default']) {
      const r = helm?.[e];
      if (!r) return `no render for ${e}`;
      if (r.error) return `${e}: ${r.error.message}`;
    }
    return true;
  },
  hint: 'Read the Helm tab. Template errors give file:line and the failing expression.',
});
export const helmCmd = (env, extra = '') => `helm upgrade --install orders-api "$DIR/chart" -n "$NS" ${env ? `-f "$DIR/chart/values-${env}.yaml" ` : ''}--wait --timeout 5m${extra}`;
export { K8s, get };
