output "public_ip" {
  description = "Elastic IP: point your DNS name at it"
  value       = aws_eip.app.public_ip
}
