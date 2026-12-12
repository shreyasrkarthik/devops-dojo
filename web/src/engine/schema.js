// Minimal structural schema used to reproduce the API server's
// "strict decoding error: unknown field" for the fields learners touch most.

const S = (s) => new Set(s.split(/\s+/).filter(Boolean));

const META = S('name namespace labels annotations generateName finalizers ownerReferences');
const PROBE = S('httpGet tcpSocket exec grpc initialDelaySeconds periodSeconds timeoutSeconds successThreshold failureThreshold terminationGracePeriodSeconds');
const CONTAINER = S('name image imagePullPolicy command args workingDir ports env envFrom resources volumeMounts livenessProbe readinessProbe startupProbe lifecycle securityContext terminationMessagePath terminationMessagePolicy stdin stdinOnce tty volumeDevices resizePolicy restartPolicy');
const POD_SPEC = S('containers initContainers volumes restartPolicy serviceAccountName serviceAccount automountServiceAccountToken securityContext nodeSelector affinity tolerations terminationGracePeriodSeconds imagePullSecrets hostname subdomain priorityClassName topologySpreadConstraints dnsPolicy enableServiceLinks schedulerName hostNetwork shareProcessNamespace activeDeadlineSeconds nodeName runtimeClassName ephemeralContainers hostAliases os overhead preemptionPolicy readinessGates setHostnameAsFQDN dnsConfig hostIPC hostPID hostUsers resourceClaims schedulingGates');
const TEMPLATE = S('metadata spec');
const SPECS = {
  Deployment: S('replicas selector template strategy minReadySeconds revisionHistoryLimit progressDeadlineSeconds paused'),
  StatefulSet: S('replicas selector template serviceName volumeClaimTemplates podManagementPolicy updateStrategy revisionHistoryLimit minReadySeconds persistentVolumeClaimRetentionPolicy ordinals'),
  DaemonSet: S('selector template updateStrategy minReadySeconds revisionHistoryLimit'),
  Job: S('template backoffLimit completions parallelism activeDeadlineSeconds ttlSecondsAfterFinished completionMode suspend selector manualSelector podFailurePolicy backoffLimitPerIndex maxFailedIndexes podReplacementPolicy successPolicy managedBy'),
  CronJob: S('schedule timeZone jobTemplate concurrencyPolicy suspend successfulJobsHistoryLimit failedJobsHistoryLimit startingDeadlineSeconds'),
  Service: S('selector ports type clusterIP clusterIPs sessionAffinity externalTrafficPolicy internalTrafficPolicy loadBalancerIP externalName publishNotReadyAddresses ipFamilies ipFamilyPolicy externalIPs healthCheckNodePort loadBalancerSourceRanges allocateLoadBalancerNodePorts loadBalancerClass sessionAffinityConfig trafficDistribution'),
  Ingress: S('ingressClassName rules tls defaultBackend'),
  HorizontalPodAutoscaler: S('scaleTargetRef minReplicas maxReplicas metrics behavior'),
  PodDisruptionBudget: S('minAvailable maxUnavailable selector unhealthyPodEvictionPolicy'),
  PersistentVolumeClaim: S('accessModes resources storageClassName volumeMode volumeName selector dataSource dataSourceRef volumeAttributesClassName'),
};
const TOP_DEFAULT = S('apiVersion kind metadata spec status');
const TOP = {
  ConfigMap: S('apiVersion kind metadata data binaryData immutable'),
  Secret: S('apiVersion kind metadata data stringData type immutable'),
  Namespace: S('apiVersion kind metadata spec status'),
  ServiceAccount: S('apiVersion kind metadata secrets imagePullSecrets automountServiceAccountToken'),
  Role: S('apiVersion kind metadata rules'),
  ClusterRole: S('apiVersion kind metadata rules aggregationRule'),
  RoleBinding: S('apiVersion kind metadata subjects roleRef'),
  ClusterRoleBinding: S('apiVersion kind metadata subjects roleRef'),
};

function checkKeys(obj, allowed, path, out) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
  for (const k of Object.keys(obj)) if (!allowed.has(k)) out.push(path ? `${path}.${k}` : k);
}

function checkPodSpec(spec, path, out) {
  if (!spec || typeof spec !== 'object') return;
  checkKeys(spec, POD_SPEC, path, out);
  for (const field of ['containers', 'initContainers']) {
    (Array.isArray(spec[field]) ? spec[field] : []).forEach((c, i) => {
      const cp = `${path}.${field}[${i}]`;
      checkKeys(c, CONTAINER, cp, out);
      for (const p of ['livenessProbe', 'readinessProbe', 'startupProbe']) checkKeys(c?.[p], PROBE, `${cp}.${p}`, out);
      checkKeys(c?.resources, S('requests limits claims'), `${cp}.resources`, out);
      (Array.isArray(c?.ports) ? c.ports : []).forEach((p, j) => checkKeys(p, S('name containerPort protocol hostPort hostIP'), `${cp}.ports[${j}]`, out));
    });
  }
}

/** Returns a list of unknown field paths (empty if fine). */
export function unknownFields(o) {
  const out = [];
  if (!o || typeof o !== 'object') return out;
  checkKeys(o, TOP[o.kind] || TOP_DEFAULT, '', out);
  checkKeys(o.metadata, META, 'metadata', out);
  const spec = o.spec;
  if (SPECS[o.kind]) checkKeys(spec, SPECS[o.kind], 'spec', out);
  if (o.kind === 'Pod') checkPodSpec(spec, 'spec', out);
  if (['Deployment', 'StatefulSet', 'DaemonSet', 'Job', 'ReplicaSet'].includes(o.kind)) {
    checkKeys(spec?.template, TEMPLATE, 'spec.template', out);
    checkKeys(spec?.template?.metadata, META, 'spec.template.metadata', out);
    checkPodSpec(spec?.template?.spec, 'spec.template.spec', out);
  }
  if (o.kind === 'CronJob') {
    checkKeys(spec?.jobTemplate?.spec, SPECS.Job, 'spec.jobTemplate.spec', out);
    checkPodSpec(spec?.jobTemplate?.spec?.template?.spec, 'spec.jobTemplate.spec.template.spec', out);
  }
  if (o.kind === 'Service') {
    (Array.isArray(spec?.ports) ? spec.ports : []).forEach((p, i) => checkKeys(p, S('name port targetPort protocol nodePort appProtocol'), `spec.ports[${i}]`, out));
  }
  return out;
}

export const API_VERSIONS = {
  Pod: 'v1', Service: 'v1', ConfigMap: 'v1', Secret: 'v1', Namespace: 'v1', PersistentVolumeClaim: 'v1',
  ServiceAccount: 'v1', ResourceQuota: 'v1', LimitRange: 'v1',
  Deployment: 'apps/v1', StatefulSet: 'apps/v1', DaemonSet: 'apps/v1', ReplicaSet: 'apps/v1',
  Job: 'batch/v1', CronJob: 'batch/v1',
  Ingress: 'networking.k8s.io/v1', NetworkPolicy: 'networking.k8s.io/v1',
  HorizontalPodAutoscaler: 'autoscaling/v2', PodDisruptionBudget: 'policy/v1',
  Role: 'rbac.authorization.k8s.io/v1', RoleBinding: 'rbac.authorization.k8s.io/v1',
  ClusterRole: 'rbac.authorization.k8s.io/v1', ClusterRoleBinding: 'rbac.authorization.k8s.io/v1',
  Application: 'argoproj.io/v1alpha1', ApplicationSet: 'argoproj.io/v1alpha1', AppProject: 'argoproj.io/v1alpha1',
  Rollout: 'argoproj.io/v1alpha1', AnalysisTemplate: 'argoproj.io/v1alpha1',
};

export const RESOURCE_NAMES = {
  Deployment: 'deployment.apps', StatefulSet: 'statefulset.apps', DaemonSet: 'daemonset.apps', ReplicaSet: 'replicaset.apps',
  Job: 'job.batch', CronJob: 'cronjob.batch', Ingress: 'ingress.networking.k8s.io', NetworkPolicy: 'networkpolicy.networking.k8s.io',
  HorizontalPodAutoscaler: 'horizontalpodautoscaler.autoscaling', PodDisruptionBudget: 'poddisruptionbudget.policy',
  Role: 'role.rbac.authorization.k8s.io', RoleBinding: 'rolebinding.rbac.authorization.k8s.io',
  ClusterRole: 'clusterrole.rbac.authorization.k8s.io', ClusterRoleBinding: 'clusterrolebinding.rbac.authorization.k8s.io',
  Application: 'application.argoproj.io', Rollout: 'rollout.argoproj.io', AnalysisTemplate: 'analysistemplate.argoproj.io',
  PersistentVolumeClaim: 'persistentvolumeclaim', ResourceQuota: 'resourcequota', LimitRange: 'limitrange',
};
export const NAMESPACED_EXEMPT = new Set(['Namespace', 'ClusterRole', 'ClusterRoleBinding', 'PersistentVolume', 'StorageClass']);
