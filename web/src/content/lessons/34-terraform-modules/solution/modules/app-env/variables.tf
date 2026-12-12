variable "env" {
  type        = string
  description = "Environment name"
  validation {
    condition     = contains(["dev", "test", "prod"], var.env)
    error_message = "env must be one of dev, test, prod."
  }
}

variable "image_tag" {
  type        = string
  description = "orders-api image tag"
}

variable "quota" {
  type = object({
    cpu    = string
    memory = string
  })
  description = "ResourceQuota requests for the namespace"
}

variable "chart_path" {
  type        = string
  description = "Path to the orders-api Helm chart"
}
