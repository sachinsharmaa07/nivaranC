output "public_ip" {
  description = "Elastic IP of the server"
  value       = aws_eip.app.public_ip
}
