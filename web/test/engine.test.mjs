import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { parseDocs, toYaml } from '../src/engine/yaml.js';
import { parseHcl, Tf, raw } from '../src/engine/hcl.js';
import { renderChart } from '../src/engine/helm.js';
import { simulate } from '../src/engine/sim.js';
import { deepMerge, parseQuantity } from '../src/engine/util.js';

const y = (s) => parseDocs(s).docs;
const deploy = (over = {}) => ({
  apiVersion: 'apps/v1', kind: 'Deployment', metadata: { name: 'web' },
  spec: { replicas: over.replicas ?? 2, selector: { matchLabels: { app: 'web' } }, template: { metadata: { labels: over.labels || { app: 'web' } }, spec: { ...(over.podSpec || {}), containers: [{ name: 'app', image: 'devops-dojo/orders-api:1.0.0', ports: [{ name: 'http', containerPort: 8080 }], readinessProbe: { httpGet: { path: '/readyz', port: 'http' } }, ...(over.c || {}) }] } } },
});
const pods = (r) => r.pods.map((p) => p.status);

describe('yaml', () => {
  test('multi-doc and empty docs', () => assert.equal(y('a: 1\n---\n---\nb: 2\n').length, 2));
  test('tabs are rejected with a line number', () => { const r = parseDocs('a:\n\tb: 1\n'); assert.equal(r.error.line, 2); assert.match(r.error.message, /tab/); });
  test('toYaml sorts keys like helm', () => assert.equal(toYaml({ b: 1, a: { d: 1, c: 2 } }), 'a:\n  c: 2\n  d: 1\nb: 1'));
});

describe('util', () => {
  test('quantities', () => { assert.equal(parseQuantity('250m'), 0.25); assert.equal(parseQuantity('128Mi'), 128 * 2 ** 20); assert.equal(parseQuantity('1G'), 1e9); });
  test('deepMerge merges maps, replaces lists', () => assert.deepEqual(deepMerge({ a: { x: 1, y: 2 }, l: [1, 2] }, { a: { y: 3 }, l: [9] }), { a: { x: 1, y: 3 }, l: [9] }));
});

describe('hcl', () => {
  test('blocks, labels, nested blocks, objects, lists, heredoc, for-expr', () => {
    const { body, error } = parseHcl(`
terraform {
  required_providers {
    helm = { source = "hashicorp/helm", version = "~> 2.17" }
  }
}
resource "helm_release" "x" {
  name   = "x"
  values = [yamlencode({ a = { b = true } })]
  tags   = ["a", "b"]
  script = <<-EOT
    echo hi
  EOT
  set {
    name  = "k"
    value = var.env == "prod" ? 2 : 1
  }
}
output "m" { value = { for k, v in var.envs : k => v.name } }
`);
    assert.equal(error, null);
    const tf = new Tf([body]);
    assert.equal(tf.requiredProviders().helm.version, '~> 2.17');
    const r = tf.resource('helm_release', 'x');
    assert.deepEqual(r.body.attrs.tags, ['a', 'b']);
    assert.equal(r.body.attrs.script, 'echo hi\n');
    assert.match(raw(Tf.sub(r, 'set')[0].body.attrs.value), /var\.env == "prod" \? 2 : 1/);
    assert.match(raw(tf.output('m').body.attrs.value), /^\{ for k/);
  });
  test('errors carry line numbers', () => {
    assert.equal(parseHcl('a = 1\nb = "oops\n').error.line, 2);
    assert.match(parseHcl('resource "a" "b" {\n x = 1\n').error.message, /missing closing \}/);
    assert.match(parseHcl('a = 1\na = 2\n').error.message, /duplicate argument/);
  });
});

describe('helm renderer', () => {
  const chart = (tpl, values = 'x: 1\n', extra = {}) => ({ 'Chart.yaml': 'apiVersion: v2\nname: c\nversion: 0.1.0\nappVersion: "2.0"\n', 'values.yaml': values, 'templates/t.yaml': tpl, ...extra });
  test('values, defaults, quote, chart and release objects', async () => {
    const r = await renderChart(chart('a: {{ .Values.x }}\nb: {{ .Values.missing | default "d" | quote }}\nc: {{ .Chart.AppVersion }}\nd: {{ .Release.Name }}\n'), { release: 'rel' });
    assert.deepEqual(r.objects[0], { a: 1, b: 'd', c: 2.0, d: 'rel' });
  });
  test('whitespace trimming, if/else, range, with', async () => {
    const r = await renderChart(chart('l:\n{{- range .Values.items }}\n  - {{ . | upper }}\n{{- end }}\n{{- if .Values.on }}\non: yes-on\n{{- else }}\non: off\n{{- end }}\n{{- with .Values.nested }}\nn: {{ .v }}\n{{- end }}\n', 'items: [a, b]\non: false\nnested: { v: 7 }\n'));
    assert.equal(r.error, null);
    assert.deepEqual(r.objects[0], { l: ['A', 'B'], on: 'off', n: 7 });
  });
  test('include + nindent + toYaml', async () => {
    const r = await renderChart(chart('m:\n  labels:\n    {{- include "c.labels" . | nindent 4 }}\n  res:\n    {{- toYaml .Values.r | nindent 4 }}\n', 'r: { limits: { memory: 1Gi }, requests: { cpu: 1 } }\n', { 'templates/_h.tpl': '{{- define "c.labels" -}}\napp: {{ .Chart.Name }}\nrel: {{ .Release.Name }}\n{{- end }}\n' }));
    assert.deepEqual(r.objects[0].m, { labels: { app: 'c', rel: 'orders-api' }, res: { limits: { memory: '1Gi' }, requests: { cpu: 1 } } });
  });
  test('env values override by deep merge', async () => {
    const r = await renderChart(chart('a: {{ .Values.m.a }}\nb: {{ .Values.m.b }}\n', 'm: { a: 1, b: 2 }\n', { 'values-prod.yaml': 'm: { b: 3 }\n' }), { env: 'prod' });
    assert.deepEqual(r.objects[0], { a: 1, b: 3 });
  });
  test('sha256sum is a real SHA-256', async () => {
    const r = await renderChart(chart('h: {{ "2" | sha256sum }}\n'));
    assert.equal(r.objects[0].h, 'd4735e3a265e16eee03f59718b9b5d03019c07d8b6c51f90da3a666eec13ab35');
  });
  test('helm error messages', async () => {
    assert.match((await renderChart(chart('a: {{ .Values.nope.deep }}\n'))).error.message, /nil pointer evaluating interface \{\}\.deep/);
    assert.match((await renderChart(chart('a: {{ .Values.x | frob }}\n'))).error.message, /function "frob" not defined/);
    assert.match((await renderChart(chart('{{ if .Values.x }}\na: 1\n'))).error.message, /missing \{\{ end \}\}/);
    assert.match((await renderChart({ ...chart('a: 1'), 'Chart.yaml': 'apiVersion: v2\nname: c\n' })).error.message, /version is required/);
    assert.match((await renderChart(chart('a: {{ include "nope" . }}\n'))).error.message, /no template "nope"/);
  });
  test('files starting with _ and NOTES.txt are not rendered as manifests', async () => {
    const r = await renderChart(chart('a: 1\n', 'x: 1\n', { 'templates/_x.tpl': 'junk: [', 'templates/NOTES.txt': 'hello {{ .Release.Name }}' }));
    assert.equal(r.error, null);
    assert.equal(r.objects.length, 1);
  });
});

describe('cluster simulator', () => {
  test('healthy deployment + service + curl', () => {
    const r = simulate([deploy(), { apiVersion: 'v1', kind: 'Service', metadata: { name: 'web' }, spec: { selector: { app: 'web' }, ports: [{ port: 80, targetPort: 'http' }] } }]);
    assert.deepEqual(pods(r), ['Running', 'Running']);
    assert.equal(r.services.web.endpoints.length, 2);
    assert.equal(r.curls[0].ok, true);
    assert.equal(r.healthy, true);
  });
  test('API-server validation errors use real wording', () => {
    assert.match(simulate([deploy({ labels: { app: 'other' } })]).applyErrors[0], /`selector` does not match template `labels`/);
    assert.match(simulate([deploy({ c: { imagePullpolicy: 'Always' } })]).applyErrors[0], /strict decoding error: unknown field "spec\.template\.spec\.containers\[0\]\.imagePullpolicy"/);
    assert.match(simulate([deploy({ c: { env: [{ name: 'PORT', value: 8080 }] } })]).applyErrors[0], /cannot unmarshal number into Go struct field EnvVar/);
    assert.match(simulate([{ apiVersion: 'extensions/v1beta1', kind: 'Deployment', metadata: { name: 'x' } }]).applyErrors[0], /no matches for kind "Deployment" in version "extensions\/v1beta1"/);
    const job = { apiVersion: 'batch/v1', kind: 'Job', metadata: { name: 'j' }, spec: { template: { spec: { containers: [{ name: 'c', image: 'busybox:1.36' }] } } } };
    assert.match(simulate([job]).applyErrors[0], /restartPolicy: Required value: supported values: "OnFailure", "Never"/);
    assert.match(simulate([{ apiVersion: 'v1', kind: 'Secret', metadata: { name: 's' }, data: { k: 'not base64!' } }]).applyErrors[0], /illegal base64 data/);
    assert.match(simulate([deploy({ c: { resources: { requests: { cpu: '1' }, limits: { cpu: '500m' } } } })]).applyErrors[0], /must be less than or equal to cpu limit/);
  });
  test('missing config → CreateContainerConfigError; missing volume source → ContainerCreating', () => {
    const r = simulate([deploy({ c: { envFrom: [{ configMapRef: { name: 'nope' } }] } })]);
    assert.equal(pods(r)[0], 'CreateContainerConfigError');
    assert.ok(r.events.some((e) => e.msg === 'Error: configmap "nope" not found'));
    const v = simulate([deploy({ podSpec: { volumes: [{ name: 'cfg', configMap: { name: 'gone' } }] }, c: { volumeMounts: [{ name: 'cfg', mountPath: '/etc/x' }] } })]);
    assert.equal(pods(v)[0], 'ContainerCreating');
  });
  test('image problems: Always on a side-loaded image, :latest, unknown tag', () => {
    assert.equal(pods(simulate([deploy({ c: { imagePullPolicy: 'Always' } })]))[0], 'ImagePullBackOff');
    assert.equal(pods(simulate([deploy({ c: { image: 'devops-dojo/orders-api:latest' } })]))[0], 'ImagePullBackOff');
    assert.equal(pods(simulate([deploy({ c: { image: 'devops-dojo/orders-api:9.9.9' } })]))[0], 'ImagePullBackOff');
  });
  test('probes: wrong port → not ready; wrong liveness path → CrashLoopBackOff', () => {
    const r = simulate([deploy({ c: { readinessProbe: { httpGet: { path: '/readyz', port: 9090 } } } })]);
    assert.equal(r.pods[0].status, 'Running');
    assert.equal(r.pods[0].ready, 0);
    assert.equal(pods(simulate([deploy({ c: { livenessProbe: { httpGet: { path: '/nope', port: 'http' } } } })]))[0], 'CrashLoopBackOff');
  });
  test('JVM memory: tiny limit or -Xmx above the limit → OOMKilled', () => {
    const ledger = (c) => deploy({ c: { image: 'devops-dojo/ledger:1.0.0', args: ['server'], readinessProbe: undefined, ...c } });
    assert.equal(pods(simulate([ledger({ resources: { limits: { memory: '128Mi' } } })]))[0], 'OOMKilled');
    assert.equal(pods(simulate([ledger({ resources: { limits: { memory: '512Mi' } }, env: [{ name: 'JAVA_TOOL_OPTIONS', value: '-Xmx512m' }] })]))[0], 'OOMKilled');
    assert.equal(pods(simulate([ledger({ resources: { limits: { memory: '512Mi' } }, env: [{ name: 'JAVA_TOOL_OPTIONS', value: '-XX:MaxRAMPercentage=75' }] })]))[0], 'Running');
  });
  test('scheduling: too much cpu, impossible nodeSelector, unknown storage class', () => {
    assert.equal(pods(simulate([deploy({ c: { resources: { requests: { cpu: '8' } } } })]))[0], 'Pending');
    assert.equal(pods(simulate([deploy({ podSpec: { nodeSelector: { disktype: 'ssd' } } })]))[0], 'Pending');
    const pvc = { apiVersion: 'v1', kind: 'PersistentVolumeClaim', metadata: { name: 'p' }, spec: { accessModes: ['ReadWriteOnce'], storageClassName: 'gp3', resources: { requests: { storage: '1Gi' } } } };
    const r = simulate([pvc, deploy({ podSpec: { volumes: [{ name: 'd', persistentVolumeClaim: { claimName: 'p' } }] }, c: { volumeMounts: [{ name: 'd', mountPath: '/d' }] } })]);
    assert.equal(r.pvcs[0].status, 'Pending');
    assert.equal(pods(r)[0], 'Pending');
  });
  test('quota without LimitRange blocks pod creation (FailedCreate), with LimitRange it works', () => {
    const ns = { apiVersion: 'v1', kind: 'Namespace', metadata: { name: 'dev' } };
    const q = { apiVersion: 'v1', kind: 'ResourceQuota', metadata: { name: 'q', namespace: 'dev' }, spec: { hard: { 'requests.cpu': '2' } } };
    const lr = { apiVersion: 'v1', kind: 'LimitRange', metadata: { name: 'l', namespace: 'dev' }, spec: { limits: [{ type: 'Container', defaultRequest: { cpu: '100m' } }] } };
    const d = deploy(); d.metadata.namespace = 'dev';
    const r1 = simulate([ns, q, d]);
    assert.equal(r1.pods.length, 0);
    assert.ok(r1.events.some((e) => e.reason === 'FailedCreate' && /must specify requests\.cpu/.test(e.msg)));
    assert.equal(simulate([ns, q, lr, d]).pods.length, 2);
    assert.match(simulate([d]).applyErrors[0], /namespaces "dev" not found/);
  });
  test('StatefulSet OrderedReady stops at the first unhealthy ordinal', () => {
    const sts = { apiVersion: 'apps/v1', kind: 'StatefulSet', metadata: { name: 'l' }, spec: { serviceName: 'l', replicas: 3, selector: { matchLabels: { app: 'l' } }, template: { metadata: { labels: { app: 'l' } }, spec: { containers: [{ name: 'c', image: 'devops-dojo/ledger:1.0.0', args: ['server'], resources: { limits: { memory: '128Mi' } } }] } } } };
    assert.equal(simulate([sts]).pods.length, 1);
    sts.spec.podManagementPolicy = 'Parallel';
    assert.equal(simulate([sts]).pods.length, 3);
  });
  test('Ingress: no class → ignored; wrong service port → 503; correct → 200', () => {
    const svc = { apiVersion: 'v1', kind: 'Service', metadata: { name: 'web' }, spec: { selector: { app: 'web' }, ports: [{ name: 'http', port: 80, targetPort: 'http' }] } };
    const ing = (cls, port) => ({ apiVersion: 'networking.k8s.io/v1', kind: 'Ingress', metadata: { name: 'i' }, spec: { ...(cls ? { ingressClassName: cls } : {}), rules: [{ host: 'a.localtest.me', http: { paths: [{ path: '/', pathType: 'Prefix', backend: { service: { name: 'web', port: { number: port } } } }] } }] } });
    assert.equal(simulate([deploy(), svc, ing(null, 80)]).ingresses[0].routes[0].ok, false);
    assert.equal(simulate([deploy(), svc, ing('nginx', 8080)]).ingresses[0].routes[0].ok, false);
    assert.equal(simulate([deploy(), svc, ing('nginx', 80)]).ingresses[0].routes[0].ok, true);
  });
  test('HPA: replicas come from minReplicas; missing cpu request is reported', () => {
    const d = deploy(); delete d.spec.replicas;
    const hpa = { apiVersion: 'autoscaling/v2', kind: 'HorizontalPodAutoscaler', metadata: { name: 'web' }, spec: { scaleTargetRef: { apiVersion: 'apps/v1', kind: 'Deployment', name: 'web' }, minReplicas: 3, maxReplicas: 5, metrics: [{ type: 'Resource', resource: { name: 'cpu', target: { type: 'Utilization', averageUtilization: 70 } } }] } };
    const r = simulate([d, hpa]);
    assert.equal(r.pods.length, 3);
    assert.ok(r.events.some((e) => e.reason === 'FailedGetResourceMetric'));
  });
  test('a batch program in a Deployment crashloops; in a Job it completes', () => {
    const d = deploy({ c: { image: 'devops-dojo/ledger:1.0.0', args: ['report'], readinessProbe: undefined } });
    assert.equal(pods(simulate([d]))[0], 'CrashLoopBackOff');
    const job = { apiVersion: 'batch/v1', kind: 'Job', metadata: { name: 'j' }, spec: { template: { spec: { restartPolicy: 'Never', containers: [{ name: 'c', image: 'devops-dojo/ledger:1.0.0', args: ['report'] }] } } } };
    assert.equal(pods(simulate([job]))[0], 'Completed');
  });
});
