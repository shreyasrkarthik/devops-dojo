export default {
  quiz: [
    { q: 'You change a Deployment’s image from 1.0.0 to 1.1.0. What does it create?', options: ['Nothing; it edits pods in place', 'A new ReplicaSet for 1.1.0, then shifts pods from the old ReplicaSet to the new one gradually', 'A new Deployment', 'A new Node'], answer: 1, explain: 'Each pod template version gets its own ReplicaSet; the rollout moves replicas between them.' },
    { q: 'Why is the old ReplicaSet kept at 0 replicas after a rollout?', options: ['It is a bug', 'So kubectl rollout undo can switch back instantly', 'To save memory', 'etcd requires it'], answer: 1, explain: 'Rollback just scales the old ReplicaSet back up and the new one down.' },
    { q: 'You manually edit the ReplicaSet a Deployment created. What happens?', options: ['Your change sticks', 'The Deployment controller reverts it to match the Deployment', 'The pods restart forever', 'The Deployment is deleted'], answer: 1, explain: 'Owners reconcile what they own. Change the Deployment, the top of the chain.' },
    { q: 'Which workload type fits the stateless Go orders-api?', options: ['StatefulSet', 'Deployment', 'Job', 'A bare Pod'], answer: 1, explain: 'Deployments are for stateless, long-running services. StatefulSets are for apps that own data; Jobs are for work that finishes.' },
  ],
};
