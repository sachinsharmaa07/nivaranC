terraform {
  required_version = ">= 1.6"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    local = {
      source  = "hashicorp/local"
      version = "~> 2.5"
    }
  }
}

provider "aws" {
  region = var.region
}

# Pick the Ubuntu build (arm64 or amd64) that matches the instance type's CPU
data "aws_ec2_instance_type" "app" {
  instance_type = var.instance_type
}

locals {
  arch = contains(data.aws_ec2_instance_type.app.supported_architectures, "arm64") ? "arm64" : "amd64"
}

data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-${local.arch}-server-*"]
  }
}

resource "aws_key_pair" "admin" {
  key_name   = "nivaran"
  public_key = file(pathexpand(var.public_key_path))
}

# Uses the region's default VPC. SSH is open to all addresses because GitHub Actions
# deploys over SSH from changing IPs; logins are key-only (Ubuntu's default).
resource "aws_security_group" "app" {
  name        = "nivaran"
  description = "Nivaran: SSH, HTTP, HTTPS"

  ingress {
    description = "SSH"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTP"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTP/3"
    from_port   = 443
    to_port     = 443
    protocol    = "udp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_instance" "app" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = var.instance_type
  key_name               = aws_key_pair.admin.key_name
  vpc_security_group_ids = [aws_security_group.app.id]

  # The database lives on this disk: back it up before destroying (infra/README.md)
  root_block_device {
    volume_type = "gp3"
    volume_size = 20
  }

  metadata_options {
    http_tokens = "required" # IMDSv2 only
  }

  # Shown as the instance name in the AWS console
  tags = {
    Name = "nivaran"
  }

  lifecycle {
    # Canonical publishes new Ubuntu images often; without this every release would
    # make Terraform replace the server (and its database). Ansible keeps packages current.
    ignore_changes = [ami]
  }
}

resource "aws_eip" "app" {
  instance = aws_instance.app.id
  domain   = "vpc"
}

# Ansible inventory, regenerated on every apply (git-ignored)
resource "local_file" "inventory" {
  filename        = "${path.module}/../ansible/inventory.ini"
  file_permission = "0644"
  content         = <<-EOT
    [nivaran]
    ${aws_eip.app.public_ip} ansible_user=ubuntu ansible_ssh_private_key_file=${pathexpand(var.private_key_path)}
  EOT
}
