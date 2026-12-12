# Services & endpoints

> A stable name and virtual IP in front of pods that come and go.

Pods get new IPs every time they're recreated. A **Service** gives you a stable virtual IP and DNS name (`orders-api.<namespace>.svc.cluster.local`, or just `orders-api` from the same namespace) and load-balances across **ready** pods that match its selector.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: orders-api
spec:
  type: ClusterIP            # default; internal only
  selector:
    app: orders-api          # ← pods with these labels
  ports:
    - name: http
      port: 80               # what clients connect to
      targetPort: http       # container port (by NAME → survives port changes)
```

#### The chain you'll debug a hundred times
```
client → Service port 80 → targetPort "http" → containerPort 8080 → app listening on 8080
                    ↑
         Endpoints/EndpointSlice: IPs of pods that (1) match the selector AND (2) are Ready
```
`kubectl get endpoints orders-api` is the fastest triage tool in Kubernetes:
- `<none>` with pods running → the selector matches nothing, or the pods aren't Ready (check the readiness probe).
- IPs present but connection refused → `targetPort` doesn't match what the app listens on.

#### Types
- `ClusterIP`: internal (default).
- `NodePort`: also opens a port (30000–32767) on every node. Fine for KIND experiments.
- `LoadBalancer`: asks the cloud for an external LB. In KIND you'd need cloud-provider-kind or MetalLB.
- **Headless** (`clusterIP: None`): no virtual IP; DNS returns the pod IPs directly. Used by StatefulSets (next module).

## Task

Create a ClusterIP Service `orders-api` that exposes **port 80** and forwards to the container's **named port `http`**. The simulated debug pod `curl`s it; make that return 200.

Check your work offline: `make check L=13-services`, then `make apply L=13-services && make verify L=13-services`.
