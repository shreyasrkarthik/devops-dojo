import { planOk, attr, str, Tf, TF_INIT } from '../../tf-helpers.js';
const nodes = (tf) => { const kc = Tf.sub(tf.resource('kind_cluster', 'dojo'), 'kind_config')[0]; return kc ? Tf.sub(kc, 'node') : []; };
export default {
  checks: [
    { id: 'reqver', msg: '`required_version = ">= 1.6"`', test: ({ tf }) => str(attr(tf.terraform(), 'required_version')).replace(/\s/g, '') === '>=1.6' },
    { id: 'pins', msg: 'kind ~> 0.4, helm ~> 2.17, kubernetes ~> 2.35 pinned with correct sources', test: ({ tf }) => { const rp = tf.requiredProviders(); const want = { kind: ['tehcyx/kind', '~> 0.4'], helm: ['hashicorp/helm', '~> 2.17'], kubernetes: ['hashicorp/kubernetes', '~> 2.35'] }; const bad = Object.entries(want).filter(([k, [s, v]]) => rp[k]?.source !== s || rp[k]?.version !== v).map(([k]) => k); return bad.length ? `check: ${bad.join(', ')}` : true; } },
    { id: 'wait', msg: '`wait_for_ready = true`', test: ({ tf }) => attr(tf.resource('kind_cluster', 'dojo'), 'wait_for_ready') === true },
    { id: 'nodes', msg: '1 control-plane + 2 workers', test: ({ tf }) => { const r = nodes(tf).map((n) => attr(n, 'role')); return r.filter((x) => x === 'control-plane').length === 1 && r.filter((x) => x === 'worker').length === 2 ? true : `roles: ${JSON.stringify(r)}`; } },
    { id: 'ports', msg: 'Control plane has an extra_port_mappings block for container port 80', test: ({ tf }) => { const cp = nodes(tf).find((n) => attr(n, 'role') === 'control-plane'); return Tf.sub(cp, 'extra_port_mappings').some((m) => attr(m, 'container_port') === 80); } },
    { id: 'output', msg: '`output "kubeconfig_path"` = kind_cluster.dojo.kubeconfig_path', test: ({ tf }) => str(attr(tf.output('kubeconfig_path'), 'value')) === 'kind_cluster.dojo.kubeconfig_path' },
    planOk(),
  ],
  local: { terraform: true, apply: [TF_INIT], verify: ['terraform -chdir="$DIR" validate', 'echo "optional: terraform -chdir=\\"$DIR\\" apply creates a second cluster named dojo-tf (destroy it after!)"'] },
};
