export default {
  quiz: [
    { q: 'Which component does kubectl talk to?', options: ['etcd directly', 'The kubelet on each node', 'kube-apiserver', 'The scheduler'], answer: 2, explain: 'Everything, kubectl included, goes through the API server. No one else touches etcd.' },
    { q: 'Where is the cluster’s state stored?', options: ['On each node’s disk', 'In etcd', 'In your Git repo', 'In kubectl’s config file'], answer: 1, explain: 'etcd holds every object. That is why etcd backups matter so much on self-managed clusters.' },
    { q: 'A pod has been created but no node is assigned yet. Who acts next?', options: ['The kubelet', 'The scheduler picks a node', 'etcd', 'The Ingress controller'], answer: 1, explain: 'The scheduler binds unassigned pods to a node. Then that node’s kubelet starts the containers.' },
    { q: 'kubectl apply says "created", but the app never starts. What does that tell you?', options: ['Kubernetes is broken', 'The object was valid and stored; the problem is later (image, scheduling, crash), so check pods and events', 'The YAML had a syntax error', 'You need to apply again'], answer: 1, explain: 'Apply only stores desired state. Failure-to-reach-it shows up in kubectl get pods / get events.' },
    { q: 'What does a controller do?', options: ['Stores YAML files', 'Runs a loop comparing desired vs actual state and acting to close the gap', 'Routes HTTP traffic', 'Builds images'], answer: 1, explain: 'Reconciliation loops are how Kubernetes self-heals.' },
  ],
};
