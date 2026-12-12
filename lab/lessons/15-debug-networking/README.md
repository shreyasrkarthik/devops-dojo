# Debug: 503 from the ingress

> Everything is Running, yet users get errors. Walk the chain.

"Pods are green but the site is down" is one of the most common tickets. Walk the chain **from the outside in**, checking one hop at a time:

1. **Ingress**: `kubectl get ingress`. Is there a CLASS and an ADDRESS? `kubectl describe ingress` shows the backends it resolved.
2. **Service → Endpoints**: `kubectl get endpoints <svc>`. `<none>` means a selector or readiness problem.
3. **targetPort**: `kubectl get svc <svc> -o yaml` vs `kubectl get pod -o yaml | grep -A3 ports`. Then `kubectl port-forward svc/<svc> 8080:80` and curl it to isolate the Service from the Ingress.
4. **App**: `kubectl logs`, `kubectl exec ... -- wget -qO- localhost:8080/readyz` (if the image has a shell).

ingress-nginx returns **503** when the Service has no ready endpoints, and **404** when no Ingress rule matched (wrong host or class). Those two codes alone tell you which half of the chain is broken.

## Task

Users get errors at `http://shop.localtest.me/orders`. Fix the manifests so that traffic through the ingress returns 200. (The app itself is fine; don't change the container.)

Check your work offline: `make check L=15-debug-networking`, then `make apply L=15-debug-networking && make verify L=15-debug-networking`.
