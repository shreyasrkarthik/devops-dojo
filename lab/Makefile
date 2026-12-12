# DevOps Dojo — local KIND lab. Run `make help`.
SHELL := /bin/bash
CLUSTER ?= dojo
L ?=
export CLUSTER

.PHONY: help prereqs cluster cluster-bare images addons argocd argo-rollouts start check apply verify solution clean all-solutions tf-up tf-down down

help: ## Show targets
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-15s\033[0m %s\n",$$1,$$2}'
	@echo; echo "  Lessons: ls lessons   e.g.  make start L=02-first-pod"

prereqs: ## Check required tools
	@for t in docker kind kubectl helm node; do command -v $$t >/dev/null && printf "  ✓ %s\n" $$t || printf "  ✗ %s (missing)\n" $$t; done
	@command -v terraform >/dev/null && echo "  ✓ terraform" || echo "  - terraform (only for the Terraform module)"

cluster: cluster-bare images addons ## Create the KIND cluster with add-ons and app images
	@kubectl --context kind-$(CLUSTER) get nodes

cluster-bare: ## Create the KIND cluster only (for the Terraform add-ons track)
	@kind get clusters 2>/dev/null | grep -qx $(CLUSTER) || kind create cluster --config kind/cluster.yaml --name $(CLUSTER) --wait 120s
	@kubectl config use-context kind-$(CLUSTER) >/dev/null

images: ## Build and side-load the orders-api and ledger images
	@scripts/images.sh

addons: ## Install ingress-nginx and metrics-server (helm)
	@scripts/addons.sh

argocd: ## Install Argo CD (for the GitOps lesson)
	kubectl create namespace argocd --dry-run=client -o yaml | kubectl apply -f -
	kubectl apply -n argocd --server-side -f https://raw.githubusercontent.com/argoproj/argo-cd/v2.13.3/manifests/install.yaml
	kubectl -n argocd rollout status deploy/argocd-server --timeout=300s

argo-rollouts: ## Install Argo Rollouts (for the canary lesson)
	kubectl create namespace argo-rollouts --dry-run=client -o yaml | kubectl apply -f -
	kubectl apply -n argo-rollouts -f https://github.com/argoproj/argo-rollouts/releases/download/v1.7.2/install.yaml
	kubectl -n argo-rollouts rollout status deploy/argo-rollouts --timeout=300s

start: ## Copy a lesson's starter files to lessons/$(L)/work
	@scripts/lesson.sh start $(L)
check: ## Run the website's checks offline against your work
	@scripts/lesson.sh check $(L)
apply: ## Apply your work to the cluster
	@scripts/lesson.sh apply $(L)
verify: ## Verify your work on the real cluster
	@scripts/lesson.sh verify $(L)
solution: ## Apply and verify the reference solution
	@scripts/lesson.sh solution $(L)
clean: ## Delete what the lesson created
	@scripts/lesson.sh clean $(L)

all-solutions: ## (CI) apply + verify every reference solution
	@scripts/all-solutions.sh

tf-up: cluster-bare images ## Terraform track: add-ons + dev/test/prod stack on a bare cluster
	terraform -chdir=terraform init -input=false
	terraform -chdir=terraform apply -auto-approve -input=false -var kube_context=kind-$(CLUSTER)
	@echo; echo "Try: curl -H 'Host: orders.dev.localtest.me' http://localhost/"
tf-down: ## Destroy the Terraform stack
	terraform -chdir=terraform destroy -auto-approve -input=false -var kube_context=kind-$(CLUSTER)

down: ## Delete the KIND cluster
	kind delete cluster --name $(CLUSTER)
