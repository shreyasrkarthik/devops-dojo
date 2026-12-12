# Debug: the Deployment that won't apply

> A teammate's manifest is rejected by the API server. Fix it.

Apply-time errors are the cheapest to fix, *if* you read them carefully. The API server tells you the exact field path:

```
The Deployment "orders-api" is invalid: spec.template.metadata.labels:
  Invalid value: map[string]string{"app":"orders"}: `selector` does not match template `labels`
```

Read it right to left: *what's wrong* (selector doesn't match labels) → *where* (`spec.template.metadata.labels`) → *which object*.

Other classics you'll meet:
- `strict decoding error: unknown field "spec.template.spec.containers[0].imagePullpolicy"` means a typo in a field name. YAML is case-sensitive, and since Kubernetes 1.25 kubectl validates strictly by default.
- `json: cannot unmarshal number into Go struct field EnvVar...value of type string` means you wrote `value: 8080` instead of `value: "8080"`. Env values are **always strings**.

**Debug workflow:** run `kubectl apply --dry-run=server -f file.yaml` to get the API server's verdict without changing anything. Add `kubectl diff -f file.yaml` to see what *would* change.

## Task

The manifest below fails to apply, and once it does, the pods still won't come up. Fix every problem until all three replicas are Running and Ready. Run it first and read the errors.

Check your work offline: `make check L=07-debug-selector`, then `make apply L=07-debug-selector && make verify L=07-debug-selector`.
