import { get } from './util.js';

export const WORKLOAD_KINDS = ['Pod', 'Deployment', 'StatefulSet', 'DaemonSet', 'ReplicaSet', 'Job', 'CronJob', 'Rollout'];

/** Query helper over a list of Kubernetes objects. */
export class K8s {
  constructor(objects = []) {
    this.objects = objects.filter((o) => o && typeof o === 'object');
  }
  all(kind) { return this.objects.filter((o) => !kind || o.kind === kind); }
  get(kind, name) { return this.objects.find((o) => o.kind === kind && (!name || get(o, 'metadata.name') === name)); }
  one(kind) { return this.all(kind)[0]; }
  count(kind) { return this.all(kind).length; }
  kinds() { return [...new Set(this.objects.map((o) => o.kind))]; }

  static podSpec(o) {
    if (!o) return undefined;
    if (o.kind === 'Pod') return o.spec;
    if (o.kind === 'CronJob') return get(o, 'spec.jobTemplate.spec.template.spec');
    return get(o, 'spec.template.spec');
  }
  static podTemplate(o) {
    if (!o) return undefined;
    if (o.kind === 'Pod') return o;
    if (o.kind === 'CronJob') return get(o, 'spec.jobTemplate.spec.template');
    return get(o, 'spec.template');
  }
  static podLabels(o) { return get(K8s.podTemplate(o), 'metadata.labels', {}); }
  static containers(o) { return get(K8s.podSpec(o), 'containers', []) || []; }
  static container(o, name) {
    const cs = K8s.containers(o);
    return name ? cs.find((c) => c.name === name) : cs[0];
  }
  /** All env vars of a container as {name: entry}. */
  static env(c) { return Object.fromEntries((c?.env || []).map((e) => [e.name, e])); }
  static volume(o, name) { return (K8s.podSpec(o)?.volumes || []).find((v) => v.name === name); }
  static mount(c, name) { return (c?.volumeMounts || []).find((m) => m.name === name); }
  static selectorMatches(selector = {}, labels = {}) {
    const entries = Object.entries(selector || {});
    if (!entries.length) return false;
    return entries.every(([k, v]) => labels[k] === v);
  }
  static portNumber(c, port) {
    if (typeof port === 'number') return port;
    const p = (c?.ports || []).find((x) => x.name === port);
    return p ? p.containerPort : undefined;
  }
}
