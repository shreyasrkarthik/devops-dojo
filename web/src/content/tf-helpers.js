import { Tf, raw } from '../engine/hcl.js';
export const planOk = () => ({
  id: 'plan',
  msg: '`terraform plan` succeeds (no errors)',
  test: ({ tf, errors }) => {
    if (errors.some((e) => e.kind === 'hcl')) return 'HCL syntax error, see the first check';
    const bad = (tf.plans || []).flatMap((p) => p.errors);
    return bad.length ? bad[0].split('\n').filter(Boolean).slice(0, 2).join(' ') : true;
  },
  hint: 'Read the Terraform tab; errors are formatted like the real CLI.',
});
export const str = (v) => (v == null ? '' : raw(v));
export const attr = (b, n) => (b ? b.body.attrs[n] : undefined);
export const pinned = (v) => typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v);
export const TF_INIT = 'terraform -chdir="$DIR" init -backend=false -input=false >/dev/null';
export { Tf, raw };
