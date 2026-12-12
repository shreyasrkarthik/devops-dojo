export default {
  quiz: [
    { q: 'Two containers are in the same Pod. How do they reach each other?', options: ['Through a Service', 'Over localhost, because they share one network namespace (one IP)', 'They cannot', 'Through etcd'], answer: 1, explain: 'Containers in a Pod share an IP and port space, so localhost works.' },
    { q: 'A node dies. What happens to the Pod that was on it?', options: ['It is moved to another node with the same name and IP', 'It is gone; a controller (if any) creates a NEW Pod with a new name and IP', 'It keeps running in etcd', 'It is paused until the node returns'], answer: 1, explain: 'Pods are never moved or repaired, only replaced. That is why bare Pods are not used for real apps.' },
    { q: 'When should you put two containers in one Pod?', options: ['Whenever two services talk to each other', 'Only when they must share a lifecycle, network and storage, e.g. an app plus a helper sidecar', 'Always, to save resources', 'When they are written in different languages'], answer: 1, explain: 'Separate services that scale independently belong in separate Pods.' },
    { q: 'kubectl get pods shows READY 0/1 and STATUS Running. What does that mean?', options: ['Everything is fine', 'The container runs, but it is not passing its readiness check, so it gets no traffic', 'The pod has completed', 'The image is downloading'], answer: 1, explain: 'Running means the process is up; READY counts containers that pass readiness checks.' },
  ],
};
