---
id: config-intro
title: ConfigMaps and Secrets
module: basics
type: concept
xp: 15
summary: Same image in every environment, so configuration lives outside it.
---
You build **one** image and run it in dev, test and prod. Only the **configuration** differs: database address, log level, feature flags, API keys. If config were baked into the image, you'd need a different build per environment, and test would no longer be testing what prod runs.

Kubernetes keeps configuration in two object types:

| | **ConfigMap** | **Secret** |
|---|---|---|
| For | non-sensitive settings (`LOG_LEVEL=info`, a config file) | passwords, tokens, keys |
| Stored as | plain text | base64 (an *encoding*, **not** encryption), with tighter access rules |
| Size limit | 1 MiB | 1 MiB |

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-config
data:
  APP_ENV: prod
  LOG_LEVEL: warn
  application.properties: |      # a whole file as one value
    ledger.currency=USD
```

### Two ways a pod reads them
<svg class="dg" viewBox="0 0 640 170" role="img" aria-label="ConfigMap consumed as environment variables or mounted files">
<rect class="dg-warn" x="10" y="55" width="160" height="60" rx="10"/><text class="dg-t" x="90" y="82">ConfigMap</text><text class="dg-s" x="90" y="102">orders-config</text>
<path class="dg-arrow" d="M174 70 L250 36"/><path class="dg-arrow" d="M174 100 L250 134"/>
<rect class="dg-pod" x="254" y="12" width="370" height="50" rx="8"/><text class="dg-s dg-w" x="439" y="34">as env vars: LOG_LEVEL=warn</text><text class="dg-s dg-w" x="439" y="52">read once at start (change = restart pod)</text>
<rect class="dg-pod" x="254" y="110" width="370" height="50" rx="8"/><text class="dg-s dg-w" x="439" y="132">as files: /config/application.properties</text><text class="dg-s dg-w" x="439" y="150">updated in place within ~a minute</text>
</svg>

1. **Environment variables**: perfect for 12-factor apps like `orders-api`, which reads `LOG_LEVEL`. They're read once when the container starts.
2. **Files** mounted in a folder: good for apps that want a config file, like `ledger`'s `application.properties`.

### The rules that bite people
- ConfigMaps and Secrets are **namespace-scoped**. A pod can only use ones in its own namespace.
- If a referenced ConfigMap or key is missing, the pod is stuck in `CreateContainerConfigError` and never starts. There are no logs, so check events.
- **Never commit real secrets to Git**, base64 or not. Teams use a vault (AWS Secrets Manager, Vault) plus a syncing tool (External Secrets), or encrypted files (Sealed Secrets, SOPS).

The ConfigMaps & Secrets module has you wire all of this up by hand.

## Task
Answer the checkpoint questions.
