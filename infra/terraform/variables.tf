variable "region" {
  description = "AWS region for the server"
  type        = string
  default     = "ap-south-1"
}

variable "instance_type" {
  description = "EC2 size (t4g = arm64, t3 = x86)"
  type        = string
  default     = "t4g.small"
}

variable "public_key_path" {
  description = "SSH public key for the EC2 key pair"
  type        = string
  default     = "~/.ssh/nivaran.pub"
}

variable "private_key_path" {
  description = "Matching private key (used by Ansible only)"
  type        = string
  default     = "~/.ssh/nivaran.pem"
}
