# Boss fight: full outage on orders.localtest.me

> Five independent faults across config, pods, Service and Ingress.

> **Incident #1337, SEV-1.** `http://orders.localtest.me` is down for every customer. The on-call before you "fixed a few things" and went to bed. You're the incident commander now.

You've seen every one of these faults on its own. In real incidents they **stack**: fix one and the next one shows up. Work methodically:

1. **Stabilize the timeline.** What changed? (`kubectl rollout history`, `helm history`, recent merges.)
2. **Walk the request path outside-in**: Ingress → Service → Endpoints → Pods → container.
3. **At each hop, one command and one question:**
   - `kubectl get ingress`: is there a CLASS and the right backend port?
   - `kubectl get endpoints`: are there ready addresses?
   - `kubectl get pods`: what STATUS? Then `describe` → Events.
   - `kubectl logs --previous`: why did the last run die?
4. **Change one thing at a time** and re-check. Stacked fixes hide which change mattered, and you need that for the postmortem.
5. **Write it down** (timeline, root causes, follow-ups). Blameless postmortems are how teams stop repeating incidents.

## Task

Restore service: traffic through the ingress at `orders.localtest.me` must return 200 with **all 3 replicas** Ready. Keep the app's intended behavior: it **requires** its DB password, and the probes must stay.

Check your work offline: `make check L=42-incident-outage`, then `make apply L=42-incident-outage && make verify L=42-incident-outage`.
