# Your first Pod

> The smallest deployable unit, written by hand.

A **Pod** is one or more containers that share a network namespace (same IP, can talk over `localhost`) and can share volumes. You almost never create bare Pods in production because nothing recreates them if a node dies. But every Deployment, StatefulSet and Job is a **Pod factory**, so the Pod spec is the thing you'll write most.

```yaml
apiVersion: v1          # core API group → just "v1"
kind: Pod
metadata:
  name: orders-api      # DNS-safe: lowercase, digits, '-'
  labels:               # key/value tags; Services & Deployments select on these
    app: orders-api
spec:
  containers:
    - name: app
      image: devops-dojo/orders-api:1.0.0
      ports:
        - name: http          # name ports so probes and Services can refer to "http"
          containerPort: 8080 # documentation + used by named-port lookups
```

**Why pin the tag?** `:latest` (or no tag, which *means* latest) is mutable, so two nodes can run different code under the same name. It also flips the default `imagePullPolicy` to `Always`, which forces a registry pull. In KIND that pull fails because the image was only loaded locally.

**Labels are the glue.** Services find pods by labels. Deployments own pods by labels. Pick a consistent scheme early. The recommended keys are `app.kubernetes.io/name`, `app.kubernetes.io/instance` and so on; we use the short `app:` here to keep things readable, and switch to the recommended keys in the Helm module.

**`containerPort` doesn't open anything.** The app decides what it listens on (`orders-api` reads `PORT`, default 8080). Declaring the port mostly lets other objects refer to it by **name**.

## Task

Complete `pod.yaml`:

1. A Pod named `orders-api` with label `app: orders-api`.
2. One container named `app`, running `devops-dojo/orders-api:1.0.0`.
3. Expose container port `8080` with the name `http`.

Press **Run** (⌘/Ctrl+Enter) and read the simulated `kubectl` output.

Check your work offline: `make check L=02-first-pod`, then `make apply L=02-first-pod && make verify L=02-first-pod`.
