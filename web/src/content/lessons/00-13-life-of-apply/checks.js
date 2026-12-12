export default {
  quiz: [
    { q: 'Which component turns a Deployment into a ReplicaSet?', options: ['The scheduler', 'The Deployment controller (in controller-manager)', 'The kubelet', 'kubectl'], answer: 1, explain: 'Controllers create the objects below them; kubectl only submits the Deployment.' },
    { q: 'Your pod is Pending. Which step failed?', options: ['Validation', 'Scheduling: no node could take it', 'Image pull', 'Readiness'], answer: 1, explain: 'Pending with a FailedScheduling event means the scheduler found no fitting node.' },
    { q: 'CrashLoopBackOff. What is your first command?', options: ['kubectl get nodes', 'kubectl logs <pod> --previous', 'kubectl delete deployment', 'kubectl get endpoints'], answer: 1, explain: 'The container started and died. Its last logs usually say why.' },
    { q: 'The pods are Running 1/1 but the Service returns errors. What do you check?', options: ['The image tag', 'kubectl get endpoints <svc>: does the selector match and do ports line up?', 'etcd backups', 'The scheduler logs'], answer: 1, explain: 'Step 10: endpoints connect the Service to pods. Empty or wrong-port endpoints mean no traffic.' },
    { q: 'How do Kubernetes components coordinate?', options: ['They call each other directly over RPC', 'Each watches the API server for objects it cares about and reacts', 'Through shared files on each node', 'Through kubectl'], answer: 1, explain: 'Everything goes through the API server: watch, react, write status. That is what makes recovery automatic.' },
  ],
};
