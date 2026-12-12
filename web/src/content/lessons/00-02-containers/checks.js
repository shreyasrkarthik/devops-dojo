export default {
  quiz: [
    { q: 'What is a container, technically?', options: ['A tiny virtual machine with its own kernel', 'A normal process that the kernel isolates with namespaces and limits with cgroups', 'A zip file of your code', 'A Kubernetes object'], answer: 1, explain: 'No second OS: just a fenced-off process sharing the host kernel. That is why containers start in milliseconds.' },
    { q: 'Which Linux feature enforces "this container may use at most 512Mi of memory"?', options: ['namespaces', 'cgroups', 'systemd', 'iptables'], answer: 1, explain: 'cgroups (control groups) meter and cap CPU and memory. Kubernetes resources.limits are turned into cgroup settings.' },
    { q: 'Why is the Go orders-api image much smaller than the Java ledger image?', options: ['Go code is shorter', 'Go compiles to a single static binary; Java needs a runtime (JRE) inside the image', 'Java images are compressed differently', 'Kubernetes adds files to Java images'], answer: 1, explain: 'Everything the program needs at runtime ships in the image. A JRE is ~150-200 MB; a static Go binary needs almost nothing.' },
    { q: 'What runs containers on a Kubernetes node?', options: ['The kubectl CLI', 'A container runtime such as containerd', 'etcd', 'The Ingress controller'], answer: 1, explain: 'The kubelet (node agent) asks the container runtime (containerd) to pull images and start/stop containers.' },
  ],
};
