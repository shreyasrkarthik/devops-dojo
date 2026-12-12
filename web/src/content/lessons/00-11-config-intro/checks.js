export default {
  quiz: [
    { q: 'Why keep configuration out of the image?', options: ['Images cannot contain text files', 'So the exact same image runs in every environment and only config changes', 'Config makes images too big', 'Kubernetes requires it'], answer: 1, explain: 'Build once, configure per environment. What you tested is what you ship.' },
    { q: 'Is a Kubernetes Secret encrypted?', options: ['Yes, always', 'Not by itself: values are base64-encoded; protection comes from RBAC and optional encryption at rest', 'Only in prod namespaces', 'Only when mounted as a file'], answer: 1, explain: 'base64 is an encoding anyone can reverse. Treat Secrets as sensitive and restrict who can read them.' },
    { q: 'You change a ConfigMap used via env vars. What do running pods see?', options: ['The new values immediately', 'The old values until the pods are restarted', 'An error', 'Half old, half new'], answer: 1, explain: 'Env vars are read at container start. Mounted files update in place; env does not.' },
    { q: 'A pod references ConfigMap orders-config, which exists only in another namespace. Result?', options: ['It works across namespaces', 'CreateContainerConfigError: configmap not found (references are namespace-local)', 'The pod uses defaults', 'ImagePullBackOff'], answer: 1, explain: 'ConfigMaps and Secrets must live in the same namespace as the pod.' },
  ],
};
