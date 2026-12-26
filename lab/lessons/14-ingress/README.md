# Ingress with ingress-nginx

> Route HTTP from outside the cluster to your Service by host and path.

An **Ingress** is a set of HTTP routing rules. It does nothing by itself: an **ingress controller** (here, `ingress-nginx`, installed by the lab and by Terraform later) watches Ingress objects and configures a proxy.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: orders-api
spec:
  ingressClassName: nginx          # which controller should handle this
  rules:
    - host: orders.localtest.me    # *.localtest.me resolves to 127.0.0.1
      http:
        paths:
          - path: /
            pathType: Prefix       # required: Prefix | Exact | ImplementationSpecific
            backend:
              service:
                name: orders-api
                port:
                  number: 80       # a SERVICE port, not the container port
```

Things that bite people:
- **No `ingressClassName`** and no default IngressClass means the controller ignores your Ingress. You'll get 404s from the controller with no error anywhere.
- `backend.service.port` refers to the **Service** port (80), not `targetPort` 8080.
- `pathType` is mandatory in `networking.k8s.io/v1`.
- In KIND, the controller listens on the control-plane node's ports 80/443, which the cluster config maps to your laptop. That's why `curl http://orders.localtest.me` works locally.
- The Gateway API (`HTTPRoute`) is the successor to Ingress, and many new platforms use it. The concepts transfer directly.

#### Read this before you copy it to work
The `ingress-nginx` project was **retired in March 2026**. It gets no more releases, not even for security holes. We still use its last version here because millions of clusters run it and you will meet it on the job, but don't choose it for something new. The replacement is the **Gateway API**, where the same rule looks like this:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: orders-api }
spec:
  parentRefs: [{ name: public }]          # the Gateway, usually owned by the platform team
  hostnames: ["orders.localtest.me"]
  rules:
    - backendRefs: [{ name: orders-api, port: 80 }]
```
The big idea: the platform team owns the **Gateway** (ports, certificates), and each app team owns its **HTTPRoute**. With Ingress, both jobs were squeezed into one object.

## Task

Create Ingress `orders-api` for host `orders.localtest.me`, path `/` (`Prefix`), class `nginx`, routing to Service `orders-api` port `80`.

Check your work offline: `make check L=14-ingress`, then `make apply L=14-ingress && make verify L=14-ingress`.
