export default {
  quiz: [
    { q: 'What is a node?', options: ['A YAML file', 'One machine (VM, physical server, or KIND container) that runs your containers', 'A copy of your app', 'A network address'], answer: 1, explain: 'Nodes are the workers. Your containers always run on some node.' },
    { q: 'Which node component receives "run this pod here" and starts it?', options: ['kube-proxy', 'kubelet (via the container runtime)', 'etcd', 'kubectl'], answer: 1, explain: 'The kubelet watches for pods assigned to its node and asks containerd to run them, then reports status.' },
    { q: 'How much CPU is 250m?', options: ['250 cores', 'A quarter of one CPU core', '250 MB', '250 milliseconds'], answer: 1, explain: 'm means milli: 1000m = 1 core, so 250m = 0.25 cores.' },
    { q: 'A container requests more memory than any node has free. What is its status?', options: ['Running', 'Pending: the scheduler cannot place it', 'CrashLoopBackOff', 'Completed'], answer: 1, explain: 'Requests are reserved on a node. If nothing fits, the pod waits as Pending with a FailedScheduling event.' },
  ],
};
