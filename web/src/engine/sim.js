// Cluster simulator: turns manifests into realistic `kubectl` output.
// It models a 3-node KIND cluster (1 control-plane, 2 workers) with the
// `standard` StorageClass, ingress-nginx and metrics-server installed, and
// knows how the two course apps (Go orders-api, Java ledger) behave.

import { K8s } from './k8s.js';
import { get, hashSuffix, parseQuantity, table, MI } from './util.js';
import { unknownFields, API_VERSIONS, RESOURCE_NAMES, NAMESPACED_EXEMPT } from './schema.js';

export const APPS = {
  'devops-dojo/orders-api': { local: true, port: 8080, paths: ['/', '/healthz', '/readyz', '/metrics', '/config'], minMemMi: 12, kind: 'server' },
  'devops-dojo/ledger': { local: true, port: 8081, paths: ['/', '/health/live', '/health/ready', '/entries', '/export', '/events', '/memory'], minMemMi: 200, kind: 'java' },
  nginx: { port: 80, paths: ['/'], minMemMi: 4, kind: 'server' },
  busybox: { port: null, paths: [], minMemMi: 1, kind: 'cmd' },
  'curlimages/curl': { port: null, paths: [], minMemMi: 2, kind: 'cmd' },
  postgres: { port: 5432, paths: [], minMemMi: 64, kind: 'server' },
  redis: { port: 6379, paths: [], minMemMi: 8, kind: 'server' },
};
export const LOCAL_TAGS = { 'devops-dojo/orders-api': ['1.0.0', '1.1.0'], 'devops-dojo/ledger': ['1.0.0'] };
const NODE = { cpu: 4, mem: 7.5 * 1024 * MI };
const NODE_LABELS = { 'kubernetes.io/os': 'linux', 'kubernetes.io/arch': 'amd64' };

function parseImage(img) {
  const s = String(img || '');
  const at = s.indexOf('@');
  const noDigest = at >= 0 ? s.slice(0, at) : s;
  const slash = noDigest.lastIndexOf('/');
  const colon = noDigest.lastIndexOf(':');
  const hasTag = colon > slash;
  const repo = hasTag ? noDigest.slice(0, colon) : noDigest;
  const tag = hasTag ? noDigest.slice(colon + 1) : 'latest';
  const short = repo.replace(/^(docker\.io\/)?(library\/)?/, '');
  return { repo: short, tag, digest: at >= 0 };
}

function kindResource(o) {
  return `${RESOURCE_NAMES[o.kind] || String(o.kind).toLowerCase()}/${get(o, 'metadata.name')}`;
}

function quoteMap(m) {
  return 'map[string]string{' + Object.entries(m || {}).map(([k, v]) => `"${k}":"${v}"`).join(', ') + '}';
}

function cronValid(s) {
  if (typeof s !== 'string') return false;
  if (/^@(yearly|annually|monthly|weekly|daily|midnight|hourly|every .+)$/.test(s.trim())) return true;
  const parts = s.trim().split(/\s+/);
  return parts.length === 5 && parts.every((p) => /^[\d*/,\-A-Za-z?]+$/.test(p));
}

/** Apply-time validation, mirroring API-server error text. Returns string|null. */
function validate(o, file) {
  const name = get(o, 'metadata.name');
  if (!o.apiVersion || !o.kind) {
    const miss = [!o.apiVersion && 'apiVersion not set', !o.kind && 'kind not set'].filter(Boolean).join(', ');
    return `error: error validating "${file}": error validating data: [${miss}]`;
  }
  const want = API_VERSIONS[o.kind];
  if (!want) return `error: resource mapping not found for name: "${name}" namespace: "" from "${file}": no matches for kind "${o.kind}" in version "${o.apiVersion}"\nensure CRDs are installed first`;
  if (want !== o.apiVersion) return `error: resource mapping not found for name: "${name}" namespace: "" from "${file}": no matches for kind "${o.kind}" in version "${o.apiVersion}"\nensure CRDs are installed first`;
  if (!name) return `The ${o.kind} "" is invalid: metadata.name: Required value: name or generateName is required`;
  if (!/^[a-z0-9]([-a-z0-9.]*[a-z0-9])?$/.test(name) || name.length > 253) {
    return `The ${o.kind} "${name}" is invalid: metadata.name: Invalid value: "${name}": a lowercase RFC 1123 subdomain must consist of lower case alphanumeric characters, '-' or '.', and must start and end with an alphanumeric character`;
  }
  const unknown = unknownFields(o);
  if (unknown.length) return `Error from server (BadRequest): error when creating "${file}": ${o.kind} in version "${o.apiVersion.split('/').pop()}" cannot be handled as a ${o.kind}: strict decoding error: unknown field "${unknown[0]}"`;
  for (const [k, v] of Object.entries(get(o, 'metadata.labels', {}) || {})) {
    if (typeof v !== 'string') return `Error from server (BadRequest): error when creating "${file}": ${o.kind} in version "${o.apiVersion.split('/').pop()}" cannot be handled as a ${o.kind}: json: cannot unmarshal ${typeof v === 'boolean' ? 'bool' : 'number'} into Go struct field ObjectMeta.metadata.labels of type string`;
  }
  if (o.kind === 'ConfigMap') {
    for (const [k, v] of Object.entries(o.data || {})) {
      if (typeof v !== 'string') return `Error from server (BadRequest): error when creating "${file}": ConfigMap in version "v1" cannot be handled as a ConfigMap: json: cannot unmarshal ${typeof v === 'boolean' ? 'bool' : 'number'} into Go struct field ConfigMap.data of type string`;
    }
  }
  if (o.kind === 'Secret') {
    for (const [k, v] of Object.entries(o.data || {})) {
      if (typeof v !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(v) || v.length % 4 !== 0) {
        const bad = String(v).search(/[^A-Za-z0-9+/=]/);
        return `Error from server (BadRequest): error when creating "${file}": Secret in version "v1" cannot be handled as a Secret: illegal base64 data at input byte ${bad < 0 ? String(v).length : bad}`;
      }
    }
    for (const [k, v] of Object.entries(o.stringData || {})) {
      if (typeof v !== 'string') return `Error from server (BadRequest): error when creating "${file}": Secret in version "v1" cannot be handled as a Secret: json: cannot unmarshal ${typeof v === 'boolean' ? 'bool' : 'number'} into Go struct field Secret.stringData of type string`;
    }
  }
  const podSpec = K8s.podSpec(o);
  const workload = ['Pod', 'Deployment', 'StatefulSet', 'DaemonSet', 'ReplicaSet', 'Job', 'CronJob'].includes(o.kind);
  if (workload) {
    const base = o.kind === 'Pod' ? 'spec' : o.kind === 'CronJob' ? 'spec.jobTemplate.spec.template.spec' : 'spec.template.spec';
    if (['Deployment', 'StatefulSet', 'DaemonSet', 'ReplicaSet'].includes(o.kind)) {
      const sel = get(o, 'spec.selector.matchLabels');
      const labels = K8s.podLabels(o);
      if (!sel || !Object.keys(sel).length) return `The ${o.kind} "${name}" is invalid: spec.selector: Required value`;
      if (!K8s.selectorMatches(sel, labels)) return `The ${o.kind} "${name}" is invalid: spec.template.metadata.labels: Invalid value: ${quoteMap(labels)}: \`selector\` does not match template \`labels\``;
    }
    const cs = podSpec?.containers;
    if (!Array.isArray(cs) || !cs.length) return `The ${o.kind} "${name}" is invalid: ${base}.containers: Required value`;
    for (const [i, c] of cs.entries()) {
      if (!c.name) return `The ${o.kind} "${name}" is invalid: ${base}.containers[${i}].name: Required value`;
      if (!c.image) return `The ${o.kind} "${name}" is invalid: ${base}.containers[${i}].image: Required value`;
      for (const e of c.env || []) {
        if ('value' in e && typeof e.value !== 'string') {
          return `Error from server (BadRequest): error when creating "${file}": ${o.kind} in version "${o.apiVersion.split('/').pop()}" cannot be handled as a ${o.kind}: json: cannot unmarshal ${typeof e.value === 'boolean' ? 'bool' : 'number'} into Go struct field EnvVar.${base}.containers.env.value of type string`;
        }
      }
      const volNames = new Set([...(podSpec.volumes || []).map((v) => v.name), ...(o.kind === 'StatefulSet' ? (get(o, 'spec.volumeClaimTemplates') || []).map((t) => t?.metadata?.name) : [])]);
      for (const [j, m] of (c.volumeMounts || []).entries()) {
        if (!volNames.has(m.name)) return `The ${o.kind} "${name}" is invalid: ${base}.containers[${i}].volumeMounts[${j}].name: Not found: "${m.name}"`;
        if (!m.mountPath) return `The ${o.kind} "${name}" is invalid: ${base}.containers[${i}].volumeMounts[${j}].mountPath: Required value`;
      }
      const req = c.resources?.requests || {};
      const lim = c.resources?.limits || {};
      for (const r of ['cpu', 'memory']) {
        if (req[r] != null && lim[r] != null && parseQuantity(req[r]) > parseQuantity(lim[r])) {
          return `The ${o.kind} "${name}" is invalid: ${base}.containers[${i}].resources.requests: Invalid value: "${req[r]}": must be less than or equal to ${r} limit of ${lim[r]}`;
        }
      }
      for (const p of ['livenessProbe', 'readinessProbe', 'startupProbe']) {
        const pr = c[p];
        if (pr && !pr.httpGet && !pr.tcpSocket && !pr.exec && !pr.grpc) return `The ${o.kind} "${name}" is invalid: ${base}.containers[${i}].${p}: Required value: must specify a handler type`;
        if (p === 'livenessProbe' && pr && pr.successThreshold != null && pr.successThreshold !== 1) return `The ${o.kind} "${name}" is invalid: ${base}.containers[${i}].livenessProbe.successThreshold: Invalid value: ${pr.successThreshold}: must be 1`;
      }
    }
    const rp = podSpec.restartPolicy;
    if ((o.kind === 'Job' || o.kind === 'CronJob') && rp !== 'OnFailure' && rp !== 'Never') {
      return `The ${o.kind} "${name}" is invalid: ${base}.restartPolicy: ${rp ? `Unsupported value: "${rp}"` : 'Required value'}: supported values: "OnFailure", "Never"`;
    }
    if (['Deployment', 'StatefulSet', 'DaemonSet', 'ReplicaSet'].includes(o.kind) && rp && rp !== 'Always') {
      return `The ${o.kind} "${name}" is invalid: ${base}.restartPolicy: Unsupported value: "${rp}": supported values: "Always"`;
    }
  }
  if (o.kind === 'CronJob' && !cronValid(get(o, 'spec.schedule'))) {
    return `The CronJob "${name}" is invalid: spec.schedule: Invalid value: "${get(o, 'spec.schedule', '')}": ${get(o, 'spec.schedule') ? 'expected exactly 5 fields' : 'Required value'}`;
  }
  if (o.kind === 'Service') {
    const ports = get(o, 'spec.ports');
    if (get(o, 'spec.type') !== 'ExternalName' && (!Array.isArray(ports) || !ports.length)) return `The Service "${name}" is invalid: spec.ports: Required value`;
    for (const [i, p] of (ports || []).entries()) {
      if (p.port == null) return `The Service "${name}" is invalid: spec.ports[${i}].port: Required value`;
      if ((ports.length > 1) && !p.name) return `The Service "${name}" is invalid: spec.ports[${i}].name: Required value`;
    }
  }
  if (o.kind === 'StatefulSet') {
    for (const [i, t] of (get(o, 'spec.volumeClaimTemplates') || []).entries()) {
      if (!get(t, 'spec.resources.requests.storage')) return `The StatefulSet "${name}" is invalid: spec.volumeClaimTemplates[${i}].spec.resources[storage]: Required value`;
      if (!(get(t, 'spec.accessModes') || []).length) return `The StatefulSet "${name}" is invalid: spec.volumeClaimTemplates[${i}].spec.accessModes: Required value: at least 1 access mode is required`;
    }
  }
  if (o.kind === 'HorizontalPodAutoscaler') {
    if (!get(o, 'spec.maxReplicas')) return `The HorizontalPodAutoscaler "${name}" is invalid: spec.maxReplicas: Required value`;
    if (!get(o, 'spec.scaleTargetRef.name')) return `The HorizontalPodAutoscaler "${name}" is invalid: spec.scaleTargetRef.name: Required value`;
  }
  if (o.kind === 'PodDisruptionBudget' && get(o, 'spec.minAvailable') != null && get(o, 'spec.maxUnavailable') != null) {
    return `The PodDisruptionBudget "${name}" is invalid: spec: Invalid value: policy.PodDisruptionBudgetSpec{...}: minAvailable and maxUnavailable cannot be both set`;
  }
  if (o.kind === 'Ingress') {
    for (const r of get(o, 'spec.rules') || []) {
      for (const p of get(r, 'http.paths') || []) {
        if (!p.pathType) return `The Ingress "${name}" is invalid: spec.rules[0].http.paths[0].pathType: Required value: pathType must be specified`;
        if (!get(p, 'backend.service.name')) return `The Ingress "${name}" is invalid: spec.rules[0].http.paths[0].backend: Invalid value: "": resource or service must be specified`;
      }
    }
  }
  return null;
}

/**
 * Simulate `kubectl apply` + steady state.
 * opts: { namespace, existing: [objects already in the cluster], file }
 */
export function simulate(objects, opts = {}) {
  const ns0 = opts.namespace || 'default';
  const file = opts.file || 'manifests';
  const knownNs = new Set(['default', 'kube-system', 'ingress-nginx', ...(opts.namespaces || [])]);
  const applied = [];
  const applyLines = [];
  const applyErrors = [];
  const seen = new Set();
  for (const o of [...(opts.existing || [])]) applied.push(o);
  for (const o of objects) {
    if (!o || typeof o !== 'object') continue;
    const err = validate(o, o.__file || file);
    if (err) { applyErrors.push(err); applyLines.push(err); continue; }
    const ns = get(o, 'metadata.namespace') || ns0;
    if (!NAMESPACED_EXEMPT.has(o.kind) && !knownNs.has(ns)) {
      const msg = `Error from server (NotFound): error when creating "${o.__file || file}": namespaces "${ns}" not found`;
      applyErrors.push(msg); applyLines.push(msg); continue;
    }
    if (o.kind === 'Namespace') knownNs.add(o.metadata.name);
    const key = `${o.kind}/${ns}/${o.metadata.name}`;
    applyLines.push(`${kindResource(o)} ${seen.has(key) ? 'configured' : 'created'}`);
    seen.add(key);
    applied.push(o);
  }

  const k = new K8s(applied);
  const nsOf = (o) => get(o, 'metadata.namespace') || ns0;
  const find = (kind, name, ns) => applied.find((o) => o.kind === kind && o.metadata?.name === name && nsOf(o) === ns);
  const events = [];
  const pods = [];
  const pvcs = [];
  const ev = (type, reason, obj, msg) => events.push({ type, reason, obj, msg });

  // ---- PVCs from claim templates and standalone ----
  for (const p of k.all('PersistentVolumeClaim')) {
    const sc = get(p, 'spec.storageClassName');
    const bound = sc === undefined || sc === 'standard';
    pvcs.push({ name: p.metadata.name, ns: nsOf(p), status: bound ? 'Bound' : 'Pending', sc: sc ?? 'standard', size: get(p, 'spec.resources.requests.storage', '?'), modes: (get(p, 'spec.accessModes') || []).join(',') });
    if (!bound) ev('Warning', 'ProvisioningFailed', `persistentvolumeclaim/${p.metadata.name}`, `storageclass.storage.k8s.io "${sc}" not found`);
  }

  // ---- quota/limitrange per namespace ----
  const quotas = k.all('ResourceQuota');
  const limitRanges = k.all('LimitRange');
  const quotaUse = {};

  function applyLimitRangeDefaults(c, ns) {
    const lr = limitRanges.find((l) => nsOf(l) === ns);
    if (!lr) return c;
    const item = (get(lr, 'spec.limits') || []).find((l) => l.type === 'Container') || {};
    return {
      ...c,
      resources: {
        requests: { ...(item.defaultRequest || {}), ...(c.resources?.requests || {}) },
        limits: { ...(item.default || {}), ...(c.resources?.limits || {}) },
      },
    };
  }

  function quotaCheck(podSpec, ns, podName) {
    for (const q of quotas.filter((x) => nsOf(x) === ns)) {
      const hard = get(q, 'spec.hard') || {};
      const need = [];
      const cs = (podSpec.containers || []).map((c) => applyLimitRangeDefaults(c, ns));
      for (const key of ['requests.cpu', 'requests.memory', 'limits.cpu', 'limits.memory']) {
        if (!(key in hard)) continue;
        const [kind, res] = key.split('.');
        const missing = cs.filter((c) => c.resources?.[kind]?.[res] == null).map((c) => c.name);
        if (missing.length) need.push(`${key}`);
      }
      if (need.length) return `pods "${podName}" is forbidden: failed quota: ${q.metadata.name}: must specify ${need.join(',')} for: ${cs.map((c) => c.name).join(',')}`;
      const use = (quotaUse[q.metadata.name] ||= { pods: 0, 'requests.cpu': 0, 'requests.memory': 0, 'limits.cpu': 0, 'limits.memory': 0 });
      const add = { pods: 1 };
      for (const key of ['requests.cpu', 'requests.memory', 'limits.cpu', 'limits.memory']) {
        const [kind, res] = key.split('.');
        add[key] = cs.reduce((s, c) => s + (parseQuantity(c.resources?.[kind]?.[res]) || 0), 0);
      }
      for (const [key, val] of Object.entries(add)) {
        const limit = hard[key] != null ? parseQuantity(hard[key]) : hard[key.replace('requests.', '')] != null ? parseQuantity(hard[key.replace('requests.', '')]) : null;
        if (limit != null && use[key] + val > limit) {
          return `pods "${podName}" is forbidden: exceeded quota: ${q.metadata.name}, requested: ${key}=${key.includes('memory') ? Math.round(val / MI) + 'Mi' : key === 'pods' ? 1 : val}, used: ${key}=${key.includes('memory') ? Math.round(use[key] / MI) + 'Mi' : use[key]}, limited: ${key}=${hard[key] ?? hard[key.replace('requests.', '')]}`;
        }
      }
      for (const [key, val] of Object.entries(add)) use[key] += val;
    }
    return null;
  }

  // ---- evaluate one pod ----
  function evalPod(owner, podSpec, podMeta, podName, extra = {}) {
    const ns = nsOf(owner);
    const result = { name: podName, ns, owner, labels: podMeta?.labels || {}, status: 'Running', ready: 0, total: (podSpec.containers || []).length, restarts: 0, reasons: [], containerPorts: {}, logs: [] };
    const objRef = `pod/${podName}`;
    const cs = (podSpec.containers || []).map((c) => applyLimitRangeDefaults(c, ns));

    // scheduling
    const cpuReq = cs.reduce((s, c) => s + (parseQuantity(c.resources?.requests?.cpu ?? c.resources?.limits?.cpu) || 0), 0);
    const memReq = cs.reduce((s, c) => s + (parseQuantity(c.resources?.requests?.memory ?? c.resources?.limits?.memory) || 0), 0);
    const nodeSel = podSpec.nodeSelector || {};
    const selOk = Object.entries(nodeSel).every(([kk, v]) => NODE_LABELS[kk] === v || (kk === 'ingress-ready' && v === 'true'));
    if (!selOk || cpuReq > NODE.cpu || memReq > NODE.mem) {
      const why = !selOk ? "2 node(s) didn't match Pod's node affinity/selector" : cpuReq > NODE.cpu ? '2 Insufficient cpu' : '2 Insufficient memory';
      result.status = 'Pending';
      result.reasons.push('FailedScheduling');
      ev('Warning', 'FailedScheduling', objRef, `0/3 nodes are available: 1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: }, ${why}. preemption: 0/3 nodes are available: 1 Preemption is not helpful for scheduling, 2 No preemption victims found for incoming pod.`);
      return result;
    }
    // PVC volumes
    for (const v of podSpec.volumes || []) {
      if (v.persistentVolumeClaim) {
        const pvc = pvcs.find((p) => p.name === v.persistentVolumeClaim.claimName && p.ns === ns);
        if (!pvc || pvc.status !== 'Bound') {
          result.status = 'Pending'; result.reasons.push('FailedScheduling');
          ev('Warning', 'FailedScheduling', objRef, pvc ? '0/3 nodes are available: pod has unbound immediate PersistentVolumeClaims. preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling.' : `0/3 nodes are available: persistentvolumeclaim "${v.persistentVolumeClaim.claimName}" not found. preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling.`);
          return result;
        }
      }
    }
    for (const cl of extra.claims || []) {
      if (cl.status !== 'Bound') {
        result.status = 'Pending'; result.reasons.push('FailedScheduling');
        ev('Warning', 'FailedScheduling', objRef, '0/3 nodes are available: pod has unbound immediate PersistentVolumeClaims. preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling.');
        return result;
      }
    }
    // config volumes
    for (const v of podSpec.volumes || []) {
      const ref = v.configMap ? ['ConfigMap', v.configMap.name, v.configMap.optional] : v.secret ? ['Secret', v.secret.secretName, v.secret.optional] : null;
      if (ref && !ref[2] && !find(ref[0], ref[1], ns)) {
        result.status = 'ContainerCreating'; result.reasons.push('FailedMount');
        ev('Warning', 'FailedMount', objRef, `MountVolume.SetUp failed for volume "${v.name}" : ${ref[0].toLowerCase()} "${ref[1]}" not found`);
        return result;
      }
      if (v.configMap && v.configMap.items && find('ConfigMap', v.configMap.name, ns)) {
        const cm = find('ConfigMap', v.configMap.name, ns);
        const missing = v.configMap.items.find((it) => !(it.key in (cm.data || {})));
        if (missing && !v.configMap.optional) {
          result.status = 'ContainerCreating'; result.reasons.push('FailedMount');
          ev('Warning', 'FailedMount', objRef, `MountVolume.SetUp failed for volume "${v.name}" : configmap references non-existent config key: ${missing.key}`);
          return result;
        }
      }
    }
    for (const c of cs) {
      for (const m of c.volumeMounts || []) {
        if (!(podSpec.volumes || []).some((v) => v.name === m.name) && !(extra.claimNames || []).includes(m.name)) {
          // API would reject this at apply time; surface it here too.
          result.status = 'Error'; result.reasons.push('InvalidVolumeMount');
          ev('Warning', 'Failed', objRef, `spec.containers[0].volumeMounts[0].name: Not found: "${m.name}"`);
          return result;
        }
      }
    }

    let anyCrash = false, notReady = 0, completed = 0, oom = false;
    for (const c of cs) {
      const img = parseImage(c.image);
      const app = APPS[img.repo];
      const pullPolicy = c.imagePullPolicy || (img.tag === 'latest' ? 'Always' : 'IfNotPresent');
      // image pull
      if (app?.local) {
        const tagOk = LOCAL_TAGS[img.repo].includes(img.tag);
        if (pullPolicy === 'Always' || !tagOk) {
          result.status = 'ImagePullBackOff'; result.reasons.push('ErrImagePull');
          ev('Warning', 'Failed', objRef, `Failed to pull image "${c.image}": failed to pull and unpack image "docker.io/${img.repo}:${img.tag}": failed to resolve reference "docker.io/${img.repo}:${img.tag}": pull access denied, repository does not exist or may require authorization`);
          ev('Normal', 'BackOff', objRef, `Back-off pulling image "${c.image}"`);
          if (tagOk) result.logs.push(`hint: the image exists only inside the KIND nodes (loaded with "kind load docker-image"). imagePullPolicy ${pullPolicy} forces a registry pull.`);
          return result;
        }
      } else if (!app) {
        result.status = 'ImagePullBackOff'; result.reasons.push('ErrImagePull');
        ev('Warning', 'Failed', objRef, `Failed to pull image "${c.image}": rpc error: code = NotFound desc = failed to pull and unpack image "docker.io/${img.repo}:${img.tag}": not found`);
        return result;
      }
      // env references
      const envErr = (() => {
        for (const e of c.env || []) {
          const cmr = e.valueFrom?.configMapKeyRef, skr = e.valueFrom?.secretKeyRef;
          const ref = cmr ? ['ConfigMap', cmr] : skr ? ['Secret', skr] : null;
          if (!ref || ref[1].optional) continue;
          const obj = find(ref[0], ref[1].name, ns);
          if (!obj) return `Error: ${ref[0].toLowerCase()} "${ref[1].name}" not found`;
          const keys = { ...(obj.data || {}), ...(obj.stringData || {}) };
          if (!(ref[1].key in keys)) return `Error: couldn't find key ${ref[1].key} in ${ref[0]} ${ns}/${ref[1].name}`;
        }
        for (const ef of c.envFrom || []) {
          const r = ef.configMapRef ? ['ConfigMap', ef.configMapRef] : ef.secretRef ? ['Secret', ef.secretRef] : null;
          if (r && !r[1].optional && !find(r[0], r[1].name, ns)) return `Error: ${r[0].toLowerCase()} "${r[1].name}" not found`;
        }
        return null;
      })();
      if (envErr) {
        result.status = 'CreateContainerConfigError'; result.reasons.push('CreateContainerConfigError');
        ev('Warning', 'Failed', objRef, envErr);
        return result;
      }
      // resolve env values
      const env = {};
      for (const ef of c.envFrom || []) {
        const r = ef.configMapRef ? find('ConfigMap', ef.configMapRef.name, ns) : ef.secretRef ? find('Secret', ef.secretRef.name, ns) : null;
        Object.assign(env, r?.data || {}, r?.stringData || {});
      }
      for (const e of c.env || []) {
        if ('value' in e) env[e.name] = e.value;
        else if (e.valueFrom?.configMapKeyRef) env[e.name] = find('ConfigMap', e.valueFrom.configMapKeyRef.name, ns)?.data?.[e.valueFrom.configMapKeyRef.key];
        else if (e.valueFrom?.secretKeyRef) { const s = find('Secret', e.valueFrom.secretKeyRef.name, ns); env[e.name] = s?.stringData?.[e.valueFrom.secretKeyRef.key] ?? s?.data?.[e.valueFrom.secretKeyRef.key]; }
        else if (e.valueFrom?.fieldRef) env[e.name] = '(field)';
      }
      const memLimit = parseQuantity(c.resources?.limits?.memory);
      const args = [...(c.command || []), ...(c.args || [])].map(String);
      const mode = img.repo === 'devops-dojo/ledger' ? (args.includes('report') ? 'report' : 'server') : null;
      const port = app.port === 8080 && env.PORT ? Number(env.PORT) : app.port;
      result.containerPorts[c.name] = { port, named: Object.fromEntries((c.ports || []).map((p) => [p.name, p.containerPort])) };

      // runtime behaviour
      const isCmd = app.kind === 'cmd' || mode === 'report';
      if (memLimit && memLimit < app.minMemMi * MI) {
        oom = true; anyCrash = true;
        result.logs.push(img.repo.includes('ledger') ? `[${c.name}] Error occurred during initialization of VM\n[${c.name}] Could not reserve enough space for object heap` : `[${c.name}] (killed)`);
        ev('Warning', 'BackOff', objRef, `Back-off restarting failed container ${c.name} in pod ${podName}_${ns}(...)`);
        continue;
      }
      if (img.repo === 'devops-dojo/ledger' && memLimit) {
        const xm = `${env.JAVA_TOOL_OPTIONS || ''} ${env.JAVA_OPTS || ''} ${args.join(' ')}`.match(/-Xmx(\d+)([kKmMgG])/);
        if (xm) {
          const xmx = Number(xm[1]) * { k: 1024, m: MI, g: 1024 * MI }[xm[2].toLowerCase()];
          if (xmx + 96 * MI > memLimit) {
            oom = true; anyCrash = true;
            result.logs.push(`[${c.name}] heap -Xmx${xm[1]}${xm[2]} + ~100Mi non-heap does not fit in a ${c.resources.limits.memory} limit → kernel OOM kill (exit 137)`);
            continue;
          }
        }
      }
      const cacheMi = Number(env.CACHE_WARM_MB) || 0;
      if (mode === 'server' && memLimit && cacheMi) {
        const jo = String(env.JAVA_TOOL_OPTIONS || ''), x = jo.match(/-Xmx(\d+)([mMgG])/), pct = jo.match(/MaxRAMPercentage=(\d+(?:\.\d+)?)/);
        const heapMi = x ? Number(x[1]) * (/g/i.test(x[2]) ? 1024 : 1) : ((memLimit / MI) * (pct ? Number(pct[1]) : 25)) / 100;
        if (cacheMi + 20 > heapMi) {
          result.logs.push(`[${c.name}] Exception in thread "warm-cache" java.lang.OutOfMemoryError: Java heap space   # heap ${Math.round(heapMi)}Mi, cache ${cacheMi}Mi`);
          ev('Warning', 'Hint', objRef, `the ${cacheMi}Mi cache does not fit in a ${Math.round(heapMi)}Mi heap: one thread died, but the pod still looks healthy`);
        } else result.logs.push(`[${c.name}] ledger: cache is warm (${cacheMi} MiB)`);
      }
      if (img.repo === 'devops-dojo/orders-api' && String(env.REQUIRE_DB_PASSWORD) === 'true' && !env.DB_PASSWORD) {
        anyCrash = true;
        result.logs.push(`[${c.name}] {"level":"error","msg":"fatal: DB_PASSWORD is required when REQUIRE_DB_PASSWORD=true"}`);
        ev('Warning', 'BackOff', objRef, `Back-off restarting failed container ${c.name} in pod ${podName}_${ns}(...)`);
        continue;
      }
      if (mode === 'server') {
        const dataDir = env.DATA_DIR || '/data';
        const mounted = (c.volumeMounts || []).some((m) => dataDir === m.mountPath || dataDir.startsWith(m.mountPath + '/'));
        if (!mounted && c.securityContext?.readOnlyRootFilesystem) {
          anyCrash = true;
          result.logs.push(`[${c.name}] Exception in thread "main" java.nio.file.FileSystemException: ${dataDir}/ledger.log: Read-only file system`);
          ev('Warning', 'BackOff', objRef, `Back-off restarting failed container ${c.name} in pod ${podName}_${ns}(...)`);
          continue;
        }
      }
      if (isCmd) {
        const longRunning = /sleep\s+(infinity|\d{4,})|tail\s+-f/.test(args.join(' '));
        if (!longRunning) {
          completed++;
          result.logs.push(mode === 'report' ? `[${c.name}] report: 42 entries, total=1337.50, generated by ${podName}` : `[${c.name}] ${args.join(' ') || '(no output)'}`);
          continue;
        }
      }
      // probes
      const probeResult = (p) => {
        if (!p) return null;
        if (p.httpGet) {
          const pn = K8s.portNumber(c, p.httpGet.port);
          if (pn === undefined) return `port "${p.httpGet.port}" not found in container ports`;
          if (pn !== port) return `Get "http://10.244.1.7:${pn}${p.httpGet.path || '/'}": dial tcp 10.244.1.7:${pn}: connect: connection refused`;
          if (!app.paths.includes(p.httpGet.path || '/')) return 'HTTP probe failed with statuscode: 404';
          return null;
        }
        if (p.tcpSocket) {
          const pn = K8s.portNumber(c, p.tcpSocket.port);
          return pn === port ? null : `dial tcp 10.244.1.7:${pn}: connect: connection refused`;
        }
        return null;
      };
      const live = probeResult(c.livenessProbe);
      const startup = probeResult(c.startupProbe);
      const ready = probeResult(c.readinessProbe);
      if (startup) { anyCrash = true; ev('Warning', 'Unhealthy', objRef, `Startup probe failed: ${startup}`); continue; }
      if (live) {
        anyCrash = true;
        ev('Warning', 'Unhealthy', objRef, `Liveness probe failed: ${live}`);
        ev('Normal', 'Killing', objRef, `Container ${c.name} failed liveness probe, will be restarted`);
        continue;
      }
      if (ready) { notReady++; ev('Warning', 'Unhealthy', objRef, `Readiness probe failed: ${ready}`); continue; }
      result.ready++;
    }
    if (anyCrash) {
      result.status = oom ? 'OOMKilled' : 'CrashLoopBackOff';
      result.restarts = oom ? 5 : 4;
      if (oom) ev('Warning', 'BackOff', objRef, 'Container was OOMKilled (exit code 137): memory limit too low for this process');
      result.ready = 0;
    } else if (completed && completed === cs.length) {
      if (extra.restartAlways) {
        result.status = 'CrashLoopBackOff'; result.restarts = 4; result.ready = 0;
        ev('Warning', 'BackOff', objRef, `Back-off restarting failed container ${cs[0].name} in pod ${podName}_${ns}(...) — the process exited with code 0, but restartPolicy=Always restarts it`);
      } else { result.status = 'Completed'; result.ready = 0; }
    } else if (completed) {
      result.status = 'NotReady';
    }
    return result;
  }

  function createPods(owner, count, nameFn, extraFn = () => ({})) {
    const podSpec = K8s.podSpec(owner);
    const meta = K8s.podTemplate(owner)?.metadata || {};
    const out = [];
    for (let i = 0; i < count; i++) {
      const name = nameFn(i);
      const qErr = quotaCheck(podSpec, nsOf(owner), name);
      if (qErr) {
        ev('Warning', 'FailedCreate', owner.kind === 'Pod' ? `pod/${name}` : `${owner.kind === 'Deployment' ? 'replicaset' : owner.kind.toLowerCase()}/${get(owner, 'metadata.name')}`, `Error creating: ${qErr}`);
        if (owner.kind === 'Pod') applyLines.push(`Error from server (Forbidden): error when creating "${file}": ${qErr}`);
        break;
      }
      const p = evalPod(owner, podSpec, meta, name, extraFn(i));
      out.push(p); pods.push(p);
    }
    return out;
  }

  const workloads = [];
  for (const o of applied) {
    const name = o.metadata?.name;
    if (o.kind === 'Pod') {
      createPods(o, 1, () => name, () => ({ restartAlways: (o.spec.restartPolicy || 'Always') === 'Always' }));
    } else if (o.kind === 'Deployment' || o.kind === 'ReplicaSet' || o.kind === 'Rollout') {
      const hpa = k.all('HorizontalPodAutoscaler').find((h) => get(h, 'spec.scaleTargetRef.name') === name && nsOf(h) === nsOf(o));
      const replicas = get(o, 'spec.replicas') ?? (hpa ? get(hpa, 'spec.minReplicas', 1) : 1);
      const rsHash = hashSuffix(JSON.stringify(get(o, 'spec.template')), 10).toLowerCase();
      const ps = createPods(o, replicas, (i) => `${name}-${rsHash}-${hashSuffix(name + i)}`, () => ({ restartAlways: true }));
      workloads.push({ o, pods: ps, desired: replicas });
    } else if (o.kind === 'StatefulSet') {
      const replicas = get(o, 'spec.replicas', 1);
      const tpls = get(o, 'spec.volumeClaimTemplates') || [];
      const ps = [];
      for (let i = 0; i < replicas; i++) {
        const claims = tpls.map((t) => {
          const sc = get(t, 'spec.storageClassName');
          const c = { name: `${t.metadata?.name}-${name}-${i}`, ns: nsOf(o), status: sc === undefined || sc === 'standard' ? 'Bound' : 'Pending', sc: sc ?? 'standard', size: get(t, 'spec.resources.requests.storage', '?'), modes: (get(t, 'spec.accessModes') || []).join(',') };
          pvcs.push(c);
          if (c.status !== 'Bound') ev('Warning', 'ProvisioningFailed', `persistentvolumeclaim/${c.name}`, `storageclass.storage.k8s.io "${sc}" not found`);
          return c;
        });
        const [p] = createPods(o, 1, () => `${name}-${i}`, () => ({ claims, claimNames: tpls.map((t) => t.metadata?.name), restartAlways: true }));
        if (!p) break;
        ps.push(p);
        const parallel = get(o, 'spec.podManagementPolicy') === 'Parallel';
        if (!parallel && !(p.status === 'Running' && p.ready === p.total)) {
          break; // OrderedReady: next pod waits for this one
        }
      }
      if (!get(o, 'spec.serviceName')) ev('Warning', 'FailedCreate', `statefulset/${name}`, 'spec.serviceName is empty: pods will not get stable DNS names (no governing headless Service)');
      else {
        const svc = find('Service', o.spec.serviceName, nsOf(o));
        if (!svc) ev('Warning', 'Hint', `statefulset/${name}`, `governing Service "${o.spec.serviceName}" not found: ${name}-0.${o.spec.serviceName} will not resolve`);
        else if (get(svc, 'spec.clusterIP') !== 'None') ev('Warning', 'Hint', `service/${svc.metadata.name}`, 'governing Service is not headless (clusterIP: None): per-pod DNS records will not be created');
      }
      workloads.push({ o, pods: ps, desired: replicas });
    } else if (o.kind === 'DaemonSet') {
      const tolerCP = (K8s.podSpec(o).tolerations || []).some((t) => t.key === 'node-role.kubernetes.io/control-plane' || t.operator === 'Exists' && !t.key);
      const n = tolerCP ? 3 : 2;
      const ps = createPods(o, n, (i) => `${name}-${hashSuffix(name + i)}`, () => ({ restartAlways: true }));
      workloads.push({ o, pods: ps, desired: n });
    } else if (o.kind === 'Job') {
      const completions = get(o, 'spec.completions', 1);
      const parallelism = get(o, 'spec.parallelism', 1);
      const ps = createPods(o, Math.min(completions, Math.max(parallelism, completions)), (i) => `${name}-${hashSuffix(name + i)}`);
      const failed = ps.filter((p) => p.status !== 'Completed');
      const done = ps.filter((p) => p.status === 'Completed').length;
      if (failed.length) {
        const backoff = get(o, 'spec.backoffLimit', 6);
        ev('Warning', 'BackoffLimitExceeded', `job/${name}`, `Job has reached the specified backoff limit (${backoff} retries)`);
      }
      workloads.push({ o, pods: ps, desired: completions, done });
    } else if (o.kind === 'CronJob') {
      workloads.push({ o, pods: [], desired: 0 });
    }
  }

  // ---- services / endpoints ----
  const services = {};
  for (const s of k.all('Service')) {
    const ns = nsOf(s);
    const sel = get(s, 'spec.selector') || {};
    const ports = get(s, 'spec.ports') || [];
    const matching = pods.filter((p) => p.ns === ns && K8s.selectorMatches(sel, p.labels));
    const eps = [];
    let firstTarget = null;
    for (const p of matching) {
      if (!(p.status === 'Running' && p.ready === p.total)) continue;
      const cp = Object.values(p.containerPorts)[0] || {};
      for (const sp of ports.slice(0, 1)) {
        const tp = sp.targetPort ?? sp.port;
        const num = typeof tp === 'number' ? tp : cp.named?.[tp];
        if (num === undefined) continue;
        eps.push({ pod: p.name, ip: `10.244.${1 + (eps.length % 2)}.${10 + eps.length}`, port: num, listening: num === cp.port });
        firstTarget = num;
      }
    }
    services[s.metadata.name] = { obj: s, ns, endpoints: eps, matching: matching.length, headless: get(s, 'spec.clusterIP') === 'None' };
    if (!Object.keys(sel).length) ev('Normal', 'Hint', `service/${s.metadata.name}`, 'Service has no selector: endpoints must be managed manually');
    else if (!matching.length) ev('Warning', 'Hint', `service/${s.metadata.name}`, `no pods match selector ${Object.entries(sel).map(([a, b]) => `${a}=${b}`).join(',')}: Service has no endpoints`);
  }

  function curlService(name, ns, path = '/') {
    const svc = services[name];
    if (!svc || svc.ns !== ns) return { ok: false, out: `curl: (6) Could not resolve host: ${name}.${ns}.svc.cluster.local` };
    if (!svc.endpoints.length) return { ok: false, out: `curl: (7) Failed to connect to ${name}.${ns}.svc.cluster.local port ${get(svc.obj, 'spec.ports[0].port')}: Connection refused` };
    const ep = svc.endpoints[0];
    if (!ep.listening) return { ok: false, out: `curl: (7) Failed to connect to ${name}.${ns}.svc.cluster.local port ${get(svc.obj, 'spec.ports[0].port')}: Connection refused   # targetPort ${ep.port} has no listener` };
    const pod = pods.find((p) => p.name === ep.pod);
    const img = parseImage(K8s.containers(pod.owner)[0]?.image);
    if (img.repo === 'devops-dojo/orders-api') return { ok: true, out: JSON.stringify({ service: 'orders-api', version: img.tag, pod: pod.name, path }) };
    if (img.repo === 'devops-dojo/ledger') return { ok: true, out: JSON.stringify({ service: 'ledger', pod: pod.name, entries: 0 }) };
    return { ok: true, out: '<html>…200 OK…</html>' };
  }

  // ---- ingress ----
  const ingresses = k.all('Ingress').map((ing) => {
    const ns = nsOf(ing);
    const cls = get(ing, 'spec.ingressClassName') || get(ing, 'metadata.annotations.kubernetes\\.io/ingress\\.class');
    const routes = [];
    for (const r of get(ing, 'spec.rules') || []) {
      for (const p of get(r, 'http.paths') || []) {
        const svcName = get(p, 'backend.service.name');
        const res = cls === 'nginx' ? curlService(svcName, ns, p.path) : { ok: false, out: 'curl: (52) Empty reply from server   # no IngressClass "nginx" → ingress-nginx ignores this Ingress' };
        const svc = services[svcName];
        const portOk = svc && (get(svc.obj, 'spec.ports') || []).some((sp) => sp.port === get(p, 'backend.service.port.number') || sp.name === get(p, 'backend.service.port.name'));
        const final = res.ok && !portOk ? { ok: false, out: '<html><head><title>503 Service Temporarily Unavailable</title></head>…   # backend port does not match any Service port' } : res;
        routes.push({ host: r.host || '*', path: p.path, svc: svcName, ...final });
      }
    }
    if (!cls) ev('Warning', 'Hint', `ingress/${ing.metadata.name}`, 'spec.ingressClassName is not set: ingress-nginx will ignore this Ingress (no default IngressClass in this cluster)');
    return { ing, cls, routes };
  });

  // ---- render text ----
  const ageFor = (i) => ['14s', '22s', '31s', '38s', '45s', '51s'][i % 6];
  const out = [];
  out.push(`$ kubectl apply -f ${opts.fileLabel || '.'}${ns0 !== 'default' ? ` -n ${ns0}` : ''}`);
  out.push(applyLines.length ? applyLines.join('\n') : '(nothing to apply)');

  const allPods = pods;
  if (allPods.length) {
    out.push('', '$ kubectl get pods');
    out.push(table(['NAME', 'READY', 'STATUS', 'RESTARTS', 'AGE'], allPods.map((p, i) => [p.name, `${p.ready}/${p.total}`, p.status, p.restarts ? `${p.restarts} (${10 + i * 7}s ago)` : '0', ageFor(i)])));
  }
  const wl = (kind) => workloads.filter((w) => w.o.kind === kind);
  if (wl('Deployment').length) {
    out.push('', '$ kubectl get deployments');
    out.push(table(['NAME', 'READY', 'UP-TO-DATE', 'AVAILABLE', 'AGE'], wl('Deployment').map((w, i) => { const r = w.pods.filter((p) => p.status === 'Running' && p.ready === p.total).length; return [w.o.metadata.name, `${r}/${w.desired}`, w.pods.length, r, ageFor(i)]; })));
  }
  if (wl('StatefulSet').length) {
    out.push('', '$ kubectl get statefulsets');
    out.push(table(['NAME', 'READY', 'AGE'], wl('StatefulSet').map((w, i) => [w.o.metadata.name, `${w.pods.filter((p) => p.status === 'Running' && p.ready === p.total).length}/${w.desired}`, ageFor(i)])));
  }
  if (wl('DaemonSet').length) {
    out.push('', '$ kubectl get daemonsets');
    out.push(table(['NAME', 'DESIRED', 'CURRENT', 'READY', 'AGE'], wl('DaemonSet').map((w, i) => [w.o.metadata.name, w.desired, w.pods.length, w.pods.filter((p) => p.ready === p.total && p.status === 'Running').length, ageFor(i)])));
  }
  if (wl('Job').length) {
    out.push('', '$ kubectl get jobs');
    out.push(table(['NAME', 'STATUS', 'COMPLETIONS', 'DURATION', 'AGE'], wl('Job').map((w, i) => [w.o.metadata.name, w.done === w.desired ? 'Complete' : w.pods.length ? 'Failed' : 'Running', `${w.done}/${w.desired}`, w.done === w.desired ? '9s' : '45s', ageFor(i)])));
  }
  if (wl('CronJob').length) {
    out.push('', '$ kubectl get cronjobs');
    out.push(table(['NAME', 'SCHEDULE', 'TIMEZONE', 'SUSPEND', 'ACTIVE', 'LAST SCHEDULE', 'AGE'], wl('CronJob').map((w, i) => [w.o.metadata.name, get(w.o, 'spec.schedule'), get(w.o, 'spec.timeZone', '<none>'), String(get(w.o, 'spec.suspend', false)), 0, '<none>', ageFor(i)])));
  }
  const svcList = Object.values(services);
  if (svcList.length) {
    out.push('', '$ kubectl get services');
    out.push(table(['NAME', 'TYPE', 'CLUSTER-IP', 'EXTERNAL-IP', 'PORT(S)', 'AGE'], svcList.map((s, i) => [s.obj.metadata.name, get(s.obj, 'spec.type', 'ClusterIP'), s.headless ? 'None' : `10.96.${40 + i}.${100 + i * 3}`, '<none>', (get(s.obj, 'spec.ports') || []).map((p) => `${p.port}${p.nodePort ? ':' + p.nodePort : ''}/${p.protocol || 'TCP'}`).join(','), ageFor(i)])));
    out.push('', '$ kubectl get endpoints');
    out.push(table(['NAME', 'ENDPOINTS', 'AGE'], svcList.map((s, i) => [s.obj.metadata.name, s.endpoints.length ? s.endpoints.map((e) => `${e.ip}:${e.port}`).slice(0, 3).join(',') + (s.endpoints.length > 3 ? ` + ${s.endpoints.length - 3} more...` : '') : '<none>', ageFor(i)])));
  }
  if (pvcs.length) {
    out.push('', '$ kubectl get pvc');
    out.push(table(['NAME', 'STATUS', 'VOLUME', 'CAPACITY', 'ACCESS MODES', 'STORAGECLASS', 'AGE'], pvcs.map((p, i) => [p.name, p.status, p.status === 'Bound' ? `pvc-${hashSuffix(p.name, 8)}` : '', p.status === 'Bound' ? p.size : '', p.status === 'Bound' ? p.modes.replace('ReadWriteOnce', 'RWO').replace('ReadWriteMany', 'RWX') : '', p.sc, ageFor(i)])));
  }
  if (ingresses.length) {
    out.push('', '$ kubectl get ingress');
    out.push(table(['NAME', 'CLASS', 'HOSTS', 'ADDRESS', 'PORTS', 'AGE'], ingresses.map((g, i) => [g.ing.metadata.name, g.cls || '<none>', [...new Set(g.routes.map((r) => r.host))].join(','), g.cls === 'nginx' ? 'localhost' : '', '80', ageFor(i)])));
  }
  const hpas = k.all('HorizontalPodAutoscaler');
  if (hpas.length) {
    out.push('', '$ kubectl get hpa');
    out.push(table(['NAME', 'REFERENCE', 'TARGETS', 'MINPODS', 'MAXPODS', 'REPLICAS', 'AGE'], hpas.map((h, i) => {
      const tgt = find(get(h, 'spec.scaleTargetRef.kind', 'Deployment'), get(h, 'spec.scaleTargetRef.name'), nsOf(h));
      const hasCpuReq = tgt && K8s.containers(tgt).every((c) => c.resources?.requests?.cpu);
      const util = (get(h, 'spec.metrics') || []).find((m) => m.resource?.name === 'cpu')?.resource?.target?.averageUtilization;
      if (!tgt) ev('Warning', 'FailedGetScale', `horizontalpodautoscaler/${h.metadata.name}`, `deployments/scale.apps "${get(h, 'spec.scaleTargetRef.name')}" not found`);
      else if (!hasCpuReq && util) ev('Warning', 'FailedGetResourceMetric', `horizontalpodautoscaler/${h.metadata.name}`, 'failed to get cpu utilization: missing request for cpu in container');
      return [h.metadata.name, `${get(h, 'spec.scaleTargetRef.kind')}/${get(h, 'spec.scaleTargetRef.name')}`, util ? `cpu: ${hasCpuReq ? '4%' : '<unknown>'}/${util}%` : '<none>', get(h, 'spec.minReplicas', 1), get(h, 'spec.maxReplicas'), tgt ? (get(tgt, 'spec.replicas') ?? get(h, 'spec.minReplicas', 1)) : 0, ageFor(i)];
    })));
  }
  const pdbs = k.all('PodDisruptionBudget');
  if (pdbs.length) {
    out.push('', '$ kubectl get pdb');
    out.push(table(['NAME', 'MIN AVAILABLE', 'MAX UNAVAILABLE', 'ALLOWED DISRUPTIONS', 'AGE'], pdbs.map((p, i) => {
      const healthy = pods.filter((x) => x.ns === nsOf(p) && K8s.selectorMatches(get(p, 'spec.selector.matchLabels'), x.labels) && x.status === 'Running' && x.ready === x.total).length;
      const min = get(p, 'spec.minAvailable');
      const maxU = get(p, 'spec.maxUnavailable');
      const asNum = (v) => (typeof v === 'string' && v.endsWith('%') ? Math.ceil(healthy * parseInt(v, 10) / 100) : v);
      const allowed = min != null ? Math.max(0, healthy - asNum(min)) : maxU != null ? Math.min(healthy, asNum(maxU)) : 0;
      if (allowed === 0) ev('Warning', 'Hint', `poddisruptionbudget/${p.metadata.name}`, `0 disruptions allowed with ${healthy} healthy pod(s): node drains will block`);
      return [p.metadata.name, min ?? 'N/A', maxU ?? 'N/A', allowed, ageFor(i)];
    })));
  }
  const quotaObjs = quotas;
  if (quotaObjs.length) {
    out.push('', '$ kubectl get resourcequota -A');
    out.push(table(['NAMESPACE', 'NAME', 'AGE', 'REQUEST', 'LIMIT'], quotaObjs.map((q, i) => {
      const u = quotaUse[q.metadata.name] || {};
      const h = get(q, 'spec.hard') || {};
      const fmt = (key) => `${key}: ${key.includes('memory') ? Math.round((u[key] || 0) / MI) + 'Mi' : +(u[key] || 0).toFixed(2)}/${h[key]}`;
      return [nsOf(q), q.metadata.name, ageFor(i), ['requests.cpu', 'requests.memory', 'pods'].filter((x) => x in h).map(fmt).join(', '), ['limits.cpu', 'limits.memory'].filter((x) => x in h).map(fmt).join(', ')];
    })));
  }
  // curl probes
  const curls = [];
  for (const s of svcList) {
    const r = curlService(s.obj.metadata.name, s.ns);
    curls.push({ svc: s.obj.metadata.name, ...r });
  }
  if (curls.length && !opts.noCurl) {
    out.push('', '# from a debug pod: kubectl run tmp --rm -it --image=curlimages/curl -- sh');
    for (const c of curls) out.push(`$ curl -s ${c.svc}.${services[c.svc].ns}.svc.cluster.local`, c.out);
  }
  for (const g of ingresses) for (const r of g.routes) {
    out.push(`$ curl -s -H 'Host: ${r.host === '*' ? 'localhost' : r.host}' http://localhost${r.path || '/'}`, r.out);
  }
  const logs = pods.filter((p) => p.logs.length);
  if (logs.length) {
    out.push('');
    for (const p of logs.slice(0, 3)) out.push(`$ kubectl logs ${p.name}${p.restarts ? ' --previous' : ''}`, ...p.logs);
  }
  const warnings = events.filter((e) => e.type === 'Warning' || e.reason === 'Hint' || e.reason === 'BackOff');
  if (warnings.length) {
    out.push('', '$ kubectl get events --field-selector type!=Normal');
    out.push(table(['LAST SEEN', 'TYPE', 'REASON', 'OBJECT', 'MESSAGE'], warnings.slice(0, 12).map((e, i) => [`${5 + i * 3}s`, e.reason === 'Hint' ? 'Hint' : e.type, e.reason, e.obj, e.msg])));
  }

  const healthy = !applyErrors.length && pods.every((p) => (p.status === 'Running' && p.ready === p.total) || p.status === 'Completed');
  return { text: out.join('\n'), applyErrors, pods, services, ingresses, pvcs, events, workloads, healthy, curls, objects: applied };
}
