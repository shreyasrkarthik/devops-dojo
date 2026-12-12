export const MODULES = [
  { id: 'foundations', title: 'Foundations', icon: '◎', blurb: 'The cluster, the two apps, and your first Pod with resources and probes.' },
  { id: 'deployments', title: 'Deployments', icon: '⟳', blurb: 'Replicas, selectors, rolling updates and rollbacks.' },
  { id: 'config', title: 'ConfigMaps & Secrets', icon: '⚙', blurb: 'Configuration as env vars and files, secrets done right.' },
  { id: 'networking', title: 'Services & Ingress', icon: '⇄', blurb: 'How traffic finds your pods — and why it sometimes does not.' },
  { id: 'stateful', title: 'StatefulSets', icon: '▤', blurb: 'Stable identity and storage for the Java ledger service.' },
  { id: 'batch', title: 'Jobs & CronJobs', icon: '⏱', blurb: 'Run-to-completion work, retries, deadlines and schedules.' },
  { id: 'hardening', title: 'Production Hardening', icon: '⛨', blurb: 'Security contexts, autoscaling, disruption budgets, quotas.' },
  { id: 'helm', title: 'Helm Charts', icon: '⎈', blurb: 'Package the app once, configure it per environment.' },
  { id: 'terraform', title: 'Terraform & Add-ons', icon: '◇', blurb: 'Providers, cluster add-ons, variables, modules and state.' },
  { id: 'environments', title: 'Dev → Test → Prod', icon: '⇶', blurb: 'Promotion pipelines, GitOps with Argo CD, canary releases.' },
  { id: 'incidents', title: 'Incident Day', icon: '⚑', blurb: 'Broken clusters. Read the signals, find the cause, fix it.' },
];
