import { planOk, attr, str, Tf, TF_INIT } from '../../tf-helpers.js';
const m = (tf) => tf.module('env');
export default {
  checks: [
    { id: 'modvars', msg: 'Module declares env, image_tag, quota and chart_path', test: ({ tfmod }) => { const t = tfmod['app-env']; const miss = ['env', 'image_tag', 'quota', 'chart_path'].filter((v) => !t?.variable(v)); return miss.length ? `missing: ${miss.join(', ')}` : true; } },
    { id: 'modns', msg: 'Module namespace is derived from var.env (not hard-coded)', test: ({ tfmod }) => { const t = tfmod['app-env']; const ns = Tf.sub(t?.resource('kubernetes_namespace_v1'), 'metadata')[0]; const name = str(attr(ns, 'name')); return name !== 'orders-dev' && /var\.env|local\./.test(name) ? true : `name = ${name}`; } },
    { id: 'release', msg: 'Module helm_release "app": env values file, atomic + wait, image tag via set', test: ({ tfmod }) => { const r = tfmod['app-env']?.resource('helm_release', 'app'); const v = str(attr(r, 'values')); return !!r && attr(r, 'atomic') === true && attr(r, 'wait') === true && /values-\$\{var\.env\}\.yaml/.test(v) && Tf.sub(r, 'set').some((s) => attr(s, 'name') === 'image.tag'); } },
    { id: 'out', msg: 'Module outputs `namespace`', test: ({ tfmod }) => !!tfmod['app-env']?.output('namespace') },
    { id: 'foreach', msg: 'Root calls module "env" with for_each = var.environments', test: ({ tf }) => str(attr(m(tf), 'source')) === './modules/app-env' && str(attr(m(tf), 'for_each')) === 'var.environments' },
    { id: 'each', msg: 'Passes env = each.key and values from each.value', test: ({ tf }) => str(attr(m(tf), 'env')) === 'each.key' && /each\.value/.test(str(attr(m(tf), 'quota'))) },
    { id: 'dep', msg: 'depends_on the ingress-nginx release (admission webhook)', test: ({ tf }) => /helm_release\.ingress_nginx/.test(str(attr(m(tf), 'depends_on'))) },
    { id: 'envs', msg: '`environments` default has dev, test and prod', test: ({ tf }) => { const d = attr(tf.variable('environments'), 'default') || {}; return ['dev', 'test', 'prod'].every((e) => d[e]?.quota?.cpu) || 'need dev/test/prod with quota.cpu'; } },
    planOk(),
  ],
  local: { terraform: true, apply: [TF_INIT], verify: ['terraform -chdir="$DIR" validate', 'echo "full apply against a cluster without add-ons: make tf-up (see lab/README)"'] },
};
