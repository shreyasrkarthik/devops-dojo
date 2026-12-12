variable "kube_context" {
  type        = string
  description = "kubeconfig context of the target cluster"
  default     = "kind-dojo"
}

variable "environments" {
  description = "Environments to create, keyed by name"
  type = map(object({
    image_tag = string
    quota = object({
      cpu    = string
      memory = string
    })
  }))
  default = {
    dev = {
      image_tag = "1.0.0"
      quota     = { cpu = "2", memory = "2Gi" }
    }
    test = {
      image_tag = "1.0.0"
      quota     = { cpu = "4", memory = "4Gi" }
    }
    prod = {
      image_tag = "1.0.0"
      quota     = { cpu = "8", memory = "16Gi" }
    }
  }
}
