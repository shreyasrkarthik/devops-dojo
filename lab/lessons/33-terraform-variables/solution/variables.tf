variable "env" {
  type        = string
  description = "Deployment environment (dev, test or prod)"

  validation {
    condition     = contains(["dev", "test", "prod"], var.env)
    error_message = "env must be one of dev, test, prod."
  }
}

variable "image_tag" {
  type        = string
  description = "orders-api image tag to deploy (set by the pipeline)"
  default     = "1.0.0"
}

variable "quota" {
  type = object({
    cpu    = string
    memory = string
  })
  description = "ResourceQuota for the environment namespace"
}
