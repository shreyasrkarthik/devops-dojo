import { planOk, attr, str, Tf, TF_INIT } from '../../tf-helpers.js';
export default {
  checks: [
    { id: 'envtype', msg: '`env` is a typed string with a validation block', test: ({ tf }) => { const v = tf.variable('env'); return str(attr(v, 'type')) === 'string' && Tf.sub(v, 'validation').length === 1; } },
    { id: 'contains', msg: 'Validation uses contains(["dev","test","prod"], var.env)', test: ({ tf }) => /contains\(\["dev", ?"test", ?"prod"\], ?var\.env\)/.test(str(attr(Tf.sub(tf.variable('env'), 'validation')[0], 'condition')).replace(/\s+/g, ' ').replace(/\[ /g, '[').replace(/ \]/g, ']')) },
    { id: 'tag', msg: '`image_tag` defaults to "1.0.0" (never latest)', test: ({ tf }) => attr(tf.variable('image_tag'), 'default') === '1.0.0' },
    { id: 'quota', msg: '`quota` is object({ cpu = string, memory = string })', test: ({ tf }) => /object\(\{\s*cpu\s*=\s*string,?\s*memory\s*=\s*string,?\s*\}\)/.test(str(attr(tf.variable('quota'), 'type')).replace(/,\s*/g, ',')) || `type = ${str(attr(tf.variable('quota'), 'type'))}` },
    { id: 'local', msg: 'locals.namespace = "orders-${var.env}" and the namespace uses it', test: ({ tf }) => { const l = tf.all('locals')[0]; const ns = Tf.sub(tf.resource('kubernetes_namespace_v1', 'env'), 'metadata')[0]; return attr(l, 'namespace') === 'orders-${var.env}' && str(attr(ns, 'name')) === 'local.namespace'; } },
    { id: 'tfvars', msg: 'dev/test/prod tfvars set env and quota (2/2Gi, 4/4Gi, 8/16Gi)', test: ({ tfvars }) => { const want = { 'dev.tfvars': ['dev', '2', '2Gi'], 'test.tfvars': ['test', '4', '4Gi'], 'prod.tfvars': ['prod', '8', '16Gi'] }; const bad = Object.entries(want).filter(([f, [e, c, m]]) => tfvars[f]?.env !== e || tfvars[f]?.quota?.cpu !== c || tfvars[f]?.quota?.memory !== m).map(([f]) => f); return bad.length ? `check ${bad.join(', ')}` : true; } },
    planOk(),
  ],
  local: { terraform: true, apply: [TF_INIT], verify: ['terraform -chdir="$DIR" validate', 'for e in dev test prod; do terraform -chdir="$DIR" console -var-file="$e.tfvars" <<< "local.namespace"; done'] },
};
