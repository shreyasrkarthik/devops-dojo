export default {
  quiz: [
    { q: 'Can two Deployments both be named orders-api in one cluster?', options: ['Never', 'Yes, if they are in different namespaces', 'Only if they use different images', 'Only in KIND'], answer: 1, explain: 'Names are unique per kind per namespace.' },
    { q: 'How does a Service find its pods?', options: ['By pod name prefix', 'By its label selector', 'By namespace only', 'By node'], answer: 1, explain: 'Selectors over labels connect Services, ReplicaSets, Deployments and PDBs to pods.' },
    { q: 'A pod’s label says app: orders but the Service selects app: orders-api. Result?', options: ['It still works', 'The Service has no endpoints for that pod, so traffic never reaches it', 'The pod restarts', 'The Service is rejected'], answer: 1, explain: 'Selectors are exact matches. A typo silently disconnects things.' },
    { q: 'Which is cluster-scoped (not in any namespace)?', options: ['Pod', 'ConfigMap', 'Node', 'Service'], answer: 2, explain: 'Nodes, Namespaces, PersistentVolumes and ClusterRoles belong to the whole cluster.' },
  ],
};
