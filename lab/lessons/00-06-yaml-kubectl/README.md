# YAML, objects and kubectl

> How to write a Kubernetes object, and the five kubectl commands you'll use daily.

Every Kubernetes thing (a Pod, a Service, a ConfigMap) is an **object**: a record you send to the API server. You almost always write objects in **YAML**.

### YAML in 60 seconds
```yaml
name: orders-api          # key: value (a "map")
replicas: 3               # numbers are numbers
enabled: true             # true/false are booleans
version: "1.10"           # quote to force a string (1.10 would become the number 1.1!)
labels:                   # a nested map: indent with 2 SPACES (never tabs)
  app: orders-api
  team: payments
ports:                    # a list: each item starts with "- "
  - 8080
  - 9090
---                       # three dashes separate documents in one file
```
Indentation **is** the structure. One space off, and `team` stops being inside `labels`.

### The shape of every object
```yaml
apiVersion: v1            # which API group/version defines this kind
kind: Namespace           # what type of object
metadata:                 # identity: name, namespace, labels, annotations
  name: payments
  labels:
    team: payments
spec: {}                  # what you WANT (many kinds have one; Namespace barely does)
# status: ...             # what IS. Written by Kubernetes, never by you
```
`spec` vs `status` is the declarative model in two words: you write the spec, and controllers report the status.

### kubectl: the five commands you'll use every day
```bash
kubectl apply -f file.yaml       # send desired state (create or update)
kubectl get pods                 # list objects (pods, deploy, svc, ns, nodes…)
kubectl describe pod <name>      # details + EVENTS (where most answers are)
kubectl logs <pod>               # the app's stdout/stderr (add --previous after a crash)
kubectl explain deployment.spec  # built-in docs for any field
```
Add `-n <namespace>` to work in a specific namespace, and `-o yaml` to see the full stored object.

## Task

A teammate wrote `namespaces.yaml` to create two namespaces for the payments team, but it's broken. Fix it so that:
1. It contains **two** documents, separated by `---`: namespaces `payments-dev` and `payments-prod`.
2. Both have the label `team: payments`; `payments-prod` also has `tier: "1"` (a **string**, so quote it).
3. Every object has a valid `apiVersion` (`v1`) and `kind` (`Namespace`).

Press **Run** to see what the API server says.

Check your work offline: `make check L=00-06-yaml-kubectl`, then `make apply L=00-06-yaml-kubectl && make verify L=00-06-yaml-kubectl`.
