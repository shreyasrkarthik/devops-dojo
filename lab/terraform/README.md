# Terraform stack (generated from lesson 34)

Installs ingress-nginx + metrics-server and deploys orders-api to `orders-dev`, `orders-test`, `orders-prod` on a KIND cluster **without** the helm-installed add-ons:

```bash
make cluster-bare images   # from lab/
make tf-up
```
