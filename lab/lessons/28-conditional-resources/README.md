# Optional resources & toggles

> Ingress in test/prod, autoscaling only in prod, and the replicas/HPA conflict.

Different environments need different *objects*, not just different numbers. Wrap a whole template in a conditional:

```yaml
{{- if .Values.ingress.enabled }}
apiVersion: networking.k8s.io/v1
kind: Ingress
...
{{- end }}
```
When the condition is false the file renders empty, and Helm skips it.

#### The replicas/HPA conflict (again)
If an HPA manages the Deployment, the chart **must not** render `replicas`. Otherwise every `helm upgrade` snaps the replica count back to `replicaCount`, which can scale prod from 8 down to 3 in the middle of a traffic spike:

```yaml
spec:
  {{- if not .Values.autoscaling.enabled }}
  replicas: {{ .Values.replicaCount }}
  {{- end }}
```

#### Truthiness
In Go templates, `false`, `0`, `""`, `nil` and empty lists/maps are falsy. A **missing** parent key (`.Values.ingress` undefined, then `.Values.ingress.enabled`) is a **nil pointer error**, not false. That's why every toggle needs a default in `values.yaml`.

## Task

The values files already contain `ingress`, `autoscaling` and `pdb` sections. Make the templates honor them:
1. `ingress.yaml`: render only if `ingress.enabled`, using `className`, `host` and `service.port` from values.
2. `hpa.yaml`: render only if `autoscaling.enabled` (min/max/target from values).
3. `pdb.yaml`: render only if `pdb.enabled`, with `maxUnavailable` from values.
4. `deployment.yaml`: omit `replicas` when autoscaling is enabled.

Expected: **dev** = Deployment + Ingress; **test** = + PDB; **prod** = + PDB + HPA and no `replicas`.

Check your work offline: `make check L=28-conditional-resources`, then `make apply L=28-conditional-resources && make verify L=28-conditional-resources`.
