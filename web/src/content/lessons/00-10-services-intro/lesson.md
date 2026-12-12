---
id: services-intro
title: Services: a stable address for moving pods
module: basics
type: concept
xp: 15
summary: Pods come and go with new IPs. A Service gives them one name that never changes.
---
Pods are disposable, and every replacement gets a **new IP address**. So how does `checkout-api` call `orders-api` when the target keeps moving and there are three copies?

A **Service** gives a group of pods **one stable name and virtual IP**, and spreads requests across whichever pods are healthy right now:

<svg class="dg" viewBox="0 0 640 190" role="img" aria-label="Client calls service name; service forwards to ready pods matching its selector">
<rect class="dg-node" x="10" y="70" width="140" height="50" rx="10"/><text class="dg-s" x="80" y="92">checkout-api</text><text class="dg-s" x="80" y="110">GET orders-api</text>
<path class="dg-arrow" d="M154 95 H214"/>
<rect class="dg-ctrl" x="218" y="56" width="170" height="78" rx="10"/><text class="dg-t dg-w" x="303" y="84">Service</text><text class="dg-s dg-w" x="303" y="104">orders-api</text><text class="dg-s dg-w" x="303" y="122">10.96.40.100:80</text>
<path class="dg-arrow" d="M392 80 L450 36"/><path class="dg-arrow" d="M392 95 H450"/><path class="dg-arrow" d="M392 110 L450 154"/>
<rect class="dg-pod" x="454" y="16" width="170" height="38" rx="7"/><text class="dg-s dg-w" x="539" y="40">10.244.1.7:8080 ready</text>
<rect class="dg-pod" x="454" y="76" width="170" height="38" rx="7"/><text class="dg-s dg-w" x="539" y="100">10.244.2.3:8080 ready</text>
<rect class="dg-pod dg-dead" x="454" y="136" width="170" height="38" rx="7"/><text class="dg-s" x="539" y="160">10.244.1.9 not ready</text>
</svg>

```yaml
apiVersion: v1
kind: Service
metadata:
  name: orders-api          # also becomes the DNS name
spec:
  selector:
    app: orders-api         # send traffic to pods with this label
  ports:
    - port: 80              # clients connect here
      targetPort: 8080      # forwarded to this port in the pod
```

### How it works under the hood
- The Service gets a **ClusterIP**, a virtual IP that never changes while the Service exists.
- Cluster **DNS** makes the name resolvable: `orders-api` from the same namespace, `orders-api.prod.svc.cluster.local` from anywhere.
- An **EndpointSlice** lists the IPs of pods that match the selector **and are Ready**. It updates live as pods come and go.
- **kube-proxy** on every node programs the network so traffic to the ClusterIP lands on one of those endpoints.

`kubectl get endpoints orders-api` showing `<none>` is the most common "why is my service down" clue. It means no pod matches the selector, or none is Ready.

### Inside vs outside the cluster
A normal (`ClusterIP`) Service is reachable **only inside** the cluster. To let the internet in, you add an **Ingress** (HTTP routing by hostname and path) or a `LoadBalancer` Service. That's in the Services & Ingress module.

## Task
Answer the checkpoint questions.
