# Deploy Nivaran to AWS

One EC2 server (Ubuntu 24.04, `t4g.small`, Elastic IP) runs `mongo`, `backend` and `web` (nginx)
with Docker Compose. Terraform creates the server, Ansible sets it up, and GitHub Actions
updates it after every push to `main`. The site is served at `http://<elastic-ip>`.

Cost: about **$17.75/month** (instance ~$12.30, IP ~$3.65, disk ~$1.80).

All commands start from the repo folder (`nivaranC`) unless a step says otherwise.
For how each part works, with the code, see [infra/README.md](infra/README.md).

---

## 1. One-time tools (Mac)

```bash
brew install ansible
```

AWS CLI, Terraform and `gh` are already installed. Check you're logged in:

```bash
aws sts get-caller-identity
gh auth status
```

## 2. SSH keys

Move your server key out of the repo, then create a separate key for GitHub to deploy with:

```bash
mv aws.pem ~/.ssh/nivaran.pem
mv aws.pub ~/.ssh/nivaran.pub
chmod 400 ~/.ssh/nivaran.pem
ssh-keygen -t ed25519 -N "" -C github-deploy -f ~/.ssh/nivaran-deploy
```

## 3. Create the server (billing starts here)

```bash
cd infra/terraform
terraform init
terraform apply          # review the plan, type: yes
terraform output -raw public_ip
```

Write down the IP. It stays the same until you destroy the server.

## 4. App settings

```bash
cd ../ansible
cp ../../.env.example prod.env
open -e prod.env
```

Set at least:

```env
PUBLIC_URL=http://<your-ip>
JWT_SECRET=<output of: openssl rand -hex 32>
EMAIL_USER=...
EMAIL_PASS=...
IMAGEKIT_PUBLIC_KEY=...
IMAGEKIT_PRIVATE_KEY=...
IMAGEKIT_URL_ENDPOINT=...
SUPERADMIN_PASS=<a strong password>
```

`prod.env` is git-ignored and only ever copied to the server.

## 5. Set up the server and start the site

From `infra/ansible`:

```bash
ansible-playbook site.yml
```

Takes a few minutes the first time. When it finishes, open `http://<your-ip>`.

## 6. Seed the database (first time only)

From `infra/ansible`:

```bash
IP=$(terraform -chdir=../terraform output -raw public_ip)
ssh -i ~/.ssh/nivaran.pem ubuntu@$IP 'cd nivaran && docker compose exec -T backend node seed.js'
ssh -i ~/.ssh/nivaran.pem ubuntu@$IP 'cd nivaran && docker compose exec -T backend node scripts/seedShowcase.js'
```

## 7. Turn on auto-deploy from GitHub

From `infra/ansible`:

```bash
IP=$(terraform -chdir=../terraform output -raw public_ip)
R=sachinsharmaa07/nivaranC
gh variable set EC2_HOST -R $R --body "$IP"
gh variable set EC2_KNOWN_HOSTS -R $R --body "$(ssh-keyscan -t ed25519 "$IP" 2>/dev/null)"
gh secret set EC2_DEPLOY_KEY -R $R < ~/.ssh/nivaran-deploy
```

Done. From now on every push to `main` runs:

1. **CI**: builds the backend and frontend, and their Docker images
2. **Push to Docker Hub**: publishes `latest` and `sha-xxxxxxx`
3. **deploy**: SSHes to the server and runs `deploy.sh` (pull new images, restart, wait until healthy)

Watch it under the repo's **Actions** tab. The deploy key can only run `deploy.sh`, nothing else.

---

## Everyday commands

Run these from `infra/ansible`. Set the IP first:

```bash
IP=$(terraform -chdir=../terraform output -raw public_ip)
```

| Task | Command |
|---|---|
| Deploy new code | `git push` to `main` (automatic) |
| Apply changes to `prod.env` or `docker-compose.yml` | `ansible-playbook site.yml` |
| Roll back | set `IMAGE_TAG=sha-xxxxxxx` in `prod.env`, then `ansible-playbook site.yml` (set back to `latest` to resume) |
| Back up the database | `ansible-playbook backup.yml` (saved in `infra/backups/`) |
| Restore a backup | `ssh -i ~/.ssh/nivaran.pem ubuntu@$IP 'cd nivaran && docker compose exec -T mongo mongorestore --archive --gzip --drop' < ../backups/<file>` |
| Status | `ssh -i ~/.ssh/nivaran.pem ubuntu@$IP 'cd nivaran && docker compose ps'` |
| Logs | `ssh -i ~/.ssh/nivaran.pem ubuntu@$IP 'cd nivaran && docker compose logs --tail 100 backend'` |
| Shell on the server | `ssh -i ~/.ssh/nivaran.pem ubuntu@$IP` |
| MongoDB Compass | `ssh -i ~/.ssh/nivaran.pem -N -L 27017:127.0.0.1:27017 ubuntu@$IP`, then connect to `localhost:27017` |

---

## Tear down (deletes the server and its database)

From `infra/ansible`:

```bash
ansible-playbook backup.yml
cd ../terraform
terraform destroy        # type: yes
gh variable delete EC2_HOST -R sachinsharmaa07/nivaranC
```

To come back later, repeat from step 3. You get a new IP, so update `PUBLIC_URL`, rerun step 7,
and restore your backup.

---

## Good to know

- **Plain HTTP:** without a domain there is no HTTPS. Passwords travel unencrypted, and browsers
  block "use my location" on HTTP sites. HTTPS needs a domain pointed at the IP plus a certificate.
- **Keep your data:** if `terraform apply` ever says `aws_instance.app` **must be replaced**,
  answer `no` and run `ansible-playbook backup.yml` first.
- **Keep `infra/terraform/terraform.tfstate`:** Terraform needs it to change or destroy the server.
- **Secrets:** `prod.env`, `*.pem`, `terraform.tfstate` and `inventory.ini` are git-ignored.
  Docker Hub credentials live only in GitHub Secrets; the server pulls public images.
