# Nivaran on AWS: Terraform + Ansible

One EC2 server runs the whole site with Docker Compose. Terraform creates it,
Ansible sets it up, and GitHub Actions updates it on every push to `main`.

```
git push ─► CI (ci.yml)              npm build + docker build of backend and frontend
              │ passes on main
              ▼
            Push to Docker Hub        sachinsharmaa07/nivaran-{backend,frontend}:latest + sha-xxxxxxx
            (docker-push.yml)
              │ both images pushed
              ▼
            deploy job ──SSH──► ~/nivaran/deploy.sh on EC2: compose pull + up --wait
```

On the server: `web` (nginx + built React app, port 80) → `backend` (Node, internal) →
`mongo` (data in the `nivaran_mongo-data` volume). The site is served at
`http://<elastic-ip>`.

> **Plain HTTP only.** Without a domain there is no HTTPS: passwords and login tokens
> travel unencrypted, and browsers block location access ("use my location" on the
> report and nearby-issues pages) on non-HTTPS sites. Adding HTTPS later needs a
> domain name pointed at the Elastic IP plus a certificate (for example certbot).

| Piece | What it is |
|---|---|
| `terraform/` | EC2 instance (Ubuntu 24.04, `t4g.small`, 20 GB), security group (22, 80), Elastic IP, key pair; writes `ansible/inventory.ini` |
| `ansible/site.yml` | Installs Docker, adds swap, copies `docker-compose.yml` + `prod.env`, installs `deploy.sh`, starts the site. Safe to re-run. |
| `ansible/backup.yml` | `mongodump` of the database, downloaded to `infra/backups/` |

Cost (ap-south-1, approximate): t4g.small ~$12.30 + public IPv4 ~$3.65 + 20 GB disk ~$1.80
= **~$17.75/month**. Stopped, it's ~$5.50 (IP + disk).

## Where secrets live (never in git or Terraform state)

| Secret | Location |
|---|---|
| App settings (`.env`) | `infra/ansible/prod.env` on your Mac (git-ignored) → copied to the server as `~/nivaran/.env` (mode 600) |
| Your SSH key | `~/.ssh/nivaran.pem` / `.pub`; Terraform only uploads the public half |
| GitHub deploy key | `~/.ssh/nivaran-deploy` on your Mac + GitHub secret `EC2_DEPLOY_KEY`. On the server it can only run `deploy.sh` (no shell). |
| Docker Hub token | GitHub secrets `DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN`. The server pulls public images, no login. |

Terraform state is local (`terraform/terraform.tfstate`, git-ignored). It holds IDs, the IP and
the public key only. Keep the file: without it Terraform can't manage (or destroy) the server.

## First setup

Needs: AWS CLI configured, Terraform, Ansible, and `gh` (GitHub CLI), all from your Mac.

```bash
brew install ansible
```

1. SSH keys: your admin key (move the existing one out of the repo folder) and a separate
   deploy key for GitHub:

```bash
mv aws.pem ~/.ssh/nivaran.pem && mv aws.pub ~/.ssh/nivaran.pub && chmod 400 ~/.ssh/nivaran.pem
```
```bash
ssh-keygen -t ed25519 -N "" -C github-deploy -f ~/.ssh/nivaran-deploy
```

2. Create the server (prints the plan first; type `yes`):

```bash
cd infra/terraform
```
```bash
terraform init
```
```bash
terraform apply
```
```bash
terraform output -raw public_ip
```

3. App settings: set `PUBLIC_URL=http://<the IP from step 2>` (no trailing slash),
   `JWT_SECRET` (`openssl rand -hex 32`), and your email and ImageKit keys:

```bash
cd ../ansible && cp ../../.env.example prod.env && open -e prod.env
```

4. Set up the server and start the site (takes a few minutes the first time):

```bash
ansible-playbook site.yml
```

5. Seed the database (first time only):

```bash
ssh -i ~/.ssh/nivaran.pem ubuntu@$(terraform -chdir=../terraform output -raw public_ip) 'cd nivaran && docker compose exec -T backend node seed.js && docker compose exec -T backend node scripts/seedShowcase.js'
```

### Auto-deploy from GitHub

Run once, from `infra/ansible` after step 4. It tells GitHub where the server is, what its
host key is, and gives it the deploy key:

```bash
IP=$(terraform -chdir=../terraform output -raw public_ip); R=sachinsharmaa07/nivaranC
```
```bash
gh variable set EC2_HOST -R $R --body "$IP"
```
```bash
gh variable set EC2_KNOWN_HOSTS -R $R --body "$(ssh-keyscan -t ed25519 "$IP" 2>/dev/null)"
```
```bash
gh secret set EC2_DEPLOY_KEY -R $R < ~/.ssh/nivaran-deploy
```

From now on, every push to `main` that passes CI publishes new images and then the
**deploy** job in *Push to Docker Hub* updates the site. The job fails (red) if the new
version doesn't come back healthy. Until `EC2_HOST` is set the job is skipped.

## Everyday tasks

| Task | How |
|---|---|
| Ship app code | `git push` to `main`; the site updates after CI and the image push (~5-10 min) |
| Change `prod.env` or `docker-compose.yml` | `ansible-playbook site.yml` (from `infra/ansible`). The GitHub deploy only pulls images; it never changes config. |
| Roll back | In `prod.env` set `IMAGE_TAG=sha-xxxxxxx` (tags on Docker Hub), run `ansible-playbook site.yml`. Set it back to `latest` to resume. While pinned, pushes deploy the pinned tag. |
| Back up the database | `ansible-playbook backup.yml` → `infra/backups/nivaran-<date>.archive.gz` |
| Restore a backup | `ssh -i ~/.ssh/nivaran.pem ubuntu@<ip> 'cd nivaran && docker compose exec -T mongo mongorestore --archive --gzip --drop' < ../backups/<file>` |
| Logs | `ssh -i ~/.ssh/nivaran.pem ubuntu@<ip>` then `cd nivaran && docker compose logs -f` |
| MongoDB Compass | `ssh -i ~/.ssh/nivaran.pem -L 27017:127.0.0.1:27017 ubuntu@<ip>`, then connect to `localhost:27017` |

## Protecting the data

The database lives on the instance's disk. It survives restarts, stop/start, redeploys and
re-running Ansible, but **not** `terraform destroy` or a replaced instance.

- Always read `terraform plan` / `apply` output. If it says `aws_instance.app` **must be
  replaced**, answer `no`, run `ansible-playbook backup.yml`, and only then continue.
- New Ubuntu images do not trigger a replacement (`ignore_changes = [ami]`).
- Run `backup.yml` before any risky change and now and then; it's free.

## Tear down

```bash
cd infra/ansible && ansible-playbook backup.yml
```
```bash
cd ../terraform && terraform destroy
```
```bash
gh variable delete EC2_HOST -R sachinsharmaa07/nivaranC
```

The last command stops GitHub from trying to deploy to a server that no longer exists.
A recreated server gets a new IP: repeat the first setup from step 2 (new `PUBLIC_URL`, `site.yml`,
restore a backup, and the three `gh` commands).
