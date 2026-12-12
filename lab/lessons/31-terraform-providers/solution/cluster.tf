resource "kind_cluster" "dojo" {
  name           = "dojo-tf"
  wait_for_ready = true

  kind_config {
    kind        = "Cluster"
    api_version = "kind.x-k8s.io/v1alpha4"

    node {
      role = "control-plane"

      kubeadm_config_patches = [
        "kind: InitConfiguration\nnodeRegistration:\n  kubeletExtraArgs:\n    node-labels: \"ingress-ready=true\"\n"
      ]

      extra_port_mappings {
        container_port = 80
        host_port      = 8080
      }
    }

    node {
      role = "worker"
    }

    node {
      role = "worker"
    }
  }
}

output "kubeconfig_path" {
  description = "Path to the kubeconfig for the new cluster"
  value       = kind_cluster.dojo.kubeconfig_path
}
