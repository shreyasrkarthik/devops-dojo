export default {
  quiz: [
    { q: 'Why not call another pod by its IP?', options: ['IPs are secret', 'Pods are replaced with new IPs, and there may be many copies; a Service gives one stable name', 'Kubernetes blocks pod IPs', 'IPs are too slow'], answer: 1, explain: 'A Service is a stable front for a changing set of pods.' },
    { q: 'How does a Service decide which pods get traffic?', options: ['By pod name', 'By its label selector, and only pods that are Ready', 'Randomly across the cluster', 'By node'], answer: 1, explain: 'Selector match + Ready = listed in the EndpointSlice = receives traffic.' },
    { q: 'kubectl get endpoints orders-api shows <none> but pods are Running. Likely causes?', options: ['The Service has too many ports', 'The selector does not match the pod labels, or the pods are not Ready', 'DNS is down', 'The image is wrong'], answer: 1, explain: 'Check labels vs selector first, then readiness probes.' },
    { q: 'port: 80, targetPort: 8080. What does a client use?', options: ['orders-api:8080', 'orders-api:80; the Service forwards to 8080 inside the pod', 'The pod IP on 80', 'Port 30080 on a node'], answer: 1, explain: 'Clients hit the Service port; the Service maps it to the container port.' },
  ],
};
