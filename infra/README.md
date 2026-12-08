# How Nivaran is deployed

This guide explains how the live site works, file by file, with the code that does each part.
For the commands to run, see **[../DEPLOY.md](../DEPLOY.md)**.

**Live now:** http://13.200.63.10 (AWS `ap-south-1`, one `t4g.small` EC2 instance).

---

## 1. The big picture

```
 Your Mac                         GitHub                          Docker Hub
 ────────                         ──────                          ──────────
 git push ──────────────────────► CI (ci.yml)
                                   build + test images
                                        │ passes on main
                                        ▼
                                  Push to Docker Hub ───────────► nivaran-backend:latest
                                  (docker-push.yml)               nivaran-frontend:latest
                                        │
                                        ▼ deploy job (SSH)
 terraform apply ──► AWS ──────────────────────────────────────┐
 ansible-playbook ─────────────────────────────────────────────┤
                                                               ▼
                                   EC2 server 13.200.63.10 (Ubuntu 24.04)
                                   ┌──────────────────────────────────────────────┐
           browser ── :80 ───────► │ web (nginx)  ── /api, /socket.io ──► backend │
                                   │   └─ React app files                  │      │
                                   │                                       ▼      │
                                   │                     mongo (volume nivaran_mongo-data)
                                   └──────────────────────────────────────────────┘
```

Three tools, each with one job:

| Tool | Job | Runs |
|---|---|---|
| **Terraform** | Creates the AWS resources (server, firewall, IP, SSH key) | Once, from your Mac |
| **Ansible** | Sets up the server and starts the app | Once, then whenever settings change |
| **GitHub Actions** | Builds images and updates the server on every push | Automatically |

---

## 2. The app images (what actually runs)

The server never builds code. GitHub builds two Docker images and the server only downloads them.

### Backend: `server/Dockerfile`

```dockerfile
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY . .
USER node
EXPOSE 5000
CMD ["node", "index.js"]
```

- `npm ci --omit=dev` installs exactly what `package-lock.json` says, without dev tools like nodemon.
- `USER node` runs the app as a normal user, not root, so a bug in the app can't take over the container.
- `server/.dockerignore` keeps `node_modules` and `.env` out of the image.

### Frontend: `client/Dockerfile` (two stages)

```dockerfile
FROM node:22-alpine AS build
...
ENV VITE_API_URL=/
RUN npm run build

FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
```

- **Stage 1** builds the React app with Vite. **Stage 2** keeps only the built files plus nginx,
  so the final image is small (~116 MB) and has no Node or source code.
- `VITE_API_URL=/` makes the app call the API on **the same address it was loaded from**. That's
  why one image works on `localhost` and on `13.200.63.10` with no rebuild.

### nginx: `client/nginx.conf`

```nginx
resolver 127.0.0.11 valid=10s;
set $backend http://backend:5000;

location ~ ^/(api|socket\.io|uploads)/ {
    proxy_pass $backend;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    ...
}

location / {
    try_files $uri /index.html;
}
```

- Requests to `/api`, `/socket.io` and `/uploads` go to the backend container. Everything else
  is the React app; `try_files ... /index.html` makes page refreshes on routes like `/login` work.
- The `Upgrade`/`Connection` headers let Socket.io use WebSockets for live updates.
- `resolver 127.0.0.11` is Docker's DNS. nginx looks up `backend` again every 10 seconds, so it
  keeps working after a deploy recreates the backend container with a new internal address.
- `client_max_body_size 10m` matches the backend's 10 MB limit (photos are at most 5 MB).

---

## 3. How the containers fit together: `docker-compose.yml`

```yaml
name: nivaran

services:
  mongo:
    image: mongo:7
    volumes:
      - mongo-data:/data/db
    ports:
      - "127.0.0.1:27017:27017"
    healthcheck: ...

  backend:
    image: sachinsharmaa07/nivaran-backend:${IMAGE_TAG:-latest}
    env_file: .env
    environment:
      MONGO_URI: ${MONGO_URI:-mongodb://mongo:27017/nivaran}
      CLIENT_URL: ${PUBLIC_URL:-http://localhost}
    depends_on:
      mongo:
        condition: service_healthy
    healthcheck: ...   # calls /api/health

  web:
    image: sachinsharmaa07/nivaran-frontend:${IMAGE_TAG:-latest}
    ports:
      - "80:80"
    depends_on:
      backend:
        condition: service_healthy
```

- **Start order:** mongo starts first; backend waits until mongo is healthy; web waits until
  the backend answers `/api/health`. Nothing serves traffic before its dependency is ready.
- **Only `web` is public** (port 80). Mongo listens on `127.0.0.1` only, so it can't be reached from
  the internet; the backend reaches it inside Docker's private network as `mongo:27017`.
- **Data** lives in the named volume `nivaran_mongo-data`. Restarting or replacing containers
  never touches it. `name: nivaran` fixes the volume name no matter which folder compose runs from.
- **`.env`** (your `prod.env`) is read by the backend for secrets. `CLIENT_URL` comes from
  `PUBLIC_URL`; it's the only address the backend accepts browser requests from (CORS).
- **`IMAGE_TAG`** picks the version: `latest` normally, or `sha-xxxxxxx` to roll back.
- **Logs** are capped at 3 × 10 MB per container (`x-logging`), so the disk never fills with logs.

---

## 4. Creating the server: `terraform/main.tf`

Terraform reads `main.tf`, compares it with what exists in AWS (remembered in `terraform.tfstate`),
and creates or changes only the difference.

```hcl
data "aws_ami" "ubuntu" {
  owners = ["099720109477"]  # Canonical
  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-${local.arch}-server-*"]
  }
}
```
Finds the newest official Ubuntu 24.04 image. `local.arch` is `arm64` for `t4g` instances and
`amd64` for `t3`, so changing `instance_type` picks the right image automatically.

```hcl
resource "aws_key_pair" "admin" {
  key_name   = "nivaran"
  public_key = file(pathexpand(var.public_key_path))   # ~/.ssh/nivaran.pub
}
```
Uploads your **public** key so you can SSH in. The private key never leaves your Mac.

```hcl
resource "aws_security_group" "app" {
  ingress { from_port = 22  ... }   # SSH
  ingress { from_port = 80  ... }   # website
  egress  { protocol = "-1" ... }   # server can reach the internet (Docker Hub, email, ImageKit)
}
```
The firewall. Only SSH and HTTP are open. SSH is open to all addresses because GitHub's servers
deploy from changing IPs; logging in still needs a private key (passwords are off on Ubuntu).

```hcl
resource "aws_instance" "app" {
  instance_type = var.instance_type   # t4g.small: 2 vCPU, 2 GB RAM
  root_block_device { volume_type = "gp3"  volume_size = 20 }
  metadata_options  { http_tokens = "required" }
  lifecycle         { ignore_changes = [ami] }
}
```
- The 20 GB disk holds Docker, the images and the database.
- `http_tokens = "required"` turns on IMDSv2, a safer version of the instance metadata service.
- `ignore_changes = [ami]` matters most: Canonical publishes new Ubuntu images often, and without
  this line Terraform would want to **replace the server, and lose the database**, every time.

```hcl
resource "aws_eip" "app" { instance = aws_instance.app.id }
```
The Elastic IP (`13.200.63.10`). It stays the same across reboots and stop/start.

```hcl
resource "local_file" "inventory" {
  filename = "${path.module}/../ansible/inventory.ini"
  content  = "[nivaran]\n${aws_eip.app.public_ip} ansible_user=ubuntu ansible_ssh_private_key_file=..."
}
```
Writes Ansible's list of servers from Terraform's output, so you never copy the IP by hand.

`variables.tf` holds the defaults (`ap-south-1`, `t4g.small`, key paths) and `outputs.tf` prints
`public_ip`.

---

## 5. Setting up the server: `ansible/site.yml`

Ansible connects over SSH (using `inventory.ini` and `ansible.cfg`) and makes the server match
the playbook. Every task checks first and only changes what's different, which is why you can
run it again safely: a second run shows mostly `ok` instead of `changed`.

| Task | What it does and why |
|---|---|
| Install Docker and compose | `apt install docker.io docker-compose-v2` from Ubuntu's own packages |
| Let ubuntu run docker | Adds `ubuntu` to the `docker` group, needed by `deploy.sh` |
| Swap file (3 tasks) | Adds 1 GB of swap as a safety net if memory runs short; `creates: /swapfile` makes it run once |
| Create the app folder | `/home/ubuntu/nivaran` |
| Copy `docker-compose.yml` | From the repo to the server |
| Copy `prod.env` as `.env` | Mode `0600`, so only `ubuntu` can read the secrets |
| Install `deploy.sh` | The script GitHub runs on every deploy (below) |
| Deploy key, `deploy.sh` only | Adds the GitHub key to `authorized_keys` with a restriction (below) |
| Pull images / Start containers | `docker compose pull`, then `up -d --wait`, which fails if anything isn't healthy within 180 s |

### `deploy.sh` (created on the server by Ansible)

```sh
#!/bin/sh
set -eu
cd /home/ubuntu/nivaran
docker compose pull --quiet backend web
docker compose up -d --wait --wait-timeout 180 --remove-orphans
docker image prune -f
docker compose ps
```

Pulls the newest app images, recreates only containers whose image changed, waits until they're
healthy, and deletes old images to save disk. `set -eu` stops at the first error, so a broken
release makes the GitHub job fail (red) instead of failing silently.

### The restricted deploy key

```yaml
line: 'command="/home/ubuntu/nivaran/deploy.sh",restrict {{ deploy_public_key }}'
```

This line in `~/.ssh/authorized_keys` means: whoever logs in with the GitHub deploy key gets
`deploy.sh` run for them and nothing else. Any other command they send is ignored, and
`restrict` blocks shells, port forwarding and file copying. If the key ever leaked, the worst
anyone could do is redeploy your own images.

### `ansible/backup.yml`

Runs `mongodump --archive --gzip` inside the mongo container, downloads the file to
`infra/backups/` on your Mac, and deletes it from the server.

---

## 6. Automatic updates: GitHub Actions

### `.github/workflows/ci.yml`: runs on every push, any branch

```
build-backend ─► build-frontend ─► docker-build-backend ─► docker-build-frontend
 npm install      npm install        docker build ./server   docker build ./client
                  npm run build
```
Proves the code installs, the React app builds, and both Docker images build. Nothing is published.

### `.github/workflows/docker-push.yml`: runs after CI passes on `main`

```yaml
on:
  workflow_run:
    workflows: [CI]
    types: [completed]
    branches: [main]
```

**Job `push`** (backend and frontend in parallel): builds each image for `linux/amd64` and
`linux/arm64` and pushes two tags, `latest` and `sha-<commit>`. The `sha-` tags are what you
roll back to. Logs in with the `DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN` secrets.

**Job `deploy`** (after both pushes):

```yaml
deploy:
  needs: push
  if: vars.EC2_HOST != ''
  steps:
    - run: |
        printf '%s\n' "$KNOWN_HOSTS" > ~/.ssh/known_hosts
        printf '%s\n' "$DEPLOY_KEY" > ~/.ssh/deploy_key
        ssh -T -i ~/.ssh/deploy_key -o StrictHostKeyChecking=yes "ubuntu@$EC2_HOST"
```

- `EC2_HOST` (variable) is the server IP; the job is skipped if it's not set.
- `EC2_KNOWN_HOSTS` (variable) is the server's SSH fingerprint. With `StrictHostKeyChecking=yes`,
  GitHub refuses to connect if a different machine answers at that IP.
- `EC2_DEPLOY_KEY` (secret) is the private deploy key. The SSH command has no command in it: the
  server's `authorized_keys` line runs `deploy.sh` automatically.

### What happens after `git push origin main`

| Time | Step |
|---|---|
| ~0 min | CI starts: install, build React, build both images |
| ~5 min | CI passes; *Push to Docker Hub* starts |
| ~10 min | New `latest` + `sha-xxxxxxx` images are on Docker Hub |
| ~11 min | Deploy job SSHes in; `deploy.sh` pulls and restarts; the job goes green once healthy |

If any step fails, the later steps don't run and the site keeps running the previous version.

---

## 7. Where everything is stored

| Thing | Where | In git? |
|---|---|---|
| App code, Dockerfiles, compose, Terraform, Ansible, workflows | This repo | Yes |
| App secrets (`prod.env`) | `infra/ansible/prod.env` on your Mac → `~/nivaran/.env` on the server | **No** |
| Your SSH key | `~/.ssh/nivaran.pem` (public half uploaded to AWS) | No |
| GitHub deploy key | `~/.ssh/nivaran-deploy` + GitHub secret `EC2_DEPLOY_KEY` | No |
| Docker Hub token | GitHub secrets only | No |
| Terraform state | `infra/terraform/terraform.tfstate` (IDs and IP only, no secrets) | No; keep it safe |
| Server list for Ansible | `infra/ansible/inventory.ini` (generated) | No |
| Database | Docker volume `nivaran_mongo-data` on the server's disk | No; use `backup.yml` |
| Backups | `infra/backups/` on your Mac | No |

---

## 8. Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Site loads but login/API calls fail | `PUBLIC_URL` in `prod.env` doesn't match the address in the browser (CORS). Fix it, run `ansible-playbook site.yml`. |
| `Conflict. The container name ... is already in use` | Two `site.yml` runs at the same time. Run it once more on its own. |
| SSH `Connection timed out during banner exchange` | A brief network blip; retry. If it keeps happening, check the instance in the AWS console. |
| GitHub deploy job fails with `Host key verification failed` | The server was recreated. Reset `EC2_KNOWN_HOSTS` (DEPLOY.md step 7). |
| Deploy job fails at `--wait` | The new version didn't become healthy. Check `docker compose logs backend` on the server, fix, push again, or roll back with `IMAGE_TAG`. |
| Photos show a placeholder | ImageKit keys are missing or wrong in `prod.env`. |
| No emails arrive | `EMAIL_USER` / `EMAIL_PASS` missing, or the Gmail app password is wrong. |
