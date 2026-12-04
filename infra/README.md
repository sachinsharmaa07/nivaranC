# infra

Terraform and Ansible for hosting Nivaran on AWS. **Step-by-step commands: [../DEPLOY.md](../DEPLOY.md)**

| Path | What it does |
|---|---|
| `terraform/` | EC2 instance, security group (22, 80), Elastic IP, key pair. Writes `ansible/inventory.ini`. |
| `ansible/site.yml` | Installs Docker, copies `docker-compose.yml` + `prod.env`, installs `deploy.sh`, starts the site. Safe to re-run. |
| `ansible/backup.yml` | Downloads a `mongodump` to `infra/backups/`. |

Local only (git-ignored): `terraform/terraform.tfstate`, `terraform/terraform.tfvars`,
`ansible/prod.env`, `ansible/inventory.ini`, `backups/`.
