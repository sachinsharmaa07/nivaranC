variable "region" {
  description = "AWS region for the server"
  type        = string
  default     = "ap-south-1"
}

variable "instance_type" {
  description = "EC2 size. t4g = arm64 (cheaper), t3 = x86; the images support both."
  type        = string
  default     = "t4g.small"
}

variable "public_key_path" {
  description = "Your SSH public key, uploaded as the EC2 key pair"
  type        = string
  default     = "~/.ssh/nivaran.pub"
}

variable "private_key_path" {
  description = "The matching private key; only written into the Ansible inventory, never uploaded"
  type        = string
  default     = "~/.ssh/nivaran.pem"
}
