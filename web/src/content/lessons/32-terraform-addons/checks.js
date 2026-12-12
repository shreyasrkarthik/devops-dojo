import { planOk, attr, str, pinned, TF_INIT } from '../../tf-helpers.js';
const nginx = (tf) => tf.resource('helm_release', 'ingress_nginx');
const ms = (tf) => tf.resources('helm_release').find((r) => attr(r, 'chart') === 'metrics-server');
const vals = (r) => JSON.stringify(attr(r, 'values') || '').replace(/\\"/g, '"').replace(/\s+/g, '');
export default {
  checks: [
    { id: 'pin', msg: 'ingress-nginx chart version pinned to 4.12.0', test: ({ tf }) => attr(nginx(tf), 'version') === '4.12.0' || `version = ${str(attr(nginx(tf), 'version')) || '(unset → latest!)'}` },
    { id: 'ns', msg: 'Namespace ingress-nginx, create_namespace = true', test: ({ tf }) => attr(nginx(tf), 'namespace') === 'ingress-nginx' && attr(nginx(tf), 'create_namespace') === true },
    { id: 'wait', msg: '`wait = true` and `atomic = true`', test: ({ tf }) => attr(nginx(tf), 'wait') === true && attr(nginx(tf), 'atomic') === true },
    { id: 'hostport', msg: 'Values: hostPort enabled, NodePort service', test: ({ tf }) => { const v = vals(nginx(tf)); return /hostPort=\{enabled=true\}/.test(v) && /type="NodePort"/.test(v); }, hint: 'values = [yamlencode({ controller = { hostPort = { enabled = true }, service = { type = "NodePort" } } })]' },
    { id: 'nodesel', msg: 'Values: nodeSelector ingress-ready=true + control-plane toleration', test: ({ tf }) => { const v = vals(nginx(tf)); return v.includes('"ingress-ready"="true"') && v.includes('node-role.kubernetes.io/control-plane') && v.includes('Exists'); } },
    { id: 'ms', msg: 'metrics-server 3.12.2 from the kubernetes-sigs repo in kube-system', test: ({ tf }) => { const r = ms(tf); return !!r && attr(r, 'version') === '3.12.2' && attr(r, 'repository') === 'https://kubernetes-sigs.github.io/metrics-server/' && attr(r, 'namespace') === 'kube-system'; } },
    { id: 'insecure', msg: 'metrics-server gets --kubelet-insecure-tls (KIND only!)', test: ({ tf }) => vals(ms(tf)).includes('--kubelet-insecure-tls') },
    planOk(),
  ],
  local: { terraform: true, apply: [TF_INIT], verify: ['terraform -chdir="$DIR" validate', 'echo "to install for real on a cluster WITHOUT add-ons: terraform -chdir=\\"$DIR\\" apply"'] },
};
